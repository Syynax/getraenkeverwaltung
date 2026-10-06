import { useRef } from 'react';
import type { ReactNode } from 'react';
import { Segmented, ViewHeader, cx } from '../../../components/ui';
import type { DesignModus } from '../../../hooks/useTheme';
import type { View } from '../../../shell/navigation';
import styles from './MehrTab.module.css';

interface MehrTabProps {
  onView: (view: View) => void;
  onInventur: () => void;
  onOberkategorien: () => void;
  onNeueSorte: () => void;
  sicherungBusy: boolean;
  onExport: () => void;
  onImport: (file: File) => void;
  designModus: DesignModus;
  onDesignModus: (modus: DesignModus) => void;
  oeffentlicheUrl: string;
  benutzer: string | null;
  onAbmelden: () => void;
  untertitel: string;
}

interface ZeileProps {
  icon: string;
  label: string;
  zweiteZeile?: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}

const Zeile: React.FC<ZeileProps> = ({ icon, label, zweiteZeile, onClick, disabled, className }) => (
  <button type="button" className={cx(styles.zeile, className)} onClick={onClick} disabled={disabled}>
    <i className={cx('fas', icon, styles.icon)} aria-hidden="true"></i>
    <span className={styles.text}>
      {label}
      {zweiteZeile && <small className={styles.zweite}>{zweiteZeile}</small>}
    </span>
    <i className={cx('fas fa-chevron-right', styles.pfeil)} aria-hidden="true"></i>
  </button>
);

/** Alles, was keinen eigenen Tab hat – als schlichte Menüliste. */
export const MehrTab: React.FC<MehrTabProps> = ({
  onView, onInventur, onOberkategorien, onNeueSorte,
  sicherungBusy, onExport, onImport, designModus, onDesignModus,
  oeffentlicheUrl, benutzer, onAbmelden, untertitel,
}) => {
  const dateiRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <ViewHeader title="Mehr" />

      {/* Auf dem Desktop stehen beide als eigene Tabs oben. */}
      <section className={cx(styles.gruppe, styles.nurHandy)}>
        <Zeile icon="fa-chart-bar" label="Auswertung" onClick={() => onView('auswertung')} />
        <Zeile icon="fa-list" label="Sorten verwalten" onClick={() => onView('sorten')} />
      </section>

      <section className={styles.gruppe} aria-labelledby="mehr-bestand">
        <h3 id="mehr-bestand" className={styles.titel}>Bestand</h3>
        <Zeile icon="fa-clipboard-check" label="Inventur" onClick={onInventur} />
        <Zeile icon="fa-layer-group" label="Oberkategorien" onClick={onOberkategorien} />
        <Zeile icon="fa-plus" label="Neue Sorte" onClick={onNeueSorte} />
      </section>

      <section className={styles.gruppe} aria-labelledby="mehr-daten">
        <h3 id="mehr-daten" className={styles.titel}>Daten</h3>
        <Zeile
          icon="fa-download"
          label="Sicherung herunterladen"
          zweiteZeile="Alle Daten als JSON-Datei"
          onClick={onExport}
          disabled={sicherungBusy}
        />
        <Zeile
          icon="fa-upload"
          label="Daten importieren"
          zweiteZeile="Ersetzt alle Daten und leert das Archiv"
          onClick={() => dateiRef.current?.click()}
          disabled={sicherungBusy}
        />
        <input
          ref={dateiRef}
          type="file"
          accept="application/json,.json"
          className={styles.versteckt}
          tabIndex={-1}
          onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) onImport(file);
          }}
        />
      </section>

      <section className={styles.gruppe} aria-labelledby="mehr-ansicht">
        <h3 id="mehr-ansicht" className={styles.titel}>Ansicht</h3>
        <div className={styles.einstellung}>
          <i className={cx('fas fa-circle-half-stroke', styles.icon)} aria-hidden="true"></i>
          <span className={styles.text}>Design</span>
          <Segmented<DesignModus>
            label="Design"
            size="sm"
            value={designModus}
            onChange={onDesignModus}
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Hell' },
              { value: 'dark', label: 'Dunkel' },
            ]}
          />
        </div>
        {oeffentlicheUrl && (
          <a className={styles.zeile} href={oeffentlicheUrl} target="_blank" rel="noopener noreferrer">
            <i className={cx('fas fa-up-right-from-square', styles.icon)} aria-hidden="true"></i>
            <span className={styles.text}>
              Extern öffnen
              <small className={cx(styles.zweite, styles.url)}>{oeffentlicheUrl}</small>
            </span>
            <i className={cx('fas fa-chevron-right', styles.pfeil)} aria-hidden="true"></i>
          </a>
        )}
      </section>

      {benutzer && (
        <section className={styles.gruppe} aria-labelledby="mehr-konto">
          <h3 id="mehr-konto" className={styles.titel}>Konto</h3>
          <div className={styles.einstellung}>
            <i className={cx('fas fa-user', styles.icon)} aria-hidden="true"></i>
            <span className={styles.text}>Angemeldet als <strong>{benutzer}</strong></span>
          </div>
          <Zeile icon="fa-right-from-bracket" label="Abmelden" onClick={onAbmelden} />
        </section>
      )}

      {untertitel && <p className={styles.fuss}>{untertitel}</p>}
    </>
  );
};
