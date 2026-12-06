// The HTTP client of EUMETView: answers and the kinds of failures.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createEumetsatClient, EumetsatError, USER_AGENT, retryAfterMs } from '../src/eumetsat.js';
import { createFakeEumetview } from './helpers/fake-eumetview.js';

const client = (fake) => createEumetsatClient({ fetch: fake.fetch, now: () => 0 });
const kind = (expected) => (err) => err instanceof EumetsatError && err.kind === expected;

test('an image with the time the server chose, a JSON, the time of a layer', async () => {
  const fake = createFakeEumetview();
  const api = client(fake);
  const image = await api.image(
    'https://view.eumetsat.int/geoserver/ows?request=GetMap&layers=mtg_fd:li_afa',
  );
  assert.equal(image.type, 'image/png');
  assert.equal(image.time, '2026-12-06T20:20:00Z');
  assert.ok(image.bytes.length > 100);
  const json = await api.json('https://view.eumetsat.int/geoserver/ows?request=GetFeatureInfo');
  assert.equal(json.time, '2026-12-06T20:10:00Z');
  assert.equal(json.json.features.length, 1);
  assert.equal(await api.layerTime('mtg_fd:rgb_geocolour'), '2026-12-06T20:00:00Z');
  assert.equal(api.requests(), 3);
});

test('sends its User-Agent and a timeout', async () => {
  let init;
  const api = createEumetsatClient({
    fetch: async (url, options) => {
      init = options;
      return new Response('x', { headers: { 'content-type': 'image/jpeg' } });
    },
  });
  await api.image('https://view.eumetsat.int/x');
  assert.equal(init.headers['User-Agent'], USER_AGENT);
  assert.ok(init.signal instanceof AbortSignal);
});

test('the kinds of failures', async () => {
  const fake = createFakeEumetview();
  const api = client(fake);
  const url = 'https://view.eumetsat.int/geoserver/ows?request=GetMap&layers=x';
  fake.state.fail = 'network';
  await assert.rejects(api.image(url), kind('network'));
  fake.state.fail = { status: 429, headers: { 'retry-after': '30' } };
  await assert.rejects(api.image(url), (err) => kind('rate')(err) && err.retryAfter === 30_000);
  fake.state.fail = { status: 503 };
  await assert.rejects(api.image(url), kind('server'));
  fake.state.fail = { status: 404 };
  await assert.rejects(api.image(url), kind('request'));
  // GeoServer refuses with HTTP 200 and an XML report.
  fake.state.fail = 'exception';
  await assert.rejects(
    api.image(url),
    (err) => kind('request')(err) && /Could not find layer/.test(err.message),
  );
  await assert.rejects(api.layerTime('mtg_fd:x'), kind('request'));
  await assert.rejects(api.json(url), kind('request'));
});

test('Retry-After in seconds or as a date', () => {
  assert.equal(retryAfterMs('120', 0), 120_000);
  assert.equal(retryAfterMs(new Date(60_000).toUTCString(), 0), 60_000);
  assert.equal(retryAfterMs(null, 0), null);
  assert.equal(retryAfterMs('soon', 0), null);
});
