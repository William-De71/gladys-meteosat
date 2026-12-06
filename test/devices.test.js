// The zone device: what Gladys checks at "Add" and what Discovery compares.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_FEATURE_CATEGORIES as C,
  DEVICE_FEATURE_TYPES as T,
  DEVICE_FEATURE_UNITS as U,
} from '@gladysassistant/integration-sdk';

import { buildZoneDevice, zoneStates, zoneIdOf, FEATURES } from '../src/device.js';
import { readZone } from '../src/store.js';
import { LANGUAGES } from '../src/i18n.js';

const ZONE = { id: '0a1b2c3d', name: 'Maison', latitude: 48.8566, longitude: 2.3522, size: 500 };

test('one device per zone, never polled, every field Gladys requires', () => {
  const gladys = createFakeGladys();
  for (const language of LANGUAGES) {
    const device = buildZoneDevice(gladys, ZONE, language, 50);
    assert.equal(device.external_id, 'ext:test-integration:zone:0a1b2c3d');
    assert.equal(device.should_poll, false);
    assert.equal(device.poll_frequency, undefined);
    assert.match(device.name, /^Maison \(Meteosat\)$/);
    for (const feature of device.features) {
      for (const key of [
        'name',
        'external_id',
        'category',
        'type',
        'min',
        'max',
        'read_only',
        'has_feedback',
      ]) {
        assert.notEqual(feature[key], undefined, `${feature.external_id}.${key}`);
      }
      assert.equal(feature.read_only, true);
    }
    assert.match(
      device.features.find((f) => f.external_id.endsWith(':lightning_flashes')).name,
      /50/,
    );
  }
  assert.equal(zoneIdOf(gladys, 'ext:test-integration:zone:0a1b2c3d'), '0a1b2c3d');
  assert.equal(zoneIdOf(gladys, 'ext:test-integration:zone:nope'), null);
  assert.equal(zoneIdOf(gladys, 'ext:other:zone:0a1b2c3d'), null);
});

test('category / type / unit pairs of the SDK', () => {
  const shape = Object.fromEntries(
    FEATURES.map((f) => [f.key, [f.category, f.type, f.unit, f.min, f.max]]),
  );
  assert.deepEqual(shape, {
    image: [C.CAMERA, T.CAMERA.IMAGE, undefined, 0, 0],
    rain_rate: [
      C.PRECIPITATION_SENSOR,
      T.PRECIPITATION_SENSOR.DECIMAL,
      U.MILLIMETER_PER_HOUR,
      0,
      200,
    ],
    cloud_cover: [C.UNKNOWN, T.UNKNOWN.UNKNOWN, U.PERCENT, 0, 100],
    lightning_flashes: [C.UNKNOWN, T.UNKNOWN.UNKNOWN, undefined, 0, 20],
    lightning_distance: [C.DISTANCE_SENSOR, T.SENSOR.DECIMAL, U.KM, 0, 200],
  });
});

test('states: only what was read; the distance of the last lightning seen', () => {
  const gladys = createFakeGladys();
  assert.deepEqual(zoneStates(gladys, ZONE.id, readZone({})), []);
  const id = (key) => `ext:test-integration:zone:0a1b2c3d:${key}`;
  const record = readZone({
    rain: { time: '2026-12-06T20:00:00Z', rate: 350, quality: 10 },
    cloud: { time: '2026-12-06T20:00:00Z', cover: 42 },
    lightning: { time: '2026-12-06T20:05:00Z', distance: null, flashes: 0 },
    lastStrike: { time: '2026-12-06T19:00:00Z', distance: 12.5, flashes: 2 },
  });
  assert.deepEqual(zoneStates(gladys, ZONE.id, record), [
    { device_feature_external_id: id('rain_rate'), state: 200 },
    { device_feature_external_id: id('cloud_cover'), state: 42 },
    { device_feature_external_id: id('lightning_flashes'), state: 0 },
    { device_feature_external_id: id('lightning_distance'), state: 12.5 },
  ]);
});
