# Gladys Meteosat

[English](README.md) · [Français](README.fr.md) · **Deutsch** · [Español](README.es.md)

[![Lizenz: Apache-2.0](https://img.shields.io/badge/Lizenz-Apache--2.0-blue.svg)](LICENSE)
[![Neueste Version](https://img.shields.io/github/v/release/William-De71/gladys-meteosat?sort=semver)](https://github.com/William-De71/gladys-meteosat/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-meteosat/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-meteosat/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Meteosat für Gladys Assistant](cover.jpg)

Externe Integration von [Gladys Assistant](https://gladysassistant.com) für die europäischen Wettersatelliten **Meteosat** (dritte Generation, EUMETSAT): das Live-Satellitenbild deiner Region als Kamera, dazu Regen, Wolken und Blitze rund um dein Zuhause als Geräte, Szenen-Auslöser und Widgets. Sie liest den öffentlichen Dienst EUMETView: ohne Konto und ohne Schlüssel.

Benutzerdokumentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

> Community-Integration, weder mit EUMETSAT verbunden noch von EUMETSAT unterstützt.

## Funktionen

- **Zonen**, angelegt über die Schaltflächen der Konfiguration (hinzufügen, bearbeiten, entfernen, auflisten; bis zu 10): ein Punkt auf einem **Haus von Gladys** (er folgt dem Haus) oder ein eingegebener Punkt, und die Breite seines Ausschnitts, 100 bis 2 000 km. Meteosat sieht Europa, Afrika, den Nahen Osten, den Atlantik und den Osten Südamerikas.
- **Ein Gerät pro Zone**: das Live-**Satellitenbild** als Kamera (GeoColour, Echtfarben, Infrarot oder Nebel, mit Regen, Blitzen, Küsten und Grenzen), die **Regenrate** am Punkt, die **Wolken im 15-km-Umkreis**, die **Blitze** in einem Umkreis von 10 bis 200 km und die **Entfernung des nächsten Blitzes**.
- **Szenen-Auslöser**: Blitze in der Nähe, Gewitter vorbei.
- **Szenen-Aktion**: Satellitenbild aufnehmen, in der gewünschten Ansicht, mit den letzten Messwerten.
- **Widgets**: Satellitenbild, Gewitterwache (mit einer Grafik der letzten 3 bis 24 Stunden).
- **Schonend fürs Netz**: etwa 3 kleine Anfragen alle 5 Minuten pro Zone und ein Bild alle 10 Minuten; ein Messwert mit unveränderter Zeit wird nie zweimal veröffentlicht.
- Englisch, Französisch, Deutsch und Spanisch überall.

## Funktionsweise

![Architektur: Gladys spricht mit dem Container der Integration, der den WMS EUMETView von EUMETSAT über das Internet liest (Illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[Gladys Assistant] <-->|REST /api/integration/v1/* + WebSocket| I[Container gladys-meteosat]
  I -->|HTTPS, WMS 1.3.0, ohne Schlüssel| E[view.eumetsat.int<br/>GetMap, GetFeatureInfo, GetCapabilities]
  I --- D[(/data<br/>Messwerte, Gewitter, Kamerabilder)]
```

Alle 5 Minuten liest die Integration für jede Zone drei kleine Dinge vom WMS EUMETView: ein PNG der Ebene des **Lightning Imager** um den Punkt (die Farbe jedes Pixels ergibt die Blitze der letzten 5 Minuten, das nächste leuchtende Pixel die Entfernung), ein PNG der **MSG-Wolkenmaske** im 15-km-Umkreis (weiß = Wolke, grün oder blau = klarer Himmel) und die **Regenrate** am Punkt (GetFeatureInfo auf der Ebene H SAF H40B). Die Zeit jeder Antwort kommt aus ihrem Header `Warning: 99 Default value used: time=…`: Ein Messwert mit unveränderter Zeit wird ignoriert. Hat die Ebene der Ansicht ein neueres Bild (ihre Capabilities sagen es, wenige Kilobyte), bekommt die Kamera ein vom Server zusammengesetztes JPEG mit 512 × 512 Pixeln: die Ansicht, der Regen, die Blitze, dann die Küsten und Grenzen von Natural Earth. Die Blitz-Messwerte lösen die Szenen aus: Blitze in der Nähe nach 30 Minuten ohne, Gewitter vorbei nach 30 Minuten ohne.

```mermaid
sequenceDiagram
  participant U as Benutzer
  participant G as Gladys
  participant I as Integration
  participant E as EUMETView
  U->>G: „Zone hinzufügen“ (Haus oder Punkt, Breite)
  G->>I: Aktion add_zone
  I->>G: entdecktes Gerät „Zuhause (Meteosat)“
  U->>G: legt das Gerät an
  G->>I: device-created
  I->>E: Blitze, Wolken, Regen, neuestes Bild
  I->>G: Zustände + Kamerabild
  loop alle 5 Minuten
    I->>E: Blitze, Wolken, Regen (und das Bild, wenn neuer)
    I->>G: geänderte Zustände, Kamerabild, Szenen-Ereignisse
  end
```

### Transport

Nur Cloud (Badge „cloud“ im Katalog): Die Integration liest EUMETView über das Internet. Die Koordinaten deiner Zonen verlassen dein Netzwerk, in den Anfragen.

## Geräte und Funktionen

| Funktion                | Kategorie / Typ                | Einheit | Bereich |
| ----------------------- | ------------------------------ | ------- | ------- |
| Satellitenbild          | camera / image                 |         |         |
| Regen (Satellit)        | precipitation-sensor / decimal | mm/h    | 0-200   |
| Wolken im 15-km-Umkreis | unknown / unknown              | %       | 0-100   |
| Blitze im …-km-Umkreis  | unknown / unknown              |         | 0-20    |
| Nächster Blitz          | distance-sensor / decimal      | km      | 0-200   |

Die Blitze sind eine Schätzung aus der Farbskala der Ebene (1 bis 20 oder mehr in 5 Minuten); 0 heißt kein Blitz im Umkreis. Die Entfernung wird nur veröffentlicht, wenn der Umkreis Blitze sieht; sie behält die Entfernung des letzten. Der Lightning Imager sieht jeden Blitz aus dem All, auch Wolke-zu-Wolke-Blitze, mit Pixeln von etwa 4,5 km.

## Szenenauslöser, Aktionen und Widgets

![Die beiden Widgets: das Satellitenbild rund um eine Zone mit Regen und Blitzen und die Gewitterwache mit ihrer Grafik (generierte Illustration, kein Screenshot)](docs/assets/widgets.de.png)

Das Bild des Satellitenbild-Widgets und die Blitze sind echte Meteosat-Daten, aufgenommen über Zentralafrika (© EUMETSAT, CC BY 4.0); die übrigen Werte sind erfunden.

- **Blitze in der Nähe** (`lightning_nearby`): Blitze im Umkreis nach mindestens 30 Minuten ohne; Zone, Entfernung, Blitze, Umkreis, Zeit.
- **Gewitter vorbei** (`storm_over`): 30 Minuten ohne Blitz nach einem Gewitter; Zone, Dauer, nächster Blitz, Umkreis, letzter Blitz.
- **Satellitenbild aufnehmen** (Szenen-Aktion `take_image`): das neueste Bild auf der Kamera einer Zone, in der gewünschten Ansicht; Bildzeit, Regen, Wolken, Blitze, nächster Blitz, Gewitter im Gange.
- Widgets **Satellitenbild** und **Gewitterwache**; jedes trägt den Hinweis „© EUMETSAT [Jahr]“ (und NASA bei GeoColour).

Beispiele: Blitze in der Nähe → Computer und Fernseher vom Netz trennen, eine Nachricht senden; Gewitter vorbei → die Markisen wieder ausfahren; Regen über 0,5 mm/h bei offenem Fenster → eine Benachrichtigung senden.

## Voraussetzungen

- Gladys Assistant **5.3.0** oder neuer (Widgets und Szenen-Auslöser externer Integrationen, Katalog-Schlüsselwörter). Ältere Instanzen können die Integration nicht installieren.
- Internetzugang zu `view.eumetsat.int`. Kein Konto.

## Installation

- **Aus dem Store** von Gladys (Integrationen → Externe Integrationen), mit einem Klick, sobald indexiert.
- **Über die Adresse des Repositorys**: `https://github.com/William-De71/gladys-meteosat`.
- **Entwicklermodus**: Baue das Image lokal (`docker build -t gladys-meteosat .`) und installiere es aus Gladys.

Die Integration fragt nach dem **Standort der Häuser** (um eine Zone auf ein Haus zu zentrieren).

## Konfiguration

| Feld               | Beschreibung                                                                        |
| ------------------ | ----------------------------------------------------------------------------------- |
| Bild der Kameras   | GeoColour (Standard), Echtfarben, Infrarot, Nebel und tiefe Wolken.                 |
| Auf den Bildern    | Regen und Blitze (Standard), nur Regen, nur Blitze, nichts.                         |
| Küsten und Grenzen | An (Standard) oder aus.                                                             |
| Blitz-Umkreis      | 10, 25, 50 (Standard), 100 oder 200 km.                                             |
| Sprache            | Automatisch (die Sprache des Dashboards), Englisch, Französisch, Deutsch, Spanisch. |

Schaltflächen: **Zone hinzufügen** (Name, Haus oder Punkt „Breite, Länge“, Breite des Ausschnitts), **Zone bearbeiten** (leere Felder bleiben; ein neuer Punkt startet die Messwerte neu), **Zone entfernen**, **Zonen auflisten** (jede Zone und ihre letzten Messwerte) und **Verbindung testen** (die Zeit des neuesten Bildes).

## Verwendung

1. Drücke **Zone hinzufügen** und wähle dein Haus; die ersten Messwerte kommen innerhalb einer Minute.
2. Lege im Tab **Entdecken** das Gerät „… (Meteosat)“ an.
3. Füge die Widgets einem Dashboard hinzu.
4. Baue Szenen mit den Auslösern oben oder mit den Funktionen (Regen über einem Schwellenwert, nächster Blitz unter einer Entfernung).

## Entwicklung

```bash
npm install
npm test                       # node --test, nie mit dem Netz
npm run lint && npm run format:check
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg aus docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<Sprache>.png
node .github/scripts/release.mjs next
```

Lokal liest das SDK `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` und `GLADYS_INTEGRATION_SELECTOR`; `DEBUG=gladys-integration-sdk` zeigt die Logs des SDK und prüft jeden Widget-Inhalt. Die Tests lassen die ganze Integration gegen das falsche Gladys des SDK und ein falsches EUMETView laufen (`test/helpers/fake-eumetview.js`), das mit echten, vom Server aufgezeichneten Antworten antwortet (`test/fixtures`). Die Regeln des Projekts stehen in [CLAUDE.md](CLAUDE.md).

## Release-Prozess

![Release-Pipeline (Illustration)](docs/assets/release-pipeline.svg)

Jeder Merge auf `main` startet die CI und berechnet dann die Version aus den [Conventional Commits](https://www.conventionalcommits.org/) seit dem letzten Tag: `feat` → Minor, `fix` / `perf` → Patch, `!` oder `BREAKING CHANGE` → Major (ein Minor unter 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` allein veröffentlichen nichts. Der Changelog-Abschnitt wird erzeugt, der Tag gepusht, das Multi-Architektur-Image gebaut, dann erhält `main` den Release-Commit, das GitHub Release wird erstellt und ein letzter Job prüft das öffentliche Image, den Store-Validator und das Topic.

- Der Titel des Pull Requests wird zum Squash-Commit und dann zur Changelog-Zeile: Schreibe ihn auf Englisch, für den Benutzer (`pr-title.yml` prüft ihn). Bearbeite `CHANGELOG.md` nie von Hand.
- 1.0.0 ist eine Entscheidung: Actions → Release → Run workflow mit `release-as: 1.0.0`. `dry-run` zeigt Version und Notizen, ohne etwas zu veröffentlichen.
- **Geschützter Branch**: Rulesets verlangen einen Pull Request auf `main` und sperren die Tags `v*`; nur der Maintainer und Deploy Keys kommen durch. Das Release pusht mit dem Deploy Key der Umgebung `release` (Secret `RELEASE_DEPLOY_KEY`, nur `main`): Ein Lauf von einem anderen Branch erhält ihn nie. `build.yml` und `github-release.yml` starten nicht bei einem Tag: Das Release ruft sie auf, oder starte sie von Hand (Actions → Run workflow, mit `version` für das Image), um ein Release abzuschließen.
- Mache nach dem ersten Release das Paket auf `ghcr.io` öffentlich (Package settings → Change visibility), sonst kann Gladys es nicht laden.

## Fehlerbehebung

Siehe [docs/de.md](docs/de.md#fehlerbehebung). Melde Probleme mit den Versionen von Gladys und der Integration, der Antwort von **Zonen auflisten** und den Logs der Integration.

## Mitwirken

Issues und Pull Requests sind willkommen. Führe vor einem Pull Request `npm run format:check && npm run lint && npm test` aus und lass alle externen IDs und gespeicherten Schlüssel unverändert (siehe [CLAUDE.md](CLAUDE.md)).

## Sicherheit

Siehe [SECURITY.md](SECURITY.md): Melde Schwachstellen vertraulich. Die Integration braucht kein Geheimnis; sie läuft schreibgeschützt, als Benutzer ohne Root-Rechte, in ihrem Container.

## Kommende Screenshots

Die Bilder oben sind Illustrationen, keine Screenshots. Echte Screenshots kommen nach `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png`, `discovery.png`, `device.png`, `camera.png`, `scene.png`.

## Lizenz

[Apache-Lizenz 2.0](LICENSE) — siehe auch [NOTICE](NOTICE). Contains modified EUMETSAT Meteosat data, gelesen über EUMETView: Die Daten von EUMETSAT sind frei unter der Lizenz CC BY 4.0, und jedes Widget trägt den Hinweis (und NASA bei den GeoColour-Bildern, deren Nachthintergrund NASA Black Marble ist). Küsten und Grenzen: Natural Earth (gemeinfrei). Danke an die Dokumentation und das SDK von Gladys und an EUMETSAT für die Öffnung dieser Daten.
