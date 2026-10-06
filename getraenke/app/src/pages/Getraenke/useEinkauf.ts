import { useState, useEffect, useMemo } from 'react';
import type { BestandMitSorte, Einkaufsliste } from '../../types/getraenke';
import {
  ladeEinkaufDraft, merkeEinkaufDraft, gruppiereNachOberkategorie,
  type EinkaufDraft, type SortenGruppe,
} from './hilfen';

/**
 * Der Zustand des Einkauf-Tabs an einem Ort.
 *
 * Er hängt an mehr Teilen als die übrigen Ansichten – erfasste Mengen, der
 * Filter, die Gruppierung und die Summe greifen ineinander. Als eigener Hook
 * bleibt der Tab eine reine Darstellung und die Seite muss davon nichts wissen.
 *
 * Ein frischer Entwurf ist mit der Empfehlung vorbelegt: eigenständige Sorten
 * mit ihrer Bestellmenge, Gruppenmitglieder mit 0 – welche Marke es wird,
 * entscheidet der Einkauf.
 */

export interface EinkaufsZeile {
  schluessel: string;
  name: string;
  /** Bei einer Gruppe: die Marken, aus denen gewählt werden kann. */
  hinweis: string | null;
  aktuellerBestand: number;
  empfohleneBestellung: number;
}

export interface EinkaufsBlock extends SortenGruppe {
  /** Gruppenbedarf, sofern die Oberkategorie einen offenen Soll hat. */
  bedarf: Einkaufsliste['gruppen'][number] | undefined;
  /** Kästen, die in dieser Gruppe schon erfasst sind. */
  erfasst: number;
  /** Was vom Gruppenbedarf noch nicht verteilt ist. */
  offen: number;
}

export const useEinkauf = (bestand: BestandMitSorte[], einkaufsliste: Einkaufsliste) => {
  // Liegt in der sessionStorage, damit ein Reload im Getränkemarkt nicht die
  // halbe Bestellung kostet.
  const [draft, setDraft] = useState<EinkaufDraft>(ladeEinkaufDraft);
  const [nurNachbestellen, setNurNachbestellen] = useState(true);

  useEffect(() => { merkeEinkaufDraft(draft); }, [draft]);

  const empfehlungJeSorte = useMemo(
    () => new Map(einkaufsliste.sorten.map(e => [e.sorte.id, e.empfohleneBestellung])),
    [einkaufsliste],
  );

  /** Ausgangswert einer Zeile – nimmt den Entwurf entgegen statt ihn zu lesen. */
  const zeileAus = (b: BestandMitSorte, aus: EinkaufDraft) => aus[b.sorte.id] ?? {
    menge: empfehlungJeSorte.get(b.sorte.id) ?? 0,
    preis: b.sorte.einkaufspreis ?? 0,
  };

  const zeile = (b: BestandMitSorte) => zeileAus(b, draft);

  const setzeZeile = (b: BestandMitSorte, patch: Partial<{ menge: number; preis: number }>) => {
    setDraft(prev => ({ ...prev, [b.sorte.id]: { ...zeileAus(b, prev), ...patch } }));
  };

  /**
   * Menge relativ verändern. Muss aus `prev` rechnen: Vier schnelle Klicks auf
   * „+" landen im selben Render-Durchlauf und würden sonst alle denselben
   * Ausgangswert sehen – drei davon gingen verloren.
   */
  const aendereMenge = (b: BestandMitSorte, delta: number) => {
    setDraft(prev => {
      const alt = zeileAus(b, prev);
      return { ...prev, [b.sorte.id]: { ...alt, menge: Math.min(1000, Math.max(0, alt.menge + delta)) } };
    });
  };

  /**
   * Eine gebuchte Zeile auf 0 setzen – nicht löschen: Gelöscht fiele sie auf
   * die (noch alte) Empfehlung zurück und ein zweiter Versuch buchte doppelt.
   */
  const entferne = (sorteId: number) => {
    setDraft(prev => {
      const b = bestand.find(x => x.sorte.id === sorteId);
      const alt = prev[sorteId] ?? { menge: 0, preis: b?.sorte.einkaufspreis ?? 0 };
      return { ...prev, [sorteId]: { ...alt, menge: 0 } };
    });
  };

  /** „Zurücksetzen": alle Mengen auf 0, die Preise bleiben. */
  const zuruecksetzen = () => {
    setDraft(prev => Object.fromEntries(bestand.map(b => [b.sorte.id, { ...zeileAus(b, prev), menge: 0 }])));
  };

  /**
   * Einkaufsliste zum Anzeigen, Kopieren und Drucken: eigenständige Sorten und
   * Gruppen in einer gemeinsamen Form.
   */
  const zeilen = useMemo<EinkaufsZeile[]>(() => [
    ...einkaufsliste.sorten.map(e => ({
      schluessel: `s${e.sorte.id}`,
      name: e.sorte.name,
      hinweis: null,
      aktuellerBestand: e.aktuellerBestand,
      empfohleneBestellung: e.empfohleneBestellung,
    })),
    ...einkaufsliste.gruppen.map(g => ({
      schluessel: `g${g.oberkategorie.id}`,
      name: g.oberkategorie.name,
      hinweis: g.sorten.map(s => s.name).join(', '),
      aktuellerBestand: g.aktuellerBestand,
      empfohleneBestellung: g.empfohleneBestellung,
    })),
  ], [einkaufsliste]);

  /**
   * Sorten, die zu einer Gruppe mit Bedarf gehören. Vorbelegt wird bei ihnen
   * keine Menge – sichtbar bleiben müssen sie trotzdem.
   */
  const gruppenSorten = useMemo(() => {
    const ids = new Set<number>();
    for (const g of einkaufsliste.gruppen) for (const s of g.sorten) ids.add(s.id);
    return ids;
  }, [einkaufsliste]);

  // Standardmässig nur zeigen, was ansteht – plus alles, wo schon eine Menge
  // drinsteht, sonst würde eine erfasste Zeile beim Filtern verschwinden.
  const offen = useMemo(() => bestand.filter(b =>
    (empfehlungJeSorte.get(b.sorte.id) ?? 0) > 0
    || (draft[b.sorte.id]?.menge ?? 0) > 0
    || gruppenSorten.has(b.sorte.id),
  ), [bestand, empfehlungJeSorte, draft, gruppenSorten]);

  const sichtbar = nurNachbestellen ? offen : bestand;

  /** Erfasste Kästen je Oberkategorie – über alle Sorten, nicht nur die sichtbaren. */
  const erfasstJeGruppe = useMemo(() => {
    const summen = new Map<number | null, number>();
    for (const b of bestand) {
      summen.set(b.oberkategorieId, (summen.get(b.oberkategorieId) ?? 0) + zeileAus(b, draft).menge);
    }
    return summen;
    // zeileAus hängt nur an empfehlungJeSorte und dem übergebenen Entwurf.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bestand, draft, empfehlungJeSorte]);

  /**
   * Nach Oberkategorie geblockt (dieselbe Regel wie im Bestand), damit der
   * Gruppenbedarf dort steht, wo die Mengen erfasst werden – und beim
   * Hochsteppen live herunterzählt.
   */
  const bloecke = useMemo<EinkaufsBlock[]>(() => {
    const bedarfJeGruppe = new Map(einkaufsliste.gruppen.map(g => [g.oberkategorie.id, g]));
    return gruppiereNachOberkategorie(sichtbar, []).map(gruppe => {
      const bedarf = gruppe.id !== null ? bedarfJeGruppe.get(gruppe.id) : undefined;
      const erfasst = erfasstJeGruppe.get(gruppe.id) ?? 0;
      return {
        ...gruppe,
        bedarf,
        erfasst,
        offen: bedarf ? Math.max(0, bedarf.empfohleneBestellung - erfasst) : 0,
      };
    });
  }, [sichtbar, einkaufsliste, erfasstJeGruppe]);

  /** Gruppenbedarf, der noch auf keine Marke verteilt ist – auch für ausgeblendete Gruppen. */
  const offenGruppen = useMemo(() => einkaufsliste.gruppen.reduce(
    (s, g) => s + Math.max(0, g.empfohleneBestellung - (erfasstJeGruppe.get(g.oberkategorie.id) ?? 0)),
    0,
  ), [einkaufsliste, erfasstJeGruppe]);

  /** Was tatsächlich gebucht wird: alle Zeilen mit Menge. */
  const positionen = useMemo(() => bestand
    .map(b => {
      const z = zeileAus(b, draft);
      return { sorteId: b.sorte.id, menge: z.menge, einkaufspreis: z.preis };
    })
    .filter(i => i.menge > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bestand, draft, empfehlungJeSorte]);

  const summe = positionen.reduce((s, p) => s + p.menge * p.einkaufspreis, 0);
  const summeKaesten = positionen.reduce((s, p) => s + p.menge, 0);

  return {
    draft,
    /** Zurück zum frischen Entwurf (wieder mit Empfehlung vorbelegt). */
    leeren: () => setDraft({}),
    zuruecksetzen,
    entferne,
    nurNachbestellen,
    setNurNachbestellen,
    zeile,
    setzeZeile,
    aendereMenge,
    empfehlungJeSorte,
    zeilen,
    offen,
    sichtbar,
    bloecke,
    offenGruppen,
    summe,
    summeKaesten,
    anzahl: positionen.length,
    zuBuchen: () => positionen,
  };
};

export type Einkauf = ReturnType<typeof useEinkauf>;
