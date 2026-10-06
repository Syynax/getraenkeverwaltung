import { useCallback, useState } from 'react';
import { Getraenke } from './pages/Getraenke';
import { Login } from './components/Login';
import { ConfirmProvider, NoticeProvider } from './components/ui';
import { useTheme } from './hooks/useTheme';
import { useAuth } from './hooks/useAuth';
import { useAddonConfig } from './hooks/useAddonConfig';

/**
 * Anmelde-Tor. Die Kopfzeile, Navigation und alle Ansichten gehören der
 * Getränkeseite – hier wird nur entschieden, ob sie oder die Anmeldung kommt.
 */
function AppInhalt() {
  const theme = useTheme();
  const config = useAddonConfig();
  const { auth, hinweis, angemeldet, abmelden } = useAuth();
  // Nach einem Import oder einer neuen Anmeldung lädt die Getränkeansicht neu.
  const [reloadKey, setReloadKey] = useState(0);
  const neuLaden = useCallback(() => setReloadKey(key => key + 1), []);

  // Solange der Anmeldestatus unbekannt ist, nichts rendern – sonst blitzt die
  // Getränkeansicht kurz auf, bevor die Anmeldemaske sie ersetzt.
  if (!auth) return null;

  if (auth.anmeldungNoetig && !auth.angemeldet) {
    return (
      <Login
        titel={config.titel}
        untertitel={config.untertitel}
        hinweis={hinweis}
        onAngemeldet={benutzer => { angemeldet(benutzer); neuLaden(); }}
      />
    );
  }

  return (
    <Getraenke
      key={reloadKey}
      auth={auth}
      config={config}
      theme={theme}
      onNeuLaden={neuLaden}
      onAbmelden={abmelden}
    />
  );
}

function App() {
  return (
    <NoticeProvider>
      <ConfirmProvider>
        <AppInhalt />
      </ConfirmProvider>
    </NoticeProvider>
  );
}

export default App;
