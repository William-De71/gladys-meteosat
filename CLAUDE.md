# CLAUDE.md

Project rules for coding assistants (Claude Code reads this file) and for human
contributors.

## What this is

A Gladys Assistant **external integration** for the Meteosat weather
satellites of EUMETSAT: a Node.js service (Node 22+, ESM, no build step) that
runs in its own sandboxed Docker container and talks to Gladys through
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js).
Its only other runtime dependency is `pngjs` (MIT, no dependency), to read
the small PNG answers pixel by pixel. It reads the public EUMETView WMS
(`https://view.eumetsat.int/geoserver/ows`, WMS 1.3.0, EPSG:4326 latitude
first), without account or key:

- GetMap JPEG of the view of a zone (MTG FCI GeoColour, true colour, IR 10.5,
  fog RGB) with the rain (H SAF H40B) and lightning (MTG LI accumulated flash
  area) overlays and the Natural Earth coastlines and borders, composed by
  the server: camera 512 × 512, widget 800 × 450;
- GetMap PNG of the lightning layer (radius of the configuration) and of the
  MSG cloud mask (15 km), read pixel by pixel (src/analysis.js);
- GetFeatureInfo JSON of H40B at the point (rain rate, mm/h);
- the capabilities of one layer (`/geoserver/<ws>/<layer>/ows`) for the time
  of its newest image; other answers carry it in `Warning: 99 Default value
used: time=…`.

The zones (a point on a house or a typed point, a view 100 to 2 000 km wide,
up to 10, within 75° of arc of 0° N 0° E) are declared with the configuration
buttons. Transport: cloud only.

## Commands

```bash
npm install
npm test                                  # node --test, the built-in runner
node --test test/app.test.js              # one file
DEBUG=gladys-integration-sdk npm test     # with the SDK debug logs
npm run lint                              # ESLint
npm run format:check                      # Prettier, as the CI runs it
npm run format                            # Prettier, fix in place
npx github:GladysAssistant/integration-store . --skip-image-check   # store checks
scripts/build-cover.sh                    # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh              # docs/assets/widgets.<lang>.png
node .github/scripts/release.mjs next     # the version the next release would get
```

## Architecture

```
index.js                SDK wiring only (new GladysIntegration + createApp)
src/app.js              every handler, registered before connect(); the 5-minute rounds
src/eumetsat.js         HTTP client: images, JSON, layer times, error kinds (200 + XML = refused)
src/layers.js           views, overlays, the WMS requests, the time of an answer
src/analysis.js         lightning (colour scale of the legend), clouds, rain of an answer
src/geo.js              boxes (latitude first), distances, what Meteosat sees, typed points
src/zones.js            the registry of the zones (configuration buttons, setConfig)
src/events.js           storm transitions (lightning nearby, storm over), scene action outputs
src/device.js           the zone device and its states
src/widgets.js          satellite view and storm watch widgets, image keys
src/store.js            /data/meteosat.json (readings, storm, 24 h history) and /data/images
src/config.js           configuration (view, overlay, borders, lightning circle, language)
src/i18n.js             runtime texts, en / fr / de / es
gladys-assistant-integration.json   manifest
docs/{en,fr,de,es}.md   user documentation, re-hosted by the store
docs/illustrations/     generated widget images (render.sh, gen.mjs, render.js, sample.jpg)
test/helpers/           the fake EUMETView (answers recorded from the real server)
test/fixtures/          recorded answers (lightning, clouds, rain, capabilities, JPEG), the 0.1.0 baseline
.github/scripts/release.mjs         version, changelog, bump (tested in test/)
```

## Rules

- **External ids are forever**, and so is every key users store: device and
  feature external ids (`zone:<8 hex digits>`, the random id of the zone given
  at its creation, never its name), feature `category` / `type` / `unit` /
  `min` / `max` / `step`, the keys of `config_schema`, `actions` (and their
  fields and option values), the widgets and their settings, scene triggers
  (fields, variables) and scene actions (fields, outputs), and the internal
  config keys `zones` (`[{ id, name, latitude, longitude, size, house }]`,
  size in km) and `last_language`. `test/structure.test.js` compares them to
  `test/fixtures/discovery.baseline.json`: never update the baseline to make a
  test pass without a documented migration.
- **Category / type pairs.** The camera is `camera` / `image`; the rain
  `precipitation-sensor` / `decimal` in mm/h (0..200); the clouds `unknown` /
  `unknown` in percent; the flashes `unknown` / `unknown` (0..20); the nearest
  lightning `distance-sensor` / `decimal` in km (0..200), published only when
  there is lightning. A value not read is not published: never publish a 0
  for "unknown" (0 flashes is a real reading).
- **`should_poll` stays false**: a round every 5 minutes reads every zone. A
  reading whose time did not change is ignored. The camera image is fetched
  only when the capabilities of the view layer give a newer time, or the look
  changed. Keep the request count written in `src/app.js` true.
- **Images.** Camera images stay under 150 KB, widget images under 300 KB:
  the size steps down when needed. The widget image key holds the zone, the
  image time and the look: Gladys caches it until a newer image exists.
- **Events once.** `storm` and `baseline` (in /data) hold the storm state:
  the first lightning reading of a zone (new, moved, or after a change of the
  circle) is a baseline, nothing fires. A scene action or a widget never fires
  an event.
- **Data licence.** EUMETSAT data are CC BY 4.0: keep the credit "© EUMETSAT
  [year]" on every widget (and NASA for GeoColour), and "Contains modified
  EUMETSAT Meteosat data" in the README, the docs and NOTICE. No EUMETSAT
  logo in the cover.
- **The container rootfs is read-only.** Write only under `/data`.
- **Four languages.** Every user-facing text (manifest, runtime messages in
  `src/i18n.js`, `docs/*.md`, README) exists in English, French, German and
  Spanish. `test/i18n.test.js` checks it. The names of the zones stay as typed.
- **Widget images.** After any change to the content of a widget, run
  `docs/illustrations/render.sh` again and look at the four PNG files.
- **Versions belong to the Release workflow**: never edit `version` in
  `package.json`, the lockfile or the manifest, nor the `docker_image` tag.
  The version stays below 1.0.0 until the maintainer runs the Release workflow
  with `release-as: 1.0.0`.
- **Changelog.** Never edit CHANGELOG.md by hand, it is generated at the
  release. Write the PR title as the line the user will read.
- **Commits and PR titles** follow Conventional Commits, in English: `feat` ->
  minor, `fix` / `perf` -> patch, `!` or `BREAKING CHANGE:` -> major (minor
  below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build`
  release nothing.
- **Manifest.** Texts are objects `{ "en", "fr", "de", "es" }`; the catalog
  `description` holds 10 to 100 characters per language; the file stays under
  100 KB. `gladys_version` is `>=5.3.0` (widgets, scene triggers, catalog
  `keywords`). Transport: `["cloud"]`. Permission: `location` (the zones on a
  house). No secret.
- **Forum drafts** (`.github/forum-*.md`) are never committed.
- **Style.** Prettier formats, ESLint catches mistakes. Comments explain why,
  in English. Tests never touch the network (the fake EUMETView of
  `test/helpers/fake-eumetview.js`).
