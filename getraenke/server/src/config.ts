import fs from 'fs';
import path from 'path';

/**
 * Zentrale Laufzeit-Konfiguration.
 *
 * Im Add-on liest Home Assistant die Optionen aus dem Add-on-Store in
 * /data/options.json; run.sh reicht den Pfad über OPTIONS_FILE herein.
 * Lokal (ohne Home Assistant) greifen die Umgebungsvariablen bzw. die
 * Defaults hier. Die Benutzerliste kommt bewusst aus options.json und nicht
 * über bashio::config – verschachtelte Listen lassen sich in der Shell nicht
 * verlustfrei durchreichen.
 */

interface BenutzerOption {
  name?: unknown;
  passwort?: unknown;
}

interface AddonOptions {
  titel?: unknown;
  untertitel?: unknown;
  anmeldung?: unknown;
  sitzungsdauer_tage?: unknown;
  benutzer?: unknown;
  produkt_lookup?: unknown;
  automatische_sicherung?: unknown;
  sicherungen_behalten?: unknown;
  log_level?: unknown;
  oeffentliche_url?: unknown;
}

function leseOptionen(): AddonOptions {
  const datei = process.env.OPTIONS_FILE;
  if (!datei) return {};
  try {
    const inhalt = JSON.parse(fs.readFileSync(datei, 'utf-8')) as unknown;
    if (inhalt && typeof inhalt === 'object' && !Array.isArray(inhalt)) {
      return inhalt as AddonOptions;
    }
  } catch (err) {
    console.warn(`Add-on-Optionen aus ${datei} nicht lesbar – es gelten die Defaults.`, err);
  }
  return {};
}

const optionen = leseOptionen();

const text = (wert: unknown): string | undefined =>
  typeof wert === 'string' && wert.trim() ? wert.trim() : undefined;

/** Ablageort der Getränkedaten. Im Add-on das persistente Volume /data. */
export const DATA_FILE = process.env.DATA_FILE
  ? path.resolve(process.env.DATA_FILE)
  : path.resolve(__dirname, '..', '..', 'data', 'getraenke.json');

/** Verzeichnis mit dem gebauten Frontend. */
export const PUBLIC_DIR = process.env.PUBLIC_DIR
  ? path.resolve(process.env.PUBLIC_DIR)
  : path.resolve(__dirname, '..', '..', 'app', 'dist');

export const PORT = Number(process.env.PORT) || 8099;

export const APP_TITEL = text(optionen.titel) || process.env.APP_TITEL?.trim() || 'Getränkeverwaltung';
export const APP_UNTERTITEL = text(optionen.untertitel)
  ?? (process.env.APP_UNTERTITEL?.trim() || 'Lagerbestand, Einkauf & Kassenbericht');

/**
 * Bringt die Option `oeffentliche_url` in eine verlässliche Form – oder
 * liefert '', wenn damit nichts anzufangen ist.
 *
 * - ohne Schema wird `https://` angenommen („getraenke.example.de")
 * - nur http und https; alles andere wird mit Warnung verworfen
 * - Benutzername/Passwort in der Adresse fliegen raus – sie landeten sonst
 *   als Link in der Oberfläche
 * - Schrägstriche am Ende des Pfads fallen weg, Query und Fragment bleiben
 *   unangetastet
 *
 * `warne` ist austauschbar, damit sich die Funktion ohne Konsolenrauschen
 * prüfen lässt.
 */
export function normalisiereOeffentlicheUrl(
  roh: unknown,
  warne: (meldung: string) => void = meldung => console.warn(meldung),
): string {
  if (typeof roh !== 'string') return '';
  const wert = roh.trim();
  if (wert === '') return '';

  // bashio liefert für eine nicht gesetzte Option den Text "null".
  if (wert.toLowerCase() === 'null') {
    warne('oeffentliche_url: "null" ist keine Adresse – Option wird ignoriert.');
    return '';
  }

  const mitSchema = /^[a-z][a-z0-9+.-]*:\/\//i.test(wert) ? wert : `https://${wert}`;

  let url: URL;
  try {
    url = new URL(mitSchema);
  } catch {
    warne(`oeffentliche_url: "${wert}" ist keine gültige Adresse – Option wird ignoriert.`);
    return '';
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    warne(`oeffentliche_url: Nur http:// und https:// sind erlaubt, nicht ${url.protocol}// – Option wird ignoriert.`);
    return '';
  }

  if (url.username || url.password) {
    warne('oeffentliche_url: Benutzername/Passwort in der Adresse werden entfernt.');
    url.username = '';
    url.password = '';
  }

  url.pathname = url.pathname.replace(/\/+$/, '');

  const ergebnis = url.toString();
  // Die Wurzel schreibt URL immer als "/" – ohne Query und Fragment ist der
  // Schrägstrich am Ende nur Ballast.
  if (url.pathname === '/' && !url.search && !url.hash && ergebnis.endsWith('/')) {
    return ergebnis.slice(0, -1);
  }
  return ergebnis;
}

/**
 * Adresse, unter der das Add-on von aussen erreichbar ist – etwa über einen
 * Reverse Proxy mit https. Die Oberfläche bietet sie als Link an, damit die
 * Kamera auch dann geht, wenn sie im Ingress-Fenster blockiert ist.
 */
export const OEFFENTLICHE_URL = normalisiereOeffentlicheUrl(
  text(optionen.oeffentliche_url) ?? process.env.APP_PUBLIC_URL,
);

const jaNein = (wert: unknown, standard: boolean): boolean => {
  if (typeof wert === 'boolean') return wert;
  if (typeof wert === 'string') return !['false', '0', 'nein', 'aus'].includes(wert.trim().toLowerCase());
  return standard;
};

/**
 * Barcodes in der öffentlichen Produktdatenbank (Open Food Facts) nachschlagen.
 * Das ist der einzige ausgehende Verbindungsaufbau des Add-ons – wer es rein
 * offline betreiben will, schaltet die Option ab. Der Scan funktioniert dann
 * unverändert weiter, nur ohne Namensvorschlag.
 */
export const PRODUKT_LOOKUP = jaNein(optionen.produkt_lookup ?? process.env.PRODUKT_LOOKUP, true);

/** Einmal am Tag eine Kopie der Daten in /data/sicherungen ablegen. */
export const AUTOMATISCHE_SICHERUNG = jaNein(
  optionen.automatische_sicherung ?? process.env.AUTOMATISCHE_SICHERUNG,
  true,
);

const behaltenRoh = Number(optionen.sicherungen_behalten ?? process.env.SICHERUNGEN_BEHALTEN ?? 14);
/** Wie viele Tagessicherungen aufgehoben werden, bevor die älteste weicht. */
export const SICHERUNGEN_BEHALTEN = Number.isFinite(behaltenRoh)
  ? Math.min(365, Math.max(1, Math.trunc(behaltenRoh)))
  : 14;

export const LOG_LEVEL = (text(optionen.log_level) || process.env.LOG_LEVEL || 'info').toLowerCase();

/** Bei warning/error/fatal wird kein Request-Log geschrieben. */
export const LOG_REQUESTS = !['warning', 'error', 'fatal'].includes(LOG_LEVEL);

// --- Anmeldung ---------------------------------------------------------

export type AnmeldeModus = 'immer' | 'nur_direktzugriff' | 'aus';

export interface Benutzer {
  name: string;
  passwort: string;
}

function leseBenutzer(wert: unknown): Benutzer[] {
  if (!Array.isArray(wert)) return [];
  const benutzer: Benutzer[] = [];
  const gesehen = new Set<string>();

  for (const eintrag of wert as BenutzerOption[]) {
    if (!eintrag || typeof eintrag !== 'object') continue;
    const name = text(eintrag.name);
    const passwort = typeof eintrag.passwort === 'string' ? eintrag.passwort : '';
    if (!name || !passwort) {
      console.warn(`Benutzereintrag ohne Name oder Passwort wird ignoriert: ${JSON.stringify(eintrag.name)}`);
      continue;
    }
    const schluessel = name.toLowerCase();
    if (gesehen.has(schluessel)) {
      console.warn(`Benutzer "${name}" ist doppelt konfiguriert – nur der erste Eintrag zählt.`);
      continue;
    }
    gesehen.add(schluessel);
    benutzer.push({ name, passwort });
  }

  return benutzer;
}

export const BENUTZER: Benutzer[] = leseBenutzer(optionen.benutzer);

const modusRoh = (text(optionen.anmeldung) || process.env.ANMELDUNG || 'immer').toLowerCase();
const modusErlaubt: AnmeldeModus[] = ['immer', 'nur_direktzugriff', 'aus'];

export const ANMELDE_MODUS: AnmeldeModus = modusErlaubt.includes(modusRoh as AnmeldeModus)
  ? (modusRoh as AnmeldeModus)
  : 'immer';

const tageRoh = Number(optionen.sitzungsdauer_tage ?? process.env.SITZUNGSDAUER_TAGE ?? 30);
const tage = Number.isFinite(tageRoh) ? Math.min(365, Math.max(1, Math.trunc(tageRoh))) : 30;

/** Wie lange eine Anmeldung gültig bleibt, bevor neu angemeldet werden muss. */
export const SITZUNGSDAUER_MS = tage * 24 * 60 * 60 * 1000;

/**
 * Ist die Anmeldung eingeschaltet, aber kein Benutzer hinterlegt, wäre die App
 * für niemanden mehr erreichbar. Statt das Add-on unbenutzbar zu machen läuft
 * es offen weiter – die Warnung steht im Log und als Banner in der Oberfläche.
 */
export const ANMELDUNG_UNKONFIGURIERT = ANMELDE_MODUS !== 'aus' && BENUTZER.length === 0;

/** Das mitgelieferte Beispielpasswort taugt nicht für den Betrieb. */
const STANDARD_PASSWORT = 'bitte-aendern';
const MIT_STANDARDPASSWORT = BENUTZER.filter(b => b.passwort === STANDARD_PASSWORT).map(b => b.name);

export const ANMELDUNG_WARNUNG = ANMELDUNG_UNKONFIGURIERT
  ? 'Anmeldung ist eingeschaltet, aber in den Add-on-Optionen ist kein Benutzer hinterlegt. Das Add-on läuft ungeschützt.'
  : MIT_STANDARDPASSWORT.length > 0
    ? `Noch mit dem Standardpasswort eingerichtet: ${MIT_STANDARDPASSWORT.join(', ')}. Bitte in den Add-on-Optionen ändern.`
    : null;
