// -----------------------------------------------------------------------------
// The Meteosat integration: every handler, registered before connect().
//
// The rhythm. A round every 5 minutes reads every zone, one after the other:
//   - the lightning of its circle: one small PNG of the Lightning Imager layer
//     (new every 5 minutes);
//   - the clouds within 15 km: one small PNG of the MSG cloud mask (new every
//     15 minutes);
//   - the rain at its point: one GetFeatureInfo of H40B (new every 10 minutes);
//   - the camera image, when the view layer has a newer image than the one
//     shown (one capabilities request per round tells, a few kilobytes): one
//     JPEG of 512 × 512 pixels (new every 10 minutes).
// A reading whose time did not change is ignored: nothing is published twice,
// no event fires twice. With 10 zones: about 30 small requests and 10 images
// every 10 minutes, far under the 20 requests a second EUMETView allows.
//
// Failures (EumetsatError kinds): a rate limit pauses the rounds for
// Retry-After (2 minutes by default); a network or server failure ends the
// round, the next one tries again; a refused request skips that reading.
// -----------------------------------------------------------------------------

import { logger as defaultLogger } from '@gladysassistant/integration-sdk';
import {
  AUTO_LANGUAGE,
  INTERNAL_KEYS,
  normalizeConfig,
  guessLanguage,
  readLanguage,
} from './config.js';
import { createEumetsatClient, EumetsatError } from './eumetsat.js';
import { buildZoneDevice, zoneIds, zoneIdOf, zoneStates } from './device.js';
import { TRIGGERS, evaluateLightning, snapshotOutputs } from './events.js';
import { formatPoint } from './geo.js';
import { t, all, isLanguage, formatSize, formatNumber } from './i18n.js';
import {
  VIEWS,
  VIEW_KEYS,
  OVERLAY_KEYS,
  LIGHTNING_LAYER,
  CLOUD_LAYER,
  CLOUD_RADIUS_KM,
  imageUrl,
  analysisRequest,
  rainUrl,
} from './layers.js';
import { decodePng, readLightning, readCloudCover, readRain } from './analysis.js';
import { createStore } from './store.js';
import {
  WIDGETS,
  parseImageKey,
  widgetLook,
  buildViewWidget,
  buildStormWidget,
} from './widgets.js';
import { ZoneError, createZoneRegistry } from './zones.js';

const ACTIONS = {
  ADD: 'add_zone',
  EDIT: 'edit_zone',
  REMOVE: 'remove_zone',
  LIST: 'list_zones',
  TEST: 'test_connection',
};
const SCENE_ACTIONS = { SNAPSHOT: 'take_image' };

const TICK_MS = 5 * 60_000;
const FIRST_ROUND_DELAY_MS = 5_000;
const BETWEEN_ZONES_MS = 500;
const RATE_WAIT_MS = 2 * 60_000;
// The newest time of a view layer is asked at most every 2 minutes (the
// server caches it 120 s too).
const LAYER_TIME_TTL_MS = 2 * 60_000;
// Camera images: 150 KB at most; widget images: 300 KB. The size steps down
// when an image is heavier (a cloudy GeoColour image of 512 px weighs about
// 80 KB).
const CAMERA_SIZES = [512, 448, 384, 320];
const CAMERA_MAX_BYTES = 150 * 1024;
const WIDGET_SIZES = [
  [800, 450],
  [704, 396],
  [640, 360],
];
const WIDGET_MAX_BYTES = 300 * 1024;

/**
 * @description The integration.
 * @param {object} gladys - SDK client.
 * @param {object} [options] - Options (tests).
 * @param {Function} [options.fetch] - fetch.
 * @param {Function} [options.now] - `() => ms`.
 * @param {string} [options.dir] - Writable directory (/data).
 * @param {string} [options.timezone] - IANA timezone (default: TZ).
 * @param {object} [options.logger] - Logger.
 * @param {Function} [options.sleep] - `(ms) => Promise` between zones.
 * @param {boolean} [options.timers] - Start the timers (false in tests).
 * @returns {object} The app.
 */
function createApp(
  gladys,
  {
    fetch = globalThis.fetch,
    now = Date.now,
    dir,
    timezone = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone,
    logger = defaultLogger,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    timers = true,
  } = {},
) {
  let config = normalizeConfig({});
  let rawConfig = {};
  let houses = [];
  let lastStatus = null;
  let tickTimer = null;
  let firstTimer = null;
  let pausedUntil = 0;
  let stopped = false;
  let reading = Promise.resolve();
  const layerTimes = new Map(); // layer -> { time, at }

  const store = createStore({ ...(dir ? { dir } : {}), logger });
  const client = createEumetsatClient({ fetch, now });
  const registry = createZoneRegistry(gladys, {
    logger,
    findHouse: async (selector) => {
      await readHouses();
      return houses.find((house) => house.selector === selector) ?? null;
    },
  });

  // Language of the texts without a requested language (feature names,
  // messages of the buttons).
  const language = () => {
    if (config.language !== AUTO_LANGUAGE) return config.language;
    return readLanguage(rawConfig, guessLanguage(timezone));
  };

  const createdIds = () => new Set((gladys.devices ?? []).map((device) => device.external_id));
  const isCreated = (zoneId) => createdIds().has(zoneIds(gladys, zoneId).device);
  const cameraLook = () => ({
    view: config.view,
    overlay: config.overlay,
    borders: config.borders,
  });
  const lookSignature = (look) => `${look.view}/${look.overlay}/${look.borders ? 1 : 0}`;

  /**
   * @description The zone of a device external id (or of a scene field).
   * @param {string} externalId - Device external id.
   * @returns {object|null} The zone.
   */
  const zoneOfDevice = (externalId) => {
    const id = zoneIdOf(gladys, externalId);
    return id ? (registry.byId(id) ?? null) : null;
  };

  // --- Status ------------------------------------------------------------------------

  /**
   * @description Report the connection status, only when it changed.
   * @param {boolean} connected - Connected or not.
   * @param {object} [message] - Multi-language message.
   * @returns {Promise<void>}
   */
  async function reportStatus(connected, message) {
    const signature = JSON.stringify([connected, message ?? null]);
    if (signature === lastStatus || gladys.connected === false) return;
    lastStatus = signature;
    try {
      await gladys.setConnectionStatus(connected, message);
    } catch (err) {
      lastStatus = null;
      logger.error('Unable to report the connection status', err);
    }
  }

  /**
   * @description The status message of an EUMETView failure.
   * @param {Error} err - The failure.
   * @returns {object} The multi-language message.
   */
  function failureMessage(err) {
    switch (err?.kind) {
      case 'rate':
        return all('statusRate');
      case 'server':
        return all('statusServer');
      case 'network':
        return all('statusNetwork');
      default:
        return all('statusRequest', { message: String(err?.message ?? err).slice(0, 120) });
    }
  }

  // --- Houses and devices ------------------------------------------------------------

  /**
   * @description Read the houses of Gladys (location permission).
   * @returns {Promise<void>}
   */
  async function readHouses() {
    try {
      const list = await gladys.getHouses();
      houses = Array.isArray(list) ? list : [];
    } catch (err) {
      logger.warn(`Unable to read the houses of Gladys: ${err.message}`);
    }
  }

  /**
   * @description Publish the discovered devices: one per zone.
   * @returns {Promise<void>}
   */
  async function publishDevices() {
    const lang = language();
    try {
      await gladys.publishDiscoveredDevices(
        registry.list().map((zone) => buildZoneDevice(gladys, zone, lang, config.lightningRadius)),
      );
    } catch (err) {
      logger.error('Unable to publish the discovered devices', err);
    }
  }

  /**
   * @description Publish the states of the created zone devices that changed.
   * @param {object[]} [zones] - The zones (all by default).
   * @returns {Promise<void>}
   */
  async function publishStates(zones = registry.list()) {
    const states = zones
      .filter((zone) => isCreated(zone.id))
      .flatMap((zone) => zoneStates(gladys, zone.id, store.zone(zone.id)));
    if (states.length === 0 || gladys.connected === false) return;
    try {
      await gladys.publishChangedStates(states, { heartbeat: 30 * 60_000 });
    } catch (err) {
      logger.error('Unable to publish the states', err);
    }
  }

  const refreshWidgets = () => {
    for (const key of Object.values(WIDGETS)) {
      try {
        gladys.requestWidgetRefresh(key);
      } catch {
        // dropped while disconnected, or asked too often
      }
    }
  };

  // --- Images ------------------------------------------------------------------------

  /**
   * @description The newest image time of a view, cached 2 minutes.
   * @param {string} view - A view key.
   * @param {boolean} [fresh] - Ask the server even when cached.
   * @returns {Promise<string>} ISO time.
   */
  async function latestTime(view, fresh = false) {
    const layer = VIEWS[view];
    const cached = layerTimes.get(layer);
    if (!fresh && cached && now() - cached.at < LAYER_TIME_TTL_MS) return cached.time;
    const time = await client.layerTime(layer);
    layerTimes.set(layer, { time, at: now() });
    return time;
  }

  /**
   * @description Download an image, stepping its size down until it fits.
   * @param {object} zone - The zone.
   * @param {object} look - `{ view, overlay, borders }`.
   * @param {string} time - ISO time of the image.
   * @param {Array<number[]>} sizes - `[width, height]` to try in turn.
   * @param {number} limit - Bytes at most.
   * @returns {Promise<Buffer>} The JPEG.
   */
  async function fetchImage(zone, look, time, sizes, limit) {
    for (const [width, height] of sizes) {
      const { bytes } = await client.image(imageUrl(zone, { ...look, width, height, time }));
      if (bytes.length <= limit) return bytes;
    }
    throw new Error(`The image stays over ${Math.round(limit / 1024)} KB`);
  }

  const cameraSizes = CAMERA_SIZES.map((side) => [side, side]);
  const dataUrl = (bytes) => `image/jpg;base64,${bytes.toString('base64')}`;

  /**
   * @description Download the camera image of a zone for a time and push it
   * to its camera.
   * @param {object} zone - The zone.
   * @param {string} time - ISO time.
   * @returns {Promise<void>}
   */
  async function updateCamera(zone, time) {
    const look = cameraLook();
    const bytes = await fetchImage(zone, look, time, cameraSizes, CAMERA_MAX_BYTES);
    await store.writeImage(zone.id, bytes);
    store.zone(zone.id).camera = { time, look: lookSignature(look) };
    if (gladys.connected !== false) {
      await gladys.publishCameraImage(zoneIds(gladys, zone.id).device, dataUrl(bytes));
    }
  }

  /**
   * @description Push the kept camera image of a zone, or download one.
   * @param {object} zone - The zone.
   * @returns {Promise<void>}
   */
  async function pushCameraImage(zone) {
    if (!isCreated(zone.id) || gladys.connected === false) return;
    const record = store.zone(zone.id);
    const kept =
      record.camera?.look === lookSignature(cameraLook()) ? await store.readImage(zone.id) : null;
    if (kept) {
      await gladys.publishCameraImage(zoneIds(gladys, zone.id).device, dataUrl(kept));
      return;
    }
    await updateCamera(zone, await latestTime(config.view));
  }

  // --- Reading the zones -------------------------------------------------------------

  /**
   * @description Read one zone: lightning, clouds, rain, then its camera.
   * @param {object} zone - The zone.
   * @param {string|null} cameraTime - The newest image of the camera view.
   * @returns {Promise<Array<{ key: string, data: object }>>} The events to fire.
   * @throws {EumetsatError} When EUMETView cannot be reached.
   */
  async function readZone(zone, cameraTime) {
    const record = store.zone(zone.id);
    const center = { latitude: zone.latitude, longitude: zone.longitude };
    const device = zoneIds(gladys, zone.id).device;
    const radius = config.lightningRadius;
    const events = [];

    // A refused request (kind "request") skips that reading only.
    const attempt = async (what, work) => {
      try {
        await work();
      } catch (err) {
        if (err instanceof EumetsatError && err.kind !== 'request') throw err;
        logger.warn(`Meteosat: ${zone.name}: ${what} not read: ${err.message}`);
      }
    };

    await attempt('lightning', async () => {
      const request = analysisRequest(LIGHTNING_LAYER, zone.latitude, zone.longitude, radius);
      const answer = await client.image(request.url);
      if (!answer.time || answer.time === record.lightning?.time) return;
      const found = readLightning(decodePng(answer.bytes), request.bounds, center, radius);
      const reading = { time: answer.time, ...found };
      events.push(...evaluateLightning(record, reading, { zone, device, radius }));
      record.lightning = reading;
      store.record(
        zone.id,
        answer.time,
        { flashes: found.flashes, distance: found.distance },
        now(),
      );
    });

    await attempt('clouds', async () => {
      const request = analysisRequest(CLOUD_LAYER, zone.latitude, zone.longitude, CLOUD_RADIUS_KM);
      const answer = await client.image(request.url);
      if (!answer.time || answer.time === record.cloud?.time) return;
      const cover = readCloudCover(
        decodePng(answer.bytes),
        request.bounds,
        center,
        CLOUD_RADIUS_KM,
      );
      if (cover === null) return;
      record.cloud = { time: answer.time, cover };
      store.record(zone.id, answer.time, { cloud: cover }, now());
    });

    await attempt('rain', async () => {
      const answer = await client.json(rainUrl(zone.latitude, zone.longitude));
      if (!answer.time || answer.time === record.rain?.time) return;
      const rain = readRain(answer.json);
      if (!rain) return;
      record.rain = { time: answer.time, ...rain };
      store.record(zone.id, answer.time, { rain: rain.rate }, now());
    });

    const look = lookSignature(cameraLook());
    if (
      cameraTime &&
      isCreated(zone.id) &&
      (record.camera?.time !== cameraTime || record.camera?.look !== look)
    ) {
      await attempt('camera image', () => updateCamera(zone, cameraTime));
    }
    return events;
  }

  /**
   * @description Read the zones (all, or some), one after the other. One
   * round at a time.
   * @param {object} [options] - `{ force, zones }`.
   * @returns {Promise<{ read: number, error: Error|null }>} What happened.
   */
  function readZones({ force = false, zones = null } = {}) {
    const run = reading.then(async () => {
      const list = zones ?? registry.list();
      if (stopped || list.length === 0) return { read: 0, error: null };
      if (!force && now() < pausedUntil) return { read: 0, error: null };
      let read = 0;
      try {
        const cameraTime = list.some((zone) => isCreated(zone.id))
          ? await latestTime(config.view, true)
          : null;
        for (const zone of list) {
          if (stopped) break;
          if (read > 0) await sleep(BETWEEN_ZONES_MS);
          const events = await readZone(zone, cameraTime);
          read += 1;
          await store.save();
          await publishStates([zone]);
          if (gladys.connected === false) continue;
          for (const event of events) {
            try {
              await gladys.publishSceneEvent(event.key, event.data);
            } catch (err) {
              logger.error(`Unable to fire ${event.key}`, err);
            }
          }
        }
      } catch (err) {
        logger.warn(`Meteosat: reading round stopped: ${err.message}`);
        await reportStatus(false, failureMessage(err));
        if (err.kind === 'rate') {
          pausedUntil = now() + (err.retryAfter ?? RATE_WAIT_MS);
        }
        if (read > 0) refreshWidgets();
        return { read, error: err };
      }
      pausedUntil = 0;
      await reportStatus(true);
      refreshWidgets();
      return { read, error: null };
    });
    reading = run.catch(() => {});
    return run;
  }

  const tick = () => {
    readZones().catch((err) => logger.error('Meteosat: reading round', err));
  };

  function startTimers() {
    if (!timers) return;
    clearInterval(tickTimer);
    clearTimeout(firstTimer);
    tickTimer = setInterval(tick, TICK_MS);
    firstTimer = setTimeout(tick, FIRST_ROUND_DELAY_MS);
  }

  // --- Configuration ------------------------------------------------------------------

  /**
   * @description Apply a new configuration.
   * @param {object} raw - The raw config.
   * @returns {{ look: boolean, radius: boolean }} What changed.
   */
  function applyConfig(raw) {
    const before = config;
    rawConfig = raw ?? {};
    config = normalizeConfig(rawConfig);
    return {
      look: lookSignature(before) !== lookSignature(config),
      radius: before.lightningRadius !== config.lightningRadius,
    };
  }

  gladys.onConfigUpdated(async (raw) => {
    const changed = applyConfig(raw);
    if (changed.radius) {
      // Another circle: the storm state no longer describes it. The next
      // reading is a new baseline, without event.
      for (const zone of registry.list()) {
        const record = store.zone(zone.id);
        record.baseline = false;
        record.lightning = null;
        record.lastStrike = null;
      }
      await store.save();
      await publishDevices();
    }
    if (changed.look || changed.radius) {
      readZones({ force: true }).catch(() => {});
    }
    refreshWidgets();
  });

  // --- Configuration buttons ----------------------------------------------------------

  /**
   * @description Run a button, turning a form error into a message in the
   * language of the integration (the core shows the error text as is).
   * @param {Function} work - `async () => message`.
   * @returns {Promise<object|string>} The message.
   */
  async function button(work) {
    try {
      return await work();
    } catch (err) {
      if (err instanceof ZoneError) {
        throw new Error(t(err.key, language(), err.params), { cause: err });
      }
      if (err instanceof EumetsatError) {
        throw new Error(failureMessage(err)[language()] ?? err.message, { cause: err });
      }
      throw err;
    }
  }

  const describe = (zone) => ({
    name: zone.name,
    point: formatPoint(zone.latitude, zone.longitude),
  });
  const utc = (time) => (time ? time.slice(11, 16) : '—');

  gladys.onAction(ACTIONS.ADD, (fields = {}) =>
    button(async () => {
      const zone = await registry.add(fields);
      await publishDevices();
      readZones({ force: true, zones: [zone] }).catch(() => {});
      const number = registry.list().findIndex((entry) => entry.id === zone.id) + 1;
      return all((lang) =>
        t('zoneAdded', lang, { ...describe(zone), number, size: formatSize(zone.size, lang) }),
      );
    }),
  );

  gladys.onAction(ACTIONS.EDIT, (fields = {}) =>
    button(async () => {
      const { before, after } = await registry.edit(fields);
      const moved = before.latitude !== after.latitude || before.longitude !== after.longitude;
      const resized = before.size !== after.size;
      if (moved) store.forget(after.id);
      if (resized && !moved) store.zone(after.id).camera = null;
      await store.save();
      await publishDevices();
      if (moved || resized) readZones({ force: true, zones: [after] }).catch(() => {});
      return all((lang) =>
        [
          t('zoneEdited', lang, { ...describe(after), size: formatSize(after.size, lang) }),
          moved ? t('zoneMoved', lang) : '',
        ]
          .filter(Boolean)
          .join(' '),
      );
    }),
  );

  gladys.onAction(ACTIONS.REMOVE, (fields = {}) =>
    button(async () => {
      const zone = await registry.remove(fields.zone);
      store.keepZones(registry.list().map((entry) => entry.id));
      await store.save();
      await store.pruneImages(registry.list().map((entry) => entry.id));
      await publishDevices();
      refreshWidgets();
      return all('zoneRemoved', { name: zone.name });
    }),
  );

  gladys.onAction(ACTIONS.LIST, () =>
    button(async () => {
      const zones = registry.list();
      return all((lang) => {
        if (zones.length === 0) return t('listEmpty', lang);
        return zones
          .map((zone, index) => {
            const record = store.zone(zone.id);
            const read = record.camera || record.rain || record.cloud || record.lightning;
            const lightning = record.lightning;
            const state = read
              ? t('listState', lang, {
                  time: utc(record.camera?.time ?? record.lightning?.time ?? record.rain?.time),
                  rain: record.rain ? formatNumber(record.rain.rate, lang, 1) : '—',
                  cloud: record.cloud ? record.cloud.cover : '—',
                  lightning: !lightning
                    ? '—'
                    : lightning.distance === null
                      ? t('listNoLightning', lang)
                      : t('listLightningAt', lang, {
                          km: formatNumber(lightning.distance, lang, 0),
                        }),
                })
              : t('listNoState', lang);
            return t('listRow', lang, {
              number: index + 1,
              ...describe(zone),
              size: formatSize(zone.size, lang),
              house: zone.house ? t('listHouse', lang) : '',
              state,
            });
          })
          .join('\n');
      });
    }),
  );

  gladys.onAction(ACTIONS.TEST, () =>
    button(async () => {
      const time = await latestTime(config.view, true);
      pausedUntil = 0;
      await reportStatus(true);
      readZones({ force: true }).catch(() => {});
      return all('testOk', { time: utc(time), zones: registry.list().length });
    }),
  );

  // --- Scene action -------------------------------------------------------------------

  gladys.onSceneAction(SCENE_ACTIONS.SNAPSHOT, async (fields = {}) => {
    const zone = zoneOfDevice(fields.device);
    if (!zone) {
      throw new Error(t('errorZoneDevice', language()));
    }
    const look = {
      view: VIEW_KEYS.includes(fields.view) ? fields.view : config.view,
      overlay: OVERLAY_KEYS.includes(fields.overlay) ? fields.overlay : config.overlay,
      borders: config.borders,
    };
    try {
      const time = await latestTime(look.view, true);
      const bytes = await fetchImage(zone, look, time, cameraSizes, CAMERA_MAX_BYTES);
      await gladys.publishCameraImage(zoneIds(gladys, zone.id).device, dataUrl(bytes));
      if (lookSignature(look) === lookSignature(cameraLook())) {
        await store.writeImage(zone.id, bytes);
        store.zone(zone.id).camera = { time, look: lookSignature(look) };
        await store.save();
      }
      return snapshotOutputs(store.zone(zone.id), time);
    } catch (err) {
      if (err instanceof EumetsatError) {
        throw new Error(failureMessage(err)[language()] ?? err.message, { cause: err });
      }
      throw err;
    }
  });

  // --- Devices ------------------------------------------------------------------------

  gladys.onScanRequest(async () => {
    await publishDevices();
  });

  gladys.onDeviceCreated(async (device) => {
    const zone = zoneOfDevice(device?.external_id);
    if (!zone) return;
    await publishStates([zone]);
    await pushCameraImage(zone).catch((err) =>
      logger.warn(`Meteosat: camera image: ${err.message}`),
    );
    refreshWidgets();
  });

  gladys.onGetImage(async (device) => {
    const zone = zoneOfDevice(device?.external_id);
    if (!zone) {
      throw new Error('Unknown zone');
    }
    const record = store.zone(zone.id);
    const kept =
      record.camera?.look === lookSignature(cameraLook()) ? await store.readImage(zone.id) : null;
    if (kept) return dataUrl(kept);
    const time = await latestTime(config.view);
    const bytes = await fetchImage(zone, cameraLook(), time, cameraSizes, CAMERA_MAX_BYTES);
    await store.writeImage(zone.id, bytes);
    record.camera = { time, look: lookSignature(cameraLook()) };
    await store.save();
    return dataUrl(bytes);
  });

  // --- Widgets ------------------------------------------------------------------------

  /**
   * @description Remember the language of the widgets (for the feature names
   * of the next devices), when it follows them.
   * @param {string} lang - The requested language.
   */
  function noteLanguage(lang) {
    if (config.language !== AUTO_LANGUAGE || !isLanguage(lang)) return;
    if (readLanguage(rawConfig, null) === lang) return;
    rawConfig = { ...rawConfig, [INTERNAL_KEYS.language]: lang };
    gladys
      .setConfig({ [INTERNAL_KEYS.language]: lang })
      .catch((err) => logger.warn(`Unable to keep the language: ${err.message}`));
  }

  /**
   * @description The zone of a widget: the device chosen in its settings,
   * else the first zone.
   * @param {object} settings - The widget settings.
   * @returns {object|null} The zone.
   */
  const widgetZone = (settings) => {
    if (settings?.zone) return zoneOfDevice(settings.zone);
    return registry.list()[0] ?? null;
  };

  gladys.onWidgetGet(WIDGETS.VIEW, async ({ settings = {}, language: lang } = {}) => {
    noteLanguage(lang);
    const zone = widgetZone(settings);
    const look = widgetLook(settings, config);
    let imageTime = null;
    if (zone) {
      try {
        imageTime = await latestTime(look.view);
      } catch (err) {
        logger.warn(`Meteosat: widget: ${err.message}`);
      }
    }
    return buildViewWidget({
      zones: registry.list(),
      zone,
      record: zone ? store.zone(zone.id) : null,
      imageTime,
      look,
      radius: config.lightningRadius,
      language: lang,
      timezone,
    });
  });

  gladys.onWidgetGet(WIDGETS.STORM, async ({ settings = {}, language: lang } = {}) => {
    noteLanguage(lang);
    const zone = widgetZone(settings);
    return buildStormWidget({
      zones: registry.list(),
      zone,
      record: zone ? store.zone(zone.id) : null,
      radius: config.lightningRadius,
      hours: settings.hours,
      language: lang,
      timezone,
      now: now(),
    });
  });

  gladys.onWidgetGetImage(async (key) => {
    const parsed = parseImageKey(key);
    const zone = parsed && registry.byId(parsed.zoneId);
    if (!zone) {
      throw new Error(`Unknown image ${key}`);
    }
    const look = { view: parsed.view, overlay: parsed.overlay, borders: parsed.borders };
    const bytes = await fetchImage(zone, look, parsed.time, WIDGET_SIZES, WIDGET_MAX_BYTES);
    return bytes.toString('base64');
  });

  // --- Connection lifecycle ----------------------------------------------------------
  // Each (re)connection resynchronizes; the promise lets the tests wait for it.
  let startup = Promise.resolve();
  gladys.on('connected', () => {
    startup = (async () => {
      applyConfig(gladys.config ?? {});
      lastStatus = null;
      await store.load();
      registry.load(gladys.config ?? {});
      await readHouses();
      try {
        const moved = await registry.followHouses(houses);
        for (const zone of moved) store.forget(zone.id);
      } catch (err) {
        logger.warn(`Unable to follow the houses: ${err.message}`);
      }
      store.keepZones(registry.list().map((zone) => zone.id));
      await store.pruneImages(registry.list().map((zone) => zone.id));
      await publishDevices();
      await publishStates();
      startTimers();
    })().catch((err) => logger.error('Startup', err));
  });

  // --- Graceful shutdown -------------------------------------------------------------
  gladys.handleShutdown(async (signal) => {
    logger.info(`Received ${signal} -> graceful shutdown`);
    stopped = true;
    clearInterval(tickTimer);
    clearTimeout(firstTimer);
    await store.save();
  });

  return {
    store,
    client,
    registry,
    readZones,
    publishStates,
    getConfig: () => config,
    whenReady: () => startup,
    stop() {
      stopped = true;
      clearInterval(tickTimer);
      clearTimeout(firstTimer);
    },
  };
}

export { createApp, ACTIONS, SCENE_ACTIONS, TICK_MS, TRIGGERS };
