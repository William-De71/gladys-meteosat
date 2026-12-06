// -----------------------------------------------------------------------------
// Entry point of the Meteosat external integration.
//
// Brings the European weather satellites Meteosat (Third Generation, run by
// EUMETSAT) into Gladys, through the public EUMETView WMS (no account): for
// each zone the user declares (a house or a typed point),
//   - a device: the live satellite view as a camera (a new image every 10
//     minutes, with rain and lightning drawn on it), the rain rate at the
//     point, the clouds around it, the lightning in its circle and the
//     distance of the nearest one (src/device.js);
//   - scene triggers: lightning nearby, storm over;
//   - a scene action: take a satellite image;
//   - dashboard widgets: satellite view, storm watch.
//
// This file only wires the SDK client: the handlers are in src/app.js.
//
// Environment variables provided by the Gladys supervisor:
//   GLADYS_HOST_API_URL / GLADYS_INTEGRATION_TOKEN / GLADYS_INTEGRATION_SELECTOR
// The SDK reads them automatically: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { createApp } from './src/app.js';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

const gladys = new GladysIntegration();
createApp(gladys);

// --- Startup -----------------------------------------------------------------------
logger.info(`Starting the Meteosat integration ${version}...`);
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
