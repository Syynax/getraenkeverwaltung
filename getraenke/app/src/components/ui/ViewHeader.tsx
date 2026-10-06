import type { ReactNode } from 'react';
import styles from './ui.module.css';

interface ViewHeaderProps {
  title: string;
  meta?: ReactNode;
  actions?: ReactNode;
  /** Rücksprung, nur auf dem Handy sichtbar (dort liegt die Ansicht unter „Mehr"). */
  zurueck?: { label: string; onClick: () => void };
  /** Zusätzliche Zeile unter dem Kopf, z.B. eine Auswahl über die volle Breite. */
  children?: ReactNode;
}

/** 40-px-Werkzeugzeile über einer Ansicht: Titel, Kurzinfo, Aktionen. */
export const ViewHeader: React.FC<ViewHeaderProps> = ({ title, meta, actions, zurueck, children }) => (
  <div className={styles.vhWrap}>
    <div className={styles.vh}>
      {zurueck && (
        <button type="button" className={styles.vhZurueck} onClick={zurueck.onClick}>
          <i className="fas fa-chevron-left" aria-hidden="true"></i> {zurueck.label}
        </button>
      )}
      <div className={styles.vhTitel}>
        <h2>{title}</h2>
        {meta && <span className={styles.vhMeta}>{meta}</span>}
      </div>
      {actions && <div className={styles.vhAktionen}>{actions}</div>}
    </div>
    {children && <div className={styles.vhExtra}>{children}</div>}
  </div>
);
