# Changelog

## 1.9.1

### Sorten ausblenden und löschen

- **Ausblenden** nimmt eine Sorte vorübergehend aus Bestand, Einkauf und
  Inventur – gedacht für Saisonware oder was der Händler gerade nicht hat. Sie
  löst keine Nachbestellung aus und zählt nicht in ihre Oberkategorie;
  Stammdaten, Barcodes, Lager und Buchungen bleiben. Im Tab **Sorten** steht sie
  gedimmt am Ende und lässt sich dort **wieder einblenden**. Ein Eingang (etwa
  per Scan) blendet sie von selbst wieder ein
- **Löschen** gibt es jetzt auch im Dialog **Sorte bearbeiten**, also direkt aus
  dem Tab Sorten. Es ersetzt das bisherige „Deaktivieren" im Bestand, das sich
  nicht mehr rückgängig machen liess und nur im Bestand zu finden war
- Eine Sorte, an der nichts hängt – keine Buchung, auch nicht im Archiv, kein
  Event, kein Lagerstand –, verschwindet beim Löschen ganz aus der Datei. Sonst
  bleibt sie unsichtbar erhalten, damit Verlauf und Kassenbericht stimmen
- Neuer Endpunkt `PUT /api/getraenke/sorten/:id/ausgeblendet`; `GET /sorten`
  liefert ausgeblendete Sorten mit `ausgeblendet: true`, `GET /bestand` und
  `GET /einkaufsliste` lassen sie weg. Sicherungen mit dem neuen Feld lassen
  sich importieren

## 1.9.0

Neue Oberfläche: dicht statt dekorativ, auf dem Handy und am Desktop gleich gut
zu bedienen. Am Server ändert sich nichts – Daten, Optionen und Sicherungen
bleiben, wie sie sind.

### Aussehen und Navigation

- **Eckig, ohne Schatten, Blau als Akzent.** Rot steht nur noch für Warnungen
  und alles, was sich nicht zurückholen lässt. Hell und dunkel sind
  gleichwertig; unter **Mehr → Design** gibt es **System / Hell / Dunkel** –
  „System" folgt der Einstellung des Geräts auch im laufenden Betrieb. Eine
  frühere Wahl aus 1.8 wird dabei nicht übernommen, es startet mit „System"
- **Handy: feste Tab-Leiste unten** mit Bestand · Einkauf · Scannen · Events ·
  Mehr. **Desktop: Tab-Reihe oben** mit zusätzlich Auswertung und Sorten
- **Kopfzeile** mit Titel und dem Lagerstand auf einen Blick: „3 nachbestellen
  · 42 K" (rot, sobald etwas nachzubestellen ist). Auf dem Desktop sitzt dort
  auch **Extern öffnen**
- **Mehr** sammelt alles ohne eigenen Tab: Inventur, Oberkategorien, Neue
  Sorte, Sicherung herunterladen, Daten importieren, Design, Extern öffnen,
  Konto mit Abmelden. Die Knöpfe der alten Kopfleiste sind dorthin gewandert
- Rückfragen und Meldungen erscheinen in der App statt als Browser-Dialog –
  die funktionierten im Home-Assistant-Fenster nicht zuverlässig und kannten
  kein dunkles Design
- Die Ansicht steht in der Adresse (`#einkauf`), ein Neuladen landet wieder dort

### Bestand

- **Eine dichte Tabelle** statt Karten: Sorte, Lager/Soll („3 +9 Fl / 4"),
  ±-Knöpfe. Am Desktop zusätzlich Kategorie, Bestellmenge, Gebinde und Preise
- **±1 Kasten mit „Rückgängig":** Nach jedem Tipp steht fünf Sekunden lang
  „−1 K Cola · Rückgängig" unten. Rückgängig storniert genau diese Buchung.
  Ein zweiter Tipp, bevor die erste Buchung durch ist, wird ignoriert statt
  doppelt gebucht
- **Oberkategorie-Gruppen lassen sich zuklappen** – im Bestand, im Einkauf und
  in der Inventur gemeinsam, gemerkt im Browser. Summe, Warnung und Bestellmarker
  bleiben auch zugeklappt in der Kopfzeile stehen
- **Zeile antippen** öffnet die Sorte: Kurzinfo, eine Buchung von Hand
  (Eingang, Ausgang, Schwund), Bestand korrigieren, Sorte bearbeiten,
  Deaktivieren. Der globale „Buchung"-Knopf entfällt dafür
- Die Gruppenwarnung stimmt nach ±1 sofort, nicht erst nach dem Nachladen

### Einkauf

- **Startet mit der Empfehlung vorausgefüllt** wie bisher; **Zurücksetzen**
  stellt jetzt alle Mengen auf 0 (bisher: zurück auf die Empfehlung)
- **Fuss mit Summe und „Verbuchen"** bleibt beim Scrollen stehen: Kästen,
  Betrag, Anzahl Sorten und offener Gruppenbedarf
- **Keine Doppelbuchung nach einem Teilfehler.** Gebucht wird weiter Zeile für
  Zeile; jede gebuchte Zeile fällt sofort aus dem Entwurf. Scheitert die
  dritte von fünf, heisst es „2 von 5 gebucht. Fehler bei …" – ein zweiter
  Versuch bucht nur noch den Rest. Bisher wurden dabei die ersten zwei doppelt
  gebucht
- Preise mit deutschem Komma; der Filter heisst **Nachbestellen | Alle**

### Scannen, Events, Auswertung, Sorten

- **Scannen:** gleiche Abläufe wie 1.8.3, neu angeordnet. Unbekannte Codes
  stehen als Liste mit Produkt aus Open Food Facts, Auswahl, **Zuordnen**,
  **+** (Neue Sorte daraus) und **×** – am Desktop rechts neben der Kamera
- **Events** als kompakte, aufklappbare Liste: offene zuerst nach Datum,
  danach die abgeschlossenen. Das Standarddatum eines neuen Events ist jetzt
  wirklich heute (bisher kurz nach Mitternacht noch gestern)
- **Auswertung** lädt Verbrauch und Kassenbericht erst beim Öffnen – eine
  Buchung zieht nicht mehr jedes Mal das ganze Archiv nach. Diagrammfarben
  folgen dem Design
- **Neuer Tab Sorten:** alle Stammdaten in einer Tabelle, Zeile antippen zum
  Bearbeiten
- Beim Bearbeiten einer Gruppensorte bleibt der Soll-Bestand 0 erhalten
  (bisher setzte das Formular ihn beim Öffnen auf 4)
- Mehrere Barcodes lassen sich im Sortenformular jetzt kommagetrennt tippen –
  bisher verschwand das Komma sofort wieder

### Unterbau

- Weniger Anfragen: Eine Buchung patcht Bestand und Verlauf aus der Antwort
  und lädt nur Einkaufsliste und Gruppen nach – entprellt, überholte Antworten
  werden verworfen. Wer zurück in den Tab kommt, bekommt den aktuellen Stand
- „Sitzung abgelaufen" erscheint jetzt auch wirklich in der Anmeldemaske
- Validierungsfehler des Servers zeigen den eigentlichen Grund statt
  „Validierungsfehler"
- Chart.js wird erst mit der Auswertung geladen; der Rest startet schneller
- `Getraenke.tsx` ist ein schlanker Controller (unter 300 Zeilen); Ansichten,
  Dialoge und Bausteine (`components/ui`) liegen in eigenen Dateien. Alle
  Farben stehen als Token in `index.css`

## 1.8.3

### Import und Datendatei

- **Ein kaputter Import kann das Add-on nicht mehr abstürzen lassen.** Eine
  Datei mit `{"sorten":[null]}` beendete bisher den ganzen Server-Prozess
- **Jeder Eintrag wird vor dem Import geprüft** – Ids, Namen, Datumsangaben,
  Mengen, Preise, Buchungsarten. Bisher reichte es, dass die Listen Listen
  waren: Ein einziger leerer Eintrag ging durch, und danach scheiterten
  Statistik und Kassenbericht bei jedem Aufruf. Jetzt wird nichts übernommen,
  und die Meldung sagt, wo es hakt: „Ungültige Datei: buchungen[3].datum fehlt"
- **Gültiges JSON in falscher Form gilt als Defekt.** Eine Liste statt eines
  Objekts oder `"sorten"`, das keine Liste ist, wurde bisher als leerer Bestand
  gelesen – und die nächste Buchung hätte die Datei überschrieben. Dasselbe
  gilt für die Archivdateien
- **Der Import rettet eine im Betrieb beschädigte Datei.** Bisher scheiterte er
  ausgerechnet dann, weil er den kaputten Stand sichern wollte. Jetzt wird die
  Datei unverändert als `getraenke.json.defekt-<zeitstempel>` daneben gelegt,
  und der Import läuft durch. Eine defekte Archivdatei wird ebenfalls zur Seite
  gelegt statt gelöscht
- Kein Fehler in einer Anfrage reisst mehr den Prozess mit; kaputtes JSON in
  einer Anfrage wird mit 400 beantwortet statt mit 500

### Scanner

- **Die Kamera lässt sich wirklich stoppen.** Bisher lief die Erkennung nach
  „Stoppen" oder beim Verlassen der Ansicht unter Umständen weiter, ein
  zweiter Klick auf „Kamera starten" startete eine zweite – und ein stehen
  gebliebenes letztes Bild konnte denselben Code erneut auslösen
- **Ehrliche Hinweise:** Über `http` heisst es jetzt, dass die Kamera nur über
  `https` geht, statt pauschal auf den Browser zu zeigen. Scheitert der
  Kamerastart, steht der Grund da: abgelehnt, keine Kamera, belegt

### Öffentliche Adresse

- **Neue Option `oeffentliche_url`** für die Adresse, unter der das Add-on von
  aussen erreichbar ist (etwa `https://getraenke.example.de` über einen
  Reverse Proxy). In der Kopfleiste erscheint dann **Extern öffnen**
- Geht die Kamera hier nicht, bietet der Scannen-Tab die Adresse als Ausweg an –
  aber nur, wenn sie per `https` woanders hinführt
- Die Eingabe wird bereinigt: `https://` wird ergänzt, Zugangsdaten in der
  Adresse fliegen raus, Unbrauchbares wird mit Warnung ignoriert
- Die Beschreibung von Port 8099 stimmt wieder: Direktzugriff ohne
  Home-Assistant-Login, Kamera nur mit `https` davor

### Unterbau

- **169 Tests** statt 131: neu abgedeckt sind die Importprüfung, die
  Formprüfung der Datendatei und des Archivs, das Beiseitelegen defekter
  Dateien, das Fehlernetz unter den Routen und die Bereinigung der
  öffentlichen Adresse

## 1.8.2

Zweiter Teil des Umbaus – an der Bedienung ändert sich weiterhin nichts.

- Die vier Tabs liegen jetzt in `tabs/`: Bestand, Einkauf, Events und Auswertung
- Der Einkauf hatte genug eigenen Zustand für einen eigenen Hook (`useEinkauf`):
  erfasste Mengen, Filter, Gruppierung und Summe an einem Ort statt über die
  Seite verteilt
- `Getraenke.tsx` von 2374 Zeilen (vor 1.8.1) auf 1118 – sie hält jetzt nur noch
  die Zustände, die mehrere Ansichten teilen, und verteilt sie

## 1.8.1

Reiner Umbau – an der Bedienung ändert sich nichts.

- Die Getränkeseite lag als eine Datei mit 2374 Zeilen vor. Konstanten und
  Hilfsfunktionen stehen jetzt in `hilfen.ts`, die sechs Dialoge in
  `dialoge/` – jeder mit klaren Eingaben statt Zugriff auf den Zustand der
  ganzen Seite
- 23 ungenutzte CSS-Klassen entfernt, teils Altlasten aus der Automaten-Zeit

## 1.8.0

### Buchungsarchiv

Bisher wuchsen die Buchungen für immer in einer Datei – und jede einzelne
Buchung schrieb sie komplett neu. Nach ein paar Jahren hätte jeder Klick auf
„+1 Kasten" zehntausende Altzeilen erneut auf die Speicherkarte geschrieben.

- **Abgeschlossene Jahre wandern beim Start nach `/data/archiv/buchungen-JJJJ.json`.**
  Die Trennung ist überschneidungsfrei: Eine Buchung liegt entweder im Archiv
  oder in der laufenden Datei
- Verlauf, Verbrauchsstatistik und Kassenbericht lesen das Archiv dazu – für die
  Auswertung ändert sich nichts, alle Jahre bleiben sichtbar
- **Sichern und Export enthalten weiterhin den vollständigen Bestand**
- Buchungsnummern zählen über das Archiv hinweg weiter, damit nach dem
  Auslagern keine Nummer ein zweites Mal vergeben wird
- Buchungen aus archivierten Jahren sind im Verlauf mit *Archiv* gekennzeichnet
  und lassen sich nicht mehr stornieren; der Versuch über die Schnittstelle
  erklärt auch, warum
- Ein Import leert das Archiv, weil die eingespielte Sicherung bereits alle
  Buchungen enthält

## 1.7.0

### Schneller

- **Der Server hält den geparsten Datenbestand vor.** Bisher las und zerlegte
  jede Anzeige die komplette Datei neu; ein Klick auf „+1 Kasten" löste ein
  knappes Dutzend vollständiger Lesevorgänge aus. Erkannt wird eine Änderung
  über Zeitstempel und Grösse – wer eine Sicherung zurückkopiert, während das
  Add-on läuft, bekommt trotzdem den neuen Stand
- **Die Oberfläche lädt gezielt nach statt alles.** Eine Buchung zieht nicht
  mehr Events und Stammdaten mit; ein Klick auf „+1 Kasten" macht statt neun nur
  noch sieben Anfragen, und die übrigen sind Treffer im Zwischenspeicher

### Einkauf

- **Der Gruppenbedarf steht jetzt im Einkauf-Tab**, wo die Mengen erfasst
  werden: „noch 6 von 7 Kästen zu verteilen", live mitzählend über alle Marken
  der Gruppe hinweg. Sind alle verteilt, wird die Zeile grün. Bisher stand die
  Zahl nur in der Einkaufsliste im Bestand-Tab – man musste sie sich merken
- Der Einkauf ist wie der Bestand nach Oberkategorien geblockt
- **Schnelle Klicks auf ± gehen nicht mehr verloren.** Vier Klicks kurz
  hintereinander zählten bisher als einer, weil jeder vom selben Ausgangswert
  ausging

### Kleinigkeiten

- **Auch eine Inventur lässt sich stornieren.** Die Schnittstelle konnte es
  schon, die Oberfläche blendete den Knopf aber aus – wer sich beim Zählen
  vertut, muss das zurücknehmen können
- Oberkategorien werden intern über ihre Id zusammengeführt statt über den
  Namen; ein wiederverwendeter Name bringt die Zuordnung nicht mehr durcheinander
- **109 Tests** statt 61: neu abgedeckt sind Anmeldung und Tokenprüfung, die
  Bremse gegen Passwort-Raten, die Sicherungsrotation, die Scan-Kopplung und der
  neue Zwischenspeicher

## 1.6.0

### Oberkategorien

- **Mehrere Marken laufen jetzt unter einem Dach**: „Bier" über Augustiner,
  Tegernseer und was gerade zum Probieren dasteht. Jede Marke bleibt eine eigene
  Sorte mit eigenen Barcodes, eigenem Preis und eigenem Bestand
- **Der Soll-Bestand gilt für die Gruppe.** Nachbestellt wird, wenn insgesamt zu
  wenig da ist – nicht sobald eine einzelne Marke leer ist. Ein Sixpack, das
  einmal zum Probieren gekauft wurde, steht damit nicht ewig auf der Einkaufsliste
- Verwaltung unter **Bestand → Oberkategorien**, Zuordnung im Sortenformular
- **Der Lagerbestand ist nach Oberkategorie gruppiert**, mit Summe je Gruppe
- Die Einkaufsliste zeigt eine Zeile je Gruppe statt einer je Marke, mit den
  zugehörigen Marken als Hinweis – gekauft wird eine davon
- Eine Sorte mit **eigenem** Soll-Bestand bleibt einzeln und zählt nicht auf die
  Gruppe; sonst käme sie doppelt in den Einkauf
- Wird beim Anlegen eine Oberkategorie gewählt und der Soll-Bestand leer
  gelassen, ist die Vorgabe **0** statt 4 – die Sorte zahlt dann auf die Gruppe ein
- Eine Oberkategorie zu entfernen löst nur die Klammer; die Sorten bleiben samt
  Bestand und Buchungen erhalten
- Sicherungen von vor 1.6.0 lassen sich unverändert importieren

## 1.5.0

### Die Daten sind sicherer

- **Eine beschädigte Datei führt nicht mehr zu Datenverlust.** Bisher lief das
  Add-on in so einem Fall mit leerem Bestand weiter – die erste Buchung hätte
  alles überschrieben. Jetzt startet es bewusst nicht, schreibt nichts und sagt
  im Protokoll, wo die Sicherungen liegen
- **Tägliche Sicherung** in `/data/sicherungen`, standardmässig 14 Stück.
  Neue Optionen `automatische_sicherung` und `sicherungen_behalten`
- Die alten Import-Sicherungen neben der Datendatei werden mit aufgeräumt,
  statt unbegrenzt zu wachsen
- **Schreibvorgänge werden auf die Platte durchgereicht** (`fsync`), damit ein
  Stromausfall nichts frisst, was schon bestätigt war
- **Sauberes Herunterfahren:** Auf das Stoppsignal von Home Assistant werden
  laufende Buchungen zu Ende gebracht, bevor sich das Add-on beendet
- Reste eines abgebrochenen Schreibvorgangs werden beim Start entfernt
- Beim Start steht im Protokoll, wie viele Sorten, Bestände und Buchungen
  geladen wurden

### Kassenbericht wird belastbar

- **Der Verkaufspreis wird jetzt historisch geführt.** Bisher rechnete der
  Kassenbericht immer mit dem heutigen Preis – eine Preiserhöhung veränderte
  rückwirkend die Einnahmen aller vergangenen Monate. Ab jetzt gilt der Preis,
  der bei der Buchung galt. Beim Einkaufspreis war das schon so
- **Neue Buchungsart Schwund / Bruch:** Ware verlässt das Lager ohne Einnahme.
  Der Kassenbericht weist den entgangenen Wert als eigene Kachel aus, ohne ihn
  in den Gewinn zu rechnen
- **Buchungen lassen sich stornieren.** Der Bestand wird zurückgedreht, die
  Buchung bleibt durchgestrichen im Verlauf stehen und zählt nirgends mehr mit.
  Würde der Bestand dadurch negativ, wird der Storno mit Begründung abgelehnt
- **Inventur:** Gezählte Flaschen je Sorte eintragen; jede Abweichung wird als
  eigene Buchung festgehalten statt den Bestand stillschweigend zu überschreiben
- Bei jeder Buchung steht, **wer** sie gemacht hat – sofern eine Anmeldung aktiv ist

### Unterbau

- Die Rechenregeln liegen jetzt als reine Funktionen in `domain/berechnung.ts`
  und sind mit **47 Tests** abgedeckt (`npm test`, ohne zusätzliche Abhängigkeit)
- Getestet werden Bestellempfehlung, Verbrauch, Kassenbericht, Bestandswirkung,
  die Automaten-Migration, der Sortenvorschlag und die Dateiablage samt Sperre

## 1.4.0

### Sorte anlegen

- **Neue Sorte direkt aus einem Scan**: In der Zuordnen-Box gibt es neben
  „Zuordnen & einbuchen" jetzt **Neue Sorte daraus anlegen**. Name und
  Gebindegrösse kommen – soweit vorhanden – aus dem Produkt-Lookup, der Barcode
  ist schon hinterlegt
- **Pflicht sind nur noch Name, Kategorie und Gebinde.** Warnschwelle,
  Soll-Bestand und die beiden Preise dürfen leer bleiben; der Server setzt dann
  2 Kästen, 4 Kästen und „Preis noch offen" ein. Der Einkaufspreis trägt sich
  beim ersten Einbuchen ohnehin selbst nach
- **Gebinde als Knöpfe** (20er, 24er, 12er, 11er, 6er) statt Zahleneingabe,
  daneben weiterhin ein freies Feld
- Preise, Schwellen und Barcodes sitzen zusammengeklappt hinter einem Aufklapper
- **Hinweis bei gleichem Namen**, bevor „Cola" zum zweiten Mal entsteht.
  Angelegt wird trotzdem – zwei Grössen derselben Marke sind erlaubt
- Beim Bearbeiten setzt ein leer gelassenes Feld den bisherigen Wert nicht mehr
  auf 0 zurück

### Einkauf

- **Standardmässig nur die Sorten, die nachbestellt werden sollen** – mit
  Umschalter auf alle Sorten. Zeilen mit erfasster Menge bleiben immer sichtbar
- **± statt Zahlenfeld** für die Kästen, einhändig bedienbar
- **Der Entwurf übersteht einen Reload**: erfasste Mengen und Preise liegen in
  der Sitzung, ein Neuladen im Getränkemarkt kostet sie nicht mehr
- Neuer Knopf **Mengen zurücksetzen**
- Soll-Bestand 0 heisst jetzt wirklich „nie nachbestellen" statt „nimm 4"

## 1.3.0

Die Automaten sind weg – geführt wird nur noch der Lagerbestand.

- Tab **Automaten**, die Automaten-Kachel in der Statusleiste und die
  Auffüllen-/Als-leer-Knöpfe auf den Sortenkarten entfallen
- Bei einer Sorte fallen die Felder **Automat** und **Automat-Kapazität** weg,
  bei der Bestandskorrektur das Feld **Automat**
- Buchen kennt nur noch **Eingang** und **Ausgang**, immer aufs Lager;
  „Automat auffüllen" gibt es nicht mehr
- **Bestellempfehlung** = `Soll-Bestand − Lagerbestand`. Der frühere Zuschlag
  von einem Kasten bei leerem Automaten fällt weg
- Beim ersten Start nach dem Update werden die Automaten-Felder aus
  `/data/getraenke.json` entfernt – vorher wird gesichert. Noch eingetragene
  Flaschen wandern ins Lager, es geht nichts verloren
- Alte Auffüll-Buchungen bleiben im Verlauf stehen. Statistik und Kassenbericht
  haben sie ohnehin nie mitgezählt, die Zahlen ändern sich also nicht
- Der Import räumt Sicherungen aus der Automaten-Zeit genauso auf

## 1.2.1

- Mehrere unbekannte Codes hintereinander gehen nicht mehr verloren: Jeder
  bekommt eine eigene Zeile mit eigener Sortenauswahl, statt dass der nächste
  Scan die vorherige Zuordnen-Box überschreibt
- Neuer **×**-Knopf, um einen offenen Code zu verwerfen
- Derselbe Code wird nicht doppelt in die Liste aufgenommen
- Ab 20 offenen Zuordnungen nimmt das Gerät nichts Neues mehr an und meldet das,
  statt still etwas zu verwerfen
- Kopplungscode: nach 10 Fehlversuchen 5 Minuten gesperrt – vorher liess sich
  der sechsstellige Code ungebremst durchprobieren

## 1.2.0

### Handy als Scanner

- Der Scannen-Tab hat drei Betriebsarten: **Hier scannen**, **Handy koppeln**
  (dieses Gerät bucht) und **Als Scanner** (dieses Gerät scannt nur)
- Kopplung über einen sechsstelligen Code, den das buchende Gerät anzeigt –
  damit braucht der Laptop keine eigene Kamera mehr
- Gescannte Codes erscheinen ohne merkliche Verzögerung auf dem buchenden Gerät
  (Long-Polling, keine zusätzliche Abhängigkeit)
- Das Handy vibriert kurz, wenn ein Code angekommen ist
- Kommen Codes schneller, als gebucht wird, laufen sie in eine Warteschlange
  statt verloren zu gehen
- Die Kopplung übersteht einen Wechsel auf einen anderen Unter-Tab und einen
  Reload – im Hintergrund wird weiter gebucht
- Die Kopplung lebt nur im Arbeitsspeicher und verfällt nach 30 Minuten ohne
  Aktivität

### Produktdatenbank

- Unbekannte Barcodes werden beim Scannen in der offenen Produktdatenbank
  **Open Food Facts** nachgeschlagen – Produktname und Marke stehen dann über
  der Sortenauswahl
- Die Sorte mit dem am besten passenden Namen ist automatisch vorausgewählt;
  bei mehrdeutigen Treffern bewusst keine Vorauswahl
- Gespeichert wird weiterhin nur, was über **Zuordnen & einbuchen** bestätigt
  wird – die Datenbank liefert nur einen Vorschlag
- Neue Option `produkt_lookup` (Standard `true`): abschaltbar für den
  Offline-Betrieb; ist sie aus oder die Datenbank nicht erreichbar, läuft der
  Scan unverändert weiter
- Treffer werden eine Woche zwischengespeichert, Fehlanzeigen eine Stunde

## 1.1.0

- Eigene Benutzeranmeldung vor der App – Konten werden im Add-on-Store unter
  **Konfiguration** gepflegt (`benutzer`: Name + Passwort, beliebig viele)
- `anmeldung` steuert, wann die Anmeldemaske kommt: `immer`,
  `nur_direktzugriff` (im Ingress reicht der Home-Assistant-Login) oder `aus`
- `sitzungsdauer_tage` legt fest, wie lange man angemeldet bleibt – die Sitzung
  übersteht Neustarts und Updates
- Nach 10 Fehlversuchen ist die Anmeldung 15 Minuten gesperrt
- Warnbalken, solange das Standardpasswort gesetzt oder kein Benutzer angelegt ist
- Benutzername mit Abmelden-Knopf in der Kopfleiste

## 1.0.0

Erste Version – ausgelagert aus dem Getränke-Tab der Feuerwehr-Einsatzstatistik.

- Bestand, Einkauf, Barcode-Scan, Automaten, Events und Auswertung vollständig übernommen
- Läuft als Home-Assistant-Add-on mit Ingress (Panel „Getränke" in der Seitenleiste)
- Daten liegen persistent unter `/data/getraenke.json`
- Sichern/Import als JSON – für Backup und die Übernahme der bestehenden Daten
- Titel und Untertitel über die Add-on-Optionen einstellbar
- Font Awesome ist mitgebaut, das Add-on braucht keinen Internetzugang
