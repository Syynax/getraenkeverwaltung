import { IconLink, cx } from '../components/ui';
import styles from './Shell.module.css';

interface AppBarProps {
  titel: string;
  /** Sorten plus Gruppen auf der Einkaufsliste. */
  nachbestellen: number;
  /** Ganze Kästen im Lager. */
  kaesten: number;
  oeffentlicheUrl: string;
}

/** 44-px-Kopfzeile: Titel links, Lagerstand rechts. Knöpfe nur auf dem Desktop. */
export const AppBar: React.FC<AppBarProps> = ({ titel, nachbestellen, kaesten, oeffentlicheUrl }) => (
  <div className={styles.appBar}>
    <i className={cx('fas fa-bottle-water', styles.logo)} aria-hidden="true"></i>
    <span className={styles.titel} title={titel}>{titel}</span>
    <span className={cx(styles.status, nachbestellen > 0 && styles.statusWarn)}>
      {nachbestellen} nachbestellen · {kaesten} K
    </span>
    {oeffentlicheUrl && (
      <IconLink
        className={styles.nurDesktop}
        href={oeffentlicheUrl}
        icon="fa-up-right-from-square"
        label={`Extern öffnen: ${oeffentlicheUrl}`}
      />
    )}
  </div>
);
