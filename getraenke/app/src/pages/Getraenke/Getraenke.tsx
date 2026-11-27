import { Suspense, lazy, useMemo, useState } from 'react';
import type { AuthStatus, BesonderesEvent, BuchungMitName, EventPosition } from '../../types/getraenke';
import type { AddonConfig } from '../../hooks/useAddonConfig';
import type { ThemeSteuerung } from '../../hooks/useTheme';
import { useGetraenke } from '../../hooks/useGetraenke';
import { useSicherung } from '../../hooks/useSicherung';
import { Button, InlineNotice, useConfirm, useNotify } from '../../components/ui';
import { AppBar } from '../../shell/AppBar';
import { NavTabs } from '../../shell/NavTabs';
import { useView } from '../../shell/navigation';
import shell from '../../shell/Shell.module.css';
import { formatEuro } from './hilfen';
import { druckeEinkaufsliste, druckeEvent, einkaufslisteText } from './druck';
import { useEinkauf } from './useEinkauf';
import { useGruppenZustand } from './useGruppenZustand';
import { useScanBuchung } from './useScanBuchung';
import { useSchnellBuchung } from './useSchnellBuchung';
import { DialogHost, type DialogZustand } from './DialogHost';
import { ScanTab } from './ScanTab';
import { BestandTab } from './tabs/BestandTab';
import { EinkaufTab } from './tabs/EinkaufTab';
import { EventsTab } from './tabs/EventsTab';
import { MehrTab } from './tabs/MehrTab';
import { SortenTab } from './tabs/SortenTab';

// Chart.js ist der grösste Brocken – erst laden, wenn die Auswertung geöffnet wird.
const AuswertungTab = lazy(() => import('./tabs/AuswertungTab').then(m => ({ default: m.AuswertungTab })));

const DRUCK_BLOCKIERT = 'Das Druckfenster wurde vom Browser blockiert.';
const KOPIEREN_FEHLER = 'Kopieren nicht möglich. Bitte Liste manuell markieren.';

const fehlerText = (err: unknown, rueckfall: string) => (err instanceof Error && err.message ? err.message : rueckfall);

interface GetraenkeProps {
  auth: AuthStatus;
  config: AddonConfig;
  theme: ThemeSteuerung;
  /** Nach einem Import: die ganze Seite neu aufbauen. */
  onNeuLaden: () => void;
  onAbmelden: () => Promise<void>;
}

/**
 * Die Getränkeseite als schlanker Controller: Datenquelle, Navigation, der
 * eine offene Dialog und die Handgriffe, die mehrere Ansichten betreffen.
 * Die Ansichten selbst sind reine Darstellung.
 */
export const Getraenke: React.FC<GetraenkeProps> = ({ auth, config, theme, onNeuLaden, onAbmelden }) => {
  const daten = useGetraenke();
  const { sorten, bestand, einkaufsliste, oberkategorien, events, loading, error } = daten;
  const einkauf = useEinkauf(bestand, einkaufsliste);
  const gruppen = useGruppenZustand();
  const [view, setView] = useView();
  const [dialog, setDialog] = useState<DialogZustand | null>(null);
  const sicherung = useSicherung(onNeuLaden);
  const scan = useScanBuchung({ sorten, buchen: daten.buchen, updateSorte: daten.updateSorte });
  const notify = useNotify();
  const askConfirm = useConfirm();

  // Eine Gruppe zählt als eine Meldung, egal wie viele Marken darin stecken.
  const nachbestellen = einkaufsliste.sorten.length + einkaufsliste.gruppen.length;
  const kaestenImLager = useMemo(
    () => bestand.reduce((s, b) => s + Math.floor(b.lager / (b.sorte.flaschenProKasten || 1)), 0),
    [bestand],
  );

  // ±1 Kasten mit Pending-Schutz und „Rückgängig"-Meldung.
  const { pending, schnellBuchung } = useSchnellBuchung(daten.buchen, daten.stornieren);

  // --- Einkauf ---

  const [einkaufFehler, setEinkaufFehler] = useState<string | null>(null);
  const [einkaufBusy, setEinkaufBusy] = useState(false);

  const einkaufVerbuchen = async () => {
    const positionen = einkauf.zuBuchen();
    if (positionen.length === 0) {
      setEinkaufFehler('Keine Mengen erfasst.');
      return;
    }
    const { summeKaesten, summe } = einkauf;
    setEinkaufBusy(true);
    setEinkaufFehler(null);
    try {
      // Jede gebuchte Zeile fällt sofort aus dem Entwurf – siehe verbucheEinkauf.
      const frisch = await daten.verbucheEinkauf(positionen, einkauf.entferne);
      // Nur mit frischer Einkaufsliste zurück zur Empfehlung; sonst bleiben die Nullen stehen.
      if (frisch) einkauf.leeren();
      notify('ok', `Einkauf verbucht: ${summeKaesten} Kästen, ${formatEuro(summe)}`);
    } catch (err) {
      setEinkaufFehler(fehlerText(err, 'Fehler beim Verbuchen des Einkaufs'));
    } finally {
      setEinkaufBusy(false);
    }
  };

  const einkaufslisteKopieren = () => {
    // Ohne sicheren Kontext (http) gibt es keine Zwischenablage-API.
    if (!navigator.clipboard) {
      notify('error', KOPIEREN_FEHLER);
      return;
    }
    navigator.clipboard.writeText(einkaufslisteText(einkauf.zeilen))
      .then(() => notify('ok', 'Einkaufsliste in die Zwischenablage kopiert.'))
      .catch(() => notify('error', KOPIEREN_FEHLER));
  };

  // --- Events ---

  const positionsName = (item: EventPosition) => (
    item.typ === 'sorte' && item.sorteId
      ? sorten.find(s => s.id === item.sorteId)?.name ?? item.artikelName
      : item.artikelName
  );

  const eventLoeschen = async (event: BesonderesEvent) => {
    const ok = await askConfirm({
      title: 'Event löschen?',
      message: `„${event.name}" wirklich löschen?`,
      confirmLabel: 'Löschen',
      danger: true,
    });
    if (!ok) return;
    try {
      await daten.deleteEvent(event.id);
      notify('ok', `Event „${event.name}" gelöscht.`);
    } catch (err) {
      notify('error', fehlerText(err, 'Fehler beim Löschen des Events'));
    }
  };

  // --- Auswertung ---

  const buchungStornieren = async (b: BuchungMitName) => {
    const ok = await askConfirm({
      title: 'Buchung stornieren?',
      message: `Buchung für ${b.sorteName} stornieren?\n\nDer Bestand wird zurückgedreht. Die Buchung bleibt im Verlauf sichtbar.`,
      confirmLabel: 'Stornieren',
      danger: true,
    });
    if (!ok) return;
    try {
      await daten.stornieren(b.id);
      notify('ok', `Buchung für ${b.sorteName} storniert.`);
    } catch (err) {
      notify('error', fehlerText(err, 'Stornieren fehlgeschlagen'));
    }
  };

  // --- Ansichten ---

  const ansicht = () => {
    switch (view) {
      case 'bestand':
        return (
          <BestandTab
            bestand={bestand}
            oberkategorien={oberkategorien}
            einkaufsliste={einkaufsliste}
            gruppen={gruppen}
            pending={pending}
            onSchnell={(b, typ) => void schnellBuchung(b, typ)}
            onDetail={sorteId => setDialog({ art: 'sorteDetail', sorteId })}
            onInventur={() => setDialog({ art: 'inventur' })}
            onOberkategorien={() => setDialog({ art: 'oberkategorien' })}
            onNeueSorte={() => setDialog({ art: 'sorte', sorteId: null })}
          />
        );
      case 'einkauf':
        return (
          <EinkaufTab
            bestand={bestand}
            einkauf={einkauf}
            gruppen={gruppen}
            fehler={einkaufFehler}
            busy={einkaufBusy}
            onVerbuchen={() => void einkaufVerbuchen()}
            onKopieren={einkaufslisteKopieren}
            onDrucken={() => { if (!druckeEinkaufsliste(einkauf.zeilen)) notify('error', DRUCK_BLOCKIERT); }}
          />
        );
      case 'scan':
        return (
          <ScanTab
            sorten={sorten}
            feedback={scan.feedback}
            offeneCodes={scan.offeneCodes}
            busy={scan.busy}
            kopplung={scan.kopplung}
            onAssign={scan.handleAssignBarcode}
            onVerwerfen={scan.verwirfOffenen}
            onNeueSorte={offen => setDialog({
              art: 'sorte', sorteId: null, vorlage: scan.sorteVorlage(offen), ausScanCode: offen.code,
            })}
            oeffentlicheUrl={config.oeffentlicheUrl}
          />
        );
      case 'events':
        return (
          <EventsTab
            events={events}
            positionsName={positionsName}
            onNeu={() => setDialog({ art: 'event', eventId: null })}
            onBearbeiten={e => setDialog({ art: 'event', eventId: e.id })}
            onDrucken={e => { if (!druckeEvent(e, positionsName)) notify('error', DRUCK_BLOCKIERT); }}
            onLoeschen={e => void eventLoeschen(e)}
          />
        );
      case 'auswertung':
        return (
          <AuswertungTab
            buchungen={daten.buchungen}
            statistik={daten.statistik}
            kassenbericht={daten.kassenbericht}
            stale={daten.auswertungStale}
            laedt={daten.auswertungLaedt}
            fehler={daten.auswertungFehler}
            onLaden={daten.loadAuswertung}
            theme={theme.theme}
            onStornieren={buchungStornieren}
            onZurueck={() => setView('mehr')}
          />
        );
      case 'sorten':
        return (
          <SortenTab
            sorten={sorten}
            oberkategorien={oberkategorien}
            onBearbeiten={sorteId => setDialog({ art: 'sorte', sorteId })}
            onNeueSorte={() => setDialog({ art: 'sorte', sorteId: null })}
            onOberkategorien={() => setDialog({ art: 'oberkategorien' })}
            onZurueck={() => setView('mehr')}
          />
        );
      case 'mehr':
        return (
          <MehrTab
            onView={setView}
            onInventur={() => setDialog({ art: 'inventur' })}
            onOberkategorien={() => setDialog({ art: 'oberkategorien' })}
            onNeueSorte={() => setDialog({ art: 'sorte', sorteId: null })}
            sicherungBusy={sicherung.busy}
            onExport={() => void sicherung.exportieren()}
            onImport={file => void sicherung.importieren(file)}
            designModus={theme.modus}
            onDesignModus={theme.setModus}
            oeffentlicheUrl={config.oeffentlicheUrl}
            benutzer={auth.benutzer}
            onAbmelden={() => void onAbmelden()}
            untertitel={config.untertitel}
          />
        );
    }
  };

  return (
    <>
      <header className={shell.kopf}>
        <AppBar
          titel={config.titel}
          nachbestellen={nachbestellen}
          kaesten={kaestenImLager}
          oeffentlicheUrl={config.oeffentlicheUrl}
        />
        <NavTabs view={view} onChange={setView} />
      </header>

      {auth.warnung && (
        <InlineNotice tone="error" icon="fa-triangle-exclamation" className={shell.warnung}>
          {auth.warnung}
        </InlineNotice>
      )}

      <main className={shell.inhalt}>
        {loading ? (
          <div className={shell.laden}>
            <i className="fas fa-spinner fa-spin" aria-hidden="true"></i> Lade Daten…
          </div>
        ) : error ? (
          <div className={shell.ladeFehler}>
            <InlineNotice tone="error">{error}</InlineNotice>
            <Button icon="fa-rotate-right" onClick={() => void daten.neuLaden()}>Erneut laden</Button>
          </div>
        ) : (
          <Suspense fallback={<div className={shell.laden}><i className="fas fa-spinner fa-spin" aria-hidden="true"></i> Lade…</div>}>
            {ansicht()}
          </Suspense>
        )}
      </main>

      <DialogHost
        dialog={dialog}
        setDialog={setDialog}
        daten={daten}
        gruppen={gruppen}
        onSorteAusScan={scan.sorteAusScanAngelegt}
      />
    </>
  );
};
