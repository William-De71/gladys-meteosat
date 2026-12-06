// -----------------------------------------------------------------------------
// The EUMETView layers the integration uses, and the WMS requests built on
// them (https://view.eumetsat.int/geoserver/ows, WMS 1.3.0, EPSG:4326).
//
// Views (the base of the camera and widget images), all from the Flexible
// Combined Imager of Meteosat Third Generation, a new image every 10 minutes:
//   geocolour    natural colours by day, city lights at night (EUMETSAT
//                GeoColour RGB, with the NASA Black Marble night background)
//   truecolour   natural colours, black at night
//   infrared     10.5 µm infrared, clouds day and night (white = cold tops)
//   fog          fog and low clouds RGB (made for the night)
//
// Overlays, drawn by the server on top of the view in the same request:
//   rain         precipitation rate, MTG FCI calibrated by microwave
//                satellites (H SAF H40B), every 10 minutes
//   lightning    flash area of the Lightning Imager (MTG LI), every 5 minutes
// and, on top, the coastlines and land borders of Natural Earth (public
// domain), so users find their way: the zone point is the centre of the
// image (the server refuses an inline SLD marker, so no pin is drawn).
//
// Readings of a point (sensors): the rain rate (GetFeatureInfo on H40B), the
// clouds around it (the MSG cloud mask, every 15 minutes, read as a small
// PNG) and the lightning around it (the LI layer, read as a small PNG).
// -----------------------------------------------------------------------------

import { box, kmPerLongitudeDegree, KM_PER_DEGREE } from './geo.js';

const WMS_URL = 'https://view.eumetsat.int/geoserver/ows';

const VIEWS = {
  geocolour: 'mtg_fd:rgb_geocolour',
  truecolour: 'mtg_fd:rgb_truecolour',
  infrared: 'mtg_fd:ir105_hrfi',
  fog: 'mtg_fd:rgb_fog',
};
const VIEW_KEYS = Object.keys(VIEWS);
const DEFAULT_VIEW = 'geocolour';

const OVERLAY_LAYERS = { rain: 'mtg_fd:h40b', lightning: 'mtg_fd:li_afa' };
const OVERLAYS = {
  both: ['rain', 'lightning'],
  rain: ['rain'],
  lightning: ['lightning'],
  none: [],
};
const OVERLAY_KEYS = Object.keys(OVERLAYS);
const DEFAULT_OVERLAY = 'both';
const BORDER_LAYERS = ['backgrounds:ne_10m_coastline', 'backgrounds:ne_boundary_lines_land'];

const RAIN_LAYER = OVERLAY_LAYERS.rain;
const LIGHTNING_LAYER = OVERLAY_LAYERS.lightning;
const CLOUD_LAYER = 'msg_fes:clm';

// The clouds are counted in a circle of 15 km around the point: about 30
// pixels of the MSG cloud mask over Europe.
const CLOUD_RADIUS_KM = 15;
// Pixels of the small images read for the clouds and the lightning: about
// 1.5 km each, under the resolution of both products.
const ANALYSIS_KM_PER_PIXEL = 1.5;
const ANALYSIS_MAX_PIXELS = 300;

/**
 * @description The layers of an image: the view, its overlays, then the
 * coastlines and borders.
 * @param {string} view - A view key.
 * @param {string} overlay - An overlay key.
 * @param {boolean} [borders] - Draw the coastlines and borders.
 * @returns {string[]} The WMS layer names.
 */
function imageLayers(view, overlay, borders = true) {
  const base = VIEWS[view] ?? VIEWS[DEFAULT_VIEW];
  const extra = (OVERLAYS[overlay] ?? OVERLAYS[DEFAULT_OVERLAY]).map((key) => OVERLAY_LAYERS[key]);
  return [base, ...extra, ...(borders ? BORDER_LAYERS : [])];
}

/**
 * @description The URL of a WMS request.
 * @param {object} params - The query parameters.
 * @returns {string} The URL.
 */
function wmsUrl(params) {
  const query = new URLSearchParams({ service: 'WMS', version: '1.3.0', ...params });
  return `${WMS_URL}?${query.toString()}`;
}

/**
 * @description The GetMap request of the image of a zone.
 * @param {object} zone - `{ latitude, longitude, size }`.
 * @param {object} options - `{ view, overlay, borders, width, height, time }`.
 * @returns {string} The URL (a JPEG).
 */
function imageUrl(zone, { view, overlay, borders = true, width, height, time }) {
  const layers = imageLayers(view, overlay, borders);
  const heightKm = (zone.size * height) / width;
  return wmsUrl({
    request: 'GetMap',
    layers: layers.join(','),
    styles: layers.map(() => '').join(','),
    format: 'image/jpeg',
    crs: 'EPSG:4326',
    bbox: box(zone.latitude, zone.longitude, zone.size, heightKm).join(','),
    width: String(width),
    height: String(height),
    ...(time ? { time } : {}),
  });
}

/**
 * @description The side, in pixels, of a small analysis image covering a
 * square of a given half-side.
 * @param {number} radiusKm - Half of the side (km).
 * @returns {number} Pixels.
 */
const analysisPixels = (radiusKm) =>
  Math.min(ANALYSIS_MAX_PIXELS, Math.max(16, Math.ceil((2 * radiusKm) / ANALYSIS_KM_PER_PIXEL)));

/**
 * @description A GetMap request of a transparent PNG of one layer, on a
 * square of 2 × radius around a point, to be read pixel by pixel.
 * @param {string} layer - The WMS layer.
 * @param {number} latitude - Degrees.
 * @param {number} longitude - Degrees.
 * @param {number} radiusKm - Half of the side (km).
 * @returns {{ url: string, bounds: number[], size: number }} The request.
 */
function analysisRequest(layer, latitude, longitude, radiusKm) {
  const bounds = box(latitude, longitude, 2 * radiusKm);
  const size = analysisPixels(radiusKm);
  return {
    url: wmsUrl({
      request: 'GetMap',
      layers: layer,
      styles: '',
      format: 'image/png',
      transparent: 'true',
      crs: 'EPSG:4326',
      bbox: bounds.join(','),
      width: String(size),
      height: String(size),
    }),
    bounds,
    size,
  };
}

/**
 * @description The GetFeatureInfo request of the rain rate at a point: the
 * middle pixel of a tiny 11 × 11 image (about 0.5 km per pixel).
 * @param {number} latitude - Degrees.
 * @param {number} longitude - Degrees.
 * @returns {string} The URL (JSON).
 */
function rainUrl(latitude, longitude) {
  const halfLat = 2.75 / KM_PER_DEGREE;
  const halfLon = 2.75 / kmPerLongitudeDegree(latitude);
  const bbox = [latitude - halfLat, longitude - halfLon, latitude + halfLat, longitude + halfLon]
    .map((value) => Math.round(value * 1e6) / 1e6)
    .join(',');
  return wmsUrl({
    request: 'GetFeatureInfo',
    layers: RAIN_LAYER,
    query_layers: RAIN_LAYER,
    styles: '',
    crs: 'EPSG:4326',
    bbox,
    width: '11',
    height: '11',
    i: '5',
    j: '5',
    info_format: 'application/json',
  });
}

/**
 * @description The capabilities of one layer (a few kilobytes), which carry
 * the time of its newest image.
 * @param {string} layer - `workspace:name`.
 * @returns {string} The URL.
 */
function layerCapabilitiesUrl(layer) {
  const [workspace, name] = layer.split(':');
  const query = new URLSearchParams({
    service: 'WMS',
    version: '1.3.0',
    request: 'GetCapabilities',
  });
  return `https://view.eumetsat.int/geoserver/${workspace}/${name}/ows?${query.toString()}`;
}

/**
 * @description The newest time of a layer, read from its capabilities: the
 * `default` of the time dimension, else the end of its range.
 * @param {string} xml - The capabilities.
 * @returns {string|null} ISO 8601, null when absent.
 */
function parseLayerTime(xml) {
  const dimension = /<Dimension\b[^>]*name="time"[^>]*>([^<]*)</i.exec(String(xml ?? ''));
  if (!dimension) return null;
  const fallback = /default="([^"]+)"/.exec(dimension[0]);
  const end = dimension[1].trim().split(',').pop().split('/')[1] ?? dimension[1].trim();
  return normalizeTime(fallback?.[1] ?? end);
}

/**
 * @description The time GeoServer used for a request without `time`, from
 * its `Warning: 99 Default value used: time=…` header.
 * @param {string|null} header - The Warning header.
 * @returns {string|null} ISO 8601, null when absent.
 */
function parseWarningTime(header) {
  const match = /time=(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z)/.exec(
    String(header ?? ''),
  );
  return match ? normalizeTime(match[1]) : null;
}

/**
 * @description An ISO time, to the second: "2026-12-06T20:00:00Z".
 * @param {string} raw - A time.
 * @returns {string|null} The time, null when it is not one.
 */
function normalizeTime(raw) {
  const ms = Date.parse(String(raw ?? ''));
  return Number.isFinite(ms) ? new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z') : null;
}

export {
  WMS_URL,
  VIEWS,
  VIEW_KEYS,
  DEFAULT_VIEW,
  OVERLAYS,
  OVERLAY_KEYS,
  DEFAULT_OVERLAY,
  BORDER_LAYERS,
  RAIN_LAYER,
  LIGHTNING_LAYER,
  CLOUD_LAYER,
  CLOUD_RADIUS_KM,
  imageLayers,
  imageUrl,
  analysisRequest,
  rainUrl,
  layerCapabilitiesUrl,
  parseLayerTime,
  parseWarningTime,
  normalizeTime,
};
