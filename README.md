# FrameDoctor

Offline-Analyse von Framezeiten mit 1 % Low, P99, Ziel-FPS, Zeitfenster und Bericht zum Export.

[**FrameDoctor.exe für Windows x64 herunterladen**](https://github.com/meikpaulquakenbrueck-lab/framedoctor/releases/latest/download/FrameDoctor.exe) · [Release und SHA-256-Prüfsumme](https://github.com/meikpaulquakenbrueck-lab/framedoctor/releases/latest)

## Start

Lade die EXE aus dem Release und öffne sie per Doppelklick. Die portable App öffnet ein lokales Fenster im Standardbrowser. Empfohlen sind Windows 11 und ein aktueller Edge oder Chrome. Ein Konto und eine Installation sind nicht erforderlich.

## Aufnahme analysieren

Ziehe einen CSV-Export von PresentMon oder eine kompatible Tabelle ins Fenster. Die Datei wird lokal gelesen. Wähle den Prozess, die Swapchain und einen interessanten Abschnitt in Sekunden. Das Diagramm zeigt bei langen Aufnahmen pro Gruppe den langsamsten Frame.

Unterstützt werden UTF-8-Dateien bis 64 MiB mit Komma, Semikolon oder Tabulator als Trenner. Die Messwerte müssen in Millisekunden stehen, beispielsweise unter `MsBetweenPresents` oder `FrameTime (ms)`. Ein deutsches Dezimalkomma funktioniert in semikolongetrennten Tabellen.

| Wert | Berechnung |
|---|---|
| Ø FPS | 1.000 geteilt durch die mittlere Framezeit |
| 1 % Low | 1.000 geteilt durch die mittlere Dauer des langsamsten Prozents, aufgerundet auf ganze Frames |
| P99 | 99. Perzentil nach der Nearest-Rank-Methode |
| Zeitachse | Summe gültiger Framezeiten innerhalb der ausgewählten Gruppe |

Der Bericht enthält die zehn längsten Frames. Die Messwerte zeigen, wann Einbrüche auftreten. Zur Diagnose der Ursache brauchst du zusätzliche Daten.

## Kurzer Funktionstest

Wähle „Beispieldaten testen“. Die synthetische Messung enthält 3.600 Frames und längere Spitzen. Wechsle von 144 auf 60 FPS und beobachte den Anteil über dem Zeitbudget.

## Betrieb und Datenschutz

Der Prozess lauscht nur auf `127.0.0.1` an einem zufälligen Port. Die lokale Adresse gilt für diesen Start. Die Oberfläche benötigt keine externen Skripte oder Telemetriedienste. Mit **Beenden** schließt du die App. Nach dem Schließen des Tabs endet der Prozess nach etwa vier Minuten ohne Kontakt.

Die EXE ist nicht digital signiert. Vergleiche bei Bedarf die Ausgabe von `Get-FileHash .\FrameDoctor.exe -Algorithm SHA256` mit der Prüfsumme im Release.

## Selbst bauen

Go ab 1.23 genügt für den Build. Für die JavaScript-Tests wird zusätzlich Node.js ab 20 benötigt. Im Projektordner unter Windows PowerShell ausführen.

```powershell
go test ./...
node --test
$env:GOOS = "windows"
$env:GOARCH = "amd64"
$env:CGO_ENABLED = "0"
go build -buildvcs=false -trimpath -ldflags "-s -w -H=windowsgui" -o FrameDoctor.exe .
```

Der Quellcode für die Oberfläche steht in [web](web/). Der Go-Server bettet diese Dateien direkt in die EXE ein. Mit `go run . -no-browser` kannst du die lokale Adresse für die Entwicklung im Terminal ausgeben.
