# Gladys Meteosat

[English](README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Español**

[![Licencia: Apache-2.0](https://img.shields.io/badge/licencia-Apache--2.0-blue.svg)](LICENSE)
[![Última versión](https://img.shields.io/github/v/release/William-De71/gladys-meteosat?sort=semver)](https://github.com/William-De71/gladys-meteosat/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-meteosat/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-meteosat/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Meteosat para Gladys Assistant](cover.jpg)

Integración externa de [Gladys Assistant](https://gladysassistant.com) para los satélites meteorológicos europeos **Meteosat** (tercera generación, EUMETSAT): la vista de satélite en directo de tu región como cámara, con la lluvia, las nubes y los rayos alrededor de tu casa como dispositivos, disparadores de escena y widgets. Lee el servicio público EUMETView: sin cuenta ni clave.

Documentación de usuario: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

> Integración comunitaria, no afiliada a EUMETSAT ni respaldada por ella.

## Funciones

- **Zonas** declaradas con los botones de configuración (añadir, editar, quitar, listar; hasta 10): un punto en una **casa de Gladys** (sigue a la casa) o un punto escrito, y la anchura de su vista, de 100 a 2 000 km. Meteosat ve Europa, África, Oriente Medio, el Atlántico y el este de Sudamérica.
- **Un dispositivo por zona**: la **vista de satélite** en directo como cámara (GeoColour, color real, infrarrojo o niebla, con lluvia, rayos, costas y fronteras), la **intensidad de lluvia** en el punto, las **nubes a 15 km**, los **rayos** en un círculo de 10 a 200 km y la **distancia del rayo más cercano**.
- **Disparadores de escena**: rayos cerca, tormenta terminada.
- **Acción de escena**: tomar una imagen de satélite, con el aspecto deseado, con las últimas lecturas.
- **Widgets**: vista de satélite, vigilancia de tormentas (con un gráfico de las últimas 3 a 24 horas).
- **Ligera para la red**: unas 3 peticiones pequeñas cada 5 minutos por zona y una imagen cada 10 minutos; una lectura cuya hora no cambió nunca se publica dos veces.
- Inglés, francés, alemán y español en todas partes.

## Funcionamiento

![Arquitectura: Gladys habla con el contenedor de la integración, que lee el WMS EUMETView de EUMETSAT por Internet (ilustración)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[Gladys Assistant] <-->|REST /api/integration/v1/* + WebSocket| I[contenedor gladys-meteosat]
  I -->|HTTPS, WMS 1.3.0, sin clave| E[view.eumetsat.int<br/>GetMap, GetFeatureInfo, GetCapabilities]
  I --- D[(/data<br/>lecturas, tormentas, imágenes de cámara)]
```

Cada 5 minutos, para cada zona, la integración lee tres cosas pequeñas del WMS EUMETView: un PNG de la capa del **Lightning Imager** alrededor del punto (el color de cada píxel da los rayos de los últimos 5 minutos, el píxel encendido más cercano la distancia), un PNG de la **máscara de nubes MSG** a 15 km (blanco = nube, verde o azul = cielo despejado) y la **intensidad de lluvia** en el punto (GetFeatureInfo en la capa H SAF H40B). La hora de cada respuesta viene de su cabecera `Warning: 99 Default value used: time=…`: una lectura cuya hora no cambió se ignora. Cuando la capa de la vista tiene una imagen más reciente (sus capacidades lo indican, unos kilobytes), la cámara recibe un JPEG de 512 × 512 compuesto por el servidor: la vista, la lluvia, los rayos y después las costas y fronteras de Natural Earth. Las lecturas de rayos disparan las escenas: rayos cerca tras 30 minutos sin ellos, tormenta terminada tras 30 minutos sin ellos.

```mermaid
sequenceDiagram
  participant U as Usuario
  participant G as Gladys
  participant I as Integración
  participant E as EUMETView
  U->>G: «Añadir una zona» (casa o punto, anchura)
  G->>I: acción add_zone
  I->>G: dispositivo descubierto «Casa (Meteosat)»
  U->>G: crea el dispositivo
  G->>I: device-created
  I->>E: rayos, nubes, lluvia, imagen más reciente
  I->>G: estados + imagen de cámara
  loop cada 5 minutos
    I->>E: rayos, nubes, lluvia (y la imagen si es más reciente)
    I->>G: estados cambiados, imagen de cámara, eventos de escena
  end
```

### Transporte

Solo nube (insignia «cloud» en el catálogo): la integración lee EUMETView por Internet. Las coordenadas de tus zonas salen de tu red, dentro de las peticiones.

## Dispositivos y funciones

| Función           | Categoría / tipo               | Unidad | Rango |
| ----------------- | ------------------------------ | ------ | ----- |
| Vista de satélite | camera / image                 |        |       |
| Lluvia (satélite) | precipitation-sensor / decimal | mm/h   | 0-200 |
| Nubes a 15 km     | unknown / unknown              | %      | 0-100 |
| Rayos a … km      | unknown / unknown              |        | 0-20  |
| Rayo más cercano  | distance-sensor / decimal      | km     | 0-200 |

Los rayos son una estimación leída en la escala de colores de la capa (de 1 a 20 o más en 5 minutos); 0 significa ningún rayo en el círculo. La distancia solo se publica cuando el círculo ve rayos; conserva la distancia del último. El Lightning Imager ve cada rayo desde el espacio, incluidos los de nube a nube, con píxeles de unos 4,5 km.

## Disparadores, acciones de escena y widgets

![Los dos widgets: la vista de satélite alrededor de una zona con lluvia y rayos, y la vigilancia de tormentas con su gráfico (ilustración generada, no una captura de pantalla)](docs/assets/widgets.es.png)

La imagen de la vista de satélite y los rayos son datos reales de Meteosat registrados sobre África central (© EUMETSAT, CC BY 4.0); los demás valores son ficticios.

- **Rayos cerca** (`lightning_nearby`): rayos en el círculo tras al menos 30 minutos sin ellos; zona, distancia, rayos, círculo, hora.
- **Tormenta terminada** (`storm_over`): 30 minutos sin rayos tras una tormenta; zona, duración, rayo más cercano, círculo, último rayo.
- **Tomar una imagen de satélite** (acción de escena `take_image`): la imagen más reciente en la cámara de una zona, con el aspecto deseado; hora de la imagen, lluvia, nubes, rayos, rayo más cercano, tormenta en curso.
- Widgets **Vista de satélite** y **Vigilancia de tormentas**; cada uno lleva el crédito «© EUMETSAT [año]» (y NASA para GeoColour).

Ejemplos: rayos cerca → desenchufar el ordenador y la televisión, enviar un mensaje; tormenta terminada → volver a sacar los toldos; lluvia por encima de 0,5 mm/h con una ventana abierta → enviar una notificación.

## Requisitos

- Gladys Assistant **5.3.0** o posterior (widgets y disparadores de escena de las integraciones externas, palabras clave del catálogo). Las instancias más antiguas no pueden instalar la integración.
- Acceso a Internet hacia `view.eumetsat.int`. Ninguna cuenta.

## Instalación

- **Desde la tienda** de Gladys (Integraciones → Integraciones externas), con un clic, una vez indexada.
- **Desde la URL del repositorio**: `https://github.com/William-De71/gladys-meteosat`.
- **Modo desarrollador**: construye la imagen en local (`docker build -t gladys-meteosat .`) e instálala desde Gladys.

La integración pide la **ubicación de las casas** (para centrar una zona en una casa).

## Configuración

| Campo                    | Descripción                                                            |
| ------------------------ | ---------------------------------------------------------------------- |
| Imagen de las cámaras    | GeoColour (por defecto), color real, infrarrojo, niebla y nubes bajas. |
| Dibujado en las imágenes | Lluvia y rayos (por defecto), solo lluvia, solo rayos, nada.           |
| Costas y fronteras       | Activado (por defecto) o no.                                           |
| Círculo de rayos         | 10, 25, 50 (por defecto), 100 o 200 km.                                |
| Idioma                   | Automático (el idioma del panel), inglés, francés, alemán, español.    |

Botones: **Añadir una zona** (nombre, casa o punto «latitud, longitud», anchura de la vista), **Editar una zona** (los campos vacíos no cambian; un punto nuevo reinicia las lecturas), **Quitar una zona**, **Listar las zonas** (cada zona y sus últimas lecturas) y **Probar la conexión** (la hora de la imagen más reciente).

## Uso

1. Pulsa **Añadir una zona** y elige tu casa; las primeras lecturas llegan en un minuto.
2. En la pestaña **Descubrir**, crea el dispositivo «… (Meteosat)».
3. Añade los widgets a un panel.
4. Construye escenas con los disparadores de arriba, o con las funciones (lluvia por encima de un umbral, rayo más cercano por debajo de una distancia).

## Desarrollo

```bash
npm install
npm test                       # node --test, nunca toca la red
npm run lint && npm run format:check
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg desde docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<idioma>.png
node .github/scripts/release.mjs next
```

En local, el SDK lee `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` y `GLADYS_INTEGRATION_SELECTOR`; `DEBUG=gladys-integration-sdk` muestra los registros del SDK y comprueba cada contenido de widget. Las pruebas ejecutan toda la integración contra el Gladys falso del SDK y un EUMETView falso (`test/helpers/fake-eumetview.js`) que responde con respuestas reales grabadas del servidor (`test/fixtures`). Las reglas del proyecto están en [CLAUDE.md](CLAUDE.md).

## Proceso de publicación

![Pipeline de publicación (ilustración)](docs/assets/release-pipeline.svg)

Cada fusión en `main` lanza la CI y luego calcula la versión a partir de los [Conventional Commits](https://www.conventionalcommits.org/) desde la última etiqueta: `feat` → menor, `fix` / `perf` → parche, `!` o `BREAKING CHANGE` → mayor (una menor por debajo de 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` solos no publican nada. Se genera la sección del changelog, se sube la etiqueta, se construye la imagen multiarquitectura, luego `main` recibe el commit de publicación, se crea la GitHub Release y un último job comprueba la imagen pública, el validador de la tienda y el topic.

- El título de la pull request se convierte en el commit squash y luego en la línea del changelog: escríbelo en inglés, para el usuario (`pr-title.yml` lo comprueba). Nunca edites `CHANGELOG.md` a mano.
- La 1.0.0 es una decisión: Actions → Release → Run workflow con `release-as: 1.0.0`. `dry-run` muestra la versión y las notas sin publicar nada.
- **Rama protegida**: los rulesets exigen una pull request en `main` y bloquean las etiquetas `v*`; solo pasan el mantenedor y las deploy keys. La publicación sube con la deploy key del entorno `release` (secreto `RELEASE_DEPLOY_KEY`, solo `main`): una ejecución desde otra rama nunca la obtiene. `build.yml` y `github-release.yml` no arrancan con una etiqueta: la publicación los llama, o lánzalos a mano (Actions → Run workflow, con `version` para la imagen) para terminar una publicación.
- Tras la primera publicación, haz público el paquete de `ghcr.io` (Package settings → Change visibility), o Gladys no podrá descargarlo.

## Solución de problemas

Ver [docs/es.md](docs/es.md#solución-de-problemas). Informa de los problemas con las versiones de Gladys y de la integración, la respuesta de **Listar las zonas** y los registros de la integración.

## Contribuir

Las issues y pull requests son bienvenidas. Ejecuta `npm run format:check && npm run lint && npm test` antes de abrir una pull request, y mantén sin cambios todos los identificadores externos y las claves guardadas (ver [CLAUDE.md](CLAUDE.md)).

## Seguridad

Ver [SECURITY.md](SECURITY.md): informa de las vulnerabilidades en privado. La integración no necesita ningún secreto; se ejecuta en solo lectura, con un usuario sin privilegios de root, en su contenedor.

## Capturas por venir

Las imágenes de arriba son ilustraciones, no capturas de pantalla. Las capturas reales irán en `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png`, `discovery.png`, `device.png`, `camera.png`, `scene.png`.

## Licencia

[Licencia Apache 2.0](LICENSE) — ver también [NOTICE](NOTICE). Contains modified EUMETSAT Meteosat data, leídos en EUMETView: los datos de EUMETSAT son libres bajo la licencia CC BY 4.0, y cada widget lleva el crédito (y NASA para las imágenes GeoColour, cuyo fondo nocturno es NASA Black Marble). Costas y fronteras: Natural Earth (dominio público). Gracias a la documentación y al SDK de Gladys, y a EUMETSAT por abrir estos datos.
