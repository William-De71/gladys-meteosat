# Meteosat

## Overview

This integration brings the European weather satellites **Meteosat** (Third Generation, run by EUMETSAT) into Gladys, through the public EUMETView service: **no account, no key**. For each zone you declare (a house of Gladys or a typed point), you get:

- a **device**: the live satellite view as a camera (a new image every 10 minutes, with rain and lightning drawn on it), the rain rate at the point, the clouds within 15 km, the lightning flashes in a circle around it and the distance of the nearest lightning;
- **scene triggers**: lightning nearby, storm over;
- a **scene action**: take a satellite image;
- two **dashboard widgets**: the satellite view and the storm watch.

Meteosat sees Europe, Africa, the Middle East, the Atlantic and the east of South America. Zones elsewhere (the Americas west of Brazil, Asia, Oceania) are refused.

## Requirements

- Gladys Assistant 5.3.0 or later.
- Internet access from Gladys to `view.eumetsat.int`.
- To centre a zone on a house: the location of the house set in **Settings → Houses**.

## Configuration

Open **Integrations → Meteosat**. Nothing to type to start: add a zone with **Add a zone**, then add its device from the **Discover** tab.

| Field                  | Meaning                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Camera image           | GeoColour (natural colours by day, city lights at night), true colours, infrared (clouds day and night) or fog and low clouds. |
| Drawn on the images    | Rain and lightning, one of them, or nothing.                                                                                   |
| Coastlines and borders | Drawn on the images to find your way: your zone is always the centre of the image.                                             |
| Lightning circle       | 10 to 200 km: lightning counts, and fires the scenes, within this distance of the zone point.                                  |
| Language               | Language of the feature names (automatic: the language of your dashboard).                                                     |

The buttons **Add a zone**, **Edit a zone**, **Remove a zone** and **List the zones** manage up to 10 zones. A zone is a point and the width of its view (100 to 2 000 km). **Test the connection** asks EUMETView for the time of its newest image.

## Usage

### Devices

One device per zone, named "<zone> (Meteosat)":

| Feature               | Values                                                                                                         |
| --------------------- | -------------------------------------------------------------------------------------------------------------- |
| Satellite view        | Camera: the newest image, every 10 minutes (it arrives about 25 minutes after it was taken).                   |
| Rain (satellite)      | mm/h at the point, every 10 minutes (H SAF H40B: the infrared of Meteosat calibrated by microwave satellites). |
| Clouds within 15 km   | Percent of cloudy sky around the point, every 15 minutes (MSG cloud mask).                                     |
| Lightning within … km | Flashes in the last 5 minutes in the circle, 0 to 20 (an estimate read from the colour scale of the layer).    |
| Nearest lightning     | km: published when the circle sees lightning; it then keeps the distance of the last one.                      |

The Lightning Imager of Meteosat sees the flashes from space, cloud-to-cloud flashes included, every 5 minutes, with pixels of about 4.5 km: it tells a storm is near, not where a bolt struck.

### Dashboard widgets

- **Satellite view**: the image around a zone in a wide frame, with its rain, clouds and lightning. Its look can differ from the camera.
- **Storm watch**: lightning in the circle or not, the nearest lightning, the rain, the flashes and a chart of the last 3 to 24 hours.

![The two widgets: the satellite view around a zone with rain and lightning, and the storm watch with its chart (generated illustration, not a screenshot)](https://raw.githubusercontent.com/William-De71/gladys-meteosat/main/docs/assets/widgets.en.png)

### Scenes

- **Lightning nearby** fires when lightning appears in the circle after at least 30 minutes without. Variables: zone, distance of the nearest lightning, flashes, circle, time.
- **Storm over** fires after 30 minutes without lightning. Variables: zone, duration, closest lightning, circle, last lightning.
- **Take a satellite image** puts the newest image on the camera of a zone, in any look, and gives its last readings (rain, clouds, flashes, nearest lightning, storm going on).

Examples:

- Lightning nearby → turn off and unplug the computer and the television, send a message.
- Storm over → bring the awnings out again.
- Rain (satellite) above 0.5 mm/h while a window is open → send a notification.

### Transport

Cloud only: every image and reading comes from EUMETView (`view.eumetsat.int`), a public service of EUMETSAT. Only the coordinates of the zones leave your network, inside the requests. About 3 small requests every 5 minutes per zone, and an image every 10 minutes.

### Data licence

EUMETSAT data are free under the Creative Commons Attribution 4.0 licence: Contains modified EUMETSAT Meteosat data 2026. The GeoColour images also credit NASA (their night background is NASA Black Marble). The coastlines and borders come from Natural Earth (public domain). This community integration is not affiliated with EUMETSAT.

## Troubleshooting

- **"EUMETView cannot be reached"**: check the Internet connection of Gladys, then press **Test the connection**.
- **"Meteosat does not see this point well"**: the point is out of the view of the satellite (see the overview).
- **The image is a few minutes old**: normal, EUMETView publishes an image about 25 minutes after it was taken.
- **The image is black**: true colours show nothing at night; choose GeoColour or infrared.
- **Logs**: run the integration with `DEBUG=gladys-integration-sdk` and look for the lines starting with "Meteosat".
