import type { GetraenkeData } from '../types/getraenke';
import {
  KATEGORIEN,
  BUCHUNGS_TYPEN,
  BUCHUNGS_STANDORTE,
  EVENT_STATI,
  EVENT_POSITION_TYPEN,
} from '../constants/getraenke';
import { SAMMLUNGEN, istObjekt, type Sammlung } from './datenbestand';
import { entferneAutomatFelder, type AltDaten } from './migration';

/**
 * Prüfung einer Import-Datei, bevor irgendetwas geschrieben wird.
 *
 * Der Import ersetzt den kompletten Datenbestand. Was hier durchrutscht, steht
 * danach in der Datei – und ein einziger Eintrag ohne `datum` liess bisher
 * Statistik und Kassenbericht bei jedem Aufruf scheitern, bis jemand die Datei
 * von Hand repariert. Deshalb wird jeder Eintrag jeder Liste geprüft, und die
 * Meldung nennt Liste, Position und Feld.
 *
 * Geprüft wird, worauf sich Server und Oberfläche verlassen (Typen in
 * `types/getraenke.ts`, Zugriffe in `domain/berechnung.ts` und den Routen).
 * Unbekannte Zusatzfelder bleiben unangetastet; Altfelder aus der
 * Automaten-Zeit räumt anschliessend `entferneAutomatFelder` weg.
 */

/** Wird mit einer Meldung für die Oberfläche geworfen – Antwort 400. */
export class ImportFehler extends Error {
  constructor(meldung: string) {
    super(`Ungültige Datei: ${meldung}`);
    this.name = 'ImportFehler';
  }
}

/** Liefert `null`, wenn der Wert passt, sonst den Grund („muss … sein"). */
type Pruefer = (wert: unknown) => string | null;

interface Feld {
  pflicht: boolean;
  pruefe: Pruefer;
}

const ganzzahlAb1: Pruefer = wert =>
  (Number.isSafeInteger(wert) && (wert as number) >= 1 ? null : 'muss eine ganze Zahl ab 1 sein');

const ganzzahlAb1OderNull: Pruefer = wert =>
  (wert === null ? null : ganzzahlAb1(wert) && 'muss eine ganze Zahl ab 1 oder null sein');

const zahl: Pruefer = wert =>
  (typeof wert === 'number' && Number.isFinite(wert) ? null : 'muss eine Zahl sein');

const zahlAb0OderNull: Pruefer = wert =>
  (wert === null || (typeof wert === 'number' && Number.isFinite(wert) && wert >= 0)
    ? null
    : 'muss eine Zahl ab 0 sein');

const zahlUeber0: Pruefer = wert =>
  (typeof wert === 'number' && Number.isFinite(wert) && wert > 0 ? null : 'muss eine Zahl grösser 0 sein');

const name: Pruefer = wert =>
  (typeof wert === 'string' && wert.trim() !== '' ? null : 'muss ein nicht leerer Text sein');

const text: Pruefer = wert => (typeof wert === 'string' ? null : 'muss ein Text sein');

const textOderNull: Pruefer = wert => (wert === null || typeof wert === 'string' ? null : 'muss ein Text oder null sein');

const jaNein: Pruefer = wert => (typeof wert === 'boolean' ? null : 'muss true oder false sein');

const textListe: Pruefer = wert =>
  (Array.isArray(wert) && wert.every(v => typeof v === 'string') ? null : 'muss eine Liste aus Texten sein');

const eineVon = (erlaubt: readonly string[]): Pruefer => wert =>
  (typeof wert === 'string' && erlaubt.includes(wert) ? null : `muss einer dieser Werte sein: ${erlaubt.join(', ')}`);

/**
 * Datum als Text, der mit JJJJ-MM-TT beginnt und sich lesen lässt. Der Anfang
 * zählt: Statistik und Kassenbericht schneiden Jahr und Monat aus dem Text,
 * ein „5. März 2024" ergäbe dort Unsinn.
 */
const datum: Pruefer = wert =>
  (typeof wert === 'string' && /^\d{4}-\d{2}-\d{2}/.test(wert) && !Number.isNaN(Date.parse(wert))
    ? null
    : 'ist kein gültiges Datum (erwartet z. B. 2024-05-01 oder 2024-05-01T12:00:00Z)');

const pflicht = (pruefe: Pruefer): Feld => ({ pflicht: true, pruefe });
const optional = (pruefe: Pruefer): Feld => ({ pflicht: false, pruefe });

const SORTE: Record<string, Feld> = {
  id: pflicht(ganzzahlAb1),
  name: pflicht(name),
  kategorie: pflicht(eineVon(KATEGORIEN)),
  flaschenProKasten: pflicht(zahlUeber0),
  aktiv: pflicht(jaNein),
  // Fehlen diese, rechnet die Domäne mit ihren Vorgaben (SORTE_VORGABEN).
  warnschwelle: optional(zahlAb0OderNull),
  sollBestand: optional(zahlAb0OderNull),
  einkaufspreis: optional(zahlAb0OderNull),
  verkaufspreis: optional(zahlAb0OderNull),
  oberkategorieId: optional(ganzzahlAb1OderNull),
  barcodes: optional(textListe),
  ausgeblendet: optional(jaNein),
  createdAt: optional(text),
  updatedAt: optional(text),
};

const BESTAND: Record<string, Feld> = {
  sorteId: pflicht(ganzzahlAb1),
  lager: pflicht(zahl),
  // Aus der Automaten-Zeit; wandert beim Import ins Lager.
  automat: optional(zahl),
};

const BUCHUNG: Record<string, Feld> = {
  id: pflicht(ganzzahlAb1),
  sorteId: pflicht(ganzzahlAb1),
  datum: pflicht(datum),
  typ: pflicht(eineVon(BUCHUNGS_TYPEN)),
  // Bei der Inventur steht hier die Differenz in Flaschen – auch negativ.
  menge: pflicht(zahl),
  standort: pflicht(eineVon(BUCHUNGS_STANDORTE)),
  notiz: optional(textOderNull),
  einkaufspreis: optional(zahlAb0OderNull),
  verkaufspreis: optional(zahlAb0OderNull),
  benutzer: optional(text),
  storniert: optional(jaNein),
  storniertAm: optional(text),
  storniertVon: optional(text),
};

const EVENT: Record<string, Feld> = {
  id: pflicht(ganzzahlAb1),
  name: pflicht(name),
  datum: pflicht(datum),
  status: pflicht(eineVon(EVENT_STATI)),
  notiz: optional(textOderNull),
  createdAt: optional(text),
  updatedAt: optional(text),
};

const EVENT_POSITION: Record<string, Feld> = {
  id: pflicht(ganzzahlAb1),
  typ: pflicht(eineVon(EVENT_POSITION_TYPEN)),
  sorteId: optional(ganzzahlAb1OderNull),
  artikelName: pflicht(text),
  menge: pflicht(zahl),
  einheit: pflicht(text),
};

const OBERKATEGORIE: Record<string, Feld> = {
  id: pflicht(ganzzahlAb1),
  name: pflicht(name),
  sollBestand: pflicht(zahl),
  warnschwelle: pflicht(zahl),
  aktiv: pflicht(jaNein),
  createdAt: optional(text),
  updatedAt: optional(text),
};

function pruefeEintrag(eintrag: unknown, pfad: string, felder: Record<string, Feld>): Record<string, unknown> {
  if (!istObjekt(eintrag)) {
    throw new ImportFehler(`${pfad} ist kein Objekt`);
  }
  for (const [feld, regel] of Object.entries(felder)) {
    const wert = eintrag[feld];
    if (wert === undefined) {
      if (regel.pflicht) throw new ImportFehler(`${pfad}.${feld} fehlt`);
      continue;
    }
    const grund = regel.pruefe(wert);
    if (grund) throw new ImportFehler(`${pfad}.${feld} ${grund}`);
  }
  return eintrag;
}

const PRUEFUNG: Record<Sammlung, (eintrag: unknown, pfad: string) => void> = {
  sorten: (e, pfad) => { pruefeEintrag(e, pfad, SORTE); },
  bestand: (e, pfad) => { pruefeEintrag(e, pfad, BESTAND); },
  buchungen: (e, pfad) => { pruefeEintrag(e, pfad, BUCHUNG); },
  oberkategorien: (e, pfad) => { pruefeEintrag(e, pfad, OBERKATEGORIE); },
  events: (e, pfad) => {
    const event = pruefeEintrag(e, pfad, EVENT);
    if (!Array.isArray(event.items)) {
      throw new ImportFehler(event.items === undefined ? `${pfad}.items fehlt` : `${pfad}.items muss eine Liste sein`);
    }
    event.items.forEach((position, i) => {
      const p = pruefeEintrag(position, `${pfad}.items[${i}]`, EVENT_POSITION);
      if (p.typ === 'sorte' && p.sorteId == null) {
        throw new ImportFehler(`${pfad}.items[${i}].sorteId fehlt`);
      }
    });
  },
};

/**
 * Prüft eine Import-Datei vollständig und liefert den bereinigten Bestand.
 * Wirft `ImportFehler` beim ersten Problem; geschrieben wurde dann noch nichts.
 */
export function pruefeImport(payload: unknown): GetraenkeData {
  if (!istObjekt(payload)) {
    throw new ImportFehler('Es wird ein JSON-Objekt erwartet.');
  }

  for (const sammlung of SAMMLUNGEN) {
    const wert = payload[sammlung];
    if (wert !== undefined && !Array.isArray(wert)) {
      throw new ImportFehler(`"${sammlung}" muss eine Liste sein.`);
    }
  }

  if (SAMMLUNGEN.every(sammlung => payload[sammlung] === undefined)) {
    throw new ImportFehler('keine Getränkedaten gefunden.');
  }

  for (const sammlung of SAMMLUNGEN) {
    const liste = (payload[sammlung] ?? []) as unknown[];
    liste.forEach((eintrag, i) => PRUEFUNG[sammlung](eintrag, `${sammlung}[${i}]`));
  }

  // Eine Sicherung aus der Automaten-Zeit brächte die alten Felder zurück –
  // deshalb beim Import dieselbe Umstellung wie beim Update. Die Umwege über
  // `unknown` sind hier ehrlich: Geprüft ist nur, was die App braucht.
  const roh: AltDaten = {
    sorten: (payload.sorten ?? []) as AltDaten['sorten'],
    bestand: (payload.bestand ?? []) as AltDaten['bestand'],
    buchungen: payload.buchungen ?? [],
    events: payload.events ?? [],
    // Sicherungen von vor 1.6.0 haben noch keine Oberkategorien.
    oberkategorien: payload.oberkategorien ?? [],
  };
  return entferneAutomatFelder(roh) as unknown as GetraenkeData;
}
