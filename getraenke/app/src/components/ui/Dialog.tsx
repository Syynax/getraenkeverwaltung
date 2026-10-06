import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { IconButton } from './Button';
import { InlineNotice } from './Notice';
import { cx } from './cx';
import styles from './Dialog.module.css';

interface DialogProps {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  /** Knöpfe unten rechts. Der Hauptknopf ist bei `onSubmit` ein `type="submit"`. */
  footer?: ReactNode;
  /** sm bleibt auch auf dem Handy ein kleines Fenster (Rückfragen). */
  size?: 'sm' | 'md' | 'lg';
  /** Macht den Inhalt zu einem Formular – Enter löst dann den Hauptknopf aus. */
  onSubmit?: () => void;
  /** Fehler erscheinen im Dialog, nicht dahinter. */
  error?: string | null;
}

const GROESSEN = { sm: styles.sm, md: styles.md, lg: styles.lg } as const;

/**
 * Natives `<dialog>` mit `showModal()`: Fokusfalle, Escape und Top-Layer
 * liefert der Browser. Auf dem Handy ein Vollbild-Blatt, auf dem Desktop ein
 * zentriertes, eckiges Fenster.
 */
export const Dialog: React.FC<DialogProps> = ({
  title, onClose, children, footer, size = 'md', onSubmit, error,
}) => {
  const ref = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const druckStart = useRef(false);
  const titelId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // StrictMode ruft den Effekt doppelt – ein zweites showModal() würfe.
    if (!el.open) el.showModal();
    // Auf dem Desktop gleich ins erste Feld; auf dem Handy bliebe sonst die
    // Tastatur sofort offen und verdeckt den halben Dialog.
    if (window.matchMedia('(min-width: 768px)').matches) {
      const feld = bodyRef.current?.querySelector<HTMLElement>(
        '[data-autofocus], input:not([type="hidden"]):not([type="radio"]):not(:disabled), select:not(:disabled), textarea:not(:disabled)',
      );
      feld?.focus();
    }
    // Vor dem Aushängen sauber schliessen, damit der Fokus zurückkehrt.
    return () => { if (el.open) el.close(); };
  }, []);

  const inhalt = (
    <>
      <header className={styles.head}>
        <h2 id={titelId} className={styles.titel}>{title}</h2>
        <IconButton icon="fa-xmark" label="Schliessen" variant="ghost" onClick={onClose} />
      </header>
      <div className={styles.body} ref={bodyRef}>
        {error && <InlineNotice tone="error" className={styles.fehler}>{error}</InlineNotice>}
        {children}
      </div>
      {footer && <footer className={styles.foot}>{footer}</footer>}
    </>
  );

  return (
    <dialog
      ref={ref}
      className={cx(styles.dialog, GROESSEN[size])}
      aria-labelledby={titelId}
      onCancel={e => { e.preventDefault(); onClose(); }}
      // Schliessen per Klick auf den Hintergrund nur, wenn Druck und Loslassen
      // beide dort landen – sonst schliesst ein verrutschtes Markieren im Feld.
      onPointerDown={e => { druckStart.current = e.target === e.currentTarget; }}
      onPointerUp={e => {
        if (druckStart.current && e.target === e.currentTarget) onClose();
        druckStart.current = false;
      }}
    >
      {onSubmit ? (
        <form
          className={styles.rahmen}
          onSubmit={e => { e.preventDefault(); onSubmit(); }}
        >
          {inhalt}
        </form>
      ) : (
        <div className={styles.rahmen}>{inhalt}</div>
      )}
    </dialog>
  );
};
