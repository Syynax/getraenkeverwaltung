import type {
  Sorte,
  SorteFormData,
  EventStatus,
  EventPositionTyp,
  BestandMitSorte,
  Oberkategorie,
} from '../../types/getraenke';
import { gruppenSchluessel } from './useGruppenZustand';

/**
 * Konstanten und reine Hilfsfunktionen der Getränkeseite.
 *
 * Alles hier ist frei von React und ohne Zustand – damit lässt es sich aus
 * jedem Tab und jedem Dialog benutzen, ohne dass eine Komponente von der
 * anderen abhängt.
 */

// --- Sorten ---

/**
 * Deckel für gleichzeitig offene unbekannte Codes. Darüber wird nichts mehr
 * angenommen – lieber eine ehrliche Meldung als eine Liste, die niemand mehr
 * abarbeitet, oder ein stilles Verwerfen älterer Einträge.
 */
export const MAX_OFFENE_CODES = 20;

/** Übliche Gebindegrössen – deckt das meiste ab, daneben bleibt das freie Feld. */
export const GEBINDE: { wert: number; label: string }[] = [
  { wert: 20, label: '20er' },
  { wert: 24, label: '24er' },
  { wert: 12, label: '12er' },
  { wert: 11, label: '11er' },
  { wert: 6, label: '6er' },
];

/**
 * Vorgaben des Servers, gespiegelt für die Platzhalter im Formular.
 * Leer gelassene Felder werden dort eingesetzt.
 */
export const SORTE_VORGABEN = { warnschwelle: 2, sollBestand: 4 } as const;

export const leereSorte = (): SorteFormData => ({
  name: '',
  kategorie: 'alkoholfrei',
  oberkategorieId: null,
  flaschenProKasten: 20,
  warnschwelle: '',
  einkaufspreis: '',
  verkaufspreis: '',
  sollBestand: '',
  barcodes: [],
});

/** Formularstand einer bestehenden Sorte – unverändert, auch ein Soll von 0. */
export const sorteToFormData = (s: Sorte): SorteFormData => ({
  name: s.name,
  kategorie: s.kategorie,
  oberkategorieId: s.oberkategorieId ?? null,
  flaschenProKasten: s.flaschenProKasten,
  warnschwelle: s.warnschwelle,
  einkaufspreis: s.einkaufspreis,
  verkaufspreis: s.verkaufspreis,
  sollBestand: s.sollBestand,
  barcodes: s.barcodes ?? [],
});

/** Leeres Feld bleibt leer, statt zu 0 zu werden – sonst kann man nichts offenlassen. */
/** Name für Auswahllisten – ausgeblendete Sorten bleiben wählbar, aber erkennbar. */
export const sortenLabel = (s: Sorte): string => (s.ausgeblendet ? `${s.name} (ausgeblendet)` : s.name);

export const zahlOderLeer = (roh: string, komma = false): number | '' => {
  if (roh.trim() === '') return '';
  const zahl = komma ? parseFloat(roh) : parseInt(roh, 10);
  return Number.isFinite(zahl) ? Math.max(0, zahl) : '';
};

/**
 * Open Food Facts liefert die Menge als Freitext („0,5 l", „20 x 0.5 l"). Steht
 * dort eine Stückzahl, ist das die Gebindegrösse – sonst bleibt es beim Default.
 */
export const gebindeAusMenge = (menge: string | null | undefined): number | null => {
  if (!menge) return null;
  const treffer = menge.match(/(\d{1,3})\s*[x×]/i);
  if (!treffer) return null;
  const zahl = parseInt(treffer[1], 10);
  return zahl >= 1 && zahl <= 100 ? zahl : null;
};

// --- Einkaufsentwurf ---

export type EinkaufDraft = Record<number, { menge: number; preis: number }>;

/**
 * Einkaufsentwurf über einen Reload retten. sessionStorage statt localStorage:
 * Ein Einkauf gehört zu dieser Sitzung – ein Tab, der Wochen später aufgeht,
 * soll nicht mit einer alten Bestellung starten.
 */
const EINKAUF_SCHLUESSEL = 'getraenke.einkaufDraft';

export const ladeEinkaufDraft = (): EinkaufDraft => {
  try {
    const roh = sessionStorage.getItem(EINKAUF_SCHLUESSEL);
    if (!roh) return {};
    const wert = JSON.parse(roh) as unknown;
    if (!wert || typeof wert !== 'object' || Array.isArray(wert)) return {};

    const sauber: EinkaufDraft = {};
    for (const [id, zeile] of Object.entries(wert as Record<string, unknown>)) {
      const sorteId = Number(id);
      const z = zeile as { menge?: unknown; preis?: unknown };
      if (!Number.isFinite(sorteId) || typeof z?.menge !== 'number' || typeof z?.preis !== 'number') continue;
      sauber[sorteId] = { menge: Math.max(0, z.menge), preis: Math.max(0, z.preis) };
    }
    return sauber;
  } catch {
    return {};
  }
};

export const merkeEinkaufDraft = (draft: EinkaufDraft): void => {
  try {
    if (Object.keys(draft).length === 0) sessionStorage.removeItem(EINKAUF_SCHLUESSEL);
    else sessionStorage.setItem(EINKAUF_SCHLUESSEL, JSON.stringify(draft));
  } catch {
    /* privater Modus o.ä. – dann gilt der Entwurf nur, solange die Seite offen ist */
  }
};

// --- Events ---

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  geplant: 'Geplant',
  'in-bearbeitung': 'In Bearbeitung',
  eingekauft: 'Eingekauft',
  erledigt: 'Erledigt',
  abgesagt: 'Abgesagt',
};

export const EVENT_POSITION_LABELS: Record<EventPositionTyp, string> = {
  sorte: 'Getränkesorte',
  frei: 'Freier Artikel',
};

// --- Gruppierung nach Oberkategorie ---

/** Eine Oberkategorie (oder „Einzelne Sorten") mit ihren Zeilen und Summen. */
export interface SortenGruppe {
  /** Stabiler Schlüssel – auch für den Klappzustand. */
  schluessel: string;
  /** null = Sorten ohne Oberkategorie. */
  id: number | null;
  name: string | null;
  eintraege: BestandMitSorte[];
  /** Kästen über alle übergebenen Zeilen der Gruppe. */
  kaesten: number;
  warnschwelle: number;
  unterWarnschwelle: boolean;
}

/**
 * Bestand nach Oberkategorie geblockt, alphabetisch, eigenständige Sorten
 * zuletzt. Bestand, Einkauf und Inventur teilen sich diese eine Regel.
 *
 * Die Gruppenwarnung wird hier lokal nachgerechnet – nach derselben Regel wie
 * `gruppeUnterWarnschwelle` im Server –, damit sie nach ±1 sofort stimmt und
 * nicht erst nach dem nächsten Nachladen.
 */
export const gruppiereNachOberkategorie = (
  eintraege: BestandMitSorte[],
  oberkategorien: Pick<Oberkategorie, 'id' | 'warnschwelle'>[],
): SortenGruppe[] => {
  const schwelleJeGruppe = new Map(oberkategorien.map(g => [g.id, g.warnschwelle]));
  const gesammelt = new Map<number | null, { name: string | null; eintraege: BestandMitSorte[] }>();

  for (const b of eintraege) {
    const vorhanden = gesammelt.get(b.oberkategorieId);
    if (vorhanden) vorhanden.eintraege.push(b);
    else gesammelt.set(b.oberkategorieId, { name: b.oberkategorieName, eintraege: [b] });
  }

  return [...gesammelt.entries()]
    .sort(([, a], [, b]) => {
      if (a.name === null) return 1;
      if (b.name === null) return -1;
      return a.name.localeCompare(b.name, 'de');
    })
    .map(([id, gruppe]) => {
      const kaesten = gruppe.eintraege.reduce((s, b) => s + b.lager / (b.sorte.flaschenProKasten || 1), 0);
      const warnschwelle = id !== null ? schwelleJeGruppe.get(id) ?? 0 : 0;
      return {
        schluessel: gruppenSchluessel(id),
        id,
        name: gruppe.name,
        eintraege: gruppe.eintraege,
        kaesten,
        warnschwelle,
        unterWarnschwelle: warnschwelle > 0 && kaesten < warnschwelle,
      };
    });
};

/** Kopfzeilen gibt es nur, wenn überhaupt eine Oberkategorie im Spiel ist. */
export const mitKopfzeilen = (gruppen: SortenGruppe[]): boolean => gruppen.some(g => g.id !== null);

// --- Anzeige ---

export { formatDecimal, parseDecimal } from '../../components/ui/zahlen';

/** Ganze Kästen und übrige Flaschen aus dem Flaschenbestand. */
export const kaestenUndRest = (flaschen: number, fpk: number): { kaesten: number; rest: number } => {
  if (fpk <= 0) return { kaesten: 0, rest: flaschen };
  return { kaesten: Math.floor(flaschen / fpk), rest: flaschen % fpk };
};

/** Kästen mit einer Nachkommastelle: „12,5". */
export const formatKaesten = (kaesten: number): string =>
  kaesten.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const formatEuro = (betrag: number): string =>
  betrag.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });

/** Heutiges Datum als yyyy-mm-dd in der Ortszeit – toISOString() wäre UTC. */
export const todayIsoLocal = (): string => {
  const jetzt = new Date();
  const zwei = (n: number) => String(n).padStart(2, '0');
  return `${jetzt.getFullYear()}-${zwei(jetzt.getMonth() + 1)}-${zwei(jetzt.getDate())}`;
};

/** Kurz für Tabellen: „08.08.26 14:05". */
export const formatDatumKurz = (datum: string): string =>
  new Date(datum).toLocaleString('de-DE', {
    day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit',
  });

/** Einheitliche, klare Bestandsanzeige: „6 Kästen + 9 Fl" statt mehrdeutigem „6,9K". */
export const formatBestand = (flaschen: number, fpk: number): string => {
  if (fpk <= 0) return `${flaschen} Fl`;
  const kaesten = Math.floor(flaschen / fpk);
  const rest = flaschen % fpk;
  const kastenLabel = kaesten === 1 ? 'Kasten' : 'Kästen';
  if (kaesten > 0 && rest > 0) return `${kaesten} ${kastenLabel} + ${rest} Fl`;
  if (kaesten > 0) return `${kaesten} ${kastenLabel}`;
  return `${rest} Fl`;
};

/**
 * Ein reines Tagesdatum („2026-08-08") wird bewusst von Hand zerlegt statt
 * durch `new Date()` geschickt: Das würde es als UTC-Mitternacht lesen und in
 * westlichen Zeitzonen einen Tag zurückspringen.
 */
export const formatEventDatum = (datum: string): string => {
  const datePart = datum.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
    const [year, month, day] = datePart.split('-');
    return `${day}.${month}.${year}`;
  }

  return new Date(datum).toLocaleDateString('de-DE', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  });
};

export const formatMonat = (monat: string): string => {
  const [year, month] = monat.split('-');
  const monate = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  return `${monate[parseInt(month) - 1]} ${year}`;
};

export const buchungTypLabel = (typ: string): string => {
  switch (typ) {
    case 'eingang': return 'Eingang';
    case 'ausgang': return 'Ausgang';
    case 'schwund': return 'Schwund';
    case 'inventur': return 'Inventur';
    case 'auffuellung': return 'Auffüllung';
    default: return typ;
  }
};

/** Inventur und die alten Auffüllungen führen Flaschen, alles andere Kästen. */
export const mengeText = (b: { typ: string; menge: number }): string => {
  if (b.typ === 'inventur') return `${b.menge > 0 ? '+' : ''}${b.menge} Fl.`;
  return `${b.menge} ${b.typ === 'auffuellung' ? 'Fl.' : 'Kästen'}`;
};

/** Für die Druckansichten: alles entschärfen, was aus Namen und Notizen kommt. */
export const escapePrintHtml = (value: string): string => value
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');
