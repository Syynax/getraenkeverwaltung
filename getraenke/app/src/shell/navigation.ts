import { useCallback, useEffect, useState } from 'react';

export type View = 'bestand' | 'einkauf' | 'scan' | 'events' | 'auswertung' | 'sorten' | 'mehr';

export interface Tab {
  id: View;
  label: string;
  icon: string;
  /** Auf dem Handy nicht in der Leiste – dort liegt es unter „Mehr". */
  nurDesktop?: boolean;
}

/** Handy unten: Bestand · Einkauf · Scannen · Events · Mehr. Desktop oben: alle sieben. */
export const TABS: Tab[] = [
  { id: 'bestand', label: 'Bestand', icon: 'fa-warehouse' },
  { id: 'einkauf', label: 'Einkauf', icon: 'fa-cart-shopping' },
  { id: 'scan', label: 'Scannen', icon: 'fa-barcode' },
  { id: 'events', label: 'Events', icon: 'fa-calendar-days' },
  { id: 'auswertung', label: 'Auswertung', icon: 'fa-chart-bar', nurDesktop: true },
  { id: 'sorten', label: 'Sorten', icon: 'fa-list', nurDesktop: true },
  { id: 'mehr', label: 'Mehr', icon: 'fa-ellipsis' },
];

/** Ansichten, die auf dem Handy über „Mehr" erreicht werden. */
export const UNTER_MEHR: readonly View[] = ['auswertung', 'sorten'];

const ANSICHTEN = new Set<string>(TABS.map(t => t.id));

const ausHash = (): View => {
  const name = window.location.hash.replace(/^#/, '');
  return ANSICHTEN.has(name) ? (name as View) : 'bestand';
};

/**
 * Aktuelle Ansicht, im Hash gespiegelt – ein Reload landet wieder dort.
 * `replaceState` statt neuer Verlaufseinträge: Der Zurück-Knopf soll das
 * Add-on verlassen und nicht durch die Tabs blättern.
 */
export const useView = (): [View, (view: View) => void] => {
  const [view, setViewState] = useState<View>(ausHash);

  useEffect(() => {
    const wechsel = () => setViewState(ausHash());
    window.addEventListener('hashchange', wechsel);
    return () => window.removeEventListener('hashchange', wechsel);
  }, []);

  const setView = useCallback((neu: View) => {
    setViewState(neu);
    try {
      const { pathname, search } = window.location;
      window.history.replaceState(null, '', neu === 'bestand' ? `${pathname}${search}` : `#${neu}`);
    } catch {
      /* in manchen eingebetteten Ansichten gesperrt – dann eben ohne Hash */
    }
    window.scrollTo(0, 0);
  }, []);

  return [view, setView];
};
