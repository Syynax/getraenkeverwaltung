import { useCallback, useEffect, useState } from 'react';
import { getAuthStatus, logout, ABGEMELDET_EVENT } from '../services/api';
import type { AuthStatus } from '../types/getraenke';

/**
 * Anmeldestatus der App: laden, auf eine abgelaufene Sitzung reagieren,
 * an- und abmelden.
 *
 * `auth` ist null, solange der Status noch nicht geladen ist – bis dahin
 * rendert die App nichts, sonst blitzt die Getränkeansicht kurz auf.
 */
export const useAuth = () => {
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  /** Hinweis für die Anmeldemaske, etwa nach einer abgelaufenen Sitzung. */
  const [hinweis, setHinweis] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getAuthStatus(controller.signal)
      .then(setAuth)
      .catch(() => {
        // Backend nicht erreichbar: lieber die Anmeldemaske als eine leere Seite.
        setAuth({ anmeldungNoetig: true, angemeldet: false, benutzer: null, warnung: null });
      });
    return () => controller.abort();
  }, []);

  // Läuft das Token ab, meldet der Interceptor das – dann zurück zur Anmeldung.
  useEffect(() => {
    const handler = () => {
      setAuth(vorher => (vorher ? { ...vorher, angemeldet: false, benutzer: null } : vorher));
      setHinweis('Die Sitzung ist abgelaufen. Bitte neu anmelden.');
    };
    window.addEventListener(ABGEMELDET_EVENT, handler);
    return () => window.removeEventListener(ABGEMELDET_EVENT, handler);
  }, []);

  const angemeldet = useCallback((benutzer: string) => {
    setAuth(vorher => ({
      anmeldungNoetig: true,
      angemeldet: true,
      benutzer,
      warnung: vorher?.warnung ?? null,
    }));
    setHinweis(null);
  }, []);

  const abmelden = useCallback(async () => {
    await logout();
    setAuth(vorher => (vorher ? { ...vorher, angemeldet: false, benutzer: null } : vorher));
    setHinweis(null);
  }, []);

  return { auth, hinweis, angemeldet, abmelden };
};
