import type { GetraenkeData } from '../types/getraenke';
import { loadJsonFile, DatenDefektError } from './fileStore';

/**
 * Laden der Getränkedatei mit Formprüfung.
 *
 * `loadJsonFile` erkennt nur kaputtes JSON. Gültiges JSON in der falschen Form –
 * eine Liste statt eines Objekts, `"sorten": "x"`, eine Datei mit nur `null` –
 * wurde bisher still als leerer Bestand gelesen. Die nächste Buchung hätte dann
 * genau diesen leeren Stand über die Datei geschrieben. Deshalb gilt so eine
 * Datei als Defekt, genau wie unlesbares JSON.
 *
 * Fehlende Listen bleiben erlaubt: Datenbestände von vor 1.6.0 kennen etwa
 * noch keine `oberkategorien`.
 */

export const SAMMLUNGEN = ['sorten', 'bestand', 'buchungen', 'events', 'oberkategorien'] as const;
export type Sammlung = (typeof SAMMLUNGEN)[number];

/** Markiert „Datei existiert nicht" – `null` ist ein möglicher (defekter) Inhalt. */
const FEHLT = Symbol('fehlt');

export const istObjekt = (wert: unknown): wert is Record<string, unknown> =>
  typeof wert === 'object' && wert !== null && !Array.isArray(wert);

/**
 * Prüft die äussere Form: ein Objekt, dessen bekannte Listen – sofern
 * vorhanden – auch Listen sind. Wirft `DatenDefektError`.
 */
export function pruefeDatenform(datei: string, daten: unknown): Partial<GetraenkeData> {
  if (!istObjekt(daten)) {
    const art = daten === null ? 'null' : Array.isArray(daten) ? 'eine Liste' : typeof daten;
    throw new DatenDefektError(datei, new Error(`Erwartet wird ein JSON-Objekt, die Datei enthält ${art}`));
  }
  for (const sammlung of SAMMLUNGEN) {
    if (sammlung in daten && !Array.isArray(daten[sammlung])) {
      throw new DatenDefektError(datei, new Error(`"${sammlung}" ist keine Liste`));
    }
  }
  return daten as Partial<GetraenkeData>;
}

/**
 * Datenbestand so, wie er in der Datei steht – geprüft, aber nicht ergänzt.
 * `null`, wenn die Datei (noch) nicht existiert.
 */
export async function ladeDatenbestand(datei: string): Promise<Partial<GetraenkeData> | null> {
  const roh = await loadJsonFile<unknown>(datei, FEHLT);
  if (roh === FEHLT) return null;
  return pruefeDatenform(datei, roh);
}

/** Datenbestand mit allen Listen – fehlende sind leer. Erster Start: alles leer. */
export async function ladeDaten(datei: string): Promise<GetraenkeData> {
  const daten = (await ladeDatenbestand(datei)) ?? {};
  return {
    sorten: daten.sorten ?? [],
    bestand: daten.bestand ?? [],
    buchungen: daten.buchungen ?? [],
    events: daten.events ?? [],
    // Datenbestände von vor 1.6.0 kennen noch keine Oberkategorien.
    oberkategorien: daten.oberkategorien ?? [],
  };
}
