import test from 'node:test';
import assert from 'node:assert/strict';
import { pruefeImport, ImportFehler } from './importPruefung';

/** Ein vollständiger, gültiger Bestand – so, wie ihn der Export liefert. */
const gueltig = () => ({
  sorten: [{
    id: 1, name: 'Cola', kategorie: 'alkoholfrei', oberkategorieId: null, flaschenProKasten: 24,
    warnschwelle: 2, einkaufspreis: 12.5, verkaufspreis: 1, sollBestand: 4, barcodes: ['4000000000001'],
    aktiv: true, createdAt: '2024-01-01T00:00:00.000Z', updatedAt: '2024-01-01T00:00:00.000Z',
  }],
  bestand: [{ sorteId: 1, lager: 48 }],
  buchungen: [
    { id: 1, sorteId: 1, datum: '2024-05-01T10:00:00.000Z', typ: 'eingang', menge: 2, standort: 'lager', notiz: null, einkaufspreis: 12.5 },
    { id: 2, sorteId: 1, datum: '2024-05-02T10:00:00.000Z', typ: 'inventur', menge: -3, standort: 'lager', notiz: 'gezählt', storniert: true, storniertAm: '2024-05-03T10:00:00.000Z' },
  ],
  events: [{
    id: 1, name: 'Sommerfest', datum: '2024-07-01', status: 'geplant', notiz: null,
    items: [
      { id: 1, typ: 'sorte', sorteId: 1, artikelName: 'Cola', menge: 5, einheit: 'Kästen' },
      { id: 2, typ: 'frei', sorteId: null, artikelName: 'Eis', menge: 10, einheit: 'Stück' },
    ],
  }],
  oberkategorien: [{ id: 1, name: 'Softdrinks', sollBestand: 6, warnschwelle: 2, aktiv: true }],
});

/** Erwartet einen Importfehler mit genau dieser Meldung. */
const lehntAb = (payload: unknown, meldung: string) => {
  assert.throws(() => pruefeImport(payload), (err: unknown) => {
    assert.ok(err instanceof ImportFehler, `kein ImportFehler: ${String(err)}`);
    assert.equal(err.message, `Ungültige Datei: ${meldung}`);
    return true;
  });
};

test('Import: ein vollständiger Bestand geht unverändert durch', () => {
  assert.deepEqual(pruefeImport(gueltig()), gueltig());
});

test('Import: fehlende Listen werden leer ergänzt (Sicherungen von vor 1.6.0)', () => {
  const { oberkategorien: _weg, ...alt } = gueltig();
  assert.deepEqual(pruefeImport(alt).oberkategorien, []);
  assert.deepEqual(pruefeImport({ sorten: [] }).buchungen, []);
});

test('Import: Automaten-Felder fallen weg, Flaschen wandern ins Lager', () => {
  const alt = gueltig();
  Object.assign(alt.sorten[0], { automat: true, automatKapazitaet: 20 });
  Object.assign(alt.bestand[0], { automat: 6 });
  const daten = pruefeImport(alt);
  assert.equal('automat' in daten.sorten[0], false);
  assert.deepEqual(daten.bestand, [{ sorteId: 1, lager: 54 }]);
});

test('Import: die äussere Form wird geprüft', () => {
  lehntAb(null, 'Es wird ein JSON-Objekt erwartet.');
  lehntAb([], 'Es wird ein JSON-Objekt erwartet.');
  lehntAb('x', 'Es wird ein JSON-Objekt erwartet.');
  lehntAb({ sorten: {} }, '"sorten" muss eine Liste sein.');
  lehntAb({ foo: [] }, 'keine Getränkedaten gefunden.');
});

test('Import: null und leere Objekte als Einträge werden abgelehnt', () => {
  lehntAb({ sorten: [null] }, 'sorten[0] ist kein Objekt');
  lehntAb({ sorten: [{}] }, 'sorten[0].id fehlt');
  lehntAb({ bestand: [[]] }, 'bestand[0] ist kein Objekt');
  lehntAb({ buchungen: [{}] }, 'buchungen[0].id fehlt');
  lehntAb({ events: ['x'] }, 'events[0] ist kein Objekt');
  lehntAb({ oberkategorien: [{}] }, 'oberkategorien[0].id fehlt');
});

test('Import: die Meldung nennt Liste, Position und Feld', () => {
  const daten = gueltig();
  daten.buchungen.push(
    { ...daten.buchungen[0], id: 3 },
    { ...daten.buchungen[0], id: 4 },
  );
  delete (daten.buchungen[3] as Partial<(typeof daten.buchungen)[number]>).datum;
  lehntAb(daten, 'buchungen[3].datum fehlt');
});

test('Import: Datumsangaben müssen lesbar sein und mit JJJJ-MM-TT beginnen', () => {
  for (const datum of ['kaputt', '5. März 2024', '2024-13-45', '', 20240501]) {
    const daten = gueltig();
    (daten.buchungen[0] as Record<string, unknown>).datum = datum;
    assert.throws(() => pruefeImport(daten), /buchungen\[0\]\.datum ist kein gültiges Datum/, String(datum));
  }
  const event = gueltig();
  (event.events[0] as Record<string, unknown>).datum = 'Sommer';
  assert.throws(() => pruefeImport(event), /events\[0\]\.datum ist kein gültiges Datum/);
});

test('Import: Typen der Felder werden geprüft', () => {
  const faelle: [(d: ReturnType<typeof gueltig>) => void, string][] = [
    [d => { (d.sorten[0] as Record<string, unknown>).id = '1'; }, 'sorten[0].id muss eine ganze Zahl ab 1 sein'],
    [d => { (d.sorten[0] as Record<string, unknown>).id = 1.5; }, 'sorten[0].id muss eine ganze Zahl ab 1 sein'],
    [d => { d.sorten[0].name = '  '; }, 'sorten[0].name muss ein nicht leerer Text sein'],
    [d => { d.sorten[0].kategorie = 'saft'; }, 'sorten[0].kategorie muss einer dieser Werte sein: alkoholfrei, alkoholisch'],
    [d => { d.sorten[0].flaschenProKasten = 0; }, 'sorten[0].flaschenProKasten muss eine Zahl grösser 0 sein'],
    [d => { (d.sorten[0] as Record<string, unknown>).aktiv = 'ja'; }, 'sorten[0].aktiv muss true oder false sein'],
    [d => { d.sorten[0].verkaufspreis = -1; }, 'sorten[0].verkaufspreis muss eine Zahl ab 0 sein'],
    [d => { (d.sorten[0] as Record<string, unknown>).barcodes = [123]; }, 'sorten[0].barcodes muss eine Liste aus Texten sein'],
    [d => { (d.bestand[0] as Record<string, unknown>).lager = null; }, 'bestand[0].lager muss eine Zahl sein'],
    [d => { (d.buchungen[0] as Record<string, unknown>).menge = '2'; }, 'buchungen[0].menge muss eine Zahl sein'],
    [d => { d.buchungen[0].typ = 'verkauf'; }, 'buchungen[0].typ muss einer dieser Werte sein: eingang, ausgang, schwund, inventur, auffuellung'],
    [d => { d.buchungen[0].standort = 'keller'; }, 'buchungen[0].standort muss einer dieser Werte sein: lager, automat'],
    [d => { (d.events[0] as Record<string, unknown>).items = null; }, 'events[0].items muss eine Liste sein'],
    [d => { (d.events[0].items[0] as Record<string, unknown>).sorteId = null; }, 'events[0].items[0].sorteId fehlt'],
    [d => { (d.events[0].items[1] as Record<string, unknown>).menge = 'viel'; }, 'events[0].items[1].menge muss eine Zahl sein'],
    [d => { (d.oberkategorien[0] as Record<string, unknown>).sollBestand = undefined; }, 'oberkategorien[0].sollBestand fehlt'],
  ];
  for (const [aendere, meldung] of faelle) {
    const daten = gueltig();
    aendere(daten);
    lehntAb(daten, meldung);
  }
});

test('Import: optionale Felder dürfen fehlen oder leer sein', () => {
  const daten = gueltig();
  const sorte = daten.sorten[0] as Record<string, unknown>;
  delete sorte.warnschwelle;
  delete sorte.barcodes;
  delete sorte.createdAt;
  sorte.einkaufspreis = null;
  delete (daten.buchungen[0] as Record<string, unknown>).notiz;
  assert.doesNotThrow(() => pruefeImport(daten));
});

test('Import: Altbuchungen aus der Automaten-Zeit bleiben importierbar', () => {
  const daten = gueltig();
  daten.buchungen.push({ ...daten.buchungen[0], id: 3, typ: 'auffuellung', standort: 'automat' });
  assert.equal(pruefeImport(daten).buchungen.length, 3);
});
