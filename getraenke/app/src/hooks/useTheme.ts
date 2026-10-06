import { useCallback, useEffect, useState } from 'react';

/** Was eingestellt ist: dem System folgen oder fest hell/dunkel. */
export type DesignModus = 'system' | 'light' | 'dark';
/** Was gerade gilt. */
export type Theme = 'light' | 'dark';

export interface ThemeSteuerung {
  modus: DesignModus;
  theme: Theme;
  setModus: (modus: DesignModus) => void;
}

/**
 * Nur eine ausdrückliche Wahl wird gespeichert. Eigener Schlüssel statt des
 * alten `theme`: Den hat 1.8 bei jedem Start geschrieben, auch ohne Wahl –
 * damit wäre jeder auf ewig auf seinem damaligen Systemstand festgenagelt.
 */
const SCHLUESSEL = 'getraenke.design';
const ABFRAGE = '(prefers-color-scheme: dark)';

const ladeModus = (): DesignModus => {
  try {
    const wert = localStorage.getItem(SCHLUESSEL);
    if (wert === 'light' || wert === 'dark') return wert;
  } catch {
    /* gesperrter Speicher – dann eben System */
  }
  return 'system';
};

const systemTheme = (): Theme =>
  typeof window.matchMedia === 'function' && window.matchMedia(ABFRAGE).matches ? 'dark' : 'light';

export const useTheme = (): ThemeSteuerung => {
  const [modus, setModusState] = useState<DesignModus>(ladeModus);
  const [system, setSystem] = useState<Theme>(systemTheme);
  const theme: Theme = modus === 'system' ? system : modus;

  // Bewusst schon beim Rendern: Die Diagrammfarben werden im selben Durchlauf
  // aus den CSS-Variablen gelesen und müssen das neue Design schon sehen.
  if (document.documentElement.dataset.theme !== theme) {
    document.documentElement.dataset.theme = theme;
  }

  // Dem System live folgen – wirkt nur, solange „System" gewählt ist.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(ABFRAGE);
    const wechsel = (e: MediaQueryListEvent) => setSystem(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', wechsel);
    return () => mq.removeEventListener('change', wechsel);
  }, []);

  const setModus = useCallback((neu: DesignModus) => {
    try {
      if (neu === 'system') localStorage.removeItem(SCHLUESSEL);
      else localStorage.setItem(SCHLUESSEL, neu);
    } catch {
      /* gilt dann nur bis zum Neuladen */
    }
    setModusState(neu);
  }, []);

  return { modus, theme, setModus };
};
