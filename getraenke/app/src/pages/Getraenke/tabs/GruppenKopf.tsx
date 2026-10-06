import type { ReactNode } from 'react';
import t from '../../../components/ui/Table.module.css';

interface GruppenKopfProps {
  /** null = „Einzelne Sorten". */
  name: string | null;
  zu: boolean;
  onUmschalten: () => void;
  /** Über so viele Spalten reicht die Kopfzeile. */
  spalten: number;
  /** Rechts in der Kopfzeile – Summe, Warnung, Bedarf. Bleibt auch zugeklappt sichtbar. */
  children?: ReactNode;
}

/** Zuklappbare Kopfzeile einer Oberkategorie – die ganze Zeile ist der Knopf. */
export const GruppenKopf: React.FC<GruppenKopfProps> = ({ name, zu, onUmschalten, spalten, children }) => (
  <tr className={t.gruppeKopf}>
    <th colSpan={spalten} scope="colgroup">
      <button type="button" className={t.gruppeBtn} aria-expanded={!zu} onClick={onUmschalten}>
        <i className={`fas ${zu ? 'fa-chevron-right' : 'fa-chevron-down'}`} aria-hidden="true"></i>
        <span className={t.gruppeName}>{name ?? 'Einzelne Sorten'}</span>
        {children && <span className={t.gruppeInfo}>{children}</span>}
      </button>
    </th>
  </tr>
);
