# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions
follow [Semantic Versioning](https://semver.org/). This file is generated at
each release from the Conventional Commits: do not edit it by hand.

## [0.1.0] - 2026-12-06

### Added

- Zones declared with the configuration buttons (add, edit, remove, list, up to 10): a point on a house of Gladys (it follows the house) or a typed point, seen by Meteosat (Europe, Africa, the Middle East, the Atlantic, the east of South America), with a view 100 to 2 000 km wide.
- One device per zone: the live Meteosat Third Generation image as a camera (GeoColour, true colours, infrared or fog, with rain, lightning, coastlines and borders drawn on it), the rain rate at the point, the clouds within 15 km, the lightning flashes in a circle of 10 to 200 km and the distance of the nearest lightning.
- Readings every 5 minutes: the Lightning Imager (every 5 minutes), the H SAF rain rate (every 10 minutes), the MSG cloud mask (every 15 minutes) and a new camera image every 10 minutes; a reading whose time did not change is never published twice.
- Scene triggers: lightning nearby (after 30 minutes without), storm over (30 minutes without lightning).
- Scene action: take a satellite image, in any look, with the last readings of the zone.
- Dashboard widgets: the satellite view of a zone with its rain, clouds and lightning, and a storm watch with a chart of the last 3 to 24 hours.
- Cloud transport: the public EUMETView service of EUMETSAT, without account or key; data © EUMETSAT under the CC BY 4.0 licence.
- English, French, German and Spanish everywhere: settings, devices, widgets, scenes and documentation.

[0.1.0]: https://github.com/William-De71/gladys-meteosat/releases/tag/v0.1.0
