import { useEffect, useState } from 'react';
import { getAppConfig } from '../services/api';

export interface AddonConfig {
  titel: string;
  untertitel: string;
  /** Öffentliche Adresse aus den Add-on-Optionen – leer, wenn nicht gesetzt. */
  oeffentlicheUrl: string;
}

/** Beschriftung und öffentliche Adresse aus den Add-on-Optionen (`/api/config`). */
export const useAddonConfig = (): AddonConfig => {
  const [titel, setTitel] = useState('Getränkeverwaltung');
  const [untertitel, setUntertitel] = useState('Lagerbestand, Einkauf & Kassenbericht');
  const [oeffentlicheUrl, setOeffentlicheUrl] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getAppConfig(controller.signal)
      .then(config => {
        if (config.titel) setTitel(config.titel);
        setUntertitel(config.untertitel ?? '');
        // Der Server lässt nur http(s) durch – hier noch einmal, weil es als Link landet.
        const url = config.oeffentlicheUrl ?? '';
        setOeffentlicheUrl(/^https?:\/\//i.test(url) ? url : '');
        document.title = config.titel || 'Getränkeverwaltung';
      })
      .catch(() => { /* Beschriftung ist optional – Defaults bleiben stehen. */ });
    return () => controller.abort();
  }, []);

  return { titel, untertitel, oeffentlicheUrl };
};
