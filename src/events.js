// -----------------------------------------------------------------------------
// Scene triggers: storms around a zone, from the Lightning Imager readings
// (one every 5 minutes).
//
//   lightning_nearby  lightning appeared in the circle of the zone (radius of
//                     the configuration) after at least 30 minutes without
//   storm_over        no lightning in the circle for 30 minutes after a storm
//
// `storm` (kept in /data) holds whether a storm is going on, when it started,
// the last reading that saw lightning and the closest distance: a reading is
// evaluated once, a restart never fires twice. The first lightning reading of
// a zone (or of a zone that moved) is a baseline: a storm already there is
// recorded, nothing fires. A scene action or a widget never fires an event.
// -----------------------------------------------------------------------------

const TRIGGERS = { LIGHTNING_NEARBY: 'lightning_nearby', STORM_OVER: 'storm_over' };

// Minutes without lightning that end a storm.
const QUIET_MINUTES = 30;

const minutesBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 60_000);

/**
 * @description Evaluate a new lightning reading of a zone and update its
 * storm state.
 * @param {object} record - The store record of the zone (`storm`, `baseline`
 * and `lastStrike` are updated).
 * @param {object} reading - `{ time, distance, flashes }` (distance null: none).
 * @param {object} context - `{ zone, device, radius }`.
 * @returns {Array<{ key: string, data: object }>} The events to fire.
 */
function evaluateLightning(record, reading, { zone, device, radius }) {
  const present = reading.distance !== null && reading.distance <= radius;
  const storm = record.storm;
  if (present) {
    record.lastStrike = {
      time: reading.time,
      distance: reading.distance,
      flashes: reading.flashes,
    };
  }

  if (!record.baseline) {
    record.baseline = true;
    record.storm = present
      ? { active: true, startedAt: reading.time, lastSeen: reading.time, closest: reading.distance }
      : { active: false, startedAt: null, lastSeen: null, closest: null };
    return [];
  }

  const base = { device, zone: zone.name, radius_km: radius };
  if (present) {
    if (!storm.active) {
      record.storm = {
        active: true,
        startedAt: reading.time,
        lastSeen: reading.time,
        closest: reading.distance,
      };
      return [
        {
          key: TRIGGERS.LIGHTNING_NEARBY,
          data: {
            ...base,
            distance_km: reading.distance,
            flashes: reading.flashes,
            time: reading.time,
          },
        },
      ];
    }
    storm.lastSeen = reading.time;
    storm.closest =
      storm.closest === null ? reading.distance : Math.min(storm.closest, reading.distance);
    return [];
  }

  if (
    storm.active &&
    storm.lastSeen &&
    minutesBetween(storm.lastSeen, reading.time) >= QUIET_MINUTES
  ) {
    const ended = storm;
    record.storm = { active: false, startedAt: null, lastSeen: null, closest: null };
    return [
      {
        key: TRIGGERS.STORM_OVER,
        data: {
          ...base,
          duration_minutes: ended.startedAt
            ? Math.max(0, minutesBetween(ended.startedAt, ended.lastSeen))
            : 0,
          closest_km: ended.closest,
          last_lightning: ended.lastSeen,
        },
      },
    ];
  }
  return [];
}

/**
 * @description The outputs of the "Take a satellite image" scene action.
 * @param {object} record - The store record of the zone.
 * @param {string} imageTime - The time of the image published.
 * @returns {object} The outputs (a value not read yet is left out).
 */
function snapshotOutputs(record, imageTime) {
  const outputs = { image_time: imageTime };
  if (record.rain) outputs.rain_rate = record.rain.rate;
  if (record.cloud) outputs.cloud_cover = record.cloud.cover;
  if (record.lightning) {
    outputs.lightning_flashes = record.lightning.flashes;
    if (record.lightning.distance !== null) outputs.lightning_km = record.lightning.distance;
  }
  outputs.storm = record.storm.active;
  return outputs;
}

export { TRIGGERS, QUIET_MINUTES, evaluateLightning, snapshotOutputs };
