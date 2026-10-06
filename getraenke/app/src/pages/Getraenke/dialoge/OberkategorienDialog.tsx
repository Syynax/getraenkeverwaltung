import { useId, useState } from 'react';
import type { OberkategorieFormData, OberkategorieMitBestand } from '../../../types/getraenke';
import { Button, Dialog, Field, IconButton, useConfirm, useNotify } from '../../../components/ui';
import t from '../../../components/ui/Table.module.css';
import { formatKaesten, zahlOderLeer } from '../hilfen';
import styles from './Dialoge.module.css';

interface OberkategorienDialogProps {
  gruppen: OberkategorieMitBestand[];
  onCreate: (data: OberkategorieFormData) => Promise<void>;
  onUpdate: (id: number, data: OberkategorieFormData) => Promise<void>;
  /** Gibt zurück, wie viele Sorten aus der Gruppe gelöst wurden. */
  onDelete: (id: number) => Promise<number>;
  onClose: () => void;
}

const leer = (): OberkategorieFormData => ({ name: '', sollBestand: '', warnschwelle: '' });

/** Oberkategorien anlegen, bearbeiten und entfernen – Liste und Formular in einem. */
export const OberkategorienDialog: React.FC<OberkategorienDialogProps> = ({
  gruppen, onCreate, onUpdate, onDelete, onClose,
}) => {
  const id = useId();
  const askConfirm = useConfirm();
  const notify = useNotify();
  const [form, setForm] = useState<OberkategorieFormData>(leer);
  const [bearbeitet, setBearbeitet] = useState<number | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const neu = () => {
    setBearbeitet(null);
    setForm(leer());
    setFehler(null);
  };

  const speichern = async () => {
    if (!form.name.trim()) {
      setFehler('Bitte einen Namen eingeben.');
      return;
    }
    setBusy(true);
    setFehler(null);
    try {
      if (bearbeitet !== null) await onUpdate(bearbeitet, form);
      else await onCreate(form);
      neu();
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Speichern fehlgeschlagen');
    } finally {
      setBusy(false);
    }
  };

  const loeschen = async (g: OberkategorieMitBestand) => {
    const ok = await askConfirm({
      title: 'Oberkategorie entfernen?',
      message: `Oberkategorie „${g.name}" entfernen?\n\nDie ${g.sortenAnzahl} Sorte(n) darin bleiben mit ihrem Bestand erhalten und stehen danach einzeln.`,
      confirmLabel: 'Entfernen',
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    setFehler(null);
    try {
      const geloest = await onDelete(g.id);
      if (bearbeitet === g.id) neu();
      notify('ok', `„${g.name}" entfernt${geloest > 0 ? ` – ${geloest} Sorte(n) stehen jetzt einzeln` : ''}.`);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Löschen fehlgeschlagen');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title="Oberkategorien"
      size="lg"
      onClose={onClose}
      onSubmit={speichern}
      error={fehler}
      footer={(
        <>
          {bearbeitet !== null && <Button onClick={neu}>Neu statt bearbeiten</Button>}
          <Button onClick={onClose}>Schliessen</Button>
          <Button type="submit" variant="primary" busy={busy} disabled={!form.name.trim()}>
            {bearbeitet !== null ? 'Speichern' : 'Anlegen'}
          </Button>
        </>
      )}
    >
      <div className={styles.felder}>
        <p className={styles.text}>
          Eine Oberkategorie fasst mehrere Marken zusammen – etwa „Bier" über Augustiner,
          Tegernseer und was gerade zum Probieren dasteht. Der Soll-Bestand gilt für die Gruppe
          als Ganzes: Nachbestellt wird, wenn insgesamt zu wenig da ist, nicht sobald eine
          einzelne Marke leer ist.
        </p>

        {gruppen.length > 0 && (
          <div className={styles.liste}>
            <table className={t.table}>
              <tbody>
                {gruppen.map(g => (
                  <tr key={g.id} className={bearbeitet === g.id ? t.aktiv : undefined}>
                    <td className={t.fill}>
                      <span className={t.ellipse}>{g.name}</span>
                      {/* Zwei Zahlen mit verschiedener Bedeutung: alles im Regal und
                          der Teil, an dem sich der Bedarf misst. */}
                      <span className={t.meta}>
                        {g.sortenAnzahl} Sorte{g.sortenAnzahl === 1 ? '' : 'n'} · {formatKaesten(g.aktuellerBestand)} K gesamt
                        {g.sollBestand > 0
                          ? ` · ${formatKaesten(g.bestandFuerSoll)} von ${g.sollBestand} auf den Soll`
                          : ' · kein Soll'}
                        {g.warnschwelle > 0 ? ` · Warn ${g.warnschwelle}` : ''}
                      </span>
                    </td>
                    <td className={t.stepperCell}>
                      <span className={t.plusMinus}>
                        <IconButton
                          icon="fa-pen"
                          label={`${g.name} bearbeiten`}
                          variant="ghost"
                          onClick={() => {
                            setBearbeitet(g.id);
                            setForm({ name: g.name, sollBestand: g.sollBestand, warnschwelle: g.warnschwelle });
                            setFehler(null);
                          }}
                        />
                        <IconButton
                          icon="fa-trash"
                          label={`${g.name} entfernen`}
                          variant="ghost"
                          disabled={busy}
                          onClick={() => void loeschen(g)}
                        />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h3 className={styles.zwischentitel}>
          {bearbeitet !== null ? 'Oberkategorie bearbeiten' : 'Neue Oberkategorie'}
        </h3>
        <div className={styles.reihe3}>
          <Field label="Name" htmlFor={`${id}-name`}>
            <input
              id={`${id}-name`}
              type="text"
              maxLength={60}
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              placeholder="z.B. Bier"
            />
          </Field>
          <Field label="Soll (Kästen)" htmlFor={`${id}-soll`}>
            <input
              id={`${id}-soll`}
              type="number"
              inputMode="numeric"
              min={0}
              max={500}
              value={form.sollBestand}
              placeholder="0"
              onChange={e => setForm({ ...form, sollBestand: zahlOderLeer(e.target.value) })}
            />
          </Field>
          <Field label="Warnschwelle (Kästen)" htmlFor={`${id}-warn`}>
            <input
              id={`${id}-warn`}
              type="number"
              inputMode="numeric"
              min={0}
              max={500}
              value={form.warnschwelle}
              placeholder="0"
              onChange={e => setForm({ ...form, warnschwelle: zahlOderLeer(e.target.value) })}
            />
          </Field>
        </div>
      </div>
    </Dialog>
  );
};
