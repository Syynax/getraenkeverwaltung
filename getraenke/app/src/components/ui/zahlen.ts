/** Zahl mit deutschem Komma, zwei Nachkommastellen; leer bleibt leer. */
export const formatDecimal = (wert: number | ''): string =>
  wert === '' || !Number.isFinite(wert) ? '' : wert.toFixed(2).replace('.', ',');

/**
 * Liest „1,5", „1.50" oder „12" – nicht negativ, sonst null. Tausenderpunkte
 * gibt es bei Getränkepreisen nicht, ein Punkt ist also immer ein Komma.
 */
export const parseDecimal = (text: string): number | null => {
  const roh = text.trim().replace(',', '.');
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(roh)) return null;
  const zahl = Number(roh);
  return Number.isFinite(zahl) && zahl >= 0 ? zahl : null;
};
