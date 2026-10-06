import { useRef, useState } from 'react';
import type { BestandMitSorte, BuchungFormData, BuchungMitName } from '../../types/getraenke';
import { useNotify } from '../../components/ui';

const fehlerText = (err: unknown, rueckfall: string) => (err instanceof Error && err.message ? err.message : rueckfall);

/**
 * ±1 Kasten aus dem Bestand: je Sorte höchstens eine Buchung unterwegs,
 * danach fünf Sekunden „Rückgängig". Das storniert genau diese Buchung über
 * den Storno-Endpunkt; der Bestand kommt aus dessen Antwort.
 */
export const useSchnellBuchung = (
  buchen: (data: BuchungFormData) => Promise<BuchungMitName>,
  stornieren: (buchungId: number) => Promise<void>,
) => {
  const notify = useNotify();
  const pendingRef = useRef(new Set<number>());
  const [pending, setPending] = useState<ReadonlySet<number>>(() => new Set());

  const setzePending = (sorteId: number, an: boolean) => {
    if (an) pendingRef.current.add(sorteId);
    else pendingRef.current.delete(sorteId);
    setPending(new Set(pendingRef.current));
  };

  const rueckgaengig = async (buchungId: number) => {
    try {
      await stornieren(buchungId);
    } catch (err) {
      notify('error', `Rückgängig fehlgeschlagen: ${fehlerText(err, 'unbekannter Fehler')}`);
    }
  };

  const schnellBuchung = async (b: BestandMitSorte, typ: 'eingang' | 'ausgang') => {
    const sorteId = b.sorte.id;
    // Schon unterwegs: ignorieren statt doppelt buchen.
    if (pendingRef.current.has(sorteId)) return;
    setzePending(sorteId, true);
    try {
      // Der Server verlangt den Standort weiterhin – es gibt nur noch das Lager.
      const buchung = await buchen({ sorteId, typ, menge: 1, standort: 'lager' });
      notify('ok', `${typ === 'ausgang' ? '−' : '+'}1 K ${b.sorte.name}`, {
        dauer: 5000,
        aktion: { label: 'Rückgängig', onClick: () => void rueckgaengig(buchung.id) },
      });
    } catch (err) {
      notify('error', fehlerText(err, 'Buchung fehlgeschlagen'));
    } finally {
      setzePending(sorteId, false);
    }
  };

  return { pending, schnellBuchung };
};
