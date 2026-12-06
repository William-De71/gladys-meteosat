// -----------------------------------------------------------------------------
// Reading what the satellite saw around a point.
//
// Lightning. The Lightning Imager layer (LI Accumulated Flash Area) is a
// picture: a transparent pixel saw no flash in the last 5 minutes, a coloured
// one saw some, from pale yellow (1 flash) to dark red (20 or more). The
// colour scale was sampled from the legend of the layer
// (GetLegendGraphic, ticks 1 / 10 / 20+ at x = 148 / 405 / 635): a pixel is
// read back by the nearest colour of that scale. The reading of a circle is
// the distance of the nearest lit pixel and the highest flash count; the
// count is an estimate (the colours are a scale, not a value).
//
// Clouds. The MSG cloud mask layer paints a clear pixel blue (water) or green
// (land) and a cloudy one white; anything else is "no data". The cloud cover
// is the share of cloudy pixels among the pixels with data in the circle.
//
// Rain. The GetFeatureInfo answer of the H40B layer carries
// `Instantaneous_rain_rate` (mm/h) and a `Quality_index` (0 to 100).
// -----------------------------------------------------------------------------

import { PNG } from 'pngjs';
import { distanceKm } from './geo.js';

// Colours of the legend, by their x in the legend image.
const RAMP_SAMPLES = [
  [148, [255, 255, 233]],
  [178, [255, 244, 178]],
  [208, [255, 236, 159]],
  [238, [254, 225, 135]],
  [268, [254, 215, 117]],
  [298, [254, 198, 98]],
  [328, [254, 178, 76]],
  [358, [253, 161, 68]],
  [388, [253, 145, 61]],
  [418, [253, 114, 52]],
  [448, [252, 87, 44]],
  [478, [244, 61, 37]],
  [508, [230, 34, 29]],
  [538, [215, 18, 30]],
  [568, [198, 6, 35]],
  [598, [172, 0, 38]],
  [628, [145, 0, 38]],
  [635, [134, 0, 29]],
];
const MAX_FLASHES = 20;

/**
 * @description The flash count of a position of the legend (piecewise
 * linear between its ticks).
 * @param {number} x - Position in the legend image.
 * @returns {number} Flashes in 5 minutes.
 */
const countAt = (x) => (x <= 405 ? 1 + (9 * (x - 148)) / 257 : 10 + (10 * (x - 405)) / 230);

// The scale every pixel of the legend: the samples joined by straight lines.
const RAMP = (() => {
  const ramp = [];
  for (let index = 0; index < RAMP_SAMPLES.length - 1; index += 1) {
    const [x0, c0] = RAMP_SAMPLES[index];
    const [x1, c1] = RAMP_SAMPLES[index + 1];
    for (let x = x0; x < x1; x += 1) {
      const f = (x - x0) / (x1 - x0);
      ramp.push({ rgb: c0.map((value, channel) => value + f * (c1[channel] - value)), x });
    }
  }
  const [x, rgb] = RAMP_SAMPLES[RAMP_SAMPLES.length - 1];
  ramp.push({ rgb, x });
  return ramp;
})();

/**
 * @description The flash count of a pixel colour of the lightning layer.
 * @param {number} r - Red.
 * @param {number} g - Green.
 * @param {number} b - Blue.
 * @returns {number} Flashes in 5 minutes, 1 to 20.
 */
function flashesOfColor(r, g, b) {
  let best = RAMP[0];
  let bestDistance = Infinity;
  for (const entry of RAMP) {
    const distance = (entry.rgb[0] - r) ** 2 + (entry.rgb[1] - g) ** 2 + (entry.rgb[2] - b) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = entry;
    }
  }
  return Math.max(1, Math.min(MAX_FLASHES, Math.round(countAt(best.x))));
}

/**
 * @description Decode a PNG answer.
 * @param {Buffer} bytes - The PNG.
 * @returns {{ width: number, height: number, data: Buffer }} RGBA pixels.
 * @throws {Error} When the bytes are not a PNG.
 */
function decodePng(bytes) {
  const png = PNG.sync.read(bytes);
  return { width: png.width, height: png.height, data: png.data };
}

/**
 * @description Walk the pixels of an image of `bounds` lying in a circle.
 * @param {object} image - `{ width, height, data }`.
 * @param {number[]} bounds - [south, west, north, east] of the image.
 * @param {object} center - `{ latitude, longitude }`.
 * @param {number} radiusKm - The circle.
 * @param {Function} visit - `(r, g, b, a, km) => void`.
 */
function eachPixelInCircle(image, bounds, center, radiusKm, visit) {
  const [south, west, north, east] = bounds;
  const latStep = (north - south) / image.height;
  const lonStep = (east - west) / image.width;
  for (let row = 0; row < image.height; row += 1) {
    const latitude = north - (row + 0.5) * latStep; // row 0 is the north edge
    for (let column = 0; column < image.width; column += 1) {
      const longitude = west + (column + 0.5) * lonStep;
      const km = distanceKm(center.latitude, center.longitude, latitude, longitude);
      if (km > radiusKm) continue;
      const offset = (row * image.width + column) * 4;
      const { data } = image;
      visit(data[offset], data[offset + 1], data[offset + 2], data[offset + 3], km);
    }
  }
}

/**
 * @description The lightning of a circle.
 * @param {object} image - The decoded lightning layer.
 * @param {number[]} bounds - Its bounds.
 * @param {object} center - `{ latitude, longitude }`.
 * @param {number} radiusKm - The circle.
 * @returns {{ distance: number|null, flashes: number, pixels: number }} The
 * nearest lit pixel (km, one decimal; null without lightning), the highest
 * flash count (0 without lightning) and the lit pixels.
 */
function readLightning(image, bounds, center, radiusKm) {
  let distance = null;
  let flashes = 0;
  let pixels = 0;
  eachPixelInCircle(image, bounds, center, radiusKm, (r, g, b, a, km) => {
    if (a < 128) return;
    pixels += 1;
    flashes = Math.max(flashes, flashesOfColor(r, g, b));
    if (distance === null || km < distance) distance = km;
  });
  return {
    distance: distance === null ? null : Math.round(distance * 10) / 10,
    flashes,
    pixels,
  };
}

/**
 * @description The class of a pixel of the MSG cloud mask.
 * @param {number} r - Red.
 * @param {number} g - Green.
 * @param {number} b - Blue.
 * @param {number} a - Alpha.
 * @returns {'clear'|'cloud'|null} Its class, null without data.
 */
function cloudClass(r, g, b, a) {
  if (a < 128) return null;
  if (r > 200 && g > 200 && b > 200) return 'cloud';
  if (r < 60 && b < 60 && g > 120) return 'clear'; // land
  if (r < 60 && g < 60 && b > 120) return 'clear'; // water
  return null;
}

/**
 * @description The cloud cover of a circle.
 * @param {object} image - The decoded cloud mask.
 * @param {number[]} bounds - Its bounds.
 * @param {object} center - `{ latitude, longitude }`.
 * @param {number} radiusKm - The circle.
 * @returns {number|null} Percent (integer), null when no pixel has data.
 */
function readCloudCover(image, bounds, center, radiusKm) {
  let cloudy = 0;
  let seen = 0;
  eachPixelInCircle(image, bounds, center, radiusKm, (r, g, b, a) => {
    const kind = cloudClass(r, g, b, a);
    if (!kind) return;
    seen += 1;
    if (kind === 'cloud') cloudy += 1;
  });
  return seen === 0 ? null : Math.round((100 * cloudy) / seen);
}

/**
 * @description The rain rate of a GetFeatureInfo answer of H40B.
 * @param {object} answer - The JSON.
 * @returns {{ rate: number, quality: number|null }|null} mm/h (two decimals),
 * null when the point has no value.
 */
function readRain(answer) {
  const properties = answer?.features?.[0]?.properties;
  const rate = Number(properties?.Instantaneous_rain_rate);
  if (!properties || !Number.isFinite(rate) || rate < 0 || rate > 500) return null;
  const quality = Number(properties.Quality_index);
  return {
    rate: Math.round(rate * 100) / 100,
    quality: Number.isFinite(quality) ? quality : null,
  };
}

export {
  MAX_FLASHES,
  flashesOfColor,
  decodePng,
  readLightning,
  cloudClass,
  readCloudCover,
  readRain,
};
