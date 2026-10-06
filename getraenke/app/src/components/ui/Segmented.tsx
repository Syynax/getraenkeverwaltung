import { useId } from 'react';
import type { ReactNode } from 'react';
import { cx } from './cx';
import styles from './ui.module.css';

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  icon?: string;
  title?: string;
}

interface SegmentedProps<T extends string> {
  value: T;
  options: SegmentOption<T>[];
  onChange: (wert: T) => void;
  /** Beschriftung der Gruppe für Screenreader. */
  label: string;
  /** Volle Breite, alle Segmente gleich breit. */
  block?: boolean;
  size?: 'md' | 'sm';
  /** Icons nur auf dem Desktop zeigen – auf dem Handy wird es sonst zu eng. */
  iconsNurDesktop?: boolean;
  disabled?: boolean;
}

/** Eckige Auswahl aus wenigen Möglichkeiten – technisch eine Radio-Gruppe. */
export function Segmented<T extends string>({
  value, options, onChange, label, block = false, size = 'md', iconsNurDesktop = false, disabled = false,
}: SegmentedProps<T>) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx(styles.seg, block && styles.segBlock, size === 'sm' && styles.segSm)}
    >
      {options.map(o => (
        <label
          key={o.value}
          className={cx(styles.segItem, o.value === value && styles.segAktiv)}
          title={o.title}
        >
          <input
            type="radio"
            className={styles.segInput}
            name={name}
            value={o.value}
            checked={o.value === value}
            disabled={disabled}
            onChange={() => onChange(o.value)}
          />
          {o.icon && (
            <i className={cx('fas', o.icon, iconsNurDesktop && styles.nurDesktop)} aria-hidden="true"></i>
          )}
          <span>{o.label}</span>
        </label>
      ))}
    </div>
  );
}
