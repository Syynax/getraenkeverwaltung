import test from 'node:test';
import assert from 'node:assert/strict';
import { normalisiereOeffentlicheUrl } from './config';

/** Normalisiert und sammelt die Warnungen, statt sie auszugeben. */
const pruefe = (roh: unknown): { url: string; warnungen: string[] } => {
  const warnungen: string[] = [];
  const url = normalisiereOeffentlicheUrl(roh, meldung => warnungen.push(meldung));
  return { url, warnungen };
};

test('Öffentliche Adresse: leer oder nicht gesetzt ergibt nichts, ohne Warnung', () => {
  for (const roh of [undefined, null, '', '   ', 42]) {
    assert.deepEqual(pruefe(roh), { url: '', warnungen: [] });
  }
});

test('Öffentliche Adresse: ohne Schema wird https angenommen', () => {
  assert.equal(pruefe('getraenke.example.de').url, 'https://getraenke.example.de');
  assert.equal(pruefe('  getraenke.example.de/  ').url, 'https://getraenke.example.de');
  assert.equal(pruefe('localhost:8099').url, 'https://localhost:8099');
});

test('Öffentliche Adresse: http und https bleiben, wie sie sind', () => {
  assert.equal(pruefe('http://192.168.1.10:8099').url, 'http://192.168.1.10:8099');
  assert.equal(pruefe('HTTPS://Getraenke.Example.de').url, 'https://getraenke.example.de');
});

test('Öffentliche Adresse: Benutzername und Passwort werden entfernt', () => {
  const { url, warnungen } = pruefe('https://u:p@x.de/pfad/?a=1/');
  assert.equal(url, 'https://x.de/pfad?a=1/');
  assert.equal(warnungen.length, 1);
  assert.equal(pruefe('https://nur-name@x.de').url, 'https://x.de');
});

test('Öffentliche Adresse: Schrägstriche am Pfadende fallen weg, Query und Fragment bleiben', () => {
  assert.equal(pruefe('https://x.de/').url, 'https://x.de');
  assert.equal(pruefe('https://x.de///').url, 'https://x.de');
  assert.equal(pruefe('https://x.de/getraenke//').url, 'https://x.de/getraenke');
  assert.equal(pruefe('https://x.de/a/b/?q=1&r=/2/').url, 'https://x.de/a/b?q=1&r=/2/');
  assert.equal(pruefe('https://x.de/#/scan/').url, 'https://x.de/#/scan/');
  assert.equal(pruefe('https://x.de/?a=1').url, 'https://x.de/?a=1');
});

test('Öffentliche Adresse: andere Schemata werden mit Warnung verworfen', () => {
  for (const roh of ['ftp://x.de', 'javascript://alert(1)', 'file:///etc/passwd']) {
    const { url, warnungen } = pruefe(roh);
    assert.equal(url, '', roh);
    assert.equal(warnungen.length, 1, roh);
  }
});

test('Öffentliche Adresse: Ungültiges wird mit Warnung verworfen', () => {
  for (const roh of ['https://', 'https://exa mple.de', 'http://[::1', 'x.de:99999']) {
    const { url, warnungen } = pruefe(roh);
    assert.equal(url, '', roh);
    assert.equal(warnungen.length, 1, roh);
  }
});

test('Öffentliche Adresse: der Text "null" von bashio gilt nicht als Adresse', () => {
  for (const roh of ['null', ' NULL ']) {
    const { url, warnungen } = pruefe(roh);
    assert.equal(url, '');
    assert.equal(warnungen.length, 1);
  }
});
