import { useState, useEffect, useCallback, useRef } from 'react';
import type {
  Sorte, Bestand, BestandMitSorte, Buchung, BuchungMitName, SorteFormData, BuchungFormData,
  BesonderesEvent, BesonderesEventFormData, Einkaufsliste, VerbrauchsStatistik, Kassenbericht,
  InventurZeile, InventurErgebnis, OberkategorieMitBestand, OberkategorieFormData,
} from '../types/getraenke';
import {
  getSorten,
  createSorte as apiCreateSorte,
  updateSorte as apiUpdateSorte,
  deleteSorte as apiDeleteSorte,
  setSorteAusgeblendet as apiSetSorteAusgeblendet,
  getBestand,
  setBestand as apiSetBestand,
  createBuchung as apiCreateBuchung,
  getBuchungen,
  getEinkaufsliste,
  getEvents,
  createEvent as apiCreateEvent,
  updateEvent as apiUpdateEvent,
  deleteEvent as apiDeleteEvent,
  getVerbrauchsstatistik,
  getKassenbericht,
  storniereBuchung,
  bucheInventur,
  getOberkategorien,
  createOberkategorie as apiCreateOberkategorie,
  updateOberkategorie as apiUpdateOberkategorie,
  deleteOberkategorie as apiDeleteOberkategorie,
} from '../services/api';

/**
 * Die Datenquelle der Getränkeseite – gezielt statt alles.
 *
 * Eine Buchung patcht den Bestand aus der Antwort, stellt die Buchung vorn in
 * den Verlauf und lädt nur Einkaufsliste und Gruppen nach – entprellt, damit
 * fünf schnelle Klicks nicht fünfmal nachladen. Statistik und Kassenbericht
 * lesen das ganze Archiv; sie werden nur als veraltet markiert und erst
 * geladen, wenn die Auswertung tatsächlich offen ist.
 */
const TEILE = ['sorten', 'bestand', 'buchungen', 'einkauf', 'events', 'gruppen', 'statistik', 'kasse'] as const;
export type Teil = (typeof TEILE)[number];

/** Beim Start – ohne Statistik und Kasse. */
const START: readonly Teil[] = ['sorten', 'bestand', 'buchungen', 'einkauf', 'events', 'gruppen'];
/** Stammdaten verschieben Bedarf und Gruppen. */
const NACH_STAMMDATEN: readonly Teil[] = ['sorten', 'bestand', 'einkauf', 'gruppen'];
/** Was eine Buchung neben dem gepatchten Bestand noch verändert. */
const NACH_BUCHUNG: readonly Teil[] = ['einkauf', 'gruppen'];

const BUCHUNGEN_LIMIT = 50;
const ENTPRELLUNG_MS = 400;

const istAbbruch = (err: unknown): boolean =>
  err instanceof Error && (err.name === 'CanceledError' || err.name === 'AbortError');

const fehlerText = (err: unknown, rueckfall: string): string =>
  err instanceof Error && err.message ? err.message : rueckfall;

export interface EinkaufBuchung {
  sorteId: number;
  menge: number;
  einkaufspreis?: number;
}

export const useGetraenke = () => {
  const [sorten, setSorten] = useState<Sorte[]>([]);
  const [bestand, setBestandState] = useState<BestandMitSorte[]>([]);
  const [buchungen, setBuchungen] = useState<BuchungMitName[]>([]);
  const [einkaufsliste, setEinkaufsliste] = useState<Einkaufsliste>({ sorten: [], gruppen: [] });
  const [oberkategorien, setOberkategorien] = useState<OberkategorieMitBestand[]>([]);
  const [events, setEvents] = useState<BesonderesEvent[]>([]);
  const [statistik, setStatistik] = useState<VerbrauchsStatistik | null>(null);
  const [kassenbericht, setKassenbericht] = useState<Kassenbericht | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Statistik/Kasse passen nicht mehr zu den Buchungen – beim nächsten Blick neu laden. */
  const [auswertungStale, setAuswertungStale] = useState(true);
  const [auswertungLaedt, setAuswertungLaedt] = useState(false);
  const [auswertungFehler, setAuswertungFehler] = useState<string | null>(null);

  // Sortennamen für frisch gebuchte Zeilen – ohne die Callbacks neu zu bauen.
  const sortenRef = useRef(sorten);
  useEffect(() => { sortenRef.current = sorten; }, [sorten]);

  // Je Teil eine laufende Anfrage und ein Zähler: Eine überholte Antwort
  // darf eine neuere nicht überschreiben.
  const generation = useRef<Record<string, number>>({});
  const laufend = useRef<Record<string, AbortController | undefined>>({});

  const ladeTeil = useCallback(async (teil: Teil): Promise<void> => {
    laufend.current[teil]?.abort();
    const controller = new AbortController();
    laufend.current[teil] = controller;
    const gen = (generation.current[teil] ?? 0) + 1;
    generation.current[teil] = gen;
    const aktuell = () => generation.current[teil] === gen;
    const { signal } = controller;

    switch (teil) {
      case 'sorten': { const d = await getSorten(signal); if (aktuell()) setSorten(d); break; }
      case 'bestand': { const d = await getBestand(signal); if (aktuell()) setBestandState(d); break; }
      case 'buchungen': { const d = await getBuchungen(undefined, BUCHUNGEN_LIMIT, signal); if (aktuell()) setBuchungen(d); break; }
      case 'einkauf': { const d = await getEinkaufsliste(signal); if (aktuell()) setEinkaufsliste(d); break; }
      case 'events': { const d = await getEvents(signal); if (aktuell()) setEvents(d); break; }
      case 'gruppen': { const d = await getOberkategorien(signal); if (aktuell()) setOberkategorien(d); break; }
      case 'statistik': { const d = await getVerbrauchsstatistik(signal); if (aktuell()) setStatistik(d); break; }
      case 'kasse': { const d = await getKassenbericht(signal); if (aktuell()) setKassenbericht(d); break; }
    }
  }, []);

  /**
   * Im Hintergrund nachladen. Wirft nie – ein gescheitertes Nachladen lässt
   * die angezeigten Daten stehen. Gibt zurück, ob alles frisch angekommen ist.
   */
  const refresh = useCallback(async (teile: readonly Teil[]): Promise<boolean> => {
    const ergebnisse = await Promise.allSettled(teile.map(ladeTeil));
    return ergebnisse.every(e => e.status === 'fulfilled' || istAbbruch(e.reason));
  }, [ladeTeil]);

  const nachladenTimer = useRef<number | undefined>(undefined);
  const planeNachladen = useCallback(() => {
    window.clearTimeout(nachladenTimer.current);
    nachladenTimer.current = window.setTimeout(() => { void refresh(NACH_BUCHUNG); }, ENTPRELLUNG_MS);
  }, [refresh]);

  // --- Erstes Laden (und „Erneut laden" nach einem Fehler) ---

  const ladeLauf = useRef(0);
  const neuLaden = useCallback(async () => {
    const lauf = ++ladeLauf.current;
    setLoading(true);
    setError(null);
    try {
      await Promise.all(START.map(ladeTeil));
    } catch (err) {
      if (!istAbbruch(err) && lauf === ladeLauf.current) {
        setError(fehlerText(err, 'Fehler beim Laden der Getränkedaten'));
      }
    } finally {
      if (lauf === ladeLauf.current) setLoading(false);
    }
    setAuswertungStale(true);
  }, [ladeTeil]);

  useEffect(() => {
    void neuLaden();
    const offen = laufend.current;
    return () => {
      window.clearTimeout(nachladenTimer.current);
      Object.values(offen).forEach(c => c?.abort());
    };
  }, [neuLaden]);

  // Mehrere Geräte: Wer zurück in den Tab kommt, sieht den aktuellen Stand.
  useEffect(() => {
    const sichtbar = () => {
      if (document.visibilityState !== 'visible') return;
      void refresh(['bestand', 'einkauf', 'gruppen', 'buchungen']);
      setAuswertungStale(true);
    };
    document.addEventListener('visibilitychange', sichtbar);
    return () => document.removeEventListener('visibilitychange', sichtbar);
  }, [refresh]);

  // --- Auswertung (lazy) ---

  const auswertungLauf = useRef(0);
  const loadAuswertung = useCallback(async () => {
    const lauf = ++auswertungLauf.current;
    setAuswertungStale(false);
    setAuswertungLaedt(true);
    setAuswertungFehler(null);
    try {
      await Promise.all([ladeTeil('statistik'), ladeTeil('kasse')]);
    } catch (err) {
      if (!istAbbruch(err) && lauf === auswertungLauf.current) {
        setAuswertungFehler(fehlerText(err, 'Auswertung konnte nicht geladen werden.'));
      }
    } finally {
      if (lauf === auswertungLauf.current) setAuswertungLaedt(false);
    }
  }, [ladeTeil]);

  // --- Lokale Patches aus den Antworten ---

  const patchBestand = useCallback((neu: Bestand) => {
    setBestandState(prev => prev.map(b => {
      if (b.sorte.id !== neu.sorteId) return b;
      // Dieselbe Regel wie unterWarnschwelle() im Server.
      const kaesten = neu.lager / (b.sorte.flaschenProKasten > 0 ? b.sorte.flaschenProKasten : 1);
      return { ...b, lager: neu.lager, gesamt: neu.lager, unterWarnschwelle: kaesten < b.sorte.warnschwelle };
    }));
  }, []);

  const mitName = (b: Buchung): BuchungMitName => ({
    ...b,
    sorteName: sortenRef.current.find(s => s.id === b.sorteId)?.name ?? 'Unbekannt',
  });

  const vornAnstellen = useCallback((b: BuchungMitName) => {
    setBuchungen(prev => [b, ...prev.filter(x => x.id !== b.id)].slice(0, BUCHUNGEN_LIMIT));
  }, []);

  // --- Buchungen ---

  /** Bucht, patcht sofort und löst auf, bevor nachgeladen wird. Gibt die Buchung zurück. */
  const buchen = useCallback(async (data: BuchungFormData): Promise<BuchungMitName> => {
    const res = await apiCreateBuchung(data);
    patchBestand(res.bestand);
    const buchung = mitName(res.buchung);
    vornAnstellen(buchung);
    setAuswertungStale(true);
    // Ein Eingang blendet eine ausgeblendete Sorte am Server wieder ein – sie
    // fehlt dann noch im Bestand und muss nachgeladen werden.
    const warAusgeblendet = data.typ === 'eingang'
      && sortenRef.current.some(s => s.id === data.sorteId && s.ausgeblendet);
    if (warAusgeblendet) void refresh(NACH_STAMMDATEN);
    else planeNachladen();
    return buchung;
  }, [patchBestand, vornAnstellen, planeNachladen, refresh]);

  const stornieren = useCallback(async (id: number): Promise<void> => {
    const res = await storniereBuchung(id);
    patchBestand(res.bestand);
    setBuchungen(prev => prev.map(b => (b.id === res.buchung.id ? { ...b, ...res.buchung } : b)));
    setAuswertungStale(true);
    planeNachladen();
  }, [patchBestand, planeNachladen]);

  /** Bestand direkt setzen – ohne Buchung, also ohne Wirkung auf die Kasse. */
  const setBestand = useCallback(async (sorteId: number, lager: number) => {
    const neu = await apiSetBestand(sorteId, { lager });
    patchBestand(neu);
    planeNachladen();
  }, [patchBestand, planeNachladen]);

  const inventur = useCallback(async (zaehlung: InventurZeile[], notiz?: string): Promise<InventurErgebnis> => {
    const ergebnis = await bucheInventur(zaehlung, notiz);
    setAuswertungStale(true);
    await refresh(['bestand', 'buchungen', 'einkauf', 'gruppen']);
    return ergebnis;
  }, [refresh]);

  /**
   * Einkauf verbuchen. Es gibt keinen Sammel-Endpunkt – gebucht wird Zeile für
   * Zeile. Jede gebuchte Zeile meldet sich über `onGebucht`, damit sie aus dem
   * Entwurf verschwindet: Scheitert die dritte von fünf, stehen nur noch die
   * drei offenen im Einkauf, und ein zweiter Versuch bucht nichts doppelt.
   *
   * Gibt zurück, ob die Einkaufsliste danach frisch geladen ist.
   */
  const verbucheEinkauf = useCallback(async (
    items: EinkaufBuchung[],
    onGebucht: (sorteId: number) => void,
  ): Promise<boolean> => {
    const zuBuchen = items.filter(i => i.menge > 0);
    let gebucht = 0;
    let fehler: Error | null = null;

    for (const item of zuBuchen) {
      try {
        const res = await apiCreateBuchung({
          sorteId: item.sorteId,
          typ: 'eingang',
          menge: item.menge,
          standort: 'lager',
          einkaufspreis: item.einkaufspreis,
          notiz: 'Einkauf',
        });
        patchBestand(res.bestand);
        vornAnstellen(mitName(res.buchung));
        onGebucht(item.sorteId);
        gebucht += 1;
      } catch (err) {
        const name = sortenRef.current.find(s => s.id === item.sorteId)?.name ?? `Sorte ${item.sorteId}`;
        fehler = new Error(
          `${gebucht} von ${zuBuchen.length} gebucht. Fehler bei ${name}: ${fehlerText(err, 'unbekannter Fehler')}. `
          + 'Die übrigen Zeilen stehen noch im Einkauf.',
        );
        break;
      }
    }

    if (gebucht > 0) setAuswertungStale(true);
    // Der Server trägt den Einkaufspreis auf der Sorte nach – daher auch Sorten und Bestand.
    const frisch = await refresh(['sorten', 'bestand', 'einkauf', 'gruppen']);
    if (fehler) throw fehler;
    return frisch;
  }, [patchBestand, vornAnstellen, refresh]);

  // --- Stammdaten ---

  const createSorte = useCallback(async (data: SorteFormData) => {
    await apiCreateSorte(data);
    await refresh(NACH_STAMMDATEN);
  }, [refresh]);

  const updateSorte = useCallback(async (id: number, data: SorteFormData) => {
    await apiUpdateSorte(id, data);
    setAuswertungStale(true);
    // Ein neuer Name soll auch im Verlauf stehen.
    await refresh([...NACH_STAMMDATEN, 'buchungen']);
  }, [refresh]);

  /** Gibt zurück, ob die Sorte ganz aus den Daten verschwunden ist. */
  const deleteSorte = useCallback(async (id: number): Promise<boolean> => {
    const { endgueltig } = await apiDeleteSorte(id);
    await refresh(NACH_STAMMDATEN);
    return endgueltig;
  }, [refresh]);

  const setSorteAusgeblendet = useCallback(async (id: number, ausgeblendet: boolean) => {
    await apiSetSorteAusgeblendet(id, ausgeblendet);
    await refresh(NACH_STAMMDATEN);
  }, [refresh]);

  const createOberkategorie = useCallback(async (data: OberkategorieFormData) => {
    await apiCreateOberkategorie(data);
    await refresh(NACH_STAMMDATEN);
  }, [refresh]);

  const updateOberkategorie = useCallback(async (id: number, data: OberkategorieFormData) => {
    await apiUpdateOberkategorie(id, data);
    await refresh(NACH_STAMMDATEN);
  }, [refresh]);

  /** Gibt zurück, wie viele Sorten dabei aus der Gruppe gelöst wurden. */
  const deleteOberkategorie = useCallback(async (id: number): Promise<number> => {
    const { geloesteSorten } = await apiDeleteOberkategorie(id);
    await refresh(NACH_STAMMDATEN);
    return geloesteSorten;
  }, [refresh]);

  // --- Events: die Antworten reichen, kein Nachladen ---

  const createEvent = useCallback(async (data: BesonderesEventFormData) => {
    const neu = await apiCreateEvent(data);
    setEvents(prev => [...prev, neu]);
  }, []);

  const updateEvent = useCallback(async (id: number, data: BesonderesEventFormData) => {
    const neu = await apiUpdateEvent(id, data);
    setEvents(prev => prev.map(e => (e.id === id ? neu : e)));
  }, []);

  const deleteEvent = useCallback(async (id: number) => {
    await apiDeleteEvent(id);
    setEvents(prev => prev.filter(e => e.id !== id));
  }, []);

  return {
    sorten,
    bestand,
    buchungen,
    einkaufsliste,
    oberkategorien,
    events,
    statistik,
    kassenbericht,
    loading,
    error,
    auswertungStale,
    auswertungLaedt,
    auswertungFehler,
    neuLaden,
    refresh,
    loadAuswertung,
    createSorte,
    updateSorte,
    deleteSorte,
    setSorteAusgeblendet,
    setBestand,
    buchen,
    stornieren,
    inventur,
    verbucheEinkauf,
    createEvent,
    updateEvent,
    deleteEvent,
    createOberkategorie,
    updateOberkategorie,
    deleteOberkategorie,
  };
};

export type GetraenkeDaten = ReturnType<typeof useGetraenke>;
