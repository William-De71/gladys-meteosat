// Reading the pictures of EUMETView: lightning, clouds, rain.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  flashesOfColor,
  decodePng,
  readLightning,
  readCloudCover,
  cloudClass,
  readRain,
} from '../src/analysis.js';
import { analysisRequest, LIGHTNING_LAYER, CLOUD_LAYER, CLOUD_RADIUS_KM } from '../src/layers.js';
import { FIXTURES, STORM_ZONE, solidPng } from './helpers/fake-eumetview.js';

test('the colours of the lightning scale give 1 to 20 flashes', () => {
  assert.equal(flashesOfColor(255, 255, 233), 1);
  assert.ok(flashesOfColor(254, 249, 189) <= 2); // the most common colour of a real storm
  assert.equal(flashesOfColor(253, 120, 54), 10);
  assert.equal(flashesOfColor(134, 0, 29), 20);
  assert.equal(flashesOfColor(177, 1, 38), 18);
  const ramp = [
    [255, 244, 178],
    [254, 198, 98],
    [252, 87, 44],
    [198, 6, 35],
  ].map((rgb) => flashesOfColor(...rgb));
  assert.deepEqual(
    [...ramp].sort((a, b) => a - b),
    ramp,
    'darker is more',
  );
});

test('a recorded storm: the nearest lightning and the highest count of the circle', () => {
  const { bounds } = analysisRequest(
    LIGHTNING_LAYER,
    STORM_ZONE.latitude,
    STORM_ZONE.longitude,
    200,
  );
  const image = decodePng(FIXTURES.storm);
  const wide = readLightning(image, bounds, STORM_ZONE, 200);
  assert.ok(wide.distance > 0 && wide.distance <= 200, String(wide.distance));
  assert.ok(wide.flashes >= 10, String(wide.flashes));
  assert.ok(wide.pixels > 20);
  // A smaller circle on the same picture sees nothing, or less.
  const near = readLightning(image, bounds, STORM_ZONE, Math.floor(wide.distance) - 1);
  assert.deepEqual(near, { distance: null, flashes: 0, pixels: 0 });
});

test('a calm sky: no lightning', () => {
  const { bounds } = analysisRequest(LIGHTNING_LAYER, 48.8566, 2.3522, 50);
  const found = readLightning(
    decodePng(FIXTURES.calm),
    bounds,
    { latitude: 48.8566, longitude: 2.3522 },
    50,
  );
  assert.deepEqual(found, { distance: null, flashes: 0, pixels: 0 });
});

test('the cloud mask: white is cloud, green and blue are clear, the rest has no data', () => {
  assert.equal(cloudClass(255, 255, 255, 255), 'cloud');
  assert.equal(cloudClass(0, 192, 0, 255), 'clear');
  assert.equal(cloudClass(0, 0, 255, 255), 'clear');
  assert.equal(cloudClass(0, 0, 0, 0), null);
  assert.equal(cloudClass(128, 128, 128, 255), null);
  const center = { latitude: 48.8566, longitude: 2.3522 };
  const { bounds } = analysisRequest(
    CLOUD_LAYER,
    center.latitude,
    center.longitude,
    CLOUD_RADIUS_KM,
  );
  const read = (png) => readCloudCover(decodePng(png), bounds, center, CLOUD_RADIUS_KM);
  assert.equal(read(solidPng([255, 255, 255, 255])), 100);
  assert.equal(read(solidPng([0, 192, 0, 255])), 0);
  assert.equal(read(solidPng([0, 0, 0, 0])), null);
  const recorded = read(FIXTURES.clouds);
  assert.ok(recorded >= 0 && recorded <= 100);
});

test('half cloudy: about half', () => {
  const png = decodePng(solidPng([0, 192, 0, 255], 20));
  for (let row = 0; row < 10; row += 1) {
    for (let column = 0; column < 20; column += 1) {
      png.data.set([255, 255, 255, 255], (row * 20 + column) * 4);
    }
  }
  const center = { latitude: 48.8566, longitude: 2.3522 };
  const { bounds } = analysisRequest(
    CLOUD_LAYER,
    center.latitude,
    center.longitude,
    CLOUD_RADIUS_KM,
  );
  const cover = readCloudCover(png, bounds, center, CLOUD_RADIUS_KM);
  assert.ok(cover >= 40 && cover <= 60, String(cover));
});

test('the rain rate of a GetFeatureInfo answer', () => {
  const answer = (properties) => ({ features: [{ properties }] });
  assert.deepEqual(readRain(answer({ Instantaneous_rain_rate: 2.345, Quality_index: 80 })), {
    rate: 2.35,
    quality: 80,
  });
  assert.deepEqual(readRain(answer({ Instantaneous_rain_rate: 0 })), { rate: 0, quality: null });
  assert.equal(readRain(answer({ Instantaneous_rain_rate: -1 })), null);
  assert.equal(readRain(answer({})), null);
  assert.equal(readRain({ features: [] }), null);
  assert.equal(readRain(null), null);
});
