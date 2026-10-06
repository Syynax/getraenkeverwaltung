import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react';
import { cx } from './cx';
import styles from './ui.module.css';

export type ButtonVariante = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANTEN: Record<ButtonVariante, string> = {
  primary: styles.primary,
  secondary: styles.secondary,
  ghost: styles.ghost,
  danger: styles.danger,
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariante;
  /** md = 36 px, sm = 32 px. */
  size?: 'md' | 'sm';
  /** Font-Awesome-Klasse, z.B. `fa-check`. */
  icon?: string;
  /** Zeigt einen Spinner statt des Icons und sperrt den Knopf. */
  busy?: boolean;
  /** Volle Breite, 44 px hoch – für den einen Hauptknopf einer Ansicht. */
  block?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary', size = 'md', icon, busy = false, block = false,
  className, children, disabled, type = 'button', ...rest
}) => (
  <button
    type={type}
    className={cx(styles.btn, VARIANTEN[variant], size === 'sm' && styles.sm, block && styles.block, className)}
    disabled={disabled || busy}
    aria-busy={busy || undefined}
    {...rest}
  >
    {(busy || icon) && <i className={`fas ${busy ? 'fa-spinner fa-spin' : icon}`} aria-hidden="true"></i>}
    {children !== undefined && children !== null && <span>{children}</span>}
  </button>
);

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: string;
  /** Pflicht: wird zu aria-label und Tooltip. */
  label: string;
  variant?: ButtonVariante;
  size?: 'md' | 'sm';
  busy?: boolean;
}

/**
 * Quadratischer Knopf nur mit Icon, 36×36 (sm: 32×32). Die Trefferfläche ist
 * unsichtbar um 4 px vergrössert – die Optik bleibt dabei exakt gleich.
 */
export const IconButton: React.FC<IconButtonProps> = ({
  icon, label, variant = 'secondary', size = 'md', busy = false,
  className, disabled, type = 'button', ...rest
}) => (
  <button
    type={type}
    className={cx(styles.btn, styles.iconBtn, VARIANTEN[variant], size === 'sm' && styles.iconSm, className)}
    aria-label={label}
    title={label}
    disabled={disabled || busy}
    aria-busy={busy || undefined}
    {...rest}
  >
    <i className={`fas ${busy ? 'fa-spinner fa-spin' : icon}`} aria-hidden="true"></i>
  </button>
);

interface IconLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children'> {
  icon: string;
  label: string;
}

/** Ein Link im Gewand eines IconButtons – öffnet immer in einem neuen Tab. */
export const IconLink: React.FC<IconLinkProps> = ({ icon, label, className, ...rest }) => (
  <a
    className={cx(styles.btn, styles.iconBtn, styles.secondary, className)}
    aria-label={label}
    title={label}
    target="_blank"
    rel="noopener noreferrer"
    {...rest}
  >
    <i className={`fas ${icon}`} aria-hidden="true"></i>
  </a>
);
