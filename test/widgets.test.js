// The widget contents, checked with the validator of the SDK (what the core
// would refuse or drop), in every language.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';

import {
  buildViewWidget,
  buildStormWidget,
  imageKey,
  parseImageKey,
  widgetLook,
} from '../src/widgets.js';
import { readZone } from '../src/store.js';
import { LANGUAGES } from '../src/i18n.js';

const ZONE = { id: '0a1b2c3d', name: 'Maison', latitude: 48.8566, longitude: 2.3522, size: 500 };
const NOW = Date.parse('2026-07-14T16:00:00Z');
const LOOK = { view: 'geocolour', overlay: 'both', borders: true };
const STORMY = readZone({
  rain: { time: '2026-07-14T15:50:00Z', rate: 6.4, quality: 80 },
  cloud: { time: '2026-07-14T15:45:00Z', cover: 92 },
  lightning: { time: '2026-07-14T15:55:00Z', distance: 8.3, flashes: 12 },
  lastStrike: { time: '2026-07-14T15:55:00Z', distance: 8.3, flashes: 12 },
  storm: {
    active: true,
    startedAt: '2026-07-14T15:20:00Z',
    lastSeen: '2026-07-14T15:55:00Z',
    closest: 4.9,
  },
  baseline: true,
  history: Array.from({ length: 12 }, (_, index) => ({
    t: new Date(NOW - (12 - index) * 300_000).toISOString().replace('.000', ''),
    rain: index / 2,
    cloud: 90,
    flashes: index,
    distance: 40 - index * 3,
  })),
});

const valid = (content) => {
  const problems = validateWidgetContent(content);
  assert.deepEqual(problems, [], JSON.stringify(content));
  return content;
};

test('image keys carry the zone, the time and the look, and read back', () => {
  const key = imageKey(ZONE.id, '2026-07-14T15:50:00Z', {
    view: 'infrared',
    overlay: 'lightning',
    borders: false,
  });
  assert.equal(key, 'ms-0a1b2c3d-202607141550-il0');
  assert.deepEqual(parseImageKey(key), {
    zoneId: ZONE.id,
    time: '2026-07-14T15:50:00Z',
    view: 'infrared',
    overlay: 'lightning',
    borders: false,
  });
  assert.equal(parseImageKey('s2-0a1b2c3d-20260714-tc'), null);
  assert.deepEqual(widgetLook({ view: 'fog' }, LOOK), {
    view: 'fog',
    overlay: 'both',
    borders: true,
  });
  assert.deepEqual(widgetLook({ view: 'nope', overlay: 'none' }, LOOK), {
    view: 'geocolour',
    overlay: 'none',
    borders: true,
  });
});

test('the view widget: the image first, the readings, the credit', () => {
  for (const language of LANGUAGES) {
    const content = valid(
      buildViewWidget({
        zones: [ZONE],
        zone: ZONE,
        record: STORMY,
        imageTime: '2026-07-14T15:50:00Z',
        look: LOOK,
        radius: 50,
        language,
        timezone: 'Europe/Paris',
      }),
    );
    const [image, ...rest] = content.components;
    assert.equal(image.type, 'image');
    assert.equal(image.key, 'ms-0a1b2c3d-202607141550-gb1');
    assert.equal(rest.filter((c) => c.type === 'value').length, 3);
    const caption = rest[rest.length - 1];
    assert.match(caption.text, /(17:50|5:50 PM) · © EUMETSAT 2026, NASA/);
  }
  // Another view: EUMETSAT only.
  const infrared = buildViewWidget({
    zones: [ZONE],
    zone: ZONE,
    record: readZone({}),
    imageTime: '2026-07-14T15:50:00Z',
    look: { ...LOOK, view: 'infrared' },
    radius: 50,
    language: 'en',
    timezone: 'UTC',
  });
  assert.doesNotMatch(infrared.components.at(-1).text, /NASA/);
});

test('empty states', () => {
  const base = {
    record: null,
    imageTime: null,
    look: LOOK,
    radius: 50,
    language: 'fr',
    timezone: 'UTC',
  };
  for (const content of [
    buildViewWidget({ ...base, zones: [], zone: null }),
    buildViewWidget({ ...base, zones: [ZONE], zone: null }),
    buildViewWidget({ ...base, zones: [ZONE], zone: ZONE, record: readZone({}) }),
    buildStormWidget({ ...base, zones: [ZONE], zone: ZONE, record: readZone({}), now: NOW }),
    buildStormWidget({ ...base, zones: [], zone: null, now: NOW }),
  ]) {
    valid(content);
    assert.equal(content.components.length, 1);
    assert.equal(content.components[0].variant, 'body');
  }
});

test('the storm widget: status, tiles, chart of the period, credit', () => {
  for (const language of LANGUAGES) {
    const content = valid(
      buildStormWidget({
        zones: [ZONE],
        zone: ZONE,
        record: STORMY,
        radius: 50,
        hours: '3',
        language,
        timezone: 'Europe/Paris',
        now: NOW,
      }),
    );
    const types = content.components.map((c) => c.type);
    assert.deepEqual(types, ['status', 'value', 'value', 'value', 'chart', 'text']);
    assert.equal(content.components[0].items[0].color, 'danger');
    assert.match(content.components[0].items[0].value, /5/);
    const chart = content.components[4];
    assert.equal(chart.series.length, 2);
    assert.equal(chart.series[0].points.length, 12);
  }
  const calm = buildStormWidget({
    zones: [ZONE],
    zone: ZONE,
    record: readZone({ lightning: { time: '2026-07-14T15:55:00Z', distance: null, flashes: 0 } }),
    radius: 25,
    hours: 'nope',
    language: 'en',
    timezone: 'UTC',
    now: NOW,
  });
  valid(calm);
  assert.equal(calm.components[0].items[0].value, 'No lightning within 25 km');
  assert.equal(calm.components[0].items[0].color, 'success');
});
