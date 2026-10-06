import { useEffect, useRef, useState } from 'react';
import type { Sorte, ProduktInfo } from '../../types/getraenke';
import type { ScanKopplung } from '../../hooks/useScanKopplung';
import { tritteScanSitzungBei, meldeScan } from '../../services/api';
import { Button, InlineNotice, Segmented, ViewHeader, cx } from '../../components/ui';
import { ScanOffeneCodes } from './tabs/ScanOffeneCodes';
import styles from './ScanTab.module.css';

/** Kurze Rückmeldung zur letzten Buchung. */
export interface ScanFeedback {
  type: 'ok' | 'error';
  message: string;
}

/**
 * Ein gescannter Code, den keine Sorte kennt. Diese bleiben als Liste stehen,
 * bis sie zugeordnet oder verworfen werden – ein schnell scannendes Handy
 * liefert mehrere unbekannte Codes hintereinander, und jeder einzelne soll
 * zuordenbar bleiben.
 */
export interface OffenerCode {
  code: string;
  /** Läuft die Abfrage der Produktdatenbank gerade noch? */
  produktLaeuft: boolean;
  /** Ist der Lookup überhaupt eingeschaltet? Sonst keine Hinweise dazu zeigen. */
  produktAktiv: boolean;
  /** Treffer aus der öffentlichen Produktdatenbank. */
  produkt: ProduktInfo | null;
  /** Vorgeschlagene Sorte, abgeleitet aus dem Produktnamen. */
  vorschlagSorteId: number | null;
  produktFehler: string | null;
}

interface ScanTabProps {
  sorten: Sorte[];
  feedback: ScanFeedback | null;
  offeneCodes: OffenerCode[];
  busy: boolean;
  kopplung: ScanKopplung;
  onAssign: (code: string, sorteId: number) => void;
  onVerwerfen: (code: string) => void;
  /** Öffnet das Sorten-Formular, vorbelegt aus dem Produkt-Lookup. */
  onNeueSorte: (offen: OffenerCode) => void;
  /** Öffentliche Adresse aus den Add-on-Optionen, leer wenn nicht gesetzt. */
  oeffentlicheUrl: string;
}

/**
 * `direkt`    – dieses Gerät scannt und bucht (wie bisher)
 * `empfangen` – dieses Gerät bucht, gescannt wird auf einem gekoppelten Handy
 * `senden`    – dieses Gerät ist nur Scanner für ein gekoppeltes Gerät
 */
type ScanModus = 'direkt' | 'empfangen' | 'senden';

const MODI: { id: ScanModus; label: string; icon: string }[] = [
  { id: 'direkt', label: 'Hier scannen', icon: 'fa-barcode' },
  { id: 'empfangen', label: 'Handy koppeln', icon: 'fa-laptop' },
  { id: 'senden', label: 'Als Scanner', icon: 'fa-mobile-screen-button' },
];

const MODUS_TEXT: Record<ScanModus, string> = {
  direkt: 'Barcode einer Flasche scannen – es wird automatisch 1 Kasten dieser Sorte ins Lager gebucht.',
  empfangen: 'Ein gekoppeltes Handy scannt, gebucht wird hier. Praktisch, wenn dieses Gerät keine Kamera hat.',
  senden: 'Dieses Gerät scannt nur und schickt die Codes weiter – gebucht wird auf dem gekoppelten Gerät.',
};

/** Damit ein Reload am Handy nicht die Verbindung kostet. */
const SENDER_SCHLUESSEL = 'getraenke.scanSender';

const ladeSender = (): string | null => {
  try {
    return sessionStorage.getItem(SENDER_SCHLUESSEL);
  } catch {
    return null;
  }
};

const merkeSender = (id: string | null): void => {
  try {
    if (id) sessionStorage.setItem(SENDER_SCHLUESSEL, id);
    else sessionStorage.removeItem(SENDER_SCHLUESSEL);
  } catch {
    /* privater Modus o.ä. */
  }
};

// Minimale Typen für die native BarcodeDetector-API (noch nicht in lib.dom).
interface DetectedBarcode { rawValue: string }
interface BarcodeDetectorLike { detect(source: CanvasImageSource): Promise<DetectedBarcode[]> }
interface BarcodeDetectorCtor { new (options?: { formats?: string[] }): BarcodeDetectorLike }

const getDetectorCtor = (): BarcodeDetectorCtor | undefined =>
  (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;

/** Verständlicher Grund, warum die Kamera nicht startet. */
const kameraFehlerText = (err: unknown): string => {
  const name = err instanceof DOMException || err instanceof Error ? err.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Zugriff auf die Kamera abgelehnt – vom Browser oder, im Home-Assistant-Fenster, durch die '
        + 'Einbettung. Die Kamera-Freigabe in den Website-Einstellungen des Browsers prüfen.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'Keine Kamera gefunden.';
    case 'NotReadableError':
    case 'AbortError':
      return 'Die Kamera lässt sich nicht öffnen – wird sie gerade von einer anderen App oder einem anderen Tab benutzt?';
    default:
      return 'Kamera nicht verfügbar.';
  }
};

/**
 * Die öffentliche Adresse, sofern sie dort weiterhilft, wo die Kamera hier
 * scheitert: Sie muss selbst einen sicheren Kontext bieten (https, oder
 * localhost) und woanders hinführen als die gerade geöffnete Seite.
 */
const kameraTaugleAdresse = (url: string): string | null => {
  if (!url) return null;
  try {
    const ziel = new URL(url);
    if (ziel.protocol !== 'https:' && ziel.hostname !== 'localhost') return null;
    if (ziel.origin === window.location.origin) return null;
    return url;
  } catch {
    return null;
  }
};

export const ScanTab: React.FC<ScanTabProps> = ({
  sorten,
  feedback,
  offeneCodes,
  busy,
  kopplung,
  onAssign,
  onVerwerfen,
  onNeueSorte,
  oeffentlicheUrl,
}) => {
  // Ohne sicheren Kontext (https oder localhost) gibt der Browser weder Kamera
  // noch BarcodeDetector heraus – das ist dann keine Frage des Browsers.
  const sichererKontext = window.isSecureContext;
  const supported = typeof getDetectorCtor() === 'function';
  const alternativeAdresse = kameraTaugleAdresse(oeffentlicheUrl);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | undefined>(undefined);
  const lastRef = useRef<{ code: string; t: number }>({ code: '', t: 0 });
  /**
   * Laufnummer des Kamera-Loops. Jeder Start bekommt eine eigene, `stop()`
   * zählt weiter. Ein Loop, der nach einem `await` eine fremde Nummer sieht,
   * ist überholt und hört auf – sonst liefe er nach dem Stoppen weiter, ein
   * zweiter Start stapelte einen zweiten Loop darauf, und ein letztes Bild im
   * Video löste denselben Code wieder und wieder aus.
   */
  const laufRef = useRef(0);
  const startetRef = useRef(false);
  const [startet, setStartet] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  /** Sortenauswahl je offenem Code – eine pro Zeile. */
  const [auswahl, setAuswahl] = useState<Record<string, number | ''>>({});

  // Beim Öffnen in den Modus zurückfallen, der noch läuft.
  const [modus, setModus] = useState<ScanModus>(() => {
    if (ladeSender()) return 'senden';
    return kopplung.sitzung ? 'empfangen' : 'direkt';
  });

  // Sender-Seite (Handy)
  const [koppelEingabe, setKoppelEingabe] = useState('');
  const [sendeSitzungId, setSendeSitzungId] = useState<string | null>(() => ladeSender());
  const [gesendet, setGesendet] = useState<{ code: string; fehler: boolean }[]>([]);
  const [koppelFehler, setKoppelFehler] = useState<string | null>(null);

  const stop = () => {
    // Laufenden Loop und einen noch wartenden Start gleichermassen entwerten.
    laufRef.current++;
    startetRef.current = false;
    if (rafRef.current !== undefined) cancelAnimationFrame(rafRef.current);
    rafRef.current = undefined;
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    // Ohne Quelle hält das Video kein letztes Bild mehr fest.
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.srcObject = null;
    }
    setStartet(false);
    setScanning(false);
  };

  // Kamera beim Verlassen der Ansicht freigeben.
  useEffect(() => () => stop(), []);

  // Beim Moduswechsel ebenfalls – sonst leuchtet die Kamera im Hintergrund weiter.
  useEffect(() => { stop(); }, [modus]);

  // Auswahl mit der Liste synchron halten: neue Codes bekommen einen leeren
  // Eintrag, erledigte fliegen raus. Sobald der Lookup einen Vorschlag liefert,
  // wird er übernommen – aber nur in eine noch leere Auswahl, damit eine von
  // Hand getroffene Entscheidung nicht überschrieben wird.
  useEffect(() => {
    setAuswahl(prev => {
      const naechste: Record<string, number | ''> = {};
      let geaendert = false;

      for (const offen of offeneCodes) {
        const bisher = prev[offen.code];
        if (bisher === undefined) {
          naechste[offen.code] = offen.vorschlagSorteId ?? '';
          geaendert = true;
        } else if (bisher === '' && offen.vorschlagSorteId != null) {
          naechste[offen.code] = offen.vorschlagSorteId;
          geaendert = true;
        } else {
          naechste[offen.code] = bisher;
        }
      }

      if (Object.keys(prev).length !== Object.keys(naechste).length) geaendert = true;
      return geaendert ? naechste : prev;
    });
  }, [offeneCodes]);

  // --- Sender: Codes ans gekoppelte Gerät schicken ---

  const verbinden = async () => {
    const code = koppelEingabe.trim();
    if (!/^\d{6}$/.test(code)) {
      setKoppelFehler('Bitte den sechsstelligen Code vom anderen Gerät eingeben.');
      return;
    }
    try {
      const { id } = await tritteScanSitzungBei(code);
      merkeSender(id);
      setSendeSitzungId(id);
      setKoppelFehler(null);
      setGesendet([]);
    } catch (err) {
      setKoppelFehler(err instanceof Error ? err.message : 'Kopplung fehlgeschlagen.');
    }
  };

  const trennen = () => {
    stop();
    merkeSender(null);
    setSendeSitzungId(null);
    setKoppelEingabe('');
    setKoppelFehler(null);
    setGesendet([]);
  };

  const sendeCode = async (code: string) => {
    if (!sendeSitzungId) return;
    try {
      await meldeScan(sendeSitzungId, code);
      // Kurzes Rütteln als Rückmeldung – man schaut beim Scannen nicht aufs Display.
      navigator.vibrate?.(60);
      setKoppelFehler(null);
      setGesendet(prev => [{ code, fehler: false }, ...prev].slice(0, 10));
    } catch (err) {
      setGesendet(prev => [{ code, fehler: true }, ...prev].slice(0, 10));
      setKoppelFehler(err instanceof Error ? err.message : 'Code konnte nicht gesendet werden.');
    }
  };

  // --- Gemeinsamer Einstieg für Kamera und manuelle Eingabe ---

  const verarbeiteCode = (code: string) => {
    const c = code.trim();
    if (!c) return;
    if (modus === 'senden') {
      void sendeCode(c);
      return;
    }
    kopplung.verarbeite(c);
  };

  // Der Kamera-Loop greift über einen Ref zu, damit ein Moduswechsel ihn nicht
  // neu starten muss.
  const verarbeiteRef = useRef(verarbeiteCode);
  useEffect(() => { verarbeiteRef.current = verarbeiteCode; });

  const start = async () => {
    // Läuft schon oder wartet noch auf die Freigabe: kein zweiter Loop.
    if (startetRef.current || streamRef.current) return;
    const Ctor = getDetectorCtor();
    if (!Ctor) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Dieser Browser bietet hier keinen Kamerazugriff.');
      return;
    }

    startetRef.current = true;
    const lauf = ++laufRef.current;
    const ueberholt = () => lauf !== laufRef.current;
    setStartet(true);
    setCamError(null);

    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (ueberholt()) {
        // Während der Freigabe-Abfrage gestoppt oder die Ansicht verlassen.
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) {
        stop();
        return;
      }
      video.srcObject = stream;
      await video.play();
      if (ueberholt()) return; // stop() hat bereits aufgeräumt

      startetRef.current = false;
      setStartet(false);
      setScanning(true);

      const detector = new Ctor({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'qr_code'] });
      const tick = async () => {
        if (ueberholt()) return;
        const aktuell = videoRef.current;
        if (aktuell && aktuell.srcObject && aktuell.readyState >= 2) {
          try {
            const codes = await detector.detect(aktuell);
            // Während detect() gestoppt: Ergebnis verwerfen, nicht mehr buchen.
            if (ueberholt()) return;
            const value = codes[0]?.rawValue?.trim();
            if (value) {
              const now = Date.now();
              // Gleichen Code nicht mehrfach in 2,5 s feuern (Doppelbuchung vermeiden).
              if (value !== lastRef.current.code || now - lastRef.current.t > 2500) {
                lastRef.current = { code: value, t: now };
                verarbeiteRef.current(value);
              }
            }
          } catch { /* einzelne Frames ignorieren */ }
        }
        if (ueberholt()) return;
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      if (ueberholt()) {
        // Abgebrochener Start (z. B. play() durch stop() unterbrochen) – kein Fehler.
        stream?.getTracks().forEach(t => t.stop());
        return;
      }
      stop();
      setCamError(kameraFehlerText(err));
    }
  };

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    verarbeiteCode(manualCode);
    setManualCode('');
  };

  const scannerSichtbar = modus === 'direkt' || (modus === 'senden' && sendeSitzungId !== null);
  const offenSichtbar = modus !== 'senden' && offeneCodes.length > 0;

  return (
    <>
      <ViewHeader title="Scannen" meta="1 Scan = 1 Kasten" />

      <div className={styles.modus}>
        <Segmented<ScanModus>
          label="Scan-Modus"
          block
          iconsNurDesktop
          value={modus}
          onChange={setModus}
          options={MODI.map(m => ({ value: m.id, label: m.label, icon: m.icon }))}
        />
        <p className={styles.modusText}>
          {MODUS_TEXT[modus]}
          {offenSichtbar && <strong className={styles.offenZahl}> · {offeneCodes.length} offen</strong>}
        </p>
      </div>

      <div className={cx(styles.raster, offenSichtbar && styles.rasterZweispaltig)}>
        <div className={styles.spalte}>
          {/* Rückmeldung der Buchung – nur auf dem buchenden Gerät. */}
          {modus !== 'senden' && feedback && (
            <InlineNotice tone={feedback.type === 'ok' ? 'ok' : 'error'}>{feedback.message}</InlineNotice>
          )}

          {/* Empfänger: Kopplungscode anzeigen und auf Scans warten */}
          {modus === 'empfangen' && (
            <>
              {kopplung.fehler && <InlineNotice tone="error">{kopplung.fehler}</InlineNotice>}

              {!kopplung.sitzung ? (
                <>
                  <p className={styles.text}>
                    Startet eine Kopplung und zeigt einen Code an. Am Handy: <strong>Getränke → Scannen →
                    Als Scanner</strong>, dort den Code eingeben.
                  </p>
                  <div><Button variant="primary" icon="fa-link" onClick={kopplung.starten}>Kopplung starten</Button></div>
                </>
              ) : (
                <>
                  <div className={styles.koppelCode}>
                    <span>Code am Handy eingeben</span>
                    <strong>{kopplung.sitzung.koppelCode}</strong>
                  </div>

                  <div className={cx(styles.status, kopplung.gekoppelt && styles.verbunden)}>
                    <i className={`fas ${kopplung.gekoppelt ? 'fa-circle-check' : 'fa-spinner fa-spin'}`} aria-hidden="true"></i>
                    {kopplung.gekoppelt
                      ? 'Handy verbunden – jede gescannte Flasche wird hier gebucht.'
                      : 'Warte auf das Handy…'}
                  </div>

                  {kopplung.empfangen.length > 0 && (
                    <ul className={styles.liste} aria-label="Empfangene Codes">
                      {kopplung.empfangen.map((code, i) => (
                        <li key={`${code}-${i}`}><i className="fas fa-arrow-down" aria-hidden="true"></i> {code}</li>
                      ))}
                    </ul>
                  )}

                  <div><Button icon="fa-link-slash" onClick={kopplung.beenden}>Kopplung beenden</Button></div>
                </>
              )}
            </>
          )}

          {/* Sender: mit dem angezeigten Code verbinden */}
          {modus === 'senden' && !sendeSitzungId && (
            <>
              <p className={styles.text}>
                Den sechsstelligen Code eingeben, der auf dem buchenden Gerät unter
                <strong> Handy koppeln</strong> steht.
              </p>
              <div className={styles.formZeile}>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={koppelEingabe}
                  onChange={e => setKoppelEingabe(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  aria-label="Kopplungscode"
                  className={styles.koppelEingabe}
                />
                <Button variant="primary" icon="fa-link" onClick={verbinden} disabled={koppelEingabe.length !== 6}>
                  Verbinden
                </Button>
              </div>
              {koppelFehler && <InlineNotice tone="error">{koppelFehler}</InlineNotice>}
            </>
          )}

          {modus === 'senden' && sendeSitzungId && (
            <>
              <div className={cx(styles.status, styles.verbunden)}>
                <i className="fas fa-circle-check" aria-hidden="true"></i> Verbunden – gescannte Codes gehen ans andere Gerät.
              </div>
              {koppelFehler && <InlineNotice tone="error">{koppelFehler}</InlineNotice>}
              {gesendet.length > 0 && (
                <ul className={styles.liste} aria-label="Gesendete Codes">
                  {gesendet.map((e, i) => (
                    <li key={`${e.code}-${i}`} className={e.fehler ? styles.listeFehler : undefined}>
                      <i className={`fas ${e.fehler ? 'fa-circle-exclamation' : 'fa-paper-plane'}`} aria-hidden="true"></i> {e.code}
                    </li>
                  ))}
                </ul>
              )}
              <div><Button icon="fa-link-slash" onClick={trennen}>Trennen</Button></div>
            </>
          )}

          {/* Kamera-Scanner */}
          {scannerSichtbar && (!sichererKontext ? (
            <InlineNotice tone="error">
              Die Kamera gibt es nur über eine sichere Verbindung (<strong>https</strong>) – diese Seite ist
              über http geöffnet, da gibt der Browser sie nicht frei.{' '}
              {modus === 'senden' ? (
                <>Bitte den Code unten manuell eingeben oder die App am Handy über eine https-Adresse öffnen.</>
              ) : (
                <>
                  Bitte den Code unten manuell eingeben – oder unter <strong>Handy koppeln</strong> ein Handy als
                  Scanner verwenden, das die App über https geöffnet hat.
                </>
              )}
            </InlineNotice>
          ) : supported ? (
            <>
              <div className={styles.kamera}>
                <video ref={videoRef} className={styles.video} muted playsInline />
                {!scanning && <div className={styles.kameraAus}><i className="fas fa-camera" aria-hidden="true"></i> Kamera aus</div>}
                {scanning && <div className={styles.fadenkreuz} />}
              </div>
              <div>
                {scanning ? (
                  <Button icon="fa-stop" onClick={stop}>Stoppen</Button>
                ) : startet ? (
                  // Wartet auf die Freigabe – abbrechen geht, ein zweiter Start nicht.
                  <Button icon="fa-spinner fa-spin" onClick={stop}>Kamera startet… abbrechen</Button>
                ) : (
                  <Button variant="primary" icon="fa-camera" onClick={start}>Kamera starten</Button>
                )}
              </div>
              {camError && <InlineNotice tone="error">{camError}</InlineNotice>}
            </>
          ) : (
            <InlineNotice tone="error">
              Dieser Browser unterstützt keinen Kamera-Barcode-Scanner (z. B. iPhone/Safari). Bitte den Code
              unten manuell eingeben – oder unter <strong>Handy koppeln</strong> ein Android-Handy als
              Scanner verwenden.
            </InlineNotice>
          ))}

          {/* Ausweg über die öffentliche Adresse – nur wenn sie dort wirklich hilft. */}
          {scannerSichtbar && alternativeAdresse && (!sichererKontext || camError) && (
            <InlineNotice tone="info" icon="fa-up-right-from-square">
              Kamera blockiert? Über die öffentliche Adresse geht es:{' '}
              <a href={alternativeAdresse} target="_blank" rel="noopener noreferrer">{alternativeAdresse}</a>
            </InlineNotice>
          )}

          {/* Manuelle Eingabe */}
          {scannerSichtbar && (
            <form onSubmit={submitManual} className={styles.formZeile}>
              <input
                type="text"
                inputMode="numeric"
                value={manualCode}
                onChange={e => setManualCode(e.target.value)}
                placeholder="Barcode manuell eingeben…"
                aria-label="Barcode manuell eingeben"
                className={styles.manuellFeld}
              />
              <Button type="submit" icon="fa-keyboard" disabled={busy || !manualCode.trim()}>
                {modus === 'senden' ? 'Senden' : 'Einbuchen'}
              </Button>
            </form>
          )}
        </div>

        {/* Unbekannte Codes → jeder einzeln einer Sorte zuzuordnen */}
        {offenSichtbar && (
          <ScanOffeneCodes
            offeneCodes={offeneCodes}
            sorten={sorten}
            auswahl={auswahl}
            onAuswahl={(code, wert) => setAuswahl(prev => ({ ...prev, [code]: wert }))}
            busy={busy}
            onAssign={onAssign}
            onVerwerfen={onVerwerfen}
            onNeueSorte={onNeueSorte}
          />
        )}
      </div>
    </>
  );
};
