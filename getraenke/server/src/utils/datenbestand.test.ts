import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { ladeDatenbestand, ladeDaten, pruefeDatenform } from './datenbestand';
import { DatenDefektError } from './fileStore';

const tempDatei = async (inhalt?: string): Promise<string> => {
  const ordner = await fs.mkdtemp(path.join(os.tmpdir(), 'getraenke-bestand-'));
  const datei = path.join(ordner, 'getraenke.json');
  if (inhalt !== undefined) await fs.writeFile(datei, inhalt, 'utf-8');
  return datei;
};

test('Fehlende Datei ist der erste Start: kein Bestand, alle Listen leer', async () => {
  const datei = await tempDatei();
  assert.equal(await ladeDatenbestand(datei), null);
  assert.deepEqual(await ladeDaten(datei), {
    sorten: [], bestand: [], buchungen: [], events: [], oberkategorien: [],
  });
});

test('Fehlende Listen bleiben erlaubt – alte Bestände kennen keine Oberkategorien', async () => {
  const datei = await tempDatei(JSON.stringify({ sorten: [{ id: 1 }], bestand: [], buchungen: [], events: [] }));
  const daten = await ladeDaten(datei);
  assert.deepEqual(daten.oberkategorien, []);
  assert.deepEqual(daten.sorten, [{ id: 1 }]);
});

for (const [beschreibung, inhalt] of [
  ['eine Liste statt eines Objekts', '[]'],
  ['nur null', 'null'],
  ['eine Zahl', '42'],
  ['einen Text', '"getraenke"'],
  ['"sorten" als Text', '{"sorten":"cola"}'],
  ['"buchungen" als Objekt', '{"sorten":[],"buchungen":{}}'],
  ['"oberkategorien" als null', '{"sorten":[],"oberkategorien":null}'],
] as const) {
  test(`Gültiges JSON in falscher Form ist ein Defekt: ${beschreibung}`, async () => {
    const datei = await tempDatei(inhalt);
    await assert.rejects(() => ladeDatenbestand(datei), DatenDefektError);
    await assert.rejects(() => ladeDaten(datei), DatenDefektError);
    // Gelesen wird nur – die Datei bleibt, wie sie war.
    assert.equal(await fs.readFile(datei, 'utf-8'), inhalt);
  });
}

test('Die Formprüfung nennt den Grund', () => {
  assert.throws(() => pruefeDatenform('x.json', []), /Liste/);
  assert.throws(() => pruefeDatenform('x.json', { events: 'x' }), /"events" ist keine Liste/);
  assert.doesNotThrow(() => pruefeDatenform('x.json', {}));
});
