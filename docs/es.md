# Meteosat

## Presentación

Esta integración trae a Gladys los satélites meteorológicos europeos **Meteosat** (tercera generación, operados por EUMETSAT), a través del servicio público EUMETView: **sin cuenta ni clave**. Por cada zona que declares (una casa de Gladys o un punto escrito), obtienes:

- un **dispositivo**: la vista de satélite en directo como cámara (una imagen nueva cada 10 minutos, con la lluvia y los rayos dibujados encima), la intensidad de lluvia en el punto, las nubes a 15 km, los rayos en un círculo alrededor y la distancia del rayo más cercano;
- **disparadores de escena**: rayos cerca, tormenta terminada;
- una **acción de escena**: tomar una imagen de satélite;
- dos **widgets del panel**: la vista de satélite y la vigilancia de tormentas.

Meteosat ve Europa, África, Oriente Medio, el Atlántico y el este de Sudamérica. Las zonas en otros lugares (América al oeste de Brasil, Asia, Oceanía) se rechazan.

## Requisitos

- Gladys Assistant 5.3.0 o posterior.
- Acceso a Internet de Gladys hacia `view.eumetsat.int`.
- Para centrar una zona en una casa: la ubicación de la casa definida en **Ajustes → Casas**.

## Configuración

Abre **Integraciones → Meteosat**. Nada que escribir para empezar: añade una zona con **Añadir una zona** y después su dispositivo desde la pestaña **Descubrir**.

| Campo                    | Función                                                                                                                                        |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Imagen de las cámaras    | GeoColour (colores naturales de día, luces de las ciudades de noche), color real, infrarrojo (nubes de día y de noche) o niebla y nubes bajas. |
| Dibujado en las imágenes | Lluvia y rayos, uno de los dos, o nada.                                                                                                        |
| Costas y fronteras       | Dibujadas en las imágenes para orientarte: tu zona es siempre el centro de la imagen.                                                          |
| Círculo de rayos         | De 10 a 200 km: los rayos cuentan, y disparan las escenas, a menos de esta distancia del punto.                                                |
| Idioma                   | Idioma de los nombres de funciones (automático: el idioma de tu panel).                                                                        |

Los botones **Añadir una zona**, **Editar una zona**, **Quitar una zona** y **Listar las zonas** gestionan hasta 10 zonas. Una zona es un punto y la anchura de su vista (de 100 a 2 000 km). **Probar la conexión** pide a EUMETView la hora de su imagen más reciente.

## Uso

### Dispositivos

Un dispositivo por zona, llamado «<zona> (Meteosat)»:

| Función           | Valores                                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| Vista de satélite | Cámara: la imagen más reciente, cada 10 minutos (llega unos 25 minutos después de tomarse).                        |
| Lluvia (satélite) | mm/h en el punto, cada 10 minutos (H SAF H40B: el infrarrojo de Meteosat calibrado con satélites de microondas).   |
| Nubes a 15 km     | Porcentaje de cielo nublado alrededor del punto, cada 15 minutos (máscara de nubes MSG).                           |
| Rayos a … km      | Rayos de los últimos 5 minutos en el círculo, de 0 a 20 (una estimación leída en la escala de colores de la capa). |
| Rayo más cercano  | km: se publica cuando el círculo ve rayos; después conserva la distancia del último.                               |

El Lightning Imager de Meteosat ve los rayos desde el espacio, incluidos los de nube a nube, cada 5 minutos, con píxeles de unos 4,5 km: indica que una tormenta está cerca, no dónde cayó un rayo.

### Widgets del panel

- **Vista de satélite**: la imagen alrededor de una zona en un marco ancho, con su lluvia, sus nubes y sus rayos. Su aspecto puede ser distinto del de la cámara.
- **Vigilancia de tormentas**: rayos en el círculo o no, el rayo más cercano, la lluvia, los rayos por 5 minutos y un gráfico de las últimas 3 a 24 horas.

![Los dos widgets: la vista de satélite alrededor de una zona con lluvia y rayos, y la vigilancia de tormentas con su gráfico (ilustración generada, no una captura de pantalla)](https://raw.githubusercontent.com/William-De71/gladys-meteosat/main/docs/assets/widgets.es.png)

### Escenas

- **Rayos cerca** se dispara cuando aparecen rayos en el círculo tras al menos 30 minutos sin ellos. Variables: zona, distancia del rayo más cercano, rayos, círculo, hora.
- **Tormenta terminada** se dispara tras 30 minutos sin rayos. Variables: zona, duración, rayo más cercano, círculo, último rayo.
- **Tomar una imagen de satélite** pone la imagen más reciente en la cámara de una zona, con el aspecto deseado, y da sus últimas lecturas (lluvia, nubes, rayos, rayo más cercano, tormenta en curso).

Ejemplos:

- Rayos cerca → apagar y desenchufar el ordenador y la televisión, enviar un mensaje.
- Tormenta terminada → volver a sacar los toldos.
- Lluvia (satélite) por encima de 0,5 mm/h con una ventana abierta → enviar una notificación.

### Transporte

Solo nube: cada imagen y cada lectura viene de EUMETView (`view.eumetsat.int`), un servicio público de EUMETSAT. Solo las coordenadas de las zonas salen de tu red, dentro de las peticiones. Unas 3 peticiones pequeñas cada 5 minutos por zona, y una imagen cada 10 minutos.

### Licencia de los datos

Los datos de EUMETSAT son libres bajo la licencia Creative Commons Attribution 4.0: Contains modified EUMETSAT Meteosat data 2026. Las imágenes GeoColour también citan a la NASA (su fondo nocturno es NASA Black Marble). Las costas y fronteras proceden de Natural Earth (dominio público). Esta integración comunitaria no está afiliada a EUMETSAT.

## Solución de problemas

- **«No se puede acceder a EUMETView»**: comprueba la conexión a Internet de Gladys y pulsa **Probar la conexión**.
- **«Meteosat no ve bien este punto»**: el punto está fuera de la vista del satélite (ver la presentación).
- **La imagen tiene unos minutos**: es normal, EUMETView publica una imagen unos 25 minutos después de tomarse.
- **La imagen es negra**: el color real no muestra nada de noche; elige GeoColour o infrarrojo.
- **Registros**: ejecuta la integración con `DEBUG=gladys-integration-sdk` y busca las líneas que empiezan por «Meteosat».
