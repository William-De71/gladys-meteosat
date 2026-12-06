// -----------------------------------------------------------------------------
// Geometry of the zones.
//
// A zone is a point (a house or a typed point) and the width of the view
// around it, in kilometers (100 to 2 000 km). The EUMETView WMS takes its
// bounds in EPSG:4326 with the WMS 1.3.0 axis order: latitude first, so a box
// is [south, west, north, east]. The east-west span is stretched by
// 1 / cos(latitude) so a square image shows a square of land, not a strip.
//
// Meteosat Third Generation looks at the Earth from 0° E above the equator:
// it sees Europe, Africa, the Middle East, the Atlantic and the east of South
// America. Near the edge of the disk the view is too slanted to be useful, so a
// zone must lie within 75° of arc of the point under the satellite.
// -----------------------------------------------------------------------------

// Mean Earth radius (km) and kilometers in one degree of latitude.
const EARTH_RADIUS_KM = 6371.0088;
const KM_PER_DEGREE = (2 * Math.PI * EARTH_RADIUS_KM) / 360;

// Width of the view of a zone, in kilometers: the choices of the forms.
const ZONE_SIZES = [100, 250, 500, 1000, 2000];
const DEFAULT_ZONE_SIZE = 500;

// The longitude under the satellite (MTG-I1, 0° service) and the largest arc
// from it where the images stay usable.
const SUB_SATELLITE_LONGITUDE = 0;
const MAX_ARC_DEGREES = 75;

const toRadians = (degrees) => (degrees * Math.PI) / 180;
const round = (value) => Math.round(value * 1e6) / 1e6;

/**
 * @description Kilometers in one degree of longitude at a latitude (never
 * below a tenth of a degree of latitude, so the poles stay finite).
 * @param {number} latitude - Degrees.
 * @returns {number} Kilometers.
 */
function kmPerLongitudeDegree(latitude) {
  return KM_PER_DEGREE * Math.max(0.1, Math.cos(toRadians(latitude)));
}

/**
 * @description The WMS 1.3.0 bounds (EPSG:4326, latitude first) of a
 * rectangle centred on a point.
 * @param {number} latitude - Centre latitude (degrees).
 * @param {number} longitude - Centre longitude (degrees).
 * @param {number} widthKm - East-west side (km).
 * @param {number} [heightKm] - North-south side (km), the width by default.
 * @returns {number[]} [south, west, north, east].
 * @example
 * box(48.85, 2.35, 500); // -> [46.602, -1.0626, 51.098, 5.7626]
 */
function box(latitude, longitude, widthKm, heightKm = widthKm) {
  const halfLat = heightKm / 2 / KM_PER_DEGREE;
  const halfLon = widthKm / 2 / kmPerLongitudeDegree(latitude);
  return [
    round(Math.max(-90, latitude - halfLat)),
    round(longitude - halfLon),
    round(Math.min(90, latitude + halfLat)),
    round(longitude + halfLon),
  ];
}

/**
 * @description The great-circle distance between two points (haversine).
 * @param {number} lat1 - Degrees.
 * @param {number} lon1 - Degrees.
 * @param {number} lat2 - Degrees.
 * @param {number} lon2 - Degrees.
 * @returns {number} Kilometers.
 */
function distanceKm(lat1, lon1, lat2, lon2) {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * @description The arc between a point and the point under the satellite.
 * @param {number} latitude - Degrees.
 * @param {number} longitude - Degrees.
 * @returns {number} Degrees of arc.
 */
function arcFromSatellite(latitude, longitude) {
  return (
    (distanceKm(0, SUB_SATELLITE_LONGITUDE, latitude, longitude) / EARTH_RADIUS_KM) *
    (180 / Math.PI)
  );
}

/**
 * @description Whether a point exists.
 * @param {unknown} latitude - Degrees.
 * @param {unknown} longitude - Degrees.
 * @returns {boolean} True for a valid point.
 */
function isValidPoint(latitude, longitude) {
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/**
 * @description Whether Meteosat sees a point well enough.
 * @param {number} latitude - Degrees.
 * @param {number} longitude - Degrees.
 * @returns {boolean} True inside the useful part of the disk.
 */
function isCovered(latitude, longitude) {
  return (
    isValidPoint(latitude, longitude) && arcFromSatellite(latitude, longitude) <= MAX_ARC_DEGREES
  );
}

/**
 * @description Read one coordinate typed in a form: a dot or a comma as
 * decimal separator, an optional degree sign.
 * @param {unknown} raw - The typed value.
 * @returns {number|null} The number, null when it is not one.
 */
function readCoordinate(raw) {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  const text = String(raw ?? '')
    .trim()
    .replace(/°$/, '')
    .replace(',', '.');
  if (!/^[+-]?\d{1,3}(\.\d+)?$/.test(text)) {
    return null;
  }
  return Number(text);
}

/**
 * @description Read a point typed in a form as "latitude, longitude", the
 * way map applications copy it ("48.8566, 2.3522", "48,8566 2,3522",
 * "48.8566;2.3522").
 * @param {unknown} raw - The typed text.
 * @returns {{ latitude: number, longitude: number }|null} The point, null when
 * the text is not a valid point.
 * @example
 * parsePoint('48.8566, 2.3522'); // -> { latitude: 48.8566, longitude: 2.3522 }
 */
function parsePoint(raw) {
  const text = String(raw ?? '').trim();
  if (!text) {
    return null;
  }
  let pieces;
  if (text.includes(';')) {
    pieces = text.split(/\s*;\s*/);
  } else if (/,\s/.test(text)) {
    pieces = text.split(/\s*,\s+/);
  } else if (/\s/.test(text)) {
    pieces = text.split(/\s+/);
  } else if (text.includes('.')) {
    pieces = text.split(',');
  } else {
    return null;
  }
  if (pieces.length !== 2) {
    return null;
  }
  const latitude = readCoordinate(pieces[0]);
  const longitude = readCoordinate(pieces[1]);
  if (!isValidPoint(latitude, longitude)) {
    return null;
  }
  return { latitude, longitude };
}

/**
 * @description A point written for the user, 4 decimals (about 10 m).
 * @param {number} latitude - Degrees.
 * @param {number} longitude - Degrees.
 * @returns {string} "48.8566, 2.3522".
 */
const formatPoint = (latitude, longitude) => `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

export {
  EARTH_RADIUS_KM,
  KM_PER_DEGREE,
  ZONE_SIZES,
  DEFAULT_ZONE_SIZE,
  MAX_ARC_DEGREES,
  kmPerLongitudeDegree,
  box,
  distanceKm,
  arcFromSatellite,
  isValidPoint,
  isCovered,
  readCoordinate,
  parsePoint,
  formatPoint,
};
