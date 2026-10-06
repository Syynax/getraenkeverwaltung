import { useState } from 'react';
import { login } from '../../services/api';
import { Button, Field, InlineNotice } from '../ui';
import styles from './Login.module.css';

interface LoginProps {
  titel: string;
  untertitel: string;
  /** Hinweis von aussen, etwa „Sitzung abgelaufen". */
  hinweis?: string | null;
  onAngemeldet: (benutzer: string) => void;
}

export const Login: React.FC<LoginProps> = ({ titel, untertitel, hinweis, onAngemeldet }) => {
  const [name, setName] = useState('');
  const [passwort, setPasswort] = useState('');
  const [fehler, setFehler] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const absenden = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !passwort) return;

    setBusy(true);
    setFehler(null);
    try {
      const benutzer = await login(name, passwort);
      setPasswort('');
      onAngemeldet(benutzer);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.wrap}>
      <form className={styles.panel} onSubmit={absenden}>
        <div className={styles.kopf}>
          <i className="fas fa-bottle-water" aria-hidden="true"></i>
          <div className={styles.kopfText}>
            <h1 className={styles.titel}>{titel}</h1>
            {untertitel && <p className={styles.untertitel}>{untertitel}</p>}
          </div>
        </div>

        {hinweis && !fehler && <InlineNotice tone="info">{hinweis}</InlineNotice>}
        {fehler && <InlineNotice tone="error">{fehler}</InlineNotice>}

        <Field label="Benutzername" htmlFor="login-name">
          <input
            id="login-name"
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            autoComplete="username"
            autoFocus
            required
          />
        </Field>

        <Field label="Passwort" htmlFor="login-passwort">
          <input
            id="login-passwort"
            type="password"
            value={passwort}
            onChange={e => setPasswort(e.target.value)}
            autoComplete="current-password"
            required
          />
        </Field>

        <Button
          type="submit"
          variant="primary"
          block
          icon="fa-right-to-bracket"
          busy={busy}
          disabled={!name.trim() || !passwort}
        >
          {busy ? 'Anmelden …' : 'Anmelden'}
        </Button>

        <p className={styles.hinweis}>
          Benutzer werden in den Add-on-Optionen in Home&nbsp;Assistant gepflegt.
        </p>
      </form>
    </div>
  );
};
