import type { BesonderesEvent, EventPosition } from '../../types/getraenke';
import type { EinkaufsZeile } from './useEinkauf';
import {
  EVENT_STATUS_LABELS, EVENT_POSITION_LABELS,
  escapePrintHtml, formatEventDatum, formatKaesten,
} from './hilfen';

/**
 * Druckvorlagen und der Text für die Zwischenablage.
 *
 * Gedruckt wird schwarz auf weiss – deshalb nur Farbwörter und keine Token:
 * Das Druckfenster ist ein eigenes Dokument ohne die Stile der App.
 */

const DRUCK_CSS = `
  body { font-family: Arial, sans-serif; padding: 2rem; color: black; background: white; }
  h1 { margin: 0 0 0.5rem; font-size: 1.5rem; }
  .meta { margin-bottom: 1rem; color: dimgray; font-size: 0.95rem; }
  .status { margin-left: 0.75rem; padding: 0.1rem 0.5rem; border: 1px solid gray; font-weight: 700; }
  .notiz { margin: 1rem 0 1.5rem; padding: 0.75rem 1rem; border: 1px solid silver; }
  table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
  th, td { border: 1px solid silver; padding: 0.5rem 0.75rem; text-align: left; }
  th { background: whitesmoke; font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.04em; }
  td.menge { white-space: nowrap; font-weight: 700; }
  small { color: dimgray; }
  .fuss { margin-top: 1.5rem; color: gray; font-size: 0.85rem; }
`;

const heute = () => new Date().toLocaleDateString('de-DE');

/** Öffnet ein Druckfenster. false, wenn der Browser das Fenster blockiert. */
const drucke = (titel: string, inhalt: string): boolean => {
  const fenster = window.open('', '_blank');
  if (!fenster) return false;
  fenster.document.write(
    `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${escapePrintHtml(titel)}</title>`
    + `<style>${DRUCK_CSS}</style></head><body>${inhalt}</body></html>`,
  );
  fenster.document.close();
  fenster.focus();
  fenster.print();
  return true;
};

// --- Einkaufsliste ---

export const einkaufslisteText = (zeilen: EinkaufsZeile[]): string => {
  const lines = ['Einkaufsliste - Getränke', '========================', ''];
  for (const e of zeilen) {
    lines.push(`${e.name}: ${e.empfohleneBestellung} Kästen (Bestand: ${formatKaesten(e.aktuellerBestand)} Kästen)`);
    if (e.hinweis) lines.push(`    davon eine Marke: ${e.hinweis}`);
  }
  lines.push('', `Erstellt am: ${heute()}`);
  return lines.join('\n');
};

export const druckeEinkaufsliste = (zeilen: EinkaufsZeile[]): boolean => {
  const reihen = zeilen.map(e => {
    const name = escapePrintHtml(e.name) + (e.hinweis ? `<br><small>${escapePrintHtml(e.hinweis)}</small>` : '');
    return `<tr><td>${name}</td><td>${escapePrintHtml(`${formatKaesten(e.aktuellerBestand)} Kästen`)}</td>`
      + `<td class="menge">${escapePrintHtml(`${e.empfohleneBestellung} Kästen`)}</td></tr>`;
  }).join('');

  return drucke('Einkaufsliste', `
    <h1>Einkaufsliste - Getränke</h1>
    <table>
      <thead><tr><th>Sorte</th><th>Aktueller Bestand</th><th>Bestellen</th></tr></thead>
      <tbody>${reihen}</tbody>
    </table>
    <p class="fuss">Erstellt am: ${escapePrintHtml(heute())}</p>`);
};

// --- Events ---

export const druckeEvent = (
  event: BesonderesEvent,
  positionsName: (item: EventPosition) => string,
): boolean => {
  const reihen = event.items.length === 0
    ? '<tr><td colspan="3">Keine Positionen hinterlegt</td></tr>'
    : event.items.map(item => (
      `<tr><td>${escapePrintHtml(positionsName(item))}</td>`
      + `<td>${escapePrintHtml(EVENT_POSITION_LABELS[item.typ])}</td>`
      + `<td class="menge">${escapePrintHtml(`${item.menge} ${item.einheit}`)}</td></tr>`
    )).join('');

  const notiz = event.notiz
    ? `<p class="notiz"><strong>Notiz:</strong> ${escapePrintHtml(event.notiz)}</p>`
    : '';

  return drucke(`${event.name} - Einkaufsliste`, `
    <h1>${escapePrintHtml(event.name)}</h1>
    <div class="meta">${escapePrintHtml(formatEventDatum(event.datum))}<span class="status">${escapePrintHtml(EVENT_STATUS_LABELS[event.status])}</span></div>
    ${notiz}
    <table>
      <thead><tr><th>Artikel</th><th>Typ</th><th>Menge</th></tr></thead>
      <tbody>${reihen}</tbody>
    </table>
    <p class="fuss">Gedruckt am: ${escapePrintHtml(heute())}</p>`);
};
