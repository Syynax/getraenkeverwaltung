import type { ReactNode } from 'react';
import { cx } from './cx';
import styles from './ui.module.css';

interface FieldProps {
  label: string;
  /** Id des Bedienelements – das Label zeigt per `htmlFor` darauf. */
  htmlFor?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Beschriftung über einem Bedienelement, optional mit Hinweis darunter. */
export const Field: React.FC<FieldProps> = ({ label, htmlFor, hint, children, className }) => (
  <div className={cx(styles.field, className)}>
    <label className={styles.fieldLabel} htmlFor={htmlFor}>{label}</label>
    {children}
    {hint && <div className={styles.fieldHint}>{hint}</div>}
  </div>
);
