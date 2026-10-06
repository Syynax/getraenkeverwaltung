/** Klassennamen zusammensetzen, leere und falsche Werte fallen weg. */
export const cx = (...klassen: (string | false | null | undefined)[]): string =>
  klassen.filter(Boolean).join(' ');
