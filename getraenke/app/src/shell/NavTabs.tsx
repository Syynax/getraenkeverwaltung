import { cx } from '../components/ui';
import { TABS, UNTER_MEHR, type View } from './navigation';
import styles from './Shell.module.css';

interface NavTabsProps {
  view: View;
  onChange: (view: View) => void;
}

/**
 * Eine Navigation für beide Breiten: auf dem Handy die feste Leiste unten,
 * auf dem Desktop die Tab-Reihe unter der Kopfzeile.
 */
export const NavTabs: React.FC<NavTabsProps> = ({ view, onChange }) => (
  <nav className={styles.nav} aria-label="Ansichten">
    {TABS.map(tab => {
      const aktiv = view === tab.id;
      // Auswertung und Sorten liegen auf dem Handy unter „Mehr" – dann leuchtet Mehr.
      const aktivHandy = tab.id === 'mehr' && UNTER_MEHR.includes(view);
      return (
        <button
          key={tab.id}
          type="button"
          className={cx(
            styles.tab,
            tab.nurDesktop && styles.nurDesktop,
            aktiv && styles.aktiv,
            aktivHandy && styles.aktivHandy,
          )}
          aria-current={aktiv ? 'page' : undefined}
          onClick={() => onChange(tab.id)}
        >
          <i className={`fas ${tab.icon}`} aria-hidden="true"></i>
          <span>{tab.label}</span>
        </button>
      );
    })}
  </nav>
);
