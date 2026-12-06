// Storm triggers: a reading evaluated once, a baseline first, 30 quiet
// minutes to end a storm.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { TRIGGERS, QUIET_MINUTES, evaluateLightning, snapshotOutputs } from '../src/events.js';
import { readZone } from '../src/store.js';

const ZONE = { id: '0a1b2c3d', name: 'Maison' };
const CONTEXT = { zone: ZONE, device: 'ext:test:zone:0a1b2c3d', radius: 50 };
const at = (minutes) =>
  new Date(Date.UTC(2026, 6, 14, 15, minutes)).toISOString().replace('.000', '');
const calm = (minutes) => ({ time: at(minutes), distance: null, flashes: 0 });
const strike = (minutes, distance, flashes = 3) => ({ time: at(minutes), distance, flashes });

test('the first reading is a baseline, even with a storm going on', () => {
  const record = readZone({});
  assert.deepEqual(evaluateLightning(record, strike(0, 20), CONTEXT), []);
  assert.equal(record.baseline, true);
  assert.equal(record.storm.active, true);
  // The storm then ends normally.
  assert.deepEqual(evaluateLightning(record, calm(25), CONTEXT), []);
  const [over] = evaluateLightning(record, calm(30), CONTEXT);
  assert.equal(over.key, TRIGGERS.STORM_OVER);
});

test('lightning nearby fires once per storm, storm over after 30 quiet minutes', () => {
  const record = readZone({});
  assert.deepEqual(evaluateLightning(record, calm(0), CONTEXT), []);
  const [nearby, ...rest] = evaluateLightning(record, strike(5, 32.4, 4), CONTEXT);
  assert.deepEqual(rest, []);
  assert.deepEqual(nearby, {
    key: TRIGGERS.LIGHTNING_NEARBY,
    data: {
      device: CONTEXT.device,
      zone: 'Maison',
      radius_km: 50,
      distance_km: 32.4,
      flashes: 4,
      time: at(5),
    },
  });
  assert.deepEqual(evaluateLightning(record, strike(10, 12.1), CONTEXT), []);
  assert.deepEqual(evaluateLightning(record, calm(15), CONTEXT), []);
  assert.deepEqual(evaluateLightning(record, strike(20, 18), CONTEXT), [], 'still the same storm');
  assert.deepEqual(evaluateLightning(record, calm(20 + QUIET_MINUTES - 5), CONTEXT), []);
  const [over] = evaluateLightning(record, calm(20 + QUIET_MINUTES), CONTEXT);
  assert.deepEqual(over, {
    key: TRIGGERS.STORM_OVER,
    data: {
      device: CONTEXT.device,
      zone: 'Maison',
      radius_km: 50,
      duration_minutes: 15,
      closest_km: 12.1,
      last_lightning: at(20),
    },
  });
  assert.deepEqual(evaluateLightning(record, calm(60), CONTEXT), []);
  assert.equal(
    evaluateLightning(record, strike(65, 40), CONTEXT)[0].key,
    TRIGGERS.LIGHTNING_NEARBY,
  );
  assert.deepEqual(record.lastStrike, { time: at(65), distance: 40, flashes: 3 });
});

test('lightning out of the circle counts as none', () => {
  const record = readZone({});
  evaluateLightning(record, calm(0), CONTEXT);
  assert.deepEqual(evaluateLightning(record, strike(5, 75), CONTEXT), []);
  assert.equal(record.lastStrike, null);
});

test('every payload is flat and small', () => {
  const record = readZone({});
  evaluateLightning(record, calm(0), CONTEXT);
  const events = [
    ...evaluateLightning(record, strike(5, 9), CONTEXT),
    ...evaluateLightning(record, calm(40), CONTEXT),
  ];
  assert.equal(events.length, 2);
  for (const { data } of events) {
    assert.ok(Object.keys(data).length <= 30);
    for (const value of Object.values(data)) {
      assert.ok(value === null || ['string', 'number', 'boolean'].includes(typeof value));
      if (typeof value === 'string') assert.ok(value.length <= 1000);
    }
  }
});

test('the outputs of "Take a satellite image": only what was read', () => {
  assert.deepEqual(snapshotOutputs(readZone({}), '2026-12-06T20:00:00Z'), {
    image_time: '2026-12-06T20:00:00Z',
    storm: false,
  });
  const record = readZone({
    rain: { time: at(0), rate: 1.2, quality: 80 },
    cloud: { time: at(0), cover: 70 },
    lightning: { time: at(0), distance: 14.2, flashes: 6 },
    storm: { active: true, startedAt: at(0), lastSeen: at(0), closest: 14.2 },
  });
  assert.deepEqual(snapshotOutputs(record, at(0)), {
    image_time: at(0),
    rain_rate: 1.2,
    cloud_cover: 70,
    lightning_flashes: 6,
    lightning_km: 14.2,
    storm: true,
  });
});
