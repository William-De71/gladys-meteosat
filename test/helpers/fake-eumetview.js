// A fake EUMETView WMS for the tests: it answers like the real server (the
// answers in test/fixtures were recorded from view.eumetsat.int on
// 2026-12-06), with times and contents the test controls.

import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const fixture = (name) => readFileSync(new URL(`../fixtures/${name}`, import.meta.url));

const FIXTURES = {
  capabilities: fixture('capabilities.xml').toString('utf8'),
  storm: fixture('lightning-storm.png'),
  calm: fixture('lightning-none.png'),
  clouds: fixture('clouds.png'),
  jpeg: fixture('tiny.jpg'),
};

/**
 * @description A PNG of one colour (tests of the cloud mask).
 * @param {number[]} rgba - The colour.
 * @param {number} [size] - Side in pixels.
 * @returns {Buffer} The PNG.
 */
function solidPng(rgba, size = 20) {
  const png = new PNG({ width: size, height: size });
  for (let index = 0; index < size * size; index += 1) {
    png.data.set(rgba, index * 4);
  }
  return PNG.sync.write(png);
}

const reply = (body, type, headers = {}) =>
  new Response(body, { status: 200, headers: { 'content-type': type, ...headers } });

const warning = (time, layer) => ({
  warning: `99 Default value used: time=${time.replace('Z', '.000Z')} ISO8601 (${layer})`,
});

/**
 * @description The fake server.
 * @param {object} [options] - Initial state.
 * @returns {object} `{ fetch, requests, state }`; change `state` between rounds.
 */
function createFakeEumetview(options = {}) {
  const state = {
    imageTime: '2026-12-06T20:00:00Z',
    lightningTime: '2026-12-06T20:20:00Z',
    cloudTime: '2026-12-06T20:15:00Z',
    rainTime: '2026-12-06T20:10:00Z',
    lightning: 'calm', // or 'storm'
    clouds: null, // a PNG, else the recorded one
    rain: 0,
    jpeg: null, // an image, else the recorded tiny one
    fail: null, // { status, headers } or 'network' or 'exception'
    ...options,
  };
  const requests = [];

  async function fetch(url) {
    const parsed = new URL(url);
    requests.push(parsed);
    if (state.fail === 'network') throw new TypeError('fetch failed');
    if (state.fail === 'exception') {
      return reply(
        '<ServiceExceptionReport><ServiceException code="LayerNotDefined">Could not find layer</ServiceException></ServiceExceptionReport>',
        'text/xml;charset=UTF-8',
      );
    }
    if (state.fail) {
      return new Response('error', {
        status: state.fail.status,
        headers: state.fail.headers ?? {},
      });
    }
    const params = parsed.searchParams;
    const request = params.get('request');
    const layers = params.get('layers') ?? '';
    if (request === 'GetCapabilities') {
      return reply(
        FIXTURES.capabilities.replace(/default="[^"]+"/, `default="${state.imageTime}"`),
        'application/vnd.ogc.wms_xml',
      );
    }
    if (request === 'GetFeatureInfo') {
      const body = JSON.stringify({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: { Instantaneous_rain_rate: state.rain, Quality_index: 80 },
          },
        ],
      });
      return reply(body, 'application/json', warning(state.rainTime, 'mtg_fd:h40b'));
    }
    if (request === 'GetMap' && layers === 'mtg_fd:li_afa') {
      return reply(
        FIXTURES[state.lightning],
        'image/png',
        warning(state.lightningTime, 'mtg_fd:li_afa'),
      );
    }
    if (request === 'GetMap' && layers === 'msg_fes:clm') {
      return reply(
        state.clouds ?? FIXTURES.clouds,
        'image/png',
        warning(state.cloudTime, 'msg_fes:clm'),
      );
    }
    if (request === 'GetMap') {
      return reply(state.jpeg ?? FIXTURES.jpeg, 'image/jpeg');
    }
    return new Response('not found', { status: 404 });
  }

  return { fetch, requests, state };
}

// The zone of the recorded storm: Kinshasa, lightning 41 km away (circle of 200 km).
const STORM_ZONE = { latitude: 2.3, longitude: 18.0 };

export { createFakeEumetview, solidPng, FIXTURES, STORM_ZONE };
