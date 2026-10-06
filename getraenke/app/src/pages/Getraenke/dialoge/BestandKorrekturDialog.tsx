import { useId, useState } from 'react';
import type { BestandMitSorte } from '../../../types/getraenke';
import { Button, Dialog, Field } from '../../../components/ui';
import { formatBestand } from '../hilfen';
import styles from './Dialoge.module.css';

interface BestandKorrekturDialogProps {
  eintrag: BestandMitSorte;
  onSubmit: (lager: number) => Promise<void>;
  onClose: () => void;
}

/**
 * Bestand einer Sorte direkt setzen – ohne Buchung, also ohne Wirkung auf
 * Verlauf und Kassenbericht. Für dokumentierte Abweichungen gibt es die Inventur.
 */
export const BestandKorrekturDialog: React.FC<BestandKorrekturDialogProps> = ({ eintrag, onSubmit, onClose }) => {
  const id = useId();
  const [text, setText] = useState(String(eintrag.lager));
  const [fehler, setFehler] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lager = /^\d+$/.test(text.trim()) ? parseInt(text, 10) : null;

  const speichern = async () => {
    if (lager === null) {
      setFehler('Bitte eine ganze Zahl von 0 oder mehr eingeben.');
      return;
    }
    setBusy(true);
    setFehler(null);
    try {
      await onSubmit(lager);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler beim Korrigieren');
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={`Bestand korrigieren: ${eintrag.sorte.name}`}
      onClose={onClose}
      onSubmit={speichern}
      error={fehler}
      footer={(
        <>
          <Button onClick={onClose}>Abbrechen</Button>
          <Button type="submit" variant="primary" busy={busy}>Bestand setzen</Button>
        </>
      )}
    >
      <div className={styles.felder}>
        <p className={styles.text}>
          Setzt den Bestand ohne Buchung – Verlauf und Kassenbericht bleiben unberührt. Für eine
          nachvollziehbare Zählung gibt es die Inventur.
        </p>
        <Field
          label="Flaschen im Lager"
          htmlFor={`${id}-lager`}
          hint={lager !== null ? `= ${formatBestand(lager, eintrag.sorte.flaschenProKasten)}` : undefined}
        >
          <input
            id={`${id}-lager`}
            type="text"
            inputMode="numeric"
            className={styles.zahlFeld}
            value={text}
            aria-invalid={lager === null || undefined}
            onChange={e => setText(e.target.value.replace(/[^\d]/g, ''))}
          />
        </Field>
      </div>
    </Dialog>
  );
};
