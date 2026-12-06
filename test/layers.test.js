// The WMS requests and the geometry of the zones.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  imageLayers,
  imageUrl,
  analysisRequest,
  rainUrl,
  layerCapabilitiesUrl,
  parseLayerTime,
  parseWarningTime,
  normalizeTime,
  BORDER_LAYERS,
  LIGHTNING_LAYER,
} from '../src/layers.js';
import { box, distanceKm, isCovered, parsePoint, arcFromSatellite } from '../src/geo.js';
import { FIXTURES } from './helpers/fake-eumetview.js';

test('an image is the view, its overlays, then the coastlines', () => {
  assert.deepEqual(imageLayers('geocolour', 'both'), [
    'mtg_fd:rgb_geocolour',
    'mtg_fd:h40b',
    'mtg_fd:li_afa',
    ...BORDER_LAYERS,
  ]);
  assert.deepEqual(imageLayers('infrared', 'none', false), ['mtg_fd:ir105_hrfi']);
  assert.deepEqual(imageLayers('nope', 'nope', false), [
    'mtg_fd:rgb_geocolour',
    'mtg_fd:h40b',
    'mtg_fd:li_afa',
  ]);
});

test('the GetMap of a zone: latitude first, a square of land, the time asked', () => {
  const url = new URL(
    imageUrl(
      { latitude: 48.8566, longitude: 2.3522, size: 500 },
      {
        view: 'fog',
        overlay: 'rain',
        borders: false,
        width: 512,
        height: 512,
        time: '2026-12-06T20:00:00Z',
      },
    ),
  );
  const params = url.searchParams;
  assert.equal(url.origin + url.pathname, 'https://view.eumetsat.int/geoserver/ows');
  assert.equal(params.get('version'), '1.3.0');
  assert.equal(params.get('crs'), 'EPSG:4326');
  assert.equal(params.get('layers'), 'mtg_fd:rgb_fog,mtg_fd:h40b');
  assert.equal(params.get('styles'), ',');
  assert.equal(params.get('format'), 'image/jpeg');
  assert.equal(params.get('time'), '2026-12-06T20:00:00Z');
  const [south, west, north, east] = params.get('bbox').split(',').map(Number);
  assert.ok(south < 48.8566 && north > 48.8566 && west < 2.3522 && east > 2.3522);
  // 500 km both ways: the longitudes span more degrees than the latitudes.
  assert.ok(Math.abs(distanceKm(south, 2.3522, north, 2.3522) - 500) < 1);
  assert.ok(Math.abs(distanceKm(48.8566, west, 48.8566, east) - 500) < 5);
  // A 16:9 frame keeps the width in km.
  const wide = new URL(
    imageUrl(
      { latitude: 0, longitude: 0, size: 1600 },
      { view: 'geocolour', overlay: 'none', width: 800, height: 450 },
    ),
  ).searchParams;
  const [s, , n] = wide.get('bbox').split(',').map(Number);
  assert.ok(Math.abs(distanceKm(s, 0, n, 0) - 900) < 1);
  assert.equal(wide.get('time'), null);
});

test('the small pictures read for the sensors, and the rain point', () => {
  const request = analysisRequest(LIGHTNING_LAYER, 48.85, 2.35, 50);
  const params = new URL(request.url).searchParams;
  assert.equal(params.get('format'), 'image/png');
  assert.equal(params.get('transparent'), 'true');
  assert.equal(request.size, 67);
  assert.equal(params.get('width'), '67');
  assert.equal(analysisRequest(LIGHTNING_LAYER, 0, 0, 200).size, 267);
  assert.equal(analysisRequest(LIGHTNING_LAYER, 0, 0, 5).size, 16);
  const rain = new URL(rainUrl(48.85, 2.35)).searchParams;
  assert.equal(rain.get('request'), 'GetFeatureInfo');
  assert.equal(rain.get('query_layers'), 'mtg_fd:h40b');
  assert.equal(rain.get('info_format'), 'application/json');
  assert.deepEqual([rain.get('i'), rain.get('j')], ['5', '5']);
});

test('the time of the newest image: from the capabilities of a layer, or the Warning header', () => {
  assert.equal(
    layerCapabilitiesUrl('mtg_fd:rgb_geocolour'),
    'https://view.eumetsat.int/geoserver/mtg_fd/rgb_geocolour/ows?service=WMS&version=1.3.0&request=GetCapabilities',
  );
  assert.match(parseLayerTime(FIXTURES.capabilities), /^2026-12-06T\d{2}:\d0:00Z$/);
  assert.equal(
    parseLayerTime(
      '<Dimension name="time" units="ISO8601">2024-09-23T00:00:00.000Z/2026-12-06T20:10:00.000Z/PT10M</Dimension>',
    ),
    '2026-12-06T20:10:00Z',
  );
  assert.equal(parseLayerTime('<WMS_Capabilities/>'), null);
  assert.equal(
    parseWarningTime('99 Default value used: time=2026-12-06T20:00:00.000Z ISO8601 (mtg_fd:h40b)'),
    '2026-12-06T20:00:00Z',
  );
  assert.equal(
    parseWarningTime('99 Default value used: time=2026-12-06T20:15:00.000Z  (msg_fes:clm)'),
    '2026-12-06T20:15:00Z',
  );
  assert.equal(parseWarningTime(null), null);
  assert.equal(normalizeTime('nope'), null);
});

test('the geometry: boxes, distances, what Meteosat sees, typed points', () => {
  const [south, west, north, east] = box(0, 0, 222.39);
  assert.ok(Math.abs(north - 1) < 1e-3 && Math.abs(south + 1) < 1e-3);
  assert.ok(Math.abs(east - 1) < 1e-3 && Math.abs(west + 1) < 1e-3);
  assert.ok(Math.abs(distanceKm(48.8566, 2.3522, 45.764, 4.8357) - 392) < 2, 'Paris - Lyon');
  assert.equal(arcFromSatellite(0, 0), 0);
  assert.equal(isCovered(48.8566, 2.3522), true, 'Paris');
  assert.equal(isCovered(-22.9, -43.2), true, 'Rio de Janeiro');
  assert.equal(isCovered(64.1, -21.9), true, 'Reykjavík');
  assert.equal(isCovered(35.68, 139.69), false, 'Tokyo');
  assert.equal(isCovered(40.71, -74.0), false, 'New York');
  assert.equal(isCovered(80, 0), false, 'too far north');
  assert.deepEqual(parsePoint('48,8566 2,3522'), { latitude: 48.8566, longitude: 2.3522 });
  assert.deepEqual(parsePoint('48.8566;2.3522'), { latitude: 48.8566, longitude: 2.3522 });
  assert.equal(parsePoint('91, 2'), null);
  assert.equal(parsePoint('Paris'), null);
});
