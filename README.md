# Gladys Meteosat

**English** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md)

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/William-De71/gladys-meteosat?sort=semver)](https://github.com/William-De71/gladys-meteosat/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-meteosat/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-meteosat/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Meteosat for Gladys Assistant](cover.jpg)

[Gladys Assistant](https://gladysassistant.com) external integration for the European weather satellites **Meteosat** (Third Generation, EUMETSAT): the live satellite view of your region as a camera, with the rain, the clouds and the lightning around your home as devices, scene triggers and dashboard widgets. It reads the public EUMETView service: no account, no key.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

> Community integration, not affiliated with nor endorsed by EUMETSAT.

## Features

- **Zones** declared with configuration buttons (add, edit, remove, list; up to 10): a point on a **house of Gladys** (it follows the house) or a typed point, and the width of its view, 100 to 2 000 km. Meteosat sees Europe, Africa, the Middle East, the Atlantic and the east of South America.
- **One device per zone**: the live **satellite view** as a camera (GeoColour, true colours, infrared or fog, with rain, lightning, coastlines and borders), the **rain rate** at the point, the **clouds within 15 km**, the **lightning flashes** in a circle of 10 to 200 km and the **distance of the nearest lightning**.
- **Scene triggers**: lightning nearby, storm over.
- **Scene action**: take a satellite image, in any look, with the last readings.
- **Dashboard widgets**: satellite view, storm watch (with a chart of the last 3 to 24 hours).
- **Light on the network**: about 3 small requests every 5 minutes per zone and an image every 10 minutes; a reading whose time did not change is never published twice.
- English, French, German and Spanish everywhere.

## How it works

![Architecture: Gladys talks to the integration container, which reads the EUMETView WMS of EUMETSAT over the internet (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[Gladys Assistant] <-->|REST /api/integration/v1/* + WebSocket| I[gladys-meteosat container]
  I -->|HTTPS, WMS 1.3.0, no key| E[view.eumetsat.int<br/>GetMap, GetFeatureInfo, GetCapabilities]
  I --- D[(/data<br/>readings, storms, camera images)]
```

Every 5 minutes, for each zone, the integration reads three small things from the EUMETView WMS: a PNG of the **Lightning Imager** layer around the point (the colour of each pixel gives the flashes of the last 5 minutes, the nearest lit pixel the distance), a PNG of the **MSG cloud mask** within 15 km (white = cloud, green or blue = clear sky) and the **rain rate** at the point (GetFeatureInfo on the H SAF H40B layer). The time of each answer comes from its `Warning: 99 Default value used: time=…` header: a reading whose time did not change is ignored. When the view layer has a newer image (its capabilities tell, a few kilobytes), the camera gets a 512 × 512 JPEG composed by the server: the view, the rain, the lightning, then the Natural Earth coastlines and borders. The lightning readings fire the scene triggers: lightning nearby after 30 minutes without, storm over after 30 minutes without.

```mermaid
sequenceDiagram
  participant U as User
  participant G as Gladys
  participant I as Integration
  participant E as EUMETView
  U->>G: "Add a zone" (house or point, width)
  G->>I: action add_zone
  I->>G: discovered device "Home (Meteosat)"
  U->>G: creates the device
  G->>I: device-created
  I->>E: lightning, clouds, rain, newest image
  I->>G: states + camera image
  loop every 5 minutes
    I->>E: lightning, clouds, rain (and the image when newer)
    I->>G: changed states, camera image, scene events
  end
```

### Transport

Cloud only (badge "cloud" in the catalog): the integration reads EUMETView over the internet. The coordinates of your zones leave your network, inside the requests.

## Devices and features

| Feature             | Category / type                | Unit | Range |
| ------------------- | ------------------------------ | ---- | ----- |
| Satellite view      | camera / image                 |      |       |
| Rain (satellite)    | precipitation-sensor / decimal | mm/h | 0-200 |
| Clouds within 15 km | unknown / unknown              | %    | 0-100 |
| Lightning within …  | unknown / unknown              |      | 0-20  |
| Nearest lightning   | distance-sensor / decimal      | km   | 0-200 |

The flashes are an estimate read from the colour scale of the layer (1 to 20 or more in 5 minutes); 0 means no lightning in the circle. The distance is published only when the circle sees lightning; it keeps the distance of the last one. The Lightning Imager sees every flash from space, cloud-to-cloud ones included, with pixels of about 4.5 km.

## Scene triggers, actions and widgets

![The two widgets: the satellite view around a zone with rain and lightning, and the storm watch with its chart (generated illustration, not a screenshot)](docs/assets/widgets.en.png)

The image of the satellite view and the lightning are real Meteosat data recorded over central Africa (© EUMETSAT, CC BY 4.0); the other values are fictitious.

- **Lightning nearby** (`lightning_nearby`): lightning in the circle after at least 30 minutes without; zone, distance, flashes, circle, time.
- **Storm over** (`storm_over`): 30 minutes without lightning after a storm; zone, duration, closest lightning, circle, last lightning.
- **Take a satellite image** (scene action `take_image`): the newest image on the camera of a zone, in any look; image time, rain, clouds, flashes, nearest lightning, storm going on.
- Widgets **Satellite view** and **Storm watch**; each carries the credit "© EUMETSAT [year]" (and NASA for GeoColour).

Examples: lightning nearby → unplug the computer and the TV, send a message; storm over → bring the awnings out again; rain above 0.5 mm/h while a window is open → send a notification.

## Requirements

- Gladys Assistant **5.3.0** or later (widgets and scene triggers of external integrations, catalog keywords). Older instances cannot install the integration.
- Internet access to `view.eumetsat.int`. No account.

## Installation

- **From the store** of Gladys (Integrations → External integrations), in one click, once indexed.
- **From the repository URL**: `https://github.com/William-De71/gladys-meteosat`.
- **Developer mode**: build the image locally (`docker build -t gladys-meteosat .`) and install it from Gladys.

The integration asks for the **location of the houses** (to centre a zone on a house).

## Configuration

| Field                  | Description                                                                  |
| ---------------------- | ---------------------------------------------------------------------------- |
| Camera image           | GeoColour (default), true colours, infrared, fog and low clouds.             |
| Drawn on the images    | Rain and lightning (default), rain only, lightning only, nothing.            |
| Coastlines and borders | On (default) or off.                                                         |
| Lightning circle       | 10, 25, 50 (default), 100 or 200 km.                                         |
| Language               | Automatic (the language of the dashboard), English, French, German, Spanish. |

Buttons: **Add a zone** (name, house or point "latitude, longitude", width of the view), **Edit a zone** (empty fields unchanged; a new point starts the readings again), **Remove a zone**, **List the zones** (each zone and its last readings) and **Test the connection** (the time of the newest image).

## Usage

1. Press **Add a zone** and choose your house; the first readings come within a minute.
2. In the **Discover** tab, create the "… (Meteosat)" device.
3. Add the widgets to a dashboard.
4. Build scenes with the triggers above, or with the features (rain above a threshold, nearest lightning under a distance).

## Development

```bash
npm install
npm test                       # node --test, never touches the network
npm run lint && npm run format:check
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
node .github/scripts/release.mjs next
```

Locally, the SDK reads `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` and `GLADYS_INTEGRATION_SELECTOR`; `DEBUG=gladys-integration-sdk` shows the SDK logs and checks every widget content. The tests run the whole integration against the fake Gladys of the SDK and a fake EUMETView (`test/helpers/fake-eumetview.js`) that answers with real responses recorded from the server (`test/fixtures`). The rules of the project are in [CLAUDE.md](CLAUDE.md).

## Release process

![Release pipeline (illustration)](docs/assets/release-pipeline.svg)

Every merge on `main` runs the CI, then computes the version from the [Conventional Commits](https://www.conventionalcommits.org/) since the last tag: `feat` → minor, `fix` / `perf` → patch, `!` or `BREAKING CHANGE` → major (a minor below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` alone publish nothing. The changelog section is generated, the tag pushed, the multi-architecture image built, then `main` receives the release commit, the GitHub Release is created and a last job checks the public image, the store validator and the topic.

- The pull request title becomes the squash commit, then the changelog line: write it in English, for the user (`pr-title.yml` checks it). Never edit `CHANGELOG.md` by hand.
- 1.0.0 is a decision: Actions → Release → Run workflow with `release-as: 1.0.0`. `dry-run` shows the version and the notes without publishing.
- **Protected branch**: rulesets require a pull request on `main` and lock the `v*` tags; only the maintainer and deploy keys get through. The release pushes with the deploy key of the `release` environment (secret `RELEASE_DEPLOY_KEY`, `main` only): a run from another branch never gets it. `build.yml` and `github-release.yml` do not start on a tag: the release calls them, or run them by hand (Actions → Run workflow, with `version` for the image) to finish a release.
- After the first release, make the `ghcr.io` package public (Package settings → Change visibility), or Gladys cannot pull it.

## Troubleshooting

See [docs/en.md](docs/en.md#troubleshooting). Report issues with the versions of Gladys and of the integration, the answer of **List the zones** and the logs of the integration.

## Contributing

Issues and pull requests are welcome. Run `npm run format:check && npm run lint && npm test` before opening a pull request, and keep every external id and stored key unchanged (see [CLAUDE.md](CLAUDE.md)).

## Security

See [SECURITY.md](SECURITY.md): report vulnerabilities privately. The integration needs no secret; it runs read-only, as a non-root user, in its container.

## Screenshots to come

The images above are illustrations, not screenshots. Real screenshots will go in `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png`, `discovery.png`, `device.png`, `camera.png`, `scene.png`.

## License

[Apache License 2.0](LICENSE) — see also [NOTICE](NOTICE). Contains modified EUMETSAT Meteosat data, read from EUMETView: EUMETSAT data are free under the CC BY 4.0 licence, and every widget carries the credit (and NASA for the GeoColour images, whose night background is NASA Black Marble). Coastlines and borders: Natural Earth (public domain). Thanks to the Gladys documentation and SDK, and to EUMETSAT for opening these data.
