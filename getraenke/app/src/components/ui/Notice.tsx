import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { cx } from './cx';
import styles from './Notice.module.css';

export type NoticeTon = 'ok' | 'error' | 'info';

const TON_KLASSE: Record<NoticeTon, string> = {
  ok: styles.noticeOk,
  error: styles.noticeError,
  info: styles.noticeInfo,
};

const TON_ICON: Record<NoticeTon, string> = {
  ok: 'fa-circle-check',
  error: 'fa-circle-exclamation',
  info: 'fa-circle-info',
};

interface InlineNoticeProps {
  tone?: NoticeTon;
  /** Eigenes Icon statt des Standards zum Ton. */
  icon?: string;
  children: ReactNode;
  className?: string;
}

/** Meldung an Ort und Stelle – Fehler im Dialog, Hinweise in einer Ansicht. */
export const InlineNotice: React.FC<InlineNoticeProps> = ({ tone = 'info', icon, children, className }) => (
  <div className={cx(styles.notice, TON_KLASSE[tone], className)} role={tone === 'error' ? 'alert' : undefined}>
    <i className={`fas ${icon ?? TON_ICON[tone]}`} aria-hidden="true"></i>
    <div className={styles.noticeText}>{children}</div>
  </div>
);

// --- Toasts ---

export interface ToastAktion {
  label: string;
  onClick: () => void;
}

interface ToastOptionen {
  aktion?: ToastAktion;
  /** Anzeigedauer in Millisekunden. */
  dauer?: number;
}

interface Toast {
  id: number;
  tone: NoticeTon;
  message: string;
  aktion?: ToastAktion;
}

export type Notify = (tone: NoticeTon, message: string, optionen?: ToastOptionen) => void;

/** Höchstens so viele Meldungen gleichzeitig – ältere werden verdrängt. */
const MAX_TOASTS = 3;
const STANDARD_DAUER: Record<NoticeTon, number> = { ok: 4000, info: 4000, error: 7000 };

const NotifyContext = createContext<Notify>(() => { /* ohne Provider: nichts anzeigen */ });

export const useNotify = (): Notify => useContext(NotifyContext);

/** Kurze Rückmeldungen am unteren Rand, optional mit einer Aktion („Rückgängig"). */
export const NoticeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const naechsteId = useRef(1);
  const timer = useRef(new Map<number, number>());

  const entfernen = useCallback((id: number) => {
    const t = timer.current.get(id);
    if (t !== undefined) window.clearTimeout(t);
    timer.current.delete(id);
    setToasts(prev => prev.filter(toast => toast.id !== id));
  }, []);

  const notify = useCallback<Notify>((tone, message, optionen) => {
    const id = naechsteId.current++;
    setToasts(prev => [...prev, { id, tone, message, aktion: optionen?.aktion }].slice(-MAX_TOASTS));
    timer.current.set(id, window.setTimeout(() => entfernen(id), optionen?.dauer ?? STANDARD_DAUER[tone]));
  }, [entfernen]);

  useEffect(() => {
    const laufend = timer.current;
    return () => laufend.forEach(t => window.clearTimeout(t));
  }, []);


  return (
    <NotifyContext.Provider value={notify}>
      {children}
      <div className={styles.toasts} aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={cx(styles.toast, t.tone === 'error' && styles.toastError)}>
            <i className={`fas ${TON_ICON[t.tone]}`} aria-hidden="true"></i>
            <span className={styles.toastText}>{t.message}</span>
            {t.aktion && (
              <button
                type="button"
                className={styles.toastAktion}
                onClick={() => {
                  entfernen(t.id);
                  t.aktion?.onClick();
                }}
              >
                {t.aktion.label}
              </button>
            )}
            <button
              type="button"
              className={styles.toastZu}
              aria-label="Meldung schliessen"
              title="Meldung schliessen"
              onClick={() => entfernen(t.id)}
            >
              <i className="fas fa-xmark" aria-hidden="true"></i>
            </button>
          </div>
        ))}
      </div>
    </NotifyContext.Provider>
  );
};
