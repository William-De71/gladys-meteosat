// -----------------------------------------------------------------------------
// Dashboard widgets.
//
//   view   the satellite view of a zone in a 16:9 frame (the zone point in
//          the middle), with the rain, the clouds and the lightning read
//          there; the look (view) chosen in the settings
//   storm  the storm watch of a zone: lightning in its circle or not, the
//          nearest one, the rain, and a chart of the last hours
//
// Contents come from what the integration already read; the image of `view`
// is downloaded when Gladys asks for it (its key holds the zone, the image
// time and the look, so Gladys caches it until a newer image exists). Every
// card carries the credit the EUMETSAT data policy asks for.
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { t, formatTime, formatNumber } from './i18n.js';
import { VIEW_KEYS, OVERLAY_KEYS } from './layers.js';

const WIDGETS = { VIEW: 'view', STORM: 'storm' };
const VIEW_TTL = 300;
const STORM_TTL = 120;
const PERIODS = [3, 6, 12, 24];
const DEFAULT_PERIOD = 6;

// Image keys: ms-<zone>-<yyyymmddhhmm>-<view><overlay><borders>.
const VIEW_CODES = { geocolour: 'g', truecolour: 't', infrared: 'i', fog: 'f' };
const OVERLAY_CODES = { both: 'b', rain: 'r', lightning: 'l', none: 'n' };
const IMAGE_KEY = /^ms-([0-9a-f]{8})-(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})-([gtif])([brln])([01])$/;

/**
 * @description The image key of a zone, image time and look.
 * @param {string} zoneId - Zone id.
 * @param {string} time - ISO time of the image.
 * @param {object} look - `{ view, overlay, borders }`.
 * @returns {string} The key.
 */
function imageKey(zoneId, time, { view, overlay, borders }) {
  const stamp = time.slice(0, 16).replace(/[-T:]/g, '');
  return `ms-${zoneId}-${stamp}-${VIEW_CODES[view]}${OVERLAY_CODES[overlay]}${borders ? 1 : 0}`;
}

/**
 * @description Read an image key.
 * @param {string} key - The key.
 * @returns {{ zoneId: string, time: string, view: string, overlay: string, borders: boolean }|null} Its parts.
 */
function parseImageKey(key) {
  const match = IMAGE_KEY.exec(String(key ?? ''));
  if (!match) return null;
  const [, zoneId, year, month, day, hour, minute, view, overlay, borders] = match;
  return {
    zoneId,
    time: `${year}-${month}-${day}T${hour}:${minute}:00Z`,
    view: Object.keys(VIEW_CODES).find((name) => VIEW_CODES[name] === view),
    overlay: Object.keys(OVERLAY_CODES).find((name) => OVERLAY_CODES[name] === overlay),
    borders: borders === '1',
  };
}

/**
 * @description The look of a widget: its settings, else the configuration.
 * @param {object} settings - The widget settings.
 * @param {object} config - `{ view, overlay, borders }`.
 * @returns {{ view: string, overlay: string, borders: boolean }} The look.
 */
function widgetLook(settings, config) {
  return {
    view: VIEW_KEYS.includes(settings?.view) ? settings.view : config.view,
    overlay: OVERLAY_KEYS.includes(settings?.overlay) ? settings.overlay : config.overlay,
    borders: config.borders,
  };
}

/**
 * @description The credit line: EUMETSAT, and NASA for GeoColour (its night
 * background is NASA Black Marble).
 * @param {string|null} time - ISO time of the data.
 * @param {string} view - The view.
 * @param {string} language - Language.
 * @param {string} [prefix] - A text before the credit.
 * @returns {object} The caption.
 */
function credit(time, view, language, prefix = '') {
  const year = (time ?? '').slice(0, 4) || String(new Date().getUTCFullYear());
  const text = t(view === 'geocolour' ? 'creditNasa' : 'credit', language, { year });
  return { type: 'text', variant: 'caption', text: prefix ? `${prefix} · ${text}` : text };
}

const message = (text, ttl = VIEW_TTL) => ({
  ttl_seconds: ttl,
  components: [{ type: 'text', variant: 'body', text }],
});

/**
 * @description The reason a widget has nothing to show, or null.
 * @param {object} context - `{ zones, zone, language }`.
 * @returns {object|null} An empty-state content.
 */
function emptyState({ zones, zone, language }) {
  if (zones.length === 0) return message(t('emptyNoZone', language));
  if (!zone) return message(t('emptyNoDevice', language));
  return null;
}

/**
 * @description The three reading tiles: rain, clouds, lightning.
 * @param {object} record - The store record of the zone.
 * @param {number} radius - The lightning circle (km).
 * @param {string} language - Language.
 * @returns {object[]} The tiles.
 */
function readingTiles(record, radius, language) {
  const tiles = [];
  if (record.rain) {
    tiles.push({
      type: 'value',
      label: t('tileRain', language),
      value: formatNumber(record.rain.rate, language, 1),
      unit: 'mm/h',
      ...(record.rain.rate >= 0.1 ? { color: WIDGET_COLORS.INFO } : {}),
    });
  }
  if (record.cloud) {
    tiles.push({
      type: 'value',
      label: t('tileCloud', language),
      value: record.cloud.cover,
      unit: '%',
    });
  }
  if (record.lightning) {
    const near = record.lightning.distance;
    tiles.push(
      near === null
        ? {
            type: 'value',
            label: t('tileLightning', language),
            value: t('noneWithin', language),
            color: WIDGET_COLORS.SUCCESS,
          }
        : {
            type: 'value',
            label: t('tileLightning', language),
            value: formatNumber(near, language, 0),
            unit: 'km',
            color: near <= radius / 2 ? WIDGET_COLORS.DANGER : WIDGET_COLORS.WARNING,
          },
    );
  }
  return tiles;
}

/**
 * @description The "view" widget.
 * @param {object} context - `{ zones, zone, record, imageTime, look, radius, language, timezone }`.
 * @returns {object} The content.
 */
function buildViewWidget({ zones, zone, record, imageTime, look, radius, language, timezone }) {
  const empty = emptyState({ zones, zone, language });
  if (empty) return empty;
  if (!imageTime) {
    return message(t('emptyWaiting', language, { name: zone.name }), 60);
  }
  const time = formatTime(imageTime, language, timezone);
  const components = [
    {
      type: 'image',
      key: imageKey(zone.id, imageTime, look),
      alt: t('imageAlt', language, {
        name: zone.name,
        time,
        view: t(`view_${look.view}`, language),
      }),
      fit: 'cover',
    },
    ...readingTiles(record, radius, language),
    credit(imageTime, look.view, language, t('imageTime', language, { time })),
  ];
  return { ttl_seconds: VIEW_TTL, components };
}

/**
 * @description The "storm" widget.
 * @param {object} context - `{ zones, zone, record, radius, hours, language, timezone, now }`.
 * @returns {object} The content.
 */
function buildStormWidget({ zones, zone, record, radius, hours, language, timezone, now }) {
  const empty = emptyState({ zones, zone, language });
  if (empty) return { ...empty, ttl_seconds: STORM_TTL };
  if (!record.lightning && !record.rain) {
    return message(t('emptyWaiting', language, { name: zone.name }), 60);
  }
  const period = PERIODS.includes(Number(hours)) ? Number(hours) : DEFAULT_PERIOD;
  const storm = record.storm.active;
  const strike = record.lastStrike;
  const status = {
    type: 'status',
    items: [
      storm
        ? {
            label: zone.name,
            value: t('stormActive', language, {
              km: formatNumber(record.storm.closest ?? strike?.distance ?? radius, language, 0),
            }).slice(0, 40),
            color: WIDGET_COLORS.DANGER,
            icon: 'zap',
          }
        : {
            label: zone.name,
            value: t('stormNone', language, { radius }).slice(0, 40),
            color: WIDGET_COLORS.SUCCESS,
            icon: 'sun',
          },
    ],
  };
  const tiles = readingTiles(record, radius, language).filter(
    (tile) => tile.label !== t('tileCloud', language),
  );
  if (record.lightning) {
    tiles.push({
      type: 'value',
      label: t('tileFlashes', language),
      value: record.lightning.flashes,
      ...(record.lightning.flashes > 0 ? { color: WIDGET_COLORS.WARNING } : {}),
    });
  }
  const from = now - period * 3600_000;
  const recent = record.history.filter((entry) => Date.parse(entry.t) >= from);
  const series = [
    {
      name: t('seriesRain', language),
      points: recent
        .filter((entry) => entry.rain !== null)
        .map((entry) => ({ t: entry.t, v: entry.rain })),
    },
    {
      name: t('seriesFlashes', language),
      points: recent
        .filter((entry) => entry.flashes !== null)
        .map((entry) => ({ t: entry.t, v: entry.flashes })),
    },
  ].filter((serie) => serie.points.length > 0);
  const components = [
    status,
    ...tiles,
    series.length
      ? {
          type: 'chart',
          chart_type: 'line',
          title: t('chartTitle', language, { hours: period }).slice(0, 40),
          series,
        }
      : null,
    credit(
      record.lightning?.time ?? record.rain?.time ?? null,
      'lightning',
      language,
      strike
        ? t('lastStrike', language, { time: formatTime(strike.time, language, timezone) })
        : '',
    ),
  ];
  return { ttl_seconds: STORM_TTL, components: components.filter(Boolean) };
}

export {
  WIDGETS,
  PERIODS,
  DEFAULT_PERIOD,
  imageKey,
  parseImageKey,
  widgetLook,
  buildViewWidget,
  buildStormWidget,
};
