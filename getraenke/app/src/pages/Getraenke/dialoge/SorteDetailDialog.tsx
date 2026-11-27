import { useId, useState } from 'react';
import type { BestandMitSorte, BuchungFormData } from '../../../types/getraenke';
import { Button, Dialog, Field, Segmented, Stepper } from '../../../components/ui';
import { BUCHUNGS_TYPEN_NEU } from '../../../constants/getraenke';
import { formatBestand } from '../hilfen';
import styles from './Dialoge.module.css';

type ManuellerTyp = (typeof BUCHUNGS_TYPEN_NEU)[number];

const TYP_LABEL: Record<ManuellerTyp, string> = {
  eingang: 'Eingang',
  ausgang: 'Ausgang',
  schwund: 'Schwund',
};

const TYP_HINWEIS: Record<ManuellerTyp, string> = {
  eingang: 'Lieferung ins Lager.',
  ausgang: 'Verkauf aus dem Lager.',
  schwund: 'Bruch oder Verlust – geht aus dem Lager, zählt aber nicht als Verkauf.',
};

interface SorteDetailDialogProps {
  eintrag: BestandMitSorte;
  /** Bestellempfehlung der Sorte, 0 wenn nichts ansteht. */
  empfohlen: number;
  onBuchen: (data: BuchungFormData) => Promise<void>;
  onKorrigieren: () => void;
  onBearbeiten: () => void;
  onAusblenden: () => void;
  onLoeschen: () => void;
  onClose: () => void;
}

/**
 * Was beim Antippen einer Bestandszeile aufgeht: Kurzinfo, eine Buchung von
 * Hand und die selteneren Aktionen.
 */
export const SorteDetailDialog: React.FC<SorteDetailDialogProps> = ({
  eintrag, empfohlen, onBuchen, onKorrigieren, onBearbeiten, onAusblenden, onLoeschen, onClose,
}) => {
  const id = useId();
  const { sorte } = eintrag;
  const [typ, setTyp] = useState<ManuellerTyp>('eingang');
  const [menge, setMenge] = useState(1);
  const [notiz, setNotiz] = useState('');
  const [fehler, setFehler] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const buchen = async () => {
    if (!Number.isInteger(menge) || menge < 1) {
      setFehler('Bitte eine Menge von mindestens 1 Kasten eingeben.');
      return;
    }
    setBusy(true);
    setFehler(null);
    try {
      // Der Server verlangt den Standort weiterhin – es gibt nur noch das Lager.
      await onBuchen({ sorteId: sorte.id, typ, menge, standort: 'lager', notiz: notiz.trim() || undefined });
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler beim Buchen');
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={sorte.name}
      onClose={onClose}
      onSubmit={buchen}
      error={fehler}
      footer={(
        <>
          <Button onClick={onClose}>Schliessen</Button>
          <Button type="submit" variant="primary" icon="fa-check" busy={busy}>Buchen</Button>
        </>
      )}
    >
      <dl className={styles.kurzinfo}>
        <dt>Lager</dt>
        <dd className={eintrag.unterWarnschwelle ? styles.warn : undefined}>
          {formatBestand(eintrag.lager, sorte.flaschenProKasten)}
        </dd>
        <dt>Soll</dt>
        <dd>{sorte.sollBestand > 0 ? `${sorte.sollBestand} Kästen` : '– (zählt auf die Gruppe)'}</dd>
        <dt>Warnschwelle</dt>
        <dd>{sorte.warnschwelle} Kästen</dd>
        <dt>Oberkategorie</dt>
        <dd>{eintrag.oberkategorieName ?? '–'}</dd>
        <dt>Empfohlen</dt>
        <dd>{empfohlen > 0 ? `${empfohlen} Kästen bestellen` : '–'}</dd>
      </dl>

      <div className={styles.abschnitt}>
        <Segmented<ManuellerTyp>
          label="Art der Buchung"
          block
          value={typ}
          onChange={setTyp}
          options={BUCHUNGS_TYPEN_NEU.map(t => ({ value: t, label: TYP_LABEL[t] }))}
        />
        <p className={styles.text}>{TYP_HINWEIS[typ]}</p>
        <div className={styles.reihe2}>
          <Field label="Menge (Kästen)" htmlFor={`${id}-menge`}>
            <Stepper
              id={`${id}-menge`}
              label="Menge in Kästen"
              minusLabel="Ein Kasten weniger"
              plusLabel="Ein Kasten mehr"
              min={1}
              max={1000}
              value={menge}
              onChange={setMenge}
            />
          </Field>
          <Field label="Notiz (optional)" htmlFor={`${id}-notiz`}>
            <input
              id={`${id}-notiz`}
              type="text"
              maxLength={500}
              value={notiz}
              onChange={e => setNotiz(e.target.value)}
              placeholder="z.B. Lieferung Getränke Müller"
            />
          </Field>
        </div>
      </div>

      <div className={styles.aktionen}>
        <button type="button" className={styles.aktion} onClick={onKorrigieren}>
          <i className="fas fa-sliders" aria-hidden="true"></i>
          <span>Bestand korrigieren</span>
          <i className="fas fa-chevron-right" aria-hidden="true"></i>
        </button>
        <button type="button" className={styles.aktion} onClick={onBearbeiten}>
          <i className="fas fa-pen" aria-hidden="true"></i>
          <span>Sorte bearbeiten</span>
          <i className="fas fa-chevron-right" aria-hidden="true"></i>
        </button>
        <button type="button" className={styles.aktion} onClick={onAusblenden}>
          <i className="fas fa-eye-slash" aria-hidden="true"></i>
          <span>Ausblenden</span>
          <i className="fas fa-chevron-right" aria-hidden="true"></i>
        </button>
        <button type="button" className={`${styles.aktion} ${styles.aktionGefahr}`} onClick={onLoeschen}>
          <i className="fas fa-trash" aria-hidden="true"></i>
          <span>Löschen</span>
          <i className="fas fa-chevron-right" aria-hidden="true"></i>
        </button>
      </div>
    </Dialog>
  );
};
