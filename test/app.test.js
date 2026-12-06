// The whole integration against the fake Gladys of the SDK and the fake
// EUMETView: configuration buttons, rounds, events, images, widgets.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { validateWidgetContent, validateWidgetImage } from '@gladysassistant/integration-sdk';

import { createApp, ACTIONS, SCENE_ACTIONS, TRIGGERS } from '../src/app.js';
import { createFakeEumetview, STORM_ZONE } from './helpers/fake-eumetview.js';

const HOUSES = [
  { id: 'h1', name: 'Maison', selector: 'maison', latitude: 48.8566, longitude: 2.3522 },
];
const CONFIG = { language: 'fr', lightning_radius: '200' };
const POINT = `${STORM_ZONE.latitude}, ${STORM_ZONE.longitude}`;

async function setup(t, { config = CONFIG, dir = null, fake = createFakeEumetview() } = {}) {
  let time = Date.parse('2026-12-06T20:30:00Z');
  const folder = dir ?? mkdtempSync(join(tmpdir(), 'meteosat-'));
  if (!dir) t.after(() => rmSync(folder, { recursive: true, force: true }));
  const gladys = createFakeGladys({ config: { ...config }, houses: HOUSES });
  const app = createApp(gladys, {
    fetch: (url, init) => fake.fetch(url, init),
    now: () => time,
    dir: folder,
    timezone: 'Europe/Paris',
    sleep: async () => {},
    timers: false,
  });
  t.after(() => app.stop());
  await gladys.connect();
  await app.whenReady();
  return { gladys, app, fake, dir: folder, advance: (ms) => (time += ms) };
}

const ok = (ack) => {
  assert.equal(ack.success, true, JSON.stringify(ack));
  return ack.data?.message ?? ack.data;
};

/** Add a zone with the button, then create its device like the user would. */
async function addZone(env, fields = { name: 'Kinshasa', point: POINT, size: '1000' }) {
  const message = ok(await env.gladys.fake.action(ACTIONS.ADD, fields));
  await env.app.readZones(); // the round the button started
  const device = env.gladys.fake.discoveredDevices.at(-1);
  env.gladys.fake.devices.push({ ...device, id: device.external_id });
  await env.gladys.fake.deviceCreated({ ...device, id: device.external_id });
  return { message, device };
}

const state = (env, key) =>
  env.gladys.fake.lastState(`${env.gladys.fake.discoveredDevices[0].external_id}:${key}`);

test('a zone from a typed point: its device, its readings, its camera', async (t) => {
  const env = await setup(t);
  const { message, device } = await addZone(env);
  assert.match(message.fr, /Zone n° 1 « Kinshasa » ajoutée : une vue de 1\s000 km × 1\s000 km/);
  assert.equal(device.name, 'Kinshasa (Meteosat)');
  assert.equal(device.features.length, 5);
  // States published at creation: what the first round read (calm sky).
  assert.equal(state(env, 'rain_rate'), 0);
  assert.equal(state(env, 'lightning_flashes'), 0);
  assert.equal(state(env, 'lightning_distance'), undefined);
  assert.ok(state(env, 'cloud_cover') >= 0);
  // The camera got the image of the newest time.
  assert.equal(env.gladys.fake.cameraImages.length, 1);
  assert.match(env.gladys.fake.cameraImages[0].image, /^image\/jpg;base64,\/9j\//);
  assert.ok(existsSync(join(env.dir, 'images', `${device.external_id.split(':').pop()}.jpg`)));
  assert.equal(env.gladys.fake.connectionStatus.connected, true);
});

test('storms fire once, end after 30 quiet minutes, never twice after a restart', async (t) => {
  const env = await setup(t);
  await addZone(env);
  const events = () => env.gladys.fake.sceneEvents.map((event) => event.key);

  env.fake.state.lightning = 'storm';
  env.fake.state.lightningTime = '2026-12-06T20:25:00Z';
  await env.app.readZones();
  assert.deepEqual(events(), [TRIGGERS.LIGHTNING_NEARBY]);
  const data = env.gladys.fake.sceneEvents[0].data;
  assert.equal(data.zone, 'Kinshasa');
  assert.ok(data.distance_km > 0 && data.distance_km <= 200);
  assert.ok(state(env, 'lightning_flashes') >= 10);
  assert.equal(state(env, 'lightning_distance'), data.distance_km);

  // The same picture again: nothing new.
  const before = env.gladys.fake.states.length;
  await env.app.readZones();
  assert.deepEqual(events(), [TRIGGERS.LIGHTNING_NEARBY]);
  assert.equal(env.gladys.fake.states.length, before);

  // A restart in the middle of the storm.
  const again = await setup(t, { dir: env.dir, fake: env.fake, config: env.gladys.fake.config });
  again.gladys.fake.devices.push(...env.gladys.fake.devices);
  env.fake.state.lightning = 'calm';
  env.fake.state.lightningTime = '2026-12-06T20:40:00Z';
  await again.app.readZones();
  env.fake.state.lightningTime = '2026-12-06T20:55:00Z';
  await again.app.readZones();
  assert.deepEqual(
    again.gladys.fake.sceneEvents.map((event) => event.key),
    [TRIGGERS.STORM_OVER],
  );
  assert.equal(again.gladys.fake.sceneEvents[0].data.duration_minutes, 0);
});

test('a zone on a house; edit, list, remove', async (t) => {
  const env = await setup(t);
  ok(await env.gladys.fake.action(ACTIONS.ADD, { name: 'Maison', house: 'maison' }));
  assert.deepEqual(
    env.app.registry.list().map((zone) => [zone.latitude, zone.longitude, zone.house, zone.size]),
    [[48.8566, 2.3522, 'maison', 500]],
  );
  const refused = await env.gladys.fake.action(ACTIONS.ADD, {
    name: 'Tokyo',
    point: '35.68, 139.69',
  });
  assert.equal(refused.success, false);
  assert.match(JSON.stringify(refused), /Meteosat ne voit pas bien ce point/);

  await env.app.readZones();
  const list = ok(await env.gladys.fake.action(ACTIONS.LIST));
  assert.match(
    list.fr,
    /N° 1 Maison : 500 km × 500 km autour de 48\.8566, 2\.3522 \(suit la maison\)\. Image de/,
  );

  const edited = ok(
    await env.gladys.fake.action(ACTIONS.EDIT, { zone: '1', point: '45.764, 4.8357' }),
  );
  assert.match(edited.en, /Its point moved/);
  assert.equal(
    env.app.store.zone(env.app.registry.list()[0].id).rain,
    null,
    'readings start again',
  );

  ok(await env.gladys.fake.action(ACTIONS.REMOVE, { zone: 'Maison' }));
  assert.deepEqual(env.app.registry.list(), []);
  assert.deepEqual(env.gladys.fake.discoveredDevices, []);
  assert.match(ok(await env.gladys.fake.action(ACTIONS.LIST)).en, /No zone yet/);
});

test('test the connection: the time of the newest image', async (t) => {
  const env = await setup(t);
  const message = ok(await env.gladys.fake.action(ACTIONS.TEST));
  assert.match(message.fr, /date de 20:00 UTC\. 0 zone\(s\)/);
  env.fake.state.fail = 'network';
  const failed = await env.gladys.fake.action(ACTIONS.TEST);
  assert.equal(failed.success, false);
  assert.match(JSON.stringify(failed), /injoignable/);
});

test('failures: the status says why, a rate limit pauses the rounds', async (t) => {
  const env = await setup(t);
  await addZone(env);
  env.fake.state.fail = 'network';
  const { error } = await env.app.readZones();
  assert.equal(error.kind, 'network');
  assert.equal(env.gladys.fake.connectionStatus.connected, false);
  assert.match(env.gladys.fake.connectionStatus.message.fr, /injoignable/);

  env.fake.state.fail = { status: 429, headers: { 'retry-after': '60' } };
  await env.app.readZones();
  const sent = env.fake.requests.length;
  env.fake.state.fail = null;
  assert.equal((await env.app.readZones()).read, 0, 'paused');
  assert.equal(env.fake.requests.length, sent);
  env.advance(61_000);
  assert.equal((await env.app.readZones()).read, 1);
  assert.equal(env.gladys.fake.connectionStatus.connected, true);
});

test('a refused reading skips only that reading', async (t) => {
  const env = await setup(t);
  await addZone(env);
  const fetch = env.fake.fetch;
  env.fake.fetch = async (url) =>
    String(url).includes('GetFeatureInfo')
      ? new Response(
          '<ServiceExceptionReport><ServiceException>no</ServiceException></ServiceExceptionReport>',
          {
            headers: { 'content-type': 'text/xml' },
          },
        )
      : fetch(url);
  env.fake.state.lightning = 'storm';
  env.fake.state.lightningTime = '2026-12-06T20:25:00Z';
  const { error } = await env.app.readZones();
  assert.equal(error, null);
  assert.ok(state(env, 'lightning_flashes') > 0);
});

test('the scene action puts an image on the camera and gives the readings', async (t) => {
  const env = await setup(t);
  const { device } = await addZone(env);
  const images = env.gladys.fake.cameraImages.length;
  const ack = await env.gladys.fake.sceneAction(SCENE_ACTIONS.SNAPSHOT, {
    device: device.external_id,
    view: 'infrared',
  });
  assert.equal(ack.success, true, JSON.stringify(ack));
  assert.equal(ack.data.outputs.image_time, '2026-12-06T20:00:00Z');
  assert.equal(ack.data.outputs.rain_rate, 0);
  assert.equal(ack.data.outputs.storm, false);
  assert.equal(env.gladys.fake.cameraImages.length, images + 1);
  const layers = new URL(env.fake.requests.at(-1)).searchParams.get('layers');
  assert.match(layers, /^mtg_fd:ir105_hrfi,mtg_fd:h40b,mtg_fd:li_afa,/);
  const wrong = await env.gladys.fake.sceneAction(SCENE_ACTIONS.SNAPSHOT, { device: 'nope' });
  assert.equal(wrong.success, false);
});

test('the camera image asked by Gladys, and a new image when the view changes', async (t) => {
  const env = await setup(t);
  const { device } = await addZone(env);
  const ack = await env.gladys.fake.getImage({ ...device, id: device.external_id });
  assert.equal(ack.success, true);
  const images = env.gladys.fake.cameraImages.length;
  await env.gladys.fake.configUpdated({ ...CONFIG, view: 'fog' });
  await env.app.readZones();
  assert.equal(env.gladys.fake.cameraImages.length, images + 1);
  const layers = env.fake.requests
    .map((url) => url.searchParams.get('layers'))
    .filter((value) => value?.startsWith('mtg_fd:rgb_fog'));
  assert.equal(layers.length, 1);
});

test('a new lightning circle renames the feature and starts a new baseline', async (t) => {
  const env = await setup(t);
  await addZone(env);
  env.fake.state.lightning = 'storm';
  env.fake.state.lightningTime = '2026-12-06T20:25:00Z';
  await env.gladys.fake.configUpdated({ ...CONFIG, lightning_radius: '100' });
  await env.app.readZones();
  const flashes = env.gladys.fake.discoveredDevices[0].features.find((f) =>
    f.external_id.endsWith(':lightning_flashes'),
  );
  assert.match(flashes.name, /100 km/);
  assert.deepEqual(env.gladys.fake.sceneEvents, [], 'a baseline fires nothing');
});

test('widgets and widget images', async (t) => {
  const env = await setup(t);
  const { device } = await addZone(env);
  for (const language of ['en', 'fr']) {
    const view = await env.gladys.fake.widgetGet('view', {
      language,
      settings: { zone: device.external_id },
    });
    assert.equal(view.success, true);
    assert.deepEqual(validateWidgetContent(view.data.content), []);
    const image = view.data.content.components[0];
    assert.equal(image.key, `ms-${device.external_id.split(':').pop()}-202612062000-gb1`);
    const bytes = await env.gladys.fake.widgetGetImage(image.key);
    assert.equal(bytes.success, true);
    const base64 = bytes.data.image ?? bytes.data;
    assert.deepEqual(validateWidgetImage(base64), []);
    const storm = await env.gladys.fake.widgetGet('storm', { language, settings: {} });
    assert.deepEqual(validateWidgetContent(storm.data.content), []);
  }
  const unknown = await env.gladys.fake.widgetGetImage('ms-ffffffff-202612062000-gb1');
  assert.equal(unknown.success, false);
  assert.ok(env.gladys.fake.widgetRefreshes.length > 0);
});

test('shutdown keeps what was read', async (t) => {
  const env = await setup(t);
  await addZone(env);
  await env.gladys.fake.shutdown('SIGTERM');
  assert.ok(existsSync(join(env.dir, 'meteosat.json')));
});
