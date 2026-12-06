// -----------------------------------------------------------------------------
// One device per zone, external id `zone:<8 hex digits>` (the random id of the
// zone, never its name).
//
// Features (keys, category / type / unit, bounds — all forever):
//   image               camera / image                                 the satellite view
//   rain_rate           precipitation-sensor / decimal, mm/h, 0..200   rain at the point
//   cloud_cover         unknown / unknown, percent, 0..100             clouds within 15 km
//   lightning_flashes   unknown / unknown, 0..20                       flashes in 5 min, in the circle
//   lightning_distance  distance-sensor / decimal, km, 0..200          nearest lightning
//
// `lightning_flashes` is 0 when the circle saw no lightning in the last 5
// minutes; `lightning_distance` is published only when there is lightning
// (it then keeps the distance of the last one: a "no lightning" distance would
// be a made-up number). A value not read yet is not published.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CATEGORIES,
  DEVICE_FEATURE_TYPES as TYPES,
  DEVICE_FEATURE_UNITS as UNITS,
} from '@gladysassistant/integration-sdk';
import { t } from './i18n.js';

const FEATURES = [
  {
    key: 'image',
    name: 'featureImage',
    category: CATEGORIES.CAMERA,
    type: TYPES.CAMERA.IMAGE,
    min: 0,
    max: 0,
  },
  {
    key: 'rain_rate',
    name: 'featureRain',
    category: CATEGORIES.PRECIPITATION_SENSOR,
    type: TYPES.PRECIPITATION_SENSOR.DECIMAL,
    unit: UNITS.MILLIMETER_PER_HOUR,
    min: 0,
    max: 200,
  },
  {
    key: 'cloud_cover',
    name: 'featureCloud',
    category: CATEGORIES.UNKNOWN,
    type: TYPES.UNKNOWN.UNKNOWN,
    unit: UNITS.PERCENT,
    min: 0,
    max: 100,
  },
  {
    key: 'lightning_flashes',
    name: 'featureFlashes',
    category: CATEGORIES.UNKNOWN,
    type: TYPES.UNKNOWN.UNKNOWN,
    min: 0,
    max: 20,
  },
  {
    key: 'lightning_distance',
    name: 'featureDistance',
    category: CATEGORIES.DISTANCE_SENSOR,
    type: TYPES.SENSOR.DECIMAL,
    unit: UNITS.KM,
    min: 0,
    max: 200,
  },
];

/**
 * @description The external ids of a zone.
 * @param {object} gladys - SDK client.
 * @param {string} zoneId - The zone id.
 * @returns {{ device: string, feature: Function }} The ids.
 */
const zoneIds = (gladys, zoneId) => gladys.externalIds('zone', zoneId);

/**
 * @description The zone id of a device external id, or null.
 * @param {object} gladys - SDK client.
 * @param {string} externalId - A device external id.
 * @returns {string|null} The zone id.
 */
function zoneIdOf(gladys, externalId) {
  const prefix = gladys.externalId('zone:');
  if (typeof externalId !== 'string' || !externalId.startsWith(prefix)) return null;
  const id = externalId.slice(prefix.length);
  return /^[0-9a-f]{8}$/.test(id) ? id : null;
}

/**
 * @description The discovered device of a zone.
 * @param {object} gladys - SDK client.
 * @param {object} zone - The zone.
 * @param {string} language - Language of the names.
 * @param {number} radius - The lightning circle (km), shown in a name.
 * @returns {object} The device.
 */
function buildZoneDevice(gladys, zone, language, radius) {
  const ids = zoneIds(gladys, zone.id);
  return {
    name: t('deviceName', language, { name: zone.name }),
    external_id: ids.device,
    should_poll: false,
    params: [
      { name: 'ZONE', value: zone.id },
      { name: 'CENTER', value: `${zone.latitude}, ${zone.longitude}` },
      { name: 'SIZE_KM', value: String(zone.size) },
    ],
    features: FEATURES.map((feature) => ({
      name: t(feature.name, language, { radius }),
      external_id: ids.feature(feature.key),
      category: feature.category,
      type: feature.type,
      ...(feature.unit ? { unit: feature.unit } : {}),
      min: feature.min,
      max: feature.max,
      read_only: true,
      has_feedback: false,
    })),
  };
}

/**
 * @description The states of a zone device (values not read yet are left out).
 * @param {object} gladys - SDK client.
 * @param {string} zoneId - The zone id.
 * @param {object} record - The store record of the zone.
 * @returns {Array<{ device_feature_external_id: string, state: number }>} The states.
 */
function zoneStates(gladys, zoneId, record) {
  const ids = zoneIds(gladys, zoneId);
  const values = {
    rain_rate: record.rain ? Math.min(200, record.rain.rate) : null,
    cloud_cover: record.cloud ? record.cloud.cover : null,
    lightning_flashes: record.lightning ? record.lightning.flashes : null,
    lightning_distance: record.lastStrike ? record.lastStrike.distance : null,
  };
  return Object.entries(values)
    .filter(([, value]) => typeof value === 'number' && Number.isFinite(value))
    .map(([key, state]) => ({ device_feature_external_id: ids.feature(key), state }));
}

export { FEATURES, zoneIds, zoneIdOf, buildZoneDevice, zoneStates };
