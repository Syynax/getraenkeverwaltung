import { createContext, useCallback, useContext, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Dialog } from './Dialog';
import { Button } from './Button';
import styles from './ui.module.css';

export interface ConfirmOptionen {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Rot statt blau – für alles, was sich nicht zurückholen lässt. */
  danger?: boolean;
}

export type AskConfirm = (optionen: ConfirmOptionen) => Promise<boolean>;

const ConfirmContext = createContext<AskConfirm>(async () => false);

export const useConfirm = (): AskConfirm => useContext(ConfirmContext);

/**
 * Rückfrage innerhalb der App statt `window.confirm` – die nativen Dialoge
 * sind im Ingress-iframe und in WebViews unzuverlässig und kennen kein dunkles
 * Design.
 */
export const ConfirmProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [offen, setOffen] = useState<ConfirmOptionen | null>(null);
  const antwortRef = useRef<((ok: boolean) => void) | null>(null);

  const askConfirm = useCallback<AskConfirm>(optionen => new Promise<boolean>(resolve => {
    // Eine noch offene Rückfrage gilt als abgelehnt.
    antwortRef.current?.(false);
    antwortRef.current = resolve;
    setOffen(optionen);
  }), []);

  const antworten = (ok: boolean) => {
    antwortRef.current?.(ok);
    antwortRef.current = null;
    setOffen(null);
  };

  return (
    <ConfirmContext.Provider value={askConfirm}>
      {children}
      {offen && (
        <Dialog
          title={offen.title}
          size="sm"
          onClose={() => antworten(false)}
          onSubmit={() => antworten(true)}
          footer={(
            <>
              <Button onClick={() => antworten(false)}>{offen.cancelLabel ?? 'Abbrechen'}</Button>
              <Button type="submit" variant={offen.danger ? 'danger' : 'primary'}>
                {offen.confirmLabel ?? 'OK'}
              </Button>
            </>
          )}
        >
          <div className={styles.confirmText}>{offen.message}</div>
        </Dialog>
      )}
    </ConfirmContext.Provider>
  );
};
