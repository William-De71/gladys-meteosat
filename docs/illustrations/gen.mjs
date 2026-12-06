// Widget contents for the generated illustrations, built by the real code of
// the integration: the app itself (src/app.js) wired to the fake Gladys of the
// SDK and the fake EUMETView of the tests, over three FICTITIOUS hours of
// rounds (rain rising, then a storm: the lightning picture is a real one
// recorded over central Africa). The picture of the view widget is
// sample.jpg, a real Meteosat GeoColour image of the same region (EUMETSAT,
// CC BY 4.0, 2026-12-06 14:00 UTC), with its rain and lightning. Written as
// JSON for render.js:
//   node gen.mjs <repo> <out.json>

import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repo, out] = process.argv.slice(2);
const load = (file) => import(pathToFileURL(join(repo, file)).href);
const { createApp } = await load('src/app.js');
const { LANGUAGES } = await load('src/i18n.js');
const { createFakeEumetview, STORM_ZONE } = await load('test/helpers/fake-eumetview.js');
const { createFakeGladys } = await import(
  pathToFileURL(join(repo, 'node_modules/@gladysassistant/integration-sdk/lib/testing.js')).href
);

const manifest = JSON.parse(readFileSync(join(repo, 'gladys-assistant-integration.json'), 'utf8'));
const WIDGET_KEYS = ['view', 'storm'];
const START = Date.parse('2026-12-06T11:30:00Z');
const ROUND_MS = 10 * 60_000;
const ROUNDS = 19;
const SAMPLE = readFileSync(join(repo, 'docs/illustrations/sample.jpg'));
const silent = { info() {}, warn() {}, error() {}, debug() {} };
const iso = (ms) => new Date(ms).toISOString().replace('.000', '');

/**
 * @description One language: the two widgets and the image.
 * @param {string} language - Language.
 * @returns {Promise<object>} The widget contents and images.
 */
async function contents(language) {
  const dir = mkdtempSync(join(tmpdir(), 'meteosat-illustration-'));
  let now = START;
  const fake = createFakeEumetview({ jpeg: SAMPLE });
  const config = { language, lightning_radius: '200' };
  const gladys = createFakeGladys({ config });
  const app = createApp(gladys, {
    fetch: (url) => fake.fetch(url),
    now: () => now,
    dir,
    timers: false,
    logger: silent,
    timezone: 'Europe/Paris',
    sleep: async () => {},
  });
  const at = (round) => {
    now = START + round * ROUND_MS;
    const stamp = iso(now - 10 * 60_000);
    Object.assign(fake.state, {
      imageTime: iso(now - 30 * 60_000),
      lightningTime: stamp,
      cloudTime: stamp,
      rainTime: stamp,
      lightning: round >= 11 && round !== 14 ? 'storm' : 'calm',
      rain: Math.round(Math.max(0, Math.sin((round / ROUNDS) * Math.PI) * 9 - 1) * 10) / 10,
    });
  };
  at(0);
  await gladys.connect();
  await app.whenReady();
  await gladys.fake.action('add_zone', {
    name: 'Maison',
    point: `${STORM_ZONE.latitude}, ${STORM_ZONE.longitude}`,
    size: '1000',
  });
  const [device] = gladys.fake.discoveredDevices;
  gladys.fake.devices.push({ ...device, id: device.external_id });
  for (let round = 0; round < ROUNDS; round += 1) {
    at(round);
    await app.readZones();
  }
  const settings = {
    view: { zone: device.external_id },
    storm: { zone: device.external_id, hours: '3' },
  };
  const result = {};
  const images = {};
  for (const key of WIDGET_KEYS) {
    const content = (await gladys.fake.widgetGet(key, { settings: settings[key], language })).data
      .content;
    result[key] = content;
    for (const component of content.components.filter((c) => c.type === 'image')) {
      const answer = await gladys.fake.widgetGetImage(component.key);
      images[component.key] = `data:image/jpeg;base64,${answer.data.image}`;
    }
  }
  app.stop();
  await gladys.fake.shutdown();
  rmSync(dir, { recursive: true, force: true });
  return { result, images, now };
}

const all = {};
let images = {};
let last = START;
for (const language of LANGUAGES) {
  const { result, images: found, now } = await contents(language);
  all[language] = result;
  images = { ...images, ...found };
  last = now;
}

const card = (key) => {
  const widget = manifest.widgets.find((item) => item.key === key);
  return { icon: widget.icon, label: widget.label };
};
writeFileSync(
  out,
  JSON.stringify({
    now: last,
    contents: all,
    images,
    cards: Object.fromEntries(WIDGET_KEYS.map((key) => [key, card(key)])),
  }),
);
