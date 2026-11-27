# Getränkeverwaltung

Getränkebestand, Einkauf, Events und Kassenbericht – ausgelagert aus
der Feuerwehr-Einsatzstatistik in ein eigenständiges Home-Assistant-Add-on.

## Was das Add-on kann

| Tab | Inhalt |
| --- | --- |
| **Bestand** | Kästen pro Sorte im Lager als dichte Tabelle, nach Oberkategorien gruppiert (zuklappbar), Schnellbuchung ±1 Kasten mit „Rückgängig", Bestellmarker |
| **Einkauf** | Kompletten Einkauf mit Menge und Preis je Kasten ins Lager buchen; vorausgefüllt mit der Bestellempfehlung, zeigt standardmässig nur, was nachbestellt werden soll; Einkaufsliste kopieren und drucken |
| **Scannen** | Flaschen-Barcode scannen → 1 Kasten dieser Sorte ins Lager; wahlweise mit einem Handy als gekoppeltem Scanner; unbekannte Codes werden in einer offenen Produktdatenbank nachgeschlagen und lassen sich einer Sorte zuordnen |
| **Events** | Sommerfest & Co. mit eigener Einkaufsliste (Getränkesorten + freie Artikel), druckbar |
| **Auswertung** | Kassenbericht (Einnahmen/Ausgaben/Gewinn, Schwund), Verbrauch und Kasse pro Monat, die letzten 50 Buchungen mit Storno |
| **Sorten** | Stammdaten aller Sorten in einer Tabelle – antippen zum Bearbeiten |
| **Mehr** | Inventur, Oberkategorien, Neue Sorte, Sicherung, Import, Design, Abmelden |

## Bedienung

### Navigation

- **Handy:** Unten steht eine feste Leiste mit **Bestand · Einkauf · Scannen ·
  Events · Mehr**. Auswertung und Sorten liegen unter **Mehr**; von dort führt
  oben links „Mehr" wieder zurück.
- **Desktop** (ab 768 px Breite): Die Tabs stehen oben unter der Kopfzeile –
  **Bestand · Einkauf · Scannen · Events · Auswertung · Sorten · Mehr**.
- Die Kopfzeile zeigt rechts den Lagerstand auf einen Blick, etwa
  „3 nachbestellen · 42 K": wie viele Sorten bzw. Gruppen nachzubestellen sind
  (rot, sobald es mindestens eine ist) und wie viele volle Kästen im Lager
  stehen. Auf dem Desktop steht daneben **Extern öffnen**, wenn
  `oeffentliche_url` gesetzt ist.
- Die gewählte Ansicht steht in der Adresse (`…#einkauf`); ein Neuladen landet
  wieder dort.

### Mehr

| Gruppe | Einträge |
| --- | --- |
| (nur Handy) | Auswertung, Sorten verwalten |
| Bestand | Inventur, Oberkategorien, Neue Sorte |
| Daten | Sicherung herunterladen, Daten importieren (ersetzt alle Daten und leert das Archiv) |
| Ansicht | Design **System / Hell / Dunkel**, Extern öffnen (nur mit `oeffentliche_url`) |
| Konto | „Angemeldet als …" und **Abmelden** – nur bei aktiver Anmeldung |

„System" folgt der Hell/Dunkel-Einstellung des Geräts, auch im laufenden
Betrieb. Gespeichert wird nur eine ausdrückliche Wahl, und zwar im Browser –
jedes Gerät hat also seine eigene.

### Bestand

Eine Zeile je Sorte: Name, **Lager / Soll** (etwa „3 +9 Fl / 4" – 3 volle
Kästen, 9 einzelne Flaschen, Soll 4) und die Knöpfe **−** und **+**. Rot heisst:
unter der Warnschwelle. Am Desktop stehen zusätzlich Kategorie, Bestellmenge,
Gebinde und Preise; auf dem Handy zeigt ein kleiner Einkaufswagen mit Zahl,
dass die Sorte auf der Einkaufsliste steht. Sorten, die auf den Soll ihrer
Gruppe einzahlen, zeigen „/ –" statt eines eigenen Solls.

**±1 mit Rückgängig:** Jeder Tipp auf − oder + bucht sofort einen Kasten. Unten
erscheint fünf Sekunden lang „−1 K Cola · Rückgängig"; **Rückgängig** storniert
genau diese Buchung (sie bleibt im Verlauf als storniert sichtbar). Bei mehreren
schnellen Tipps gibt es je Buchung eine eigene Meldung, höchstens drei stehen
gleichzeitig da. Solange eine Buchung für eine Sorte noch unterwegs ist, sind
ihre Knöpfe kurz gesperrt – ein Doppeltipp bucht nicht doppelt.

**Zeile antippen** öffnet die Sorte: Lager, Soll, Warnschwelle, Oberkategorie
und Empfehlung auf einen Blick, darunter eine Buchung von Hand (Eingang,
Ausgang oder Schwund, Menge in Kästen, Notiz) und die Aktionen **Bestand
korrigieren**, **Sorte bearbeiten**, **Ausblenden** und **Löschen** (siehe
[Sorten ausblenden und löschen](#sorten-ausblenden-und-löschen)).

### Zuklappbare Gruppen

Gibt es Oberkategorien, hat jede Gruppe eine Kopfzeile – im Bestand, im Einkauf
und in der Inventur. Ein Tipp auf die Kopfzeile klappt die Gruppe zu oder auf.
Der Zustand gilt für alle drei Ansichten gemeinsam und wird im Browser gemerkt;
neu sind alle Gruppen offen.

Eine zugeklappte Gruppe zeigt in der Kopfzeile weiterhin alles Wichtige:

- im **Bestand** die Summe in Kästen, die Warnschwelle, ein rotes
  Warndreieck, wenn die Gruppe darunter liegt, und den offenen Gruppenbedarf
  (Einkaufswagen mit Zahl) – eine Warnung verschwindet also nie im Zugeklappten
- im **Einkauf** den Gruppenbedarf („noch 3 von 5 K zu verteilen") und, wenn in
  der Gruppe schon etwas erfasst ist, „· 4 K erfasst"

## Installation

1. In Home Assistant: **Einstellungen → Add-ons → Add-on-Store**
2. Oben rechts **⋮ → Repositories** und die URL dieses Repositories eintragen
3. Add-on **Getränkeverwaltung** auswählen und **Installieren**
4. **Starten** – danach erscheint „Getränke" in der Seitenleiste

## Konfiguration

Alles wird im Add-on-Store unter **Konfiguration** eingestellt – es gibt keine
Einstellung, für die man in Dateien müsste.

```yaml
titel: FF Musterdorf – Getränke
untertitel: Lagerbestand, Einkauf & Kassenbericht
anmeldung: immer
sitzungsdauer_tage: 30
benutzer:
  - name: cedric
    passwort: EinLangesPasswort
  - name: kasse
    passwort: NochEinsAnderes
produkt_lookup: true
automatische_sicherung: true
sicherungen_behalten: 14
log_level: info
oeffentliche_url: https://getraenke.example.de
```

| Option | Bedeutung |
| --- | --- |
| `titel` | Überschrift in der Kopfleiste und im Browser-Tab |
| `untertitel` | Kleine Zeile in der Anmeldemaske und unten unter **Mehr**, darf leer bleiben |
| `anmeldung` | Wann die Anmeldemaske kommt – siehe unten |
| `sitzungsdauer_tage` | Wie lange man angemeldet bleibt (1–365, Standard 30) |
| `benutzer` | Liste aus Name + Passwort; über **+** kommen weitere dazu |
| `produkt_lookup` | Unbekannte Barcodes bei Open Food Facts nachschlagen (Standard `true`) |
| `automatische_sicherung` | Täglich eine Kopie in `/data/sicherungen` ablegen (Standard `true`) |
| `sicherungen_behalten` | Wie viele Tagessicherungen aufgehoben werden (1–365, Standard 14) |
| `log_level` | Ab `warning` werden keine Request-Logs mehr geschrieben |
| `oeffentliche_url` | Adresse, unter der das Add-on von aussen erreichbar ist – optional, siehe unten |

### Öffentliche Adresse (`oeffentliche_url`)

Wer das Add-on zusätzlich über eine eigene Adresse erreichbar gemacht hat – etwa
`https://getraenke.example.de` über einen Reverse Proxy oder Cloudflare Tunnel
auf Port 8099 –, trägt sie hier ein. Das Add-on selbst stellt dabei nichts
bereit, es kennt die Adresse nur:

- Es erscheint **Extern öffnen** – auf dem Desktop als Knopf rechts in der
  Kopfleiste, auf dem Handy unter **Mehr** (mit der Adresse darunter). Der Link
  öffnet die App in einem neuen Tab.
- Im Scannen-Tab wird sie als Ausweg angeboten, wenn die Kamera hier nicht geht
  (siehe „Barcode-Scanner").

Die Eingabe wird beim Start bereinigt: Ohne `https://` davor wird `https://`
angenommen, Benutzername und Passwort in der Adresse werden entfernt, ein
Schrägstrich am Ende fällt weg. Andere Schemata als `http`/`https` und
ungültige Adressen werden mit einer Warnung im Protokoll ignoriert. Welche
Adresse gilt, steht beim Start im Protokoll („Öffentliche Adresse: …").

> Über diese Adresse fehlt der Home-Assistant-Login – davor steht nur noch die
> Anmeldung des Add-ons. `anmeldung` also nicht auf `aus` stellen (siehe
> „Sicherheit").

## Anmeldung

Das Add-on bringt eine eigene Benutzeranmeldung mit. Die Konten stehen in den
Add-on-Optionen – ein Eintrag pro Person, angelegt über das **+** in der
Benutzerliste. Passwörter werden im Konfigurationsdialog verdeckt eingegeben.

| `anmeldung` | Verhalten |
| --- | --- |
| `immer` (Standard) | Anmeldemaske überall, auch im Ingress-Panel |
| `nur_direktzugriff` | Im Ingress-Panel reicht der Home-Assistant-Login; über Port 8099 bzw. eine eigene Subdomain wird angemeldet |
| `aus` | Keine Anmeldung – nur sinnvoll, wenn ausschliesslich der Ingress genutzt wird |

Nach dem ersten Start gilt `admin` / `bitte-aendern`. **Sofort ändern** – solange
das Standardpasswort gesetzt ist, steht ein roter Warnbalken unter der Kopfzeile
und eine Warnung im Add-on-Log.

Weitere Details:

- Die Anmeldung bleibt `sitzungsdauer_tage` lang bestehen, auch über Neustarts
  und Add-on-Updates hinweg. Der dafür nötige Schlüssel liegt in
  `/data/.session-secret`.
- Wird ein Benutzer aus den Optionen entfernt, ist dessen Sitzung sofort
  ungültig. Ein Passwortwechsel beendet laufende Sitzungen dagegen **nicht** –
  wer alle rauswerfen will, löscht `/data/.session-secret` und startet neu.
- Nach 10 Fehlversuchen ist die Anmeldung von dieser IP aus 15 Minuten gesperrt.
- Ist `anmeldung` eingeschaltet, aber **kein** Benutzer hinterlegt, läuft das
  Add-on offen weiter (sonst käme niemand mehr rein) und zeigt einen Warnbalken.

Wer angemeldet ist, steht unter **Mehr → Konto**; dort wird auch abgemeldet.
Läuft die Sitzung ab, kommt die Anmeldemaske mit dem Hinweis „Die Sitzung ist
abgelaufen".

## Oberkategorien – mehrere Marken unter einem Dach

Eine Oberkategorie fasst Marken zusammen: **Bier** über Augustiner, Tegernseer
und was gerade zum Probieren dasteht. Jede Marke bleibt eine eigene Sorte mit
eigenen Barcodes, eigenem Preis und eigenem Bestand – die Klammer sitzt darüber.

Der Nutzen steckt im **Soll-Bestand der Gruppe**: Nachbestellt wird, wenn
insgesamt zu wenig Bier da ist – nicht sobald eine einzelne Marke leer ist. Ein
Sixpack, das einmal zum Probieren gekauft wurde, soll schliesslich nicht ewig auf
der Einkaufsliste stehen.

Anzulegen über **Oberkategorien** – im Kopf von Bestand (Desktop) und Sorten
oder unter **Mehr**. Beim Anlegen einer Sorte wählt man sie im Feld
**Oberkategorie**.

### Wer zahlt auf den Gruppen-Soll ein

| Sorte | Verhalten |
| --- | --- |
| in einer Gruppe, **ohne** eigenen Soll-Bestand | zählt auf den Gruppen-Soll, löst selbst nichts aus |
| in einer Gruppe, **mit** eigenem Soll-Bestand | wird einzeln nachbestellt und zählt **nicht** auf die Gruppe |
| ohne Gruppe, mit Soll-Bestand | wie bisher einzeln |
| ohne Gruppe, ohne Soll-Bestand | taucht nie in der Einkaufsliste auf |

Die zweite Zeile ist Absicht: Ein Stammbier mit eigenem Soll wird ohnehin
nachbestellt. Zählte es auch noch auf die Gruppe, käme es doppelt in den Einkauf.

Wählt man beim Anlegen eine Oberkategorie und lässt den Soll-Bestand leer, ist
die Vorgabe deshalb **0** – die Sorte zahlt dann auf die Gruppe ein. Ohne Gruppe
bleibt die Vorgabe bei 4 Kästen.

### Zwei Zahlen, zwei Bedeutungen

Im Bestand steht in der Kopfzeile jeder Gruppe, wie viel **insgesamt** dasteht –
das ist die Zahl fürs Regal. Der Dialog **Oberkategorien** zeigt zusätzlich, welcher Teil
davon auf den Soll zählt, etwa „5,0 Kästen gesamt · 2,0 von 10 auf den Soll".
Die Einkaufsliste rechnet mit der zweiten Zahl.

### Eine Oberkategorie entfernen

Die Sorten darin bleiben samt Bestand und Buchungen erhalten und stehen danach
einzeln. Weg ist nur die Klammer.

## Sorten anlegen

Pflicht sind nur **Name**, **Kategorie** und **Gebinde**. Für das Gebinde stehen
die üblichen Grössen als Knöpfe bereit, daneben bleibt ein freies Feld.

Alles Weitere – Warnschwelle, Soll-Bestand, Einkaufs- und Verkaufspreis – steckt
zusammengeklappt hinter **Preise, Schwellen und Barcodes** und darf leer bleiben.
Dann gilt:

| Feld | Vorgabe, wenn leer |
| --- | --- |
| Warnschwelle | 2 Kästen |
| Soll-Bestand | 4 Kästen |
| Einkaufspreis | offen – wird beim ersten Einbuchen automatisch gesetzt |
| Verkaufspreis | offen – für den Kassenbericht später nachtragen |

**Soll-Bestand 0** heisst „nie nachbestellen" – die Sorte taucht dann nicht mehr
in der Einkaufsliste auf.

Neue Sorten gibt es über **Neue Sorte** im Kopf von Bestand und Sorten oder
unter **Mehr**. Der schnellste Weg führt über den Scanner: Ist ein Barcode
unbekannt, hat seine Zeile neben **Zuordnen** auch den Knopf **+** – „Neue Sorte
daraus anlegen". Name und Gebinde kommen dann aus der Produktdatenbank, der
Barcode ist schon hinterlegt – meist bleibt nur noch Bestätigen.

Bearbeiten: im Tab **Sorten** die Zeile antippen, oder im Bestand die Zeile
antippen → **Sorte bearbeiten**.

### Sorten ausblenden und löschen

Beides steht im Bestand nach Antippen einer Zeile und unten im Dialog **Sorte
bearbeiten** (Tab **Sorten**, auf dem Handy unter **Mehr**).

**Ausblenden** ist für Sorten, die nur gerade nicht im Sortiment sind – das
Sommerbier im Winter, die Limo, die der Händler nicht mehr liefert. Eine
ausgeblendete Sorte

- verschwindet aus Bestand, Einkauf und Inventur, löst keine Nachbestellung aus
  und zählt nicht in die Summe ihrer Oberkategorie und den Lagerstand oben
- behält Stammdaten, Barcodes, Lagerstand und alle Buchungen
- steht im Tab **Sorten** gedimmt mit durchgestrichenem Auge am Ende der Liste;
  dort öffnen und **Wieder einblenden**
- bleibt in Events und beim Zuordnen eines Barcodes wählbar, mit dem Zusatz
  „(ausgeblendet)"
- **kommt von selbst zurück, sobald sie einen Eingang bekommt** – etwa weil ihr
  Barcode gescannt wird. Was ins Lager geht, soll man auch sehen

**Löschen** nimmt die Sorte endgültig aus der Oberfläche, auch aus dem Tab
Sorten; zurückholen lässt sie sich nicht. Gab es nie eine Buchung, kein Event
und keinen Lagerstand, verschwindet sie ganz aus der Datei. Sonst bleibt sie
dort unsichtbar stehen, damit Verlauf, Kassenbericht und Events weiterhin ihren
Namen und ihre Preise kennen – die Zahlen vergangener Monate ändern sich durch
das Löschen nicht. Steht noch etwas im Lager, warnt die Rückfrage davor.

## Einkaufen

Der Einkauf-Tab zeigt standardmässig nur die Sorten, für die eine Bestellung
ansteht (**Nachbestellen**); über **Alle** kommt man an jede andere heran. Eine
Zeile, in der schon eine Menge steht, bleibt immer sichtbar.

Ein neuer Einkauf ist **mit der Empfehlung vorausgefüllt**: Sorten mit eigenem
Soll stehen schon auf ihrer Bestellmenge, Sorten einer Gruppe auf 0 – welche
Marke es wird, entscheidet man im Markt. **Zurücksetzen** stellt alle Mengen auf
0; die Preise bleiben stehen.

Der Einkauf ist wie der Bestand nach Oberkategorien geblockt. In der Kopfzeile
jeder Gruppe steht, wie viel noch zu verteilen ist – „noch 6 von 7 K zu
verteilen" –, und die Zahl zählt beim Erfassen live herunter, egal auf welche
Marke. Sind alle verteilt, steht dort grün „7 K verteilt". Zugeklappte Gruppen
zeigen zusätzlich, wie viel darin schon erfasst ist.

Die Menge wird über **−** und **+** erfasst (oder direkt eingetippt), der Preis
je Kasten ist mit dem zuletzt bekannten vorbelegt und nimmt ein deutsches
Komma. Unten steht ein Fuss, der beim Scrollen stehen bleibt: Kästen und Betrag
gesamt, Anzahl Sorten, offener Gruppenbedarf und **Verbuchen**. Verbuchen legt
für jede Zeile mit Menge einen Eingang an und schreibt den Preis auf der Sorte
fort.

**Wenn beim Verbuchen etwas schiefgeht:** Gebucht wird Zeile für Zeile, und
jede gebuchte Zeile fällt sofort aus dem Entwurf (steht danach auf 0).
Scheitert etwa die dritte von fünf Zeilen, steht im Fuss „2 von 5 gebucht.
Fehler bei …: … Die übrigen Zeilen stehen noch im Einkauf." Ein zweiter Klick auf
**Verbuchen** bucht dann nur noch die drei offenen – nichts doppelt.

Der Entwurf übersteht ein Neuladen der Seite – im Getränkemarkt mit wackligem
Netz geht damit nichts verloren. Kopieren und Drucken der Einkaufsliste liegen
als Knöpfe oben im Einkauf.

## Wo die Daten liegen und wie sie gesichert werden

Der Bestand liegt in `/data/getraenke.json`. `/data` ist das persistente Volume
des Add-ons: **Stoppen, Neustarten und Updates überstehen die Daten unverändert.**
Gelöscht wird `/data` nur beim **Deinstallieren** des Add-ons.

Damit das auch bei einem Stromausfall hält, ist einiges eingebaut:

- **Atomar geschrieben.** Jede Änderung geht erst in eine Nebendatei, wird auf
  die Platte durchgereicht (`fsync`) und dann umbenannt. Ein Absturz mitten im
  Schreiben lässt immer die vollständige alte Datei zurück, nie eine halbe.
- **Sauberes Herunterfahren.** Auf das Stoppsignal von Home Assistant nimmt das
  Add-on keine neuen Anfragen mehr an, bringt laufende Buchungen zu Ende und
  beendet sich erst dann.
- **Keine stille Leerung.** Ist die Datei beschädigt, startet das Add-on
  **bewusst nicht** und schreibt nichts. Im Protokoll steht, was los ist und wo
  die Sicherungen liegen. Früher wäre in so einem Fall mit leerem Bestand
  weitergelaufen – und die erste Buchung hätte alles überschrieben.
  Als beschädigt gilt auch gültiges JSON in falscher Form – etwa eine Liste
  statt eines Objekts oder `"sorten"`, das keine Liste ist. Dasselbe gilt für
  die Dateien im Archiv.
- **Tägliche Sicherung** unter `/data/sicherungen/getraenke-JJJJ-MM-TT.json`,
  standardmässig 14 Stück. Geschrieben wird höchstens eine pro Kalendertag.
- Beim Start steht im Protokoll, wie viele Sorten, Bestände und Buchungen
  geladen wurden – ein Blick genügt, um zu sehen, dass alles da ist.

### Archiv abgeschlossener Jahre

Buchungen sammeln sich über die Jahre, und **jede** Buchung schreibt die
Datendatei komplett neu. Damit ein Klick auf „+1 Kasten" nicht irgendwann
zehntausende Altzeilen mitschleppt, wandern abgeschlossene Jahre beim Start
nach `/data/archiv/buchungen-JJJJ.json`.

Für die Auswertung ändert sich nichts: Verlauf, Verbrauchsstatistik und
Kassenbericht lesen das Archiv dazu und zeigen weiterhin alle Jahre. Auch
die **Sicherung** (Export) enthält immer den vollständigen Bestand.

Was nicht mehr geht: **Buchungen aus archivierten Jahren lassen sich nicht
stornieren.** Sie sind im Verlauf mit *Archiv* gekennzeichnet und haben keinen
Storno-Knopf. Eine abgeschlossene Kasse nachträglich zu verändern wäre ohnehin
nicht das, was man will – für eine Korrektur im laufenden Jahr gibt es
**Bestand korrigieren**.

### Kaputte Datei wiederherstellen

1. Im **Protokoll** des Add-ons nachsehen, welche Datei betroffen ist
2. Add-on stoppen
3. Über den Dateizugriff (z.B. das Add-on „File editor") die jüngste Datei aus
   `/data/sicherungen/` nach `/data/getraenke.json` kopieren
4. Add-on starten – im Protokoll erscheinen wieder die geladenen Zahlen

Ist die Datei erst im laufenden Betrieb kaputtgegangen, geht es auch ohne
Dateizugriff: eine heruntergeladene **Sicherung** über den Import einspielen.
Die beschädigte Datei wird dabei unverändert als
`/data/getraenke.json.defekt-<zeitstempel>` daneben gelegt und nicht
aufgeräumt – falls sich daraus noch etwas retten lässt.

## Daten aus der Einsatzstatistik übernehmen

Der Datenbestand liegt im Add-on unter `/data/getraenke.json` und übersteht
Neustarts und Updates. Die bestehenden Daten holst du so herüber:

1. In der Einsatzstatistik die Datei `data/getraenke.json` kopieren
2. Im Add-on unter **Mehr → Daten importieren** diese Datei auswählen
3. Bestätigen – der bisherige Stand wird vorher automatisch als
   `/data/getraenke.json.backup-<zeitstempel>` gesichert

Vor dem Import wird jeder Eintrag geprüft: Ids, Namen, Datumsangaben, Mengen,
Preise, Buchungsarten. Passt etwas nicht, wird **nichts** übernommen, und die
Meldung nennt Liste, Position und Feld – etwa „Ungültige Datei:
buchungen[3].datum fehlt". Die Position zählt ab 0, `[3]` ist also der vierte
Eintrag der Liste.

> Sicherungen aus der Automaten-Zeit lassen sich weiterhin importieren. Die
> Automaten-Felder werden dabei automatisch entfernt; Flaschen, die dort noch
> eingetragen sind, wandern ins Lager.

**Mehr → Sicherung herunterladen** lädt jederzeit den kompletten Bestand als
JSON herunter. Dieselbe
Datei kann per Import wieder eingespielt werden – so läuft auch ein Umzug auf
eine andere Home-Assistant-Instanz.

> Nach dem Umzug in der Einsatzstatistik den Getränke-Tab entfernen oder als
> „nur lesen" markieren, damit nicht an zwei Stellen gebucht wird.

## Barcode-Scanner

Der Scanner nutzt die Kamera des Geräts über die `BarcodeDetector`-API. Damit
das funktioniert, müssen zwei Dinge stimmen:

- **Sicherer Kontext:** Kamerazugriff gibt es nur über `https://` oder direkt
  über `localhost`. Wer Home Assistant über `http://homeassistant.local:8123`
  aufruft, bekommt keine Kamera.
- **Browser-Unterstützung:** Chrome/Edge/Android ja, Safari und iOS derzeit
  nicht.

### Mit Cloudflare Tunnel

Wird Home Assistant über einen Cloudflare Tunnel per `https://` erreicht, ist
die erste Bedingung erfüllt – der Scanner läuft dann direkt im Ingress-Panel.
Der Ingress liegt auf derselben Origin wie Home Assistant, deshalb greift die
Permissions-Policy-Vorgabe `camera=self` und der iframe darf die Kamera nutzen.
Beim ersten Start fragt der Browser einmalig nach der Freigabe; sie gilt für die
Tunnel-Domain, nicht für `homeassistant.local`.

Wichtig dabei:

- Über die Tunnel-Domain aufrufen, nicht über die lokale `http://`-Adresse –
  sonst fehlt der sichere Kontext trotz Tunnel.
- Der optionale Port 8099 ist über den Tunnel **nicht** erreichbar und wird auch
  nicht gebraucht. Ihn zusätzlich zu veröffentlichen hieße: ungeschützter
  Vollzugriff aus dem Internet. Nicht tun.

### Fallback ohne Tunnel

Den optionalen Port 8099 freizugeben (Add-on-Einstellungen → **Netzwerk**) hilft
der Kamera allein nicht: `http://<home-assistant>:8099` ist genauso wenig ein
sicherer Kontext. Es braucht `https` davor, etwa einen eigenen Reverse Proxy
auf den Port. Diese Adresse dann als `oeffentliche_url` eintragen – die App
verlinkt sie an den passenden Stellen.

### Was der Scannen-Tab anzeigt

- **Seite über `http` geöffnet:** Hinweis, dass die Kamera nur über `https`
  geht. Ausweg: der Code von Hand, oder unter **Handy koppeln** ein Handy als
  Scanner, das die App über `https` geöffnet hat.
- **Browser ohne `BarcodeDetector`** (Safari/iPhone): Hinweis auf manuelle
  Eingabe und **Handy koppeln** mit einem Android-Handy.
- **Kamera startet nicht:** der konkrete Grund – Zugriff abgelehnt (vom Browser
  oder durch die Einbettung im Home-Assistant-Fenster), keine Kamera gefunden
  oder Kamera belegt.
- Ist `oeffentliche_url` gesetzt, führt sie per `https` auf eine **andere**
  Adresse als die gerade geöffnete, und geht die Kamera hier nicht (kein `https`
  oder Start gescheitert), steht darunter: „Kamera blockiert? Über die
  öffentliche Adresse geht es: …" mit Link.

Unabhängig davon funktioniert im Scannen-Tab immer die **manuelle Eingabe** des
Barcodes.

### Produktdatenbank (`produkt_lookup`)

Trifft der Scanner auf einen Code, der noch keiner Sorte zugeordnet ist, fragt
das Add-on ihn bei **Open Food Facts** nach – einer offenen Produktdatenbank
(ODbL, ohne Schlüssel oder Anmeldung). Steht dort ein Treffer, erscheint über
der Sortenauswahl der Produktname („Coca-Cola Zero, 0,33 l"), und die Sorte mit
dem am besten passenden Namen ist bereits vorausgewählt. Aus „blind aus der
Liste suchen" wird damit ein Bestätigen.

Was die Datenbank **nicht** abnimmt:

- Die Zuordnung `Barcode → Sorte` bleibt eure Entscheidung. Gespeichert wird
  weiterhin nur, was ihr über **Zuordnen** bestätigt (das bucht zugleich
  1 Kasten ein).
- **Kasten-Barcodes** (ITF-14 auf dem Tray) stehen in keiner öffentlichen
  Datenbank. Deshalb wird weiterhin die Flaschen-EAN gescannt.
- **Regionale Brauereien** fehlen bei Open Food Facts häufig – dann kommt der
  Hinweis „nicht gefunden" und es geht manuell weiter wie bisher.

### Handy als Scanner koppeln

Wer am Laptop bucht, aber dort keine Kamera hat, koppelt ein Android-Handy als
Scanner. Der Scannen-Tab hat dafür drei Betriebsarten:

| Modus | Rolle |
| --- | --- |
| **Hier scannen** | Dieses Gerät scannt und bucht – wie bisher |
| **Handy koppeln** | Dieses Gerät bucht, gescannt wird auf dem Handy |
| **Als Scanner** | Dieses Gerät scannt nur und schickt die Codes weiter |

So läuft es ab:

1. Am buchenden Gerät **Handy koppeln → Kopplung starten**. Es erscheint ein
   sechsstelliger Code.
2. Am Handy denselben Tab öffnen, **Als Scanner** wählen und den Code eintippen.
3. Kamera starten und losscannen. Jede erkannte Flasche erscheint sofort auf dem
   buchenden Gerät und wird dort verbucht; das Handy vibriert kurz zur Bestätigung.

Unbekannte Codes landen auf dem buchenden Gerät, wo die Sortenliste und die
Tastatur sind – jeder in einer eigenen Zeile, die stehen bleibt, bis sie
zugeordnet oder über das **×** verworfen wird. Das Handy scannt derweil einfach
weiter; auch mehrere unbekannte Flaschen hintereinander gehen so nicht verloren.
Über 20 offene Zuordnungen nimmt das Gerät nichts Neues mehr an und sagt das
auch – dann erst die Liste abarbeiten.

Wichtig zu wissen:

- Die Kopplung liegt nur im Arbeitsspeicher und verfällt nach 30 Minuten ohne
  Aktivität. Ein Neustart des Add-ons beendet sie ebenfalls – dann einfach neu
  koppeln.
- Ein Wechsel auf einen anderen Unter-Tab (z. B. **Bestand**) unterbricht nichts:
  Es wird im Hintergrund weiter gebucht. Auch ein Reload nimmt die Kopplung
  wieder auf, ohne bereits gebuchte Scans zu wiederholen.
- Der Code bleibt gültig, solange die Kopplung läuft. Nach einem Reload am Handy
  kann man sich damit wieder verbinden.
- Beide Geräte müssen am Add-on angemeldet sein; die Kopplung selbst überträgt
  nur Barcodes.
- Die `https`-Bedingung für die Kamera gilt jetzt nur noch fürs Handy. Der
  Laptop braucht keine.
- Scannt das Handy schneller, als gebucht wird, laufen die Codes in eine
  Warteschlange und werden der Reihe nach abgearbeitet. Bekannte Flaschen werden
  direkt gebucht, unbekannte sammeln sich in der Zuordnen-Liste.
- Nach 10 Fehlversuchen beim Kopplungscode ist das Verbinden von diesem Gerät
  aus 5 Minuten gesperrt.
- Ein iPhone taugt auch hier nicht als Scanner: Safari bringt die nötige
  `BarcodeDetector`-API nicht mit.

Der Produkt-Lookup ist der einzige Verbindungsaufbau des Add-ons nach draußen. Übertragen
wird dabei nur der Barcode, keine Bestands- oder Benutzerdaten. Treffer werden
eine Woche zwischengespeichert, derselbe Code kostet also nur eine Abfrage. Wer
das Add-on strikt offline betreiben will, setzt `produkt_lookup: false` – der
Scan funktioniert dann unverändert, nur ohne Vorschlag. Ist die Datenbank gerade
nicht erreichbar, steht das als Hinweis in der Zeile des Codes und der Scan läuft
normal weiter.

## Buchen, Stornieren, Inventur

Von Hand gebucht wird über die Sorte: im Bestand die Zeile antippen, Art und
Menge wählen, **Buchen** (Enter genügt). Schneller geht ein einzelner Kasten über
**−** / **+** direkt in der Zeile – mit „Rückgängig" (siehe „Bedienung").

Es gibt drei Buchungsarten:

| Art | Wirkung |
| --- | --- |
| **Eingang** | Ware kommt ins Lager, zählt als Ausgabe im Kassenbericht |
| **Ausgang** | Verkauf, zählt als Einnahme |
| **Schwund / Bruch** | Ware verlässt das Lager, **ohne** Einnahme – etwa kaputte Flaschen oder Freigetränke |

Schwund taucht im Kassenbericht als eigene Kachel auf: der Wert, der in der
Kasse fehlt. In den Gewinn geht er nicht ein, denn es ist kein Geld geflossen.

**Stornieren:** In **Auswertung → Letzte Buchungen** (auf dem Handy unter
**Mehr**) hat jede Zeile einen Rückwärtspfeil – auch Inventurbuchungen, wer sich
beim Zählen vertut. Stornierte Zeilen bleiben grau und durchgestrichen stehen,
mit „storniert von …", wenn eine Anmeldung aktiv ist. Zeilen aus
archivierten Jahren sind mit *Archiv* markiert und lassen sich nicht mehr
stornieren. Der dreht die Bestandswirkung zurück; die Buchung bleibt
durchgestrichen stehen und zählt nirgends mehr mit. Gelöscht wird nichts – eine
Kassenprüfung soll sehen können, dass korrigiert wurde. Würde der Bestand durch
den Storno negativ, wird er abgelehnt; dann ist die Ware zwischenzeitlich
ausgebucht worden und der Weg führt über **Bestand korrigieren**.

**Inventur:** Im Kopf des Bestand-Tabs oder unter **Mehr**. Für jede Sorte die gezählten
**Flaschen** eintragen – vorbelegt ist der aktuelle Stand, wer nichts ändert,
bestätigt ihn. Jede Abweichung wird als eigene Buchung vom Typ *Inventur*
festgehalten, statt den Bestand stillschweigend zu überschreiben. So bleibt am
Jahresende nachvollziehbar, wo etwas gefehlt hat. Inventurbuchungen sind
geldneutral und verändern weder Kassenbericht noch Verbrauchsstatistik.

Ist eine Anmeldung aktiv, steht bei jeder Buchung, wer sie gemacht hat.

## Rechenregeln

- Bestände werden intern in **Flaschen** geführt, gebucht wird in **Kästen**
  (`Flaschen pro Kasten` je Sorte).
- **Bestellempfehlung** = `Soll-Bestand − aktueller Bestand`, aufgerundet.
- **Kassenbericht:** Ausgaben = Menge × Einkaufspreis je Kasten. Einnahmen =
  Menge × Flaschen pro Kasten × Verkaufspreis je Flasche.
- **Beide Preise werden historisch geführt:** Es zählt der Preis, der zum
  Zeitpunkt der Buchung galt und dort mitgespeichert wurde. Eine spätere
  Preisänderung verschiebt die Zahlen vergangener Monate deshalb nicht mehr.
  Buchungen aus der Zeit vor Version 1.5.0 haben keinen gespeicherten
  Verkaufspreis; für sie gilt weiterhin der aktuelle Sortenpreis.

## Sicherheit

Zwei Schichten: der Ingress ist durch die Home-Assistant-Anmeldung geschützt,
darüber hinaus hat das Add-on seine eigene Benutzeranmeldung (siehe oben).

Wer den Port 8099 freigibt oder eine eigene Subdomain darauf zeigen lässt,
umgeht den Home-Assistant-Login komplett – dann steht nur noch die Anmeldung des
Add-ons davor. Dafür gilt:

- `anmeldung` auf `immer` oder `nur_direktzugriff` lassen, niemals `aus`
- ordentliche Passwörter vergeben, nicht `bitte-aendern`
- die Verbindung per `https` absichern (Cloudflare Tunnel o.ä.), sonst gehen
  Passwörter im Klartext über die Leitung

Die Passwörter stehen als Klartext in den Add-on-Optionen – so wie bei
Home-Assistant-Add-ons üblich. Wer die Add-on-Konfiguration sehen kann, ist
ohnehin Home-Assistant-Administrator.

## Fehlersuche

| Symptom | Ursache / Lösung |
| --- | --- |
| Seite bleibt leer | Add-on-Log prüfen (**Protokoll**-Tab); startet der Node-Prozess? |
| „Die Kamera gibt es nur über eine sichere Verbindung" | Seite ist über `http` geöffnet – siehe „Barcode-Scanner". Mit Cloudflare Tunnel: über die Tunnel-Domain aufrufen, nicht über die lokale `http`-Adresse |
| „Zugriff auf die Kamera abgelehnt" | Kamera-Freigabe in den Website-Einstellungen des Browsers prüfen; im Ingress-Fenster ggf. über `oeffentliche_url` in einem eigenen Tab öffnen |
| Import meldet „Ungültige Datei: …[n].feld …" | Eintrag Nummer n+1 der genannten Liste ist unvollständig oder hat den falschen Typ; es wurde nichts übernommen |
| Import meldet „kein gültiges JSON" | Es wurde eine andere Datei als `getraenke.json` gewählt |
| Daten nach Update weg | Nur wenn das Add-on **deinstalliert** wurde – dabei wird `/data` gelöscht. Vorher immer **Mehr → Sicherung herunterladen** |
| Add-on startet nicht, Protokoll meldet „Datenbestand ist beschädigt" | Absicht – so bleibt die Datei reparierbar. Siehe „Kaputte Datei wiederherstellen" |
| Storno wird abgelehnt | Der Bestand würde negativ; die Ware ist schon ausgebucht. Stattdessen **Bestand korrigieren** |
| „Rückgängig fehlgeschlagen: …" | Wie beim Storno – meist ist die Ware inzwischen ausgebucht. Die Buchung steht weiter im Verlauf und lässt sich dort prüfen |
| Einkauf meldet „2 von 5 gebucht. Fehler bei …" | Die gebuchten Zeilen stehen schon auf 0, nur der Rest ist offen. Ursache beheben und erneut **Verbuchen** – es wird nichts doppelt gebucht |
| „Das Druckfenster wurde vom Browser blockiert" | Pop-ups für die Seite erlauben, oder über **Extern öffnen** in einem eigenen Tab drucken |
| „Benutzername oder Passwort stimmt nicht" | Konto in den Add-on-Optionen prüfen; nach Änderungen das Add-on **neu starten** |
| „Zu viele Fehlversuche" | 15 Minuten warten oder das Add-on neu starten |
| Ständig wieder abgemeldet | `/data/.session-secret` nicht schreibbar – siehe Add-on-Log |
| Warnbalken „läuft ungeschützt" | In den Optionen unter `benutzer` mindestens ein Konto anlegen |
