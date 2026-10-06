import { useRef, useState } from 'react';
import type { Sorte, SorteFormData, BuchungFormData } from '../../types/getraenke';
import { lookupBarcode } from '../../services/api';
import { useScanKopplung } from '../../hooks/useScanKopplung';
import { MAX_OFFENE_CODES, leereSorte, gebindeAusMenge, sorteToFormData } from './hilfen';
import type { ScanFeedback, OffenerCode } from './ScanTab';

interface ScanBuchungQuellen {
  sorten: Sorte[];
  buchen: (data: BuchungFormData) => Promise<unknown>;
  updateSorte: (id: number, data: SorteFormData) => Promise<void>;
}

/**
 * Scannen → buchen. Hängt an der Seite und nicht am Scan-Tab: Die Kopplung
 * soll einen Wechsel auf einen anderen Tab überleben und weiter verbuchen.
 * Die Logik ist aus der Getränkeseite von 1.8.3 unverändert übernommen.
 */
export const useScanBuchung = ({ sorten, buchen, updateSorte }: ScanBuchungQuellen) => {
  const [scanFeedback, setScanFeedback] = useState<ScanFeedback | null>(null);
  const [scanBusy, setScanBusy] = useState(false);

  // Unbekannte Codes sammeln sich, statt sich gegenseitig zu überschreiben.
  // Der Ref ist die Wahrheit: Die Codes laufen aus der Warteschlange herein,
  // ohne dass React zwischendurch garantiert neu gerendert hat.
  const [offeneCodes, setOffeneCodes] = useState<OffenerCode[]>([]);
  const offeneRef = useRef<OffenerCode[]>([]);

  const aendereOffene = (fn: (bisher: OffenerCode[]) => OffenerCode[]) => {
    offeneRef.current = fn(offeneRef.current);
    setOffeneCodes(offeneRef.current);
  };

  const verwirfOffenen = (code: string) => {
    aendereOffene(bisher => bisher.filter(o => o.code !== code));
  };

  const handleScannedCode = async (code: string) => {
    const c = code.trim();
    // Kein Abbruch bei laufender Buchung: Der Scan-Tab reicht die Codes einzeln
    // und wartet jeweils ab. Ein Filter auf scanBusy würde hier – gerade bei
    // einem schnell scannenden Handy – Codes verschlucken.
    if (!c) return;
    const sorte = sorten.find(s => (s.barcodes ?? []).includes(c));
    if (!sorte) {
      // Denselben Code nicht doppelt aufnehmen – der Scanner feuert gern mehrfach.
      if (offeneRef.current.some(o => o.code === c)) return;

      if (offeneRef.current.length >= MAX_OFFENE_CODES) {
        setScanFeedback({
          type: 'error',
          message: `Code ${c} nicht übernommen: erst die offenen Zuordnungen erledigen.`,
        });
        return;
      }

      aendereOffene(bisher => [...bisher, {
        code: c,
        produktLaeuft: true,
        produktAktiv: true,
        produkt: null,
        vorschlagSorteId: null,
        produktFehler: null,
      }]);

      // Die Produktdatenbank liefert nur einen Vorschlag. Fehler dort dürfen den
      // Scan nicht anhalten – im Zweifel bleibt es bei der manuellen Zuordnung.
      let ergebnis: Partial<OffenerCode>;
      try {
        const treffer = await lookupBarcode(c);
        ergebnis = {
          produktAktiv: treffer.aktiv,
          produkt: treffer.produkt,
          vorschlagSorteId: treffer.vorschlagSorteId,
          produktFehler: treffer.fehler,
        };
      } catch {
        ergebnis = { produktAktiv: true, produkt: null, produktFehler: 'Produktdatenbank nicht erreichbar.' };
      }

      // Nur übernehmen, solange der Code noch offen ist – zwischenzeitlich kann
      // er zugeordnet oder verworfen worden sein.
      aendereOffene(bisher => bisher.map(o =>
        o.code === c ? { ...o, produktLaeuft: false, ...ergebnis } : o,
      ));
      return;
    }
    setScanBusy(true);
    try {
      await buchen({ sorteId: sorte.id, typ: 'eingang', menge: 1, standort: 'lager', notiz: 'Scan-Einlagerung' });
      setScanFeedback({ type: 'ok', message: `1 Kasten ${sorte.name} ins Lager gebucht.` });
    } catch (err) {
      setScanFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Fehler beim Einbuchen' });
    } finally {
      setScanBusy(false);
    }
  };

  // Die Kopplung hängt an der Seite, nicht am Scan-Tab: Ein Wechsel auf einen
  // anderen Unter-Tab soll sie nicht abreissen.
  const kopplung = useScanKopplung(handleScannedCode);

  const handleAssignBarcode = async (code: string, sorteId: number) => {
    const sorte = sorten.find(s => s.id === sorteId);
    if (!sorte || scanBusy) return;
    const barcodes = Array.from(new Set([...(sorte.barcodes ?? []), code.trim()]));
    setScanBusy(true);
    try {
      await updateSorte(sorte.id, { ...sorteToFormData(sorte), barcodes });
      await buchen({ sorteId: sorte.id, typ: 'eingang', menge: 1, standort: 'lager', notiz: 'Scan-Einlagerung' });
      verwirfOffenen(code.trim());
      setScanFeedback({ type: 'ok', message: `Code zugeordnet & 1 Kasten ${sorte.name} eingebucht.` });
    } catch (err) {
      setScanFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Fehler beim Zuordnen' });
    } finally {
      setScanBusy(false);
    }
  };

  /**
   * Formular für eine Sorte aus einem gescannten Barcode. Name und Gebinde
   * kommen – soweit vorhanden – aus dem Produkt-Lookup, der Code ist schon
   * hinterlegt. Damit bleiben im Formular oft nur noch Bestätigen und Speichern.
   */
  const sorteVorlage = (offen: OffenerCode): SorteFormData => {
    const produkt = offen.produkt;
    const name = produkt
      ? [produkt.marke, produkt.name].filter(Boolean).join(' ').trim() || produkt.name
      : '';
    return {
      ...leereSorte(),
      name,
      flaschenProKasten: gebindeAusMenge(produkt?.menge) ?? 20,
      barcodes: [offen.code],
    };
  };

  /** Die Sorte aus dem Scan ist angelegt – der offene Code ist damit erledigt. */
  const sorteAusScanAngelegt = (code: string, name: string) => {
    verwirfOffenen(code);
    setScanFeedback({ type: 'ok', message: `Sorte „${name}" angelegt, Barcode ist hinterlegt.` });
  };

  return {
    feedback: scanFeedback,
    busy: scanBusy,
    offeneCodes,
    kopplung,
    verwirfOffenen,
    handleAssignBarcode,
    sorteVorlage,
    sorteAusScanAngelegt,
  };
};
