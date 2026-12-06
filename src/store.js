// -----------------------------------------------------------------------------
// What the integration keeps across restarts, under /data (the only writable
// place of the container):
//   - /data/meteosat.json, per zone id:
//       `rain`       the last rain reading `{ time, rate, quality }`
//       `cloud`      the last cloud reading `{ time, cover }`
//       `lightning`  the last lightning reading `{ time, distance, flashes, pixels }`
//                    (distance null: no lightning in the circle)
//       `lastStrike` the last reading that saw lightning `{ time, distance, flashes }`
//       `storm`      what the scene triggers already know: `{ active,
//                    startedAt, lastSeen, closest }`; `baseline` is false
//                    until the first lightning reading of the zone, which
//                    fires nothing (a restart never fires twice)
//       `history`    the last 24 hours, one entry per image time `{ t, rain,
//                    cloud, flashes, distance }`, oldest first (widget chart)
//       `camera`     the time and look of the camera image kept in /data
//   - /data/images/<zone>.jpg: the last camera image of each zone, so a
//     restart shows it without waiting for the next one.
// -----------------------------------------------------------------------------

import { readFile, writeFile, rename, mkdir, readdir, unlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const DEFAULT_DIR = '/data';
const FILE = 'meteosat.json';
const IMAGES = 'images';
const HISTORY_MS = 24 * 3600_000;
const HISTORY_MAX = 24 * 12 + 12;
const ID = /^[0-9a-f]{8}$/;
const IMAGE_NAME = /^([0-9a-f]{8})\.jpg$/;

const EMPTY_ZONE = () => ({
  rain: null,
  cloud: null,
  lightning: null,
  lastStrike: null,
  storm: { active: false, startedAt: null, lastSeen: null, closest: null },
  baseline: false,
  history: [],
  camera: null,
});

const isTime = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const finiteOrNull = (value) =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/**
 * @description Read a stored zone record, keeping only well-formed parts.
 * @param {object} raw - The stored record.
 * @returns {object} The record.
 */
function readZone(raw) {
  const zone = EMPTY_ZONE();
  if (!isObject(raw)) return zone;
  if (isObject(raw.rain) && isTime(raw.rain.time) && finiteOrNull(raw.rain.rate) !== null) {
    zone.rain = {
      time: raw.rain.time,
      rate: raw.rain.rate,
      quality: finiteOrNull(raw.rain.quality),
    };
  }
  if (isObject(raw.cloud) && isTime(raw.cloud.time) && finiteOrNull(raw.cloud.cover) !== null) {
    zone.cloud = { time: raw.cloud.time, cover: raw.cloud.cover };
  }
  if (isObject(raw.lightning) && isTime(raw.lightning.time)) {
    zone.lightning = {
      time: raw.lightning.time,
      distance: finiteOrNull(raw.lightning.distance),
      flashes: finiteOrNull(raw.lightning.flashes) ?? 0,
      pixels: finiteOrNull(raw.lightning.pixels) ?? 0,
    };
  }
  if (isObject(raw.lastStrike) && isTime(raw.lastStrike.time)) {
    zone.lastStrike = {
      time: raw.lastStrike.time,
      distance: finiteOrNull(raw.lastStrike.distance),
      flashes: finiteOrNull(raw.lastStrike.flashes) ?? 0,
    };
  }
  if (isObject(raw.storm)) {
    zone.storm = {
      active: raw.storm.active === true,
      startedAt: isTime(raw.storm.startedAt) ? raw.storm.startedAt : null,
      lastSeen: isTime(raw.storm.lastSeen) ? raw.storm.lastSeen : null,
      closest: finiteOrNull(raw.storm.closest),
    };
  }
  zone.baseline = raw.baseline === true;
  if (Array.isArray(raw.history)) {
    zone.history = raw.history
      .filter((entry) => isObject(entry) && isTime(entry.t))
      .map((entry) => ({
        t: entry.t,
        rain: finiteOrNull(entry.rain),
        cloud: finiteOrNull(entry.cloud),
        flashes: finiteOrNull(entry.flashes),
        distance: finiteOrNull(entry.distance),
      }))
      .slice(-HISTORY_MAX);
  }
  if (isObject(raw.camera) && isTime(raw.camera.time)) {
    zone.camera = {
      time: raw.camera.time,
      look: typeof raw.camera.look === 'string' ? raw.camera.look : '',
    };
  }
  return zone;
}

/**
 * @description The store.
 * @param {object} [options] - `{ dir, logger }`.
 * @returns {object} The store.
 */
function createStore({ dir = DEFAULT_DIR, logger } = {}) {
  const path = join(dir, FILE);
  const imageDir = join(dir, IMAGES);
  const imagePath = (zoneId) => join(imageDir, `${zoneId}.jpg`);

  const store = {
    data: { zones: {} },

    /**
     * @description The record of a zone, created empty when absent.
     * @param {string} id - Zone id.
     * @returns {object} The record.
     */
    zone(id) {
      if (!store.data.zones[id]) {
        store.data.zones[id] = EMPTY_ZONE();
      }
      return store.data.zones[id];
    },

    /**
     * @description Forget a zone (removed, or moved: its readings no longer
     * describe its point).
     * @param {string} id - Zone id.
     */
    forget(id) {
      delete store.data.zones[id];
    },

    /**
     * @description Forget the zones that no longer exist.
     * @param {string[]} ids - The ids of the current zones.
     */
    keepZones(ids) {
      for (const id of Object.keys(store.data.zones)) {
        if (!ids.includes(id)) delete store.data.zones[id];
      }
    },

    /**
     * @description Add values to the history entry of an image time (created
     * when absent), then drop what is older than 24 hours before `now`.
     * @param {string} id - Zone id.
     * @param {string} time - ISO time of the image.
     * @param {object} values - Some of `{ rain, cloud, flashes, distance }`.
     * @param {number} now - Current time (ms).
     * @returns {object[]} The history.
     */
    record(id, time, values, now) {
      const record = store.zone(id);
      let entry = record.history.find((item) => item.t === time);
      if (!entry) {
        entry = { t: time, rain: null, cloud: null, flashes: null, distance: null };
        record.history.push(entry);
        record.history.sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
      }
      Object.assign(entry, values);
      record.history = record.history
        .filter((item) => now - Date.parse(item.t) <= HISTORY_MS)
        .slice(-HISTORY_MAX);
      return record.history;
    },

    /**
     * @description Read the file; an absent or broken file is an empty store.
     * @returns {Promise<void>}
     */
    async load() {
      try {
        const raw = JSON.parse(await readFile(path, 'utf8'));
        const zones = {};
        for (const [id, zone] of Object.entries(isObject(raw?.zones) ? raw.zones : {})) {
          if (ID.test(id)) zones[id] = readZone(zone);
        }
        store.data = { zones };
      } catch (err) {
        if (err.code !== 'ENOENT') {
          logger?.warn(`Unable to read ${path}: ${err.message}`);
        }
        store.data = { zones: {} };
      }
    },

    /**
     * @description Write the file (atomically: a temporary file, then a rename).
     * @returns {Promise<void>}
     */
    async save() {
      try {
        await mkdir(dirname(path), { recursive: true });
        const temporary = `${path}.tmp`;
        await writeFile(temporary, JSON.stringify(store.data));
        await rename(temporary, path);
      } catch (err) {
        logger?.warn(`Unable to write ${path}: ${err.message}`);
      }
    },

    /**
     * @description The camera image kept for a zone.
     * @param {string} zoneId - Zone id.
     * @returns {Promise<Buffer|null>} The JPEG, null when absent.
     */
    async readImage(zoneId) {
      try {
        return await readFile(imagePath(zoneId));
      } catch {
        return null;
      }
    },

    /**
     * @description Keep the camera image of a zone (replacing the previous one).
     * @param {string} zoneId - Zone id.
     * @param {Buffer} bytes - The JPEG.
     * @returns {Promise<void>}
     */
    async writeImage(zoneId, bytes) {
      try {
        await mkdir(imageDir, { recursive: true });
        const temporary = `${imagePath(zoneId)}.tmp`;
        await writeFile(temporary, bytes);
        await rename(temporary, imagePath(zoneId));
      } catch (err) {
        logger?.warn(`Unable to keep an image: ${err.message}`);
      }
    },

    /**
     * @description Delete the images of the zones that no longer exist.
     * @param {string[]} zoneIds - The current zones.
     * @returns {Promise<void>}
     */
    async pruneImages(zoneIds) {
      let names;
      try {
        names = await readdir(imageDir);
      } catch {
        return;
      }
      const doomed = names.filter((name) => {
        const match = IMAGE_NAME.exec(name);
        return match && !zoneIds.includes(match[1]);
      });
      await Promise.all(doomed.map((name) => unlink(join(imageDir, name)).catch(() => {})));
    },
  };
  return store;
}

export { DEFAULT_DIR, HISTORY_MS, HISTORY_MAX, createStore, readZone };
