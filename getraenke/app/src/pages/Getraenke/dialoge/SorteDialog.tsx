import { useId, useMemo, useState } from 'react';
import type { SorteFormData, Kategorie, Sorte, Oberkategorie } from '../../../types/getraenke';
import { Button, Dialog, Field, InlineNotice, PriceInput, Segmented } from '../../../components/ui';
import { GEBINDE, SORTE_VORGABEN, zahlOderLeer } from '../hilfen';
import styles from './Dialoge.module.css';

interface SorteDialogProps {
  /** Ausgangsstand des Formulars. */
  initial: SorteFormData;
  /** Gesetzt beim Bearbeiten – steuert Titel, Knopf und den aufgeklappten Bereich. */
  sorteId: number | null;
  /** Barcode, aus dem die Sorte entsteht, wenn sie aus einem Scan angelegt wird. */
  ausScanCode?: string | null;
  /** Für den Hinweis auf eine gleichnamige Sorte. */
  sorten: Sorte[];
  oberkategorien: Oberkategorie[];
  onSubmit: (form: SorteFormData) => Promise<void>;
  /** Nur beim Bearbeiten: aus- bzw. wieder einblenden und löschen. */
  ausgeblendet?: boolean;
  onAusblendenUmschalten?: () => void;
  onLoeschen?: () => void;
  onClose: () => void;
}

const barcodesAusText = (text: string): string[] =>
  text.split(/[,\s]+/).map(s => s.trim()).filter(Boolean);

/**
 * Sorte anlegen oder bearbeiten.
 *
 * Pflicht sind nur Name, Kategorie und Gebinde – alles andere steckt
 * zusammengeklappt hinter „Preise, Schwellen und Barcodes" und darf leer
 * bleiben.
 */
export const SorteDialog: React.FC<SorteDialogProps> = ({
  initial, sorteId, ausScanCode, sorten, oberkategorien, onSubmit,
  ausgeblendet = false, onAusblendenUmschalten, onLoeschen, onClose,
}) => {
  const id = useId();
  const [form, setForm] = useState<SorteFormData>(initial);
  // Eigener Text: Sonst verschwände das Komma, bevor der zweite Code getippt ist.
  const [barcodeText, setBarcodeText] = useState((initial.barcodes ?? []).join(', '));
  const [fehler, setFehler] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const bearbeiten = sorteId !== null;

  // Warnt vor einer zweiten „Cola", blockiert aber nichts – Sorten dürfen
  // absichtlich ähnlich heissen (0,33 l vs 0,5 l).
  const namensDublette = useMemo(() => {
    if (bearbeiten) return null;
    const gesucht = form.name.trim().toLowerCase();
    if (gesucht.length < 3) return null;
    const treffer = sorten.find(s => s.name.trim().toLowerCase() === gesucht);
    if (!treffer) return null;
    return treffer.ausgeblendet ? `${treffer.name} (ausgeblendet)` : treffer.name;
  }, [form.name, sorten, bearbeiten]);

  const speichern = async () => {
    if (!form.name.trim()) {
      setFehler('Bitte einen Namen eingeben.');
      return;
    }
    setBusy(true);
    setFehler(null);
    try {
      await onSubmit({ ...form, barcodes: barcodesAusText(barcodeText) });
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler beim Speichern');
      setBusy(false);
    }
  };

  const gebindeWert = GEBINDE.some(g => g.wert === form.flaschenProKasten) ? String(form.flaschenProKasten) : '';

  return (
    <Dialog
      title={bearbeiten ? 'Sorte bearbeiten' : 'Neue Sorte anlegen'}
      onClose={onClose}
      onSubmit={speichern}
      error={fehler}
      footer={(
        <>
          <Button onClick={onClose}>Abbrechen</Button>
          <Button type="submit" variant="primary" busy={busy} disabled={!form.name.trim()}>
            {bearbeiten ? 'Speichern' : 'Anlegen'}
          </Button>
        </>
      )}
    >
      <div className={styles.felder}>
        {ausScanCode && (
          <p className={styles.text}>
            Aus dem Scan von <code>{ausScanCode}</code> – der Barcode ist schon hinterlegt.
          </p>
        )}

        <Field label="Name" htmlFor={`${id}-name`}>
          <input
            id={`${id}-name`}
            type="text"
            value={form.name}
            maxLength={100}
            onChange={e => setForm({ ...form, name: e.target.value })}
            placeholder="z.B. Augustiner Hell"
          />
        </Field>

        {namensDublette && (
          <InlineNotice tone="info">
            Es gibt schon eine Sorte <strong>{namensDublette}</strong>. Anlegen geht trotzdem.
          </InlineNotice>
        )}

        <div className={styles.reihe2}>
          <Field label="Kategorie" htmlFor={`${id}-kat`}>
            <select
              id={`${id}-kat`}
              value={form.kategorie}
              onChange={e => setForm({ ...form, kategorie: e.target.value as Kategorie })}
            >
              <option value="alkoholfrei">Alkoholfrei</option>
              <option value="alkoholisch">Alkoholisch</option>
            </select>
          </Field>
          <Field label="Oberkategorie" htmlFor={`${id}-ober`}>
            <select
              id={`${id}-ober`}
              value={form.oberkategorieId ?? ''}
              onChange={e => setForm({ ...form, oberkategorieId: e.target.value ? Number(e.target.value) : null })}
            >
              <option value="">— eigenständig —</option>
              {oberkategorien.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </Field>
        </div>

        {form.oberkategorieId !== null && (
          <p className={styles.text}>
            Diese Sorte zählt auf den Soll-Bestand der Oberkategorie ein und löst selbst keine
            Nachbestellung aus – genau richtig für ein Bier, das nur mal zum Probieren im Keller
            steht. Soll sie zusätzlich einzeln überwacht werden, trag unten einen eigenen
            Soll-Bestand ein.
          </p>
        )}

        <Field label="Gebinde (Flaschen pro Kasten)" htmlFor={`${id}-fpk`}>
          <div className={styles.gebinde}>
            <Segmented
              label="Übliche Gebinde"
              value={gebindeWert}
              onChange={wert => setForm({ ...form, flaschenProKasten: Number(wert) })}
              options={GEBINDE.map(g => ({ value: String(g.wert), label: g.label }))}
            />
            <input
              id={`${id}-fpk`}
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              className={styles.gebindeEigen}
              value={form.flaschenProKasten}
              onChange={e => setForm({ ...form, flaschenProKasten: parseInt(e.target.value, 10) || 1 })}
            />
          </div>
        </Field>

        <details className={styles.mehrFelder} open={bearbeiten}>
          <summary>Preise, Schwellen und Barcodes</summary>
          <div className={styles.mehrFelderInhalt}>
            <p className={styles.text}>
              Alles hier ist freiwillig. Leer heisst: Warnschwelle {SORTE_VORGABEN.warnschwelle},
              Soll-Bestand {form.oberkategorieId !== null
                ? '0 – die Oberkategorie übernimmt das'
                : `${SORTE_VORGABEN.sollBestand} Kästen`}, Preise noch offen. Der
              Einkaufspreis trägt sich beim ersten Einbuchen von selbst nach.
            </p>

            <div className={styles.reihe2}>
              <Field label="Warnschwelle (Kästen)" htmlFor={`${id}-warn`}>
                <input
                  id={`${id}-warn`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100}
                  value={form.warnschwelle}
                  placeholder={String(SORTE_VORGABEN.warnschwelle)}
                  onChange={e => setForm({ ...form, warnschwelle: zahlOderLeer(e.target.value) })}
                />
              </Field>
              <Field label="Soll-Bestand (Kästen)" htmlFor={`${id}-soll`}>
                <input
                  id={`${id}-soll`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100}
                  value={form.sollBestand}
                  placeholder={String(SORTE_VORGABEN.sollBestand)}
                  onChange={e => setForm({ ...form, sollBestand: zahlOderLeer(e.target.value) })}
                />
              </Field>
            </div>

            <div className={styles.reihe2}>
              <Field label="Einkaufspreis (€/Kasten)" htmlFor={`${id}-ek`}>
                <PriceInput
                  id={`${id}-ek`}
                  value={form.einkaufspreis}
                  leerErlaubt
                  placeholder="noch offen"
                  onChange={wert => setForm(f => ({ ...f, einkaufspreis: wert }))}
                />
              </Field>
              <Field label="Verkaufspreis (€/Flasche)" htmlFor={`${id}-vk`}>
                <PriceInput
                  id={`${id}-vk`}
                  value={form.verkaufspreis}
                  leerErlaubt
                  placeholder="noch offen"
                  onChange={wert => setForm(f => ({ ...f, verkaufspreis: wert }))}
                />
              </Field>
            </div>

            <Field label="Barcodes (EAN, kommagetrennt – für Scan-Einlagerung)" htmlFor={`${id}-ean`}>
              <input
                id={`${id}-ean`}
                type="text"
                value={barcodeText}
                onChange={e => setBarcodeText(e.target.value)}
                placeholder="z.B. 4001686386002, 4001686386019"
              />
            </Field>
          </div>
        </details>
      </div>

      {bearbeiten && (onAusblendenUmschalten || onLoeschen) && (
        <div className={styles.aktionen}>
          {ausgeblendet && (
            <p className={styles.aktionHinweis}>
              <i className="fas fa-eye-slash" aria-hidden="true"></i>{' '}
              Ausgeblendet – erscheint nicht im Bestand, im Einkauf und in der Inventur.
            </p>
          )}
          {onAusblendenUmschalten && (
            <button type="button" className={styles.aktion} onClick={onAusblendenUmschalten}>
              <i className={`fas ${ausgeblendet ? 'fa-eye' : 'fa-eye-slash'}`} aria-hidden="true"></i>
              <span>{ausgeblendet ? 'Wieder einblenden' : 'Ausblenden'}</span>
              <i className="fas fa-chevron-right" aria-hidden="true"></i>
            </button>
          )}
          {onLoeschen && (
            <button type="button" className={`${styles.aktion} ${styles.aktionGefahr}`} onClick={onLoeschen}>
              <i className="fas fa-trash" aria-hidden="true"></i>
              <span>Löschen</span>
              <i className="fas fa-chevron-right" aria-hidden="true"></i>
            </button>
          )}
        </div>
      )}
    </Dialog>
  );
};
