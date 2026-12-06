// -----------------------------------------------------------------------------
// HTTP client of the EUMETView WMS (view.eumetsat.int). No account, no key.
//
// The server answers a refused request with HTTP 200 and an XML
// ServiceExceptionReport instead of the image: the content type is checked on
// every answer. It allows 20 requests a second and 8 at once per client
// (X-Rate-Limit headers); the integration sends far fewer, one at a time.
//
// Failures carry a kind the app turns into a status message:
//   network   no answer (DNS, timeout, connection refused)
//   rate      HTTP 429, with Retry-After when the server gives it
//   server    HTTP 5xx
//   request   HTTP 4xx, or a ServiceException, or an answer that is not
//             what was asked for
// -----------------------------------------------------------------------------

import { parseLayerTime, parseWarningTime, layerCapabilitiesUrl } from './layers.js';

const TIMEOUT_MS = 30_000;
const USER_AGENT = 'gladys-meteosat (+https://github.com/William-De71/gladys-meteosat)';

class EumetsatError extends Error {
  /**
   * @param {'network'|'rate'|'server'|'request'} kind - The kind.
   * @param {string} message - The message.
   * @param {object} [extra] - `{ status, retryAfter }`.
   */
  constructor(kind, message, extra = {}) {
    super(message);
    this.kind = kind;
    this.status = extra.status ?? null;
    this.retryAfter = extra.retryAfter ?? null;
  }
}

/**
 * @description The message of a ServiceExceptionReport.
 * @param {string} xml - The answer.
 * @returns {string} The message.
 */
function serviceException(xml) {
  const match = /<(?:\w+:)?ServiceException\b[^>]*>([\s\S]*?)<\/(?:\w+:)?ServiceException>/.exec(
    xml,
  );
  return (match ? match[1] : xml).replace(/\s+/g, ' ').trim().slice(0, 200);
}

/**
 * @description Read Retry-After (seconds or an HTTP date).
 * @param {string|null} header - The header.
 * @param {number} now - Current time (ms).
 * @returns {number|null} Milliseconds to wait.
 */
function retryAfterMs(header, now) {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(header);
  return Number.isFinite(date) ? Math.max(0, date - now) : null;
}

/**
 * @description The client.
 * @param {object} [options] - `{ fetch, now }`.
 * @returns {object} The client.
 */
function createEumetsatClient({ fetch = globalThis.fetch, now = Date.now } = {}) {
  let requests = 0;

  /**
   * @description Send one GET.
   * @param {string} url - The URL.
   * @returns {Promise<Response>} The answer (2xx).
   * @throws {EumetsatError} On failure.
   */
  async function get(url) {
    requests += 1;
    let response;
    try {
      response = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      throw new EumetsatError('network', `EUMETView unreachable: ${err.message}`);
    }
    if (response.ok) return response;
    const status = response.status;
    if (status === 429) {
      throw new EumetsatError('rate', 'EUMETView: too many requests (429)', {
        status,
        retryAfter: retryAfterMs(response.headers.get('retry-after'), now()),
      });
    }
    if (status >= 500) {
      throw new EumetsatError('server', `EUMETView: server error ${status}`, { status });
    }
    throw new EumetsatError('request', `EUMETView: HTTP ${status}`, { status });
  }

  /**
   * @description Check an answer is of the expected type, else read the
   * ServiceException GeoServer sent instead.
   * @param {Response} response - The answer.
   * @param {RegExp} expected - The content types accepted.
   * @returns {Promise<void>}
   * @throws {EumetsatError} When it is not.
   */
  async function expect(response, expected) {
    const type = response.headers.get('content-type') ?? '';
    if (expected.test(type)) return;
    const text = await response.text().catch(() => '');
    throw new EumetsatError('request', `EUMETView: ${serviceException(text) || type}`);
  }

  return {
    /**
     * @description Download an image.
     * @param {string} url - A GetMap URL.
     * @returns {Promise<{ bytes: Buffer, type: string, time: string|null }>}
     * The image and the time the server chose (when no time was asked).
     */
    async image(url) {
      const response = await get(url);
      await expect(response, /^image\//i);
      const bytes = Buffer.from(await response.arrayBuffer());
      return {
        bytes,
        type: response.headers.get('content-type'),
        time: parseWarningTime(response.headers.get('warning')),
      };
    },

    /**
     * @description Read a JSON answer (GetFeatureInfo).
     * @param {string} url - The URL.
     * @returns {Promise<{ json: object, time: string|null }>} The answer.
     */
    async json(url) {
      const response = await get(url);
      await expect(response, /json/i);
      try {
        return {
          json: await response.json(),
          time: parseWarningTime(response.headers.get('warning')),
        };
      } catch {
        throw new EumetsatError('request', 'EUMETView: the answer is not JSON');
      }
    },

    /**
     * @description The newest image time of a layer.
     * @param {string} layer - `workspace:name`.
     * @returns {Promise<string>} ISO 8601.
     */
    async layerTime(layer) {
      const response = await get(layerCapabilitiesUrl(layer));
      await expect(response, /xml/i);
      const xml = await response.text();
      const time = parseLayerTime(xml);
      if (!time) {
        throw new EumetsatError('request', `EUMETView: no time in the capabilities of ${layer}`);
      }
      return time;
    },

    /** @returns {number} The requests sent since the start. */
    requests: () => requests,
  };
}

export { EumetsatError, USER_AGENT, createEumetsatClient, serviceException, retryAfterMs };
