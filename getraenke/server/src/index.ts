import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import fs from 'fs/promises';
import path from 'path';
import getraenkeRouter from './routes/getraenke';
import {
  withFileLock,
  saveJsonFile,
  DatenDefektError,
  laufendeSchreibvorgaenge,
  raeumeAbbruchReste,
  legeDefekteDateiBeiseite,
  dateiStempel,
} from './utils/fileStore';
import { ladeDatenbestand, ladeDaten } from './utils/datenbestand';
import { pruefeImport, ImportFehler } from './utils/importPruefung';
import { asyncHandler } from './utils/asyncHandler';
import { starteSicherungsTakt, raeumeImportSicherungen, sicherungsOrdner } from './utils/sicherung';
import { archiviereAbgeschlosseneJahre, ladeAlleBuchungen, leereArchiv } from './utils/archiv';
import { migriereAutomatWeg } from './utils/migration';
import type { GetraenkeData } from './types/getraenke';
import {
  DATA_FILE,
  PUBLIC_DIR,
  PORT,
  APP_TITEL,
  APP_UNTERTITEL,
  OEFFENTLICHE_URL,
  LOG_REQUESTS,
  ANMELDE_MODUS,
  BENUTZER,
  ANMELDUNG_WARNUNG,
  AUTOMATISCHE_SICHERUNG,
  SICHERUNGEN_BEHALTEN,
} from './config';
import {
  requireAuth,
  anmeldungNoetig,
  pruefeToken,
  pruefeAnmeldedaten,
  erzeugeToken,
  loginSperre,
  loginFehlgeschlagen,
  loginErfolgreich,
} from './auth';

const app = express();

// Hinter dem Home-Assistant-Ingress steckt ein Reverse-Proxy.
app.set('trust proxy', true);

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'script-src': ["'self'"],
      'style-src': ["'self'", "'unsafe-inline'"],
      'img-src': ["'self'", 'data:', 'blob:'],
      'media-src': ["'self'", 'blob:'],
      'font-src': ["'self'", 'data:'],
      'connect-src': ["'self'"],
      // Ingress rendert das Add-on in einem iframe der Home-Assistant-Oberfläche
      // (gleiche Origin), 'self' reicht daher aus.
      'frame-ancestors': ["'self'"],
      // Add-on ist auch per http erreichbar – kein Zwangs-Upgrade.
      'upgrade-insecure-requests': null,
    },
  },
  // Kein HSTS: der Direktzugriff über den optionalen Port läuft über http.
  hsts: false,
  crossOriginEmbedderPolicy: false,
}));

app.use(compression());
if (LOG_REQUESTS) {
  app.use(morgan('tiny'));
}
app.use(express.json({ limit: '8mb' }));

// --- Öffentliche Endpunkte (vor der Anmeldung erreichbar) ---

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

/**
 * Titelzeile kommt aus den Add-on-Optionen, damit jede Wehr ihre eigene setzen
 * kann. Die öffentliche Adresse steht ohnehin in jedem Link darauf – sie vor der
 * Anmeldung zu nennen verrät nichts.
 */
app.get('/api/config', (_req, res) => {
  res.json({ titel: APP_TITEL, untertitel: APP_UNTERTITEL, oeffentlicheUrl: OEFFENTLICHE_URL });
});

/** Sagt dem Frontend, ob eine Anmeldemaske nötig ist und wer angemeldet ist. */
app.get('/api/auth/status', (req, res) => {
  const noetig = anmeldungNoetig(req);
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
  const benutzer = noetig ? pruefeToken(token) : null;

  res.json({
    anmeldungNoetig: noetig,
    angemeldet: !noetig || benutzer !== null,
    benutzer,
    warnung: ANMELDUNG_WARNUNG,
  });
});

app.post('/api/auth/login', (req, res) => {
  const sperre = loginSperre(req);
  if (sperre > 0) {
    const minuten = Math.ceil(sperre / 60);
    return res.status(429).json({
      error: `Zu viele Fehlversuche. Bitte in ${minuten} Minute${minuten === 1 ? '' : 'n'} erneut versuchen.`,
    });
  }

  const { name, passwort } = (req.body ?? {}) as { name?: unknown; passwort?: unknown };
  if (typeof name !== 'string' || typeof passwort !== 'string' || !name.trim() || !passwort) {
    return res.status(400).json({ error: 'Benutzername und Passwort sind Pflicht.' });
  }

  const treffer = pruefeAnmeldedaten(name, passwort);
  if (!treffer) {
    loginFehlgeschlagen(req);
    return res.status(401).json({ error: 'Benutzername oder Passwort stimmt nicht.' });
  }

  loginErfolgreich(req);
  console.log(`Anmeldung: ${treffer}`);
  res.json({ token: erzeugeToken(treffer), benutzer: treffer });
});

// Die Sitzung steckt im Token selbst – Abmelden heisst, es zu verwerfen.
// Der Endpunkt existiert, damit das Frontend nichts über die Bauweise wissen muss.
app.post('/api/auth/logout', (_req, res) => {
  res.json({ message: 'Abgemeldet' });
});

// --- Geschützte API ---

app.use('/api/getraenke', requireAuth, getraenkeRouter);

/** Komplette Datenbasis als JSON – für Backup und Umzug. */
app.get('/api/export', requireAuth, asyncHandler(async (_req, res) => {
  try {
    const data = await ladeDaten(DATA_FILE);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Disposition', `attachment; filename="getraenke-${stamp}.json"`);
    // Mit dem Archiv – sonst fehlte einem Umzug die halbe Historie.
    res.json({
      sorten: data.sorten,
      bestand: data.bestand,
      buchungen: await ladeAlleBuchungen(DATA_FILE, data.buchungen),
      events: data.events,
      oberkategorien: data.oberkategorien,
    });
  } catch (err) {
    console.error('Fehler beim Export:', err);
    res.removeHeader('Content-Disposition');
    res.status(500).json({ error: 'Serverfehler beim Export' });
  }
}));

/**
 * Bisherigen Stand für die Import-Sicherung lesen. Ist die Datei beschädigt,
 * wird sie unverändert als `…json.defekt-<zeitstempel>` daneben gelegt und der
 * Import läuft weiter – genau dafür ist er in so einer Lage da.
 */
async function bisherigerStandFuerImport(): Promise<Partial<GetraenkeData> | null> {
  try {
    return await ladeDatenbestand(DATA_FILE);
  } catch (err) {
    if (!(err instanceof DatenDefektError)) throw err;
    const beiseite = await legeDefekteDateiBeiseite(DATA_FILE);
    console.warn(`⚠️  Bisheriger Datenbestand ist beschädigt (${err.ursache instanceof Error ? err.ursache.message : err.ursache}).`);
    console.warn(`   Unverändert zur Seite gelegt als ${beiseite} – der Import ersetzt ihn.`);
    return null;
  }
}

/**
 * Import einer getraenke.json (z.B. aus der bestehenden Einsatzstatistik).
 * Überschreibt den kompletten Datenbestand; vorher wird eine Sicherung
 * neben der Datei abgelegt.
 */
app.post('/api/import', requireAuth, asyncHandler(async (req, res) => {
  try {
    // Prüfen und bereinigen, bevor irgendetwas angefasst wird – ein einziger
    // kaputter Eintrag lehnt die ganze Datei ab.
    const daten = pruefeImport(req.body);

    await withFileLock(DATA_FILE, async () => {
      const bisher = await bisherigerStandFuerImport();
      if (bisher) {
        const backup = `${DATA_FILE}.backup-${dateiStempel()}`;
        await saveJsonFile(backup, bisher);
      }
      await saveJsonFile(DATA_FILE, daten);

      // Das alte Archiv muss weg: Die eingespielte Sicherung enthält bereits
      // alle Buchungen. Bliebe es liegen, zählte der Kassenbericht doppelt.
      const geleert = await leereArchiv(DATA_FILE);
      if (geleert > 0) console.log(`📦 ${geleert} Archivdatei(en) durch den Import ersetzt.`);
    });

    res.json({
      message: 'Import erfolgreich',
      sorten: daten.sorten.length,
      buchungen: daten.buchungen.length,
      events: daten.events.length,
    });
  } catch (err) {
    if (err instanceof ImportFehler) {
      return res.status(400).json({ error: err.message });
    }
    console.error('Fehler beim Import:', err);
    res.status(500).json({ error: 'Serverfehler beim Import' });
  }
}));

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Unbekannter Endpunkt' });
});

// --- Frontend ---

app.use(express.static(PUBLIC_DIR, { index: false, maxAge: '1h' }));

// Single-Page-App: alle übrigen Pfade auf die index.html.
app.get('*', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// Error handler (Express verlangt die 4-stellige Signatur)
app.use((err: Error, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  // Antwort schon unterwegs: Express bricht die Verbindung selbst ab.
  if (res.headersSent) return next(err);

  // Fehler des JSON-Parsers sind Fehler der Anfrage, nicht des Servers.
  const { status, type } = err as { status?: number; type?: string };
  if (type === 'entity.too.large') {
    return res.status(413).json({ error: 'Die Daten sind zu gross (höchstens 8 MB).' });
  }
  if (type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Ungültiges JSON in der Anfrage.' });
  }
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return res.status(status).json({ error: 'Ungültige Anfrage.' });
  }

  console.error('Server error:', err);
  res.status(500).json({ error: 'Interner Serverfehler' });
});

/**
 * Beim Start einmal nachsehen, ob die Datendatei lesbar ist – und wie viel
 * drinsteht. Ist sie beschädigt, wird hier abgebrochen, **bevor** irgendetwas
 * geschrieben werden kann: eine kaputte Datei lässt sich reparieren, eine
 * überschriebene nicht.
 */
async function pruefeDatenbestand(): Promise<void> {
  try {
    // Mit Formprüfung: gültiges JSON in falscher Form ist ebenso ein Defekt.
    const daten = await ladeDatenbestand(DATA_FILE);
    if (!daten) {
      console.log('📄 Noch keine Daten vorhanden – wird beim ersten Speichern angelegt.');
      return;
    }
    console.log(
      `📄 Datenbestand: ${daten.sorten?.length ?? 0} Sorten, ` +
      `${daten.bestand?.length ?? 0} Bestände, ${daten.buchungen?.length ?? 0} Buchungen (laufend), ` +
      `${daten.events?.length ?? 0} Events`,
    );
  } catch (err) {
    if (err instanceof DatenDefektError) {
      console.error('❌ Der Datenbestand ist beschädigt. Das Add-on startet bewusst NICHT,');
      console.error('   damit die Datei nicht überschrieben wird.');
      console.error(`   Datei:       ${err.datei}`);
      console.error(`   Grund:       ${err.ursache instanceof Error ? err.ursache.message : err.ursache}`);
      console.error(`   Sicherungen: ${sicherungsOrdner(DATA_FILE)}`);
      console.error('   Zum Wiederherstellen die jüngste Sicherung über die Datei kopieren und neu starten.');
    }
    throw err;
  }
}

/**
 * Der komplette Datenbestand als JSON – laufende Datei plus Archiv.
 * Genau das, was Export und Sicherung liefern müssen, damit eine
 * Wiederherstellung alles zurückbringt.
 */
async function vollstaendigerStand(): Promise<string> {
  const daten = await ladeDaten(DATA_FILE);
  return JSON.stringify({
    sorten: daten.sorten,
    bestand: daten.bestand,
    buchungen: await ladeAlleBuchungen(DATA_FILE, daten.buchungen),
    events: daten.events,
    oberkategorien: daten.oberkategorien,
  }, null, 2);
}

async function start() {
  // Datenverzeichnis sicherstellen (im Add-on ist das /data).
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });

  // Ein abgebrochener Schreibvorgang hinterlässt eine .tmp-Datei. Die echte
  // Datei ist dann unversehrt – die Nebendatei kann weg.
  if (await raeumeAbbruchReste(DATA_FILE)) {
    console.log('🧹 Reste eines abgebrochenen Schreibvorgangs entfernt.');
  }

  await pruefeDatenbestand();

  // Altbestände auf "nur noch Lager" umstellen. Läuft nur beim ersten Start
  // nach dem Update; danach findet sie nichts mehr zu tun.
  await migriereAutomatWeg(DATA_FILE);

  // Abgeschlossene Jahre auslagern, damit die laufende Datei klein bleibt.
  // Jede Buchung schreibt sie komplett neu – Altlasten kosten damit bei jedem
  // Klick Schreibzugriffe.
  try {
    const { jahre, verschoben } = await archiviereAbgeschlosseneJahre(DATA_FILE, new Date().getFullYear());
    if (verschoben > 0) {
      console.log(`📦 ${verschoben} Buchungen aus ${jahre.join(', ')} ins Archiv verschoben.`);
    }
  } catch (err) {
    // Das Archivieren ist Hausputz – es darf den Start nicht verhindern.
    console.warn('Archivieren übersprungen:', err instanceof Error ? err.message : err);
  }

  let stoppeSicherung: (() => void) | null = null;
  if (AUTOMATISCHE_SICHERUNG) {
    // Mit Archiv sichern: Eine Sicherung, die nur das laufende Jahr enthält,
    // wäre beim Wiederherstellen eine böse Überraschung.
    stoppeSicherung = starteSicherungsTakt(DATA_FILE, SICHERUNGEN_BEHALTEN, vollstaendigerStand);
    const geloescht = await raeumeImportSicherungen(DATA_FILE, SICHERUNGEN_BEHALTEN);
    if (geloescht > 0) console.log(`🧹 ${geloescht} alte Import-Sicherungen entfernt`);
  }

  if (ANMELDUNG_WARNUNG) {
    console.warn(`⚠️  ${ANMELDUNG_WARNUNG}`);
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`🥤 Getränkeverwaltung läuft auf Port ${PORT}`);
    console.log(`📁 Daten: ${DATA_FILE}`);
    console.log(`🖥️  Frontend: ${PUBLIC_DIR}`);
    console.log(`🔐 Anmeldung: ${ANMELDE_MODUS} (${BENUTZER.length} Benutzer konfiguriert)`);
    console.log(`💾 Automatische Sicherung: ${AUTOMATISCHE_SICHERUNG ? `täglich, ${SICHERUNGEN_BEHALTEN} Stück` : 'aus'}`);
    console.log(`🌐 Öffentliche Adresse: ${OEFFENTLICHE_URL || 'nicht gesetzt'}`);
  });

  /**
   * Home Assistant stoppt das Add-on mit SIGTERM. Ohne Zutun würde der Prozess
   * sofort sterben – auch mitten in einer Buchung. Deshalb: keine neuen
   * Verbindungen mehr annehmen, laufende Schreibvorgänge zu Ende bringen, dann
   * erst beenden. Der atomare Schreibvorgang schützt zusätzlich, aber so geht
   * nicht einmal die gerade laufende Buchung verloren.
   */
  let faehrtHerunter = false;
  const herunterfahren = (signal: string) => {
    if (faehrtHerunter) return;
    faehrtHerunter = true;
    console.log(`⏹️  ${signal} empfangen – fahre herunter …`);

    stoppeSicherung?.();
    server.close(() => console.log('   Keine offenen Verbindungen mehr.'));

    const wartenBisFertig = (versuche = 0) => {
      const offen = laufendeSchreibvorgaenge();
      if (offen === 0) {
        console.log('   Alle Daten geschrieben. Tschüss.');
        process.exit(0);
      }
      if (versuche >= 100) {
        console.warn(`   ${offen} Schreibvorgang/-vorgänge hängen – beende trotzdem.`);
        process.exit(0);
      }
      console.log(`   Warte auf ${offen} Schreibvorgang/-vorgänge …`);
      setTimeout(() => wartenBisFertig(versuche + 1), 100);
    };
    wartenBisFertig();
  };

  process.on('SIGTERM', () => herunterfahren('SIGTERM'));
  process.on('SIGINT', () => herunterfahren('SIGINT'));
}

start().catch(err => {
  if (!(err instanceof DatenDefektError)) {
    console.error('Start fehlgeschlagen:', err);
  }
  process.exit(1);
});
