import { useMemo } from 'react';
import type { Theme } from './useTheme';

export interface ChartFarben {
  /** Eingang / Einnahmen */
  a: string;
  /** Ausgang / Ausgaben */
  b: string;
  text: string;
  gitter: string;
}

/**
 * Chart.js zeichnet auf ein Canvas und kennt keine CSS-Variablen – die Farben
 * werden deshalb aus den Token gelesen. `theme` ist der Auslöser: Wechselt das
 * Design, kommen neue Werte (useTheme setzt `data-theme` schon beim Rendern).
 */
export const useChartColors = (theme: Theme): ChartFarben => useMemo(() => {
  const stil = getComputedStyle(document.documentElement);
  const lies = (name: string) => stil.getPropertyValue(name).trim();
  return {
    a: lies('--chart-a'),
    b: lies('--chart-b'),
    text: lies('--text-2'),
    gitter: lies('--border'),
  };
}, [theme]);
