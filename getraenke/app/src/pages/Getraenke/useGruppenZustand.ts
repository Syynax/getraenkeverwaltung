import { useCallback, useEffect, useState } from 'react';

/**
 * Welche Oberkategorie-Gruppen zugeklappt sind – gemeinsam für Bestand,
 * Einkauf und Inventur. Standard: alle offen. Gemerkt wird im localStorage;
 * klappt das nicht, gilt der Zustand eben nur bis zum Neuladen.
 */

const SPEICHER_SCHLUESSEL = 'getraenke.gruppenZu';

/** Fester Schlüssel für die Sorten ohne Oberkategorie. */
export const EINZELNE_SORTEN = 'einzeln';

export const gruppenSchluessel = (oberkategorieId: number | null): string =>
  oberkategorieId === null ? EINZELNE_SORTEN : `g${oberkategorieId}`;

const laden = (): Set<string> => {
  try {
    const roh = localStorage.getItem(SPEICHER_SCHLUESSEL);
    const wert = roh ? JSON.parse(roh) as unknown : [];
    return new Set(Array.isArray(wert) ? wert.filter((s): s is string => typeof s === 'string') : []);
  } catch {
    return new Set();
  }
};

export interface GruppenZustand {
  istZu: (schluessel: string) => boolean;
  umschalten: (schluessel: string) => void;
}

export const useGruppenZustand = (): GruppenZustand => {
  const [zu, setZu] = useState<Set<string>>(laden);

  useEffect(() => {
    try {
      if (zu.size === 0) localStorage.removeItem(SPEICHER_SCHLUESSEL);
      else localStorage.setItem(SPEICHER_SCHLUESSEL, JSON.stringify([...zu]));
    } catch {
      /* privater Modus o.ä. */
    }
  }, [zu]);

  const istZu = useCallback((schluessel: string) => zu.has(schluessel), [zu]);

  const umschalten = useCallback((schluessel: string) => {
    setZu(prev => {
      const neu = new Set(prev);
      if (neu.has(schluessel)) neu.delete(schluessel);
      else neu.add(schluessel);
      return neu;
    });
  }, []);

  return { istZu, umschalten };
};
