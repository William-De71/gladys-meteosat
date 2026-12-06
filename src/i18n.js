// -----------------------------------------------------------------------------
// Texts of the integration, in English, French, German and Spanish (English
// fallback).
//
// The manifest carries its own labels; these are the texts the code writes at
// runtime: feature names, widget contents, messages of the Configuration
// screen. Vocabulary of the Gladys interface: appareil / Gerät / dispositivo,
// scène / Szene / escena, Découverte / Entdecken / Descubrir.
// -----------------------------------------------------------------------------

const LANGUAGES = ['en', 'fr', 'de', 'es'];

const TEXTS = {
  // device and features
  deviceName: {
    en: '{name} (Meteosat)',
    fr: '{name} (Meteosat)',
    de: '{name} (Meteosat)',
    es: '{name} (Meteosat)',
  },
  featureImage: {
    en: 'Satellite view',
    fr: 'Vue satellite',
    de: 'Satellitenbild',
    es: 'Vista de satélite',
  },
  featureRain: {
    en: 'Rain (satellite)',
    fr: 'Pluie (satellite)',
    de: 'Regen (Satellit)',
    es: 'Lluvia (satélite)',
  },
  featureCloud: {
    en: 'Clouds within 15 km',
    fr: 'Nuages à 15 km',
    de: 'Wolken im 15-km-Umkreis',
    es: 'Nubes a 15 km',
  },
  featureFlashes: {
    en: 'Lightning within {radius} km (flashes/5 min)',
    fr: 'Éclairs à {radius} km (par 5 min)',
    de: 'Blitze im {radius}-km-Umkreis (pro 5 min)',
    es: 'Rayos a {radius} km (por 5 min)',
  },
  featureDistance: {
    en: 'Nearest lightning',
    fr: 'Éclair le plus proche',
    de: 'Nächster Blitz',
    es: 'Rayo más cercano',
  },

  // views
  view_geocolour: {
    en: 'GeoColour',
    fr: 'GeoColour',
    de: 'GeoColour',
    es: 'GeoColour',
  },
  view_truecolour: {
    en: 'true colours',
    fr: 'couleurs vraies',
    de: 'Echtfarben',
    es: 'color real',
  },
  view_infrared: {
    en: 'infrared',
    fr: 'infrarouge',
    de: 'Infrarot',
    es: 'infrarrojo',
  },
  view_fog: {
    en: 'fog and low clouds',
    fr: 'brouillard et nuages bas',
    de: 'Nebel und tiefe Wolken',
    es: 'niebla y nubes bajas',
  },

  // widgets
  // The attribution of the EUMETSAT data policy, short enough for the header
  // of a card (the docs and the README carry the full credit); GeoColour
  // also credits NASA (its night background is NASA Black Marble).
  credit: {
    en: '© EUMETSAT {year}',
    fr: '© EUMETSAT {year}',
    de: '© EUMETSAT {year}',
    es: '© EUMETSAT {year}',
  },
  creditNasa: {
    en: '© EUMETSAT {year}, NASA',
    fr: '© EUMETSAT {year}, NASA',
    de: '© EUMETSAT {year}, NASA',
    es: '© EUMETSAT {year}, NASA',
  },
  imageTime: {
    en: 'Meteosat, {time}',
    fr: 'Meteosat, {time}',
    de: 'Meteosat, {time}',
    es: 'Meteosat, {time}',
  },
  imageAlt: {
    en: 'Meteosat view around {name} at {time} ({view})',
    fr: 'Vue Meteosat autour de {name} à {time} ({view})',
    de: 'Meteosat-Bild rund um {name} um {time} ({view})',
    es: 'Vista de Meteosat alrededor de {name} a las {time} ({view})',
  },
  emptyNoZone: {
    en: 'No zone yet: add one in the configuration of the integration (“Add a zone”).',
    fr: 'Aucune zone pour l’instant : ajoutez-en une dans la configuration de l’intégration (« Ajouter une zone »).',
    de: 'Noch keine Zone: Füge in der Konfiguration der Integration eine hinzu („Zone hinzufügen“).',
    es: 'Todavía no hay zonas: añade una en la configuración de la integración («Añadir una zona»).',
  },
  emptyNoDevice: {
    en: 'This zone no longer exists: choose another one in the settings of the widget.',
    fr: 'Cette zone n’existe plus : choisissez-en une autre dans les réglages du widget.',
    de: 'Diese Zone gibt es nicht mehr: Wähle in den Einstellungen des Widgets eine andere.',
    es: 'Esta zona ya no existe: elige otra en los ajustes del widget.',
  },
  emptyWaiting: {
    en: 'Waiting for the first Meteosat image of {name}…',
    fr: 'En attente de la première image Meteosat de {name}…',
    de: 'Warte auf das erste Meteosat-Bild von {name} …',
    es: 'Esperando la primera imagen de Meteosat de {name}…',
  },
  tileRain: { en: 'Rain', fr: 'Pluie', de: 'Regen', es: 'Lluvia' },
  tileCloud: { en: 'Clouds', fr: 'Nuages', de: 'Wolken', es: 'Nubes' },
  tileLightning: { en: 'Lightning', fr: 'Éclairs', de: 'Blitze', es: 'Rayos' },
  tileFlashes: { en: 'Flashes/5 min', fr: 'Éclairs/5 min', de: 'Blitze/5 min', es: 'Rayos/5 min' },
  noneWithin: { en: 'None', fr: 'Aucun', de: 'Keine', es: 'Ninguno' },
  stormActive: {
    en: 'Storm, lightning at {km} km',
    fr: 'Orage, éclairs à {km} km',
    de: 'Gewitter, Blitze in {km} km',
    es: 'Tormenta, rayos a {km} km',
  },
  stormNone: {
    en: 'No lightning within {radius} km',
    fr: 'Pas d’éclair à moins de {radius} km',
    de: 'Kein Blitz im {radius}-km-Umkreis',
    es: 'Ningún rayo a menos de {radius} km',
  },
  lastStrike: {
    en: 'Last lightning {time}',
    fr: 'Dernier éclair {time}',
    de: 'Letzter Blitz {time}',
    es: 'Último rayo {time}',
  },
  seriesRain: { en: 'Rain (mm/h)', fr: 'Pluie (mm/h)', de: 'Regen (mm/h)', es: 'Lluvia (mm/h)' },
  seriesFlashes: {
    en: 'Flashes / 5 min',
    fr: 'Éclairs / 5 min',
    de: 'Blitze / 5 min',
    es: 'Rayos / 5 min',
  },
  chartTitle: {
    en: 'Last {hours} hours',
    fr: '{hours} dernières heures',
    de: 'Letzte {hours} Stunden',
    es: 'Últimas {hours} horas',
  },

  // connection status
  statusNetwork: {
    en: 'EUMETView (view.eumetsat.int) cannot be reached: check the Internet connection of Gladys.',
    fr: 'EUMETView (view.eumetsat.int) est injoignable : vérifiez la connexion Internet de Gladys.',
    de: 'EUMETView (view.eumetsat.int) ist nicht erreichbar: Prüfe die Internetverbindung von Gladys.',
    es: 'No se puede acceder a EUMETView (view.eumetsat.int): comprueba la conexión a Internet de Gladys.',
  },
  statusRate: {
    en: 'EUMETView asks to slow down: the integration waits before the next reading.',
    fr: 'EUMETView demande de ralentir : l’intégration attend avant la prochaine lecture.',
    de: 'EUMETView bittet, langsamer zu werden: Die Integration wartet vor dem nächsten Abruf.',
    es: 'EUMETView pide ir más despacio: la integración espera antes de la siguiente lectura.',
  },
  statusServer: {
    en: 'EUMETView answers with an error: the next reading tries again in 5 minutes.',
    fr: 'EUMETView répond par une erreur : la prochaine lecture réessaie dans 5 minutes.',
    de: 'EUMETView antwortet mit einem Fehler: Der nächste Abruf versucht es in 5 Minuten erneut.',
    es: 'EUMETView responde con un error: la siguiente lectura lo reintenta en 5 minutos.',
  },
  statusRequest: {
    en: 'EUMETView refused a request: {message}',
    fr: 'EUMETView a refusé une requête : {message}',
    de: 'EUMETView hat eine Anfrage abgelehnt: {message}',
    es: 'EUMETView rechazó una petición: {message}',
  },

  // configuration buttons
  zoneAdded: {
    en: 'Zone #{number} “{name}” added: a {size} view around {point}. Its device is in the Discover tab; the first image comes within a minute.',
    fr: 'Zone n° {number} « {name} » ajoutée : une vue de {size} autour de {point}. Son appareil est dans l’onglet Découverte ; la première image arrive dans la minute.',
    de: 'Zone Nr. {number} „{name}“ hinzugefügt: ein Ausschnitt von {size} um {point}. Ihr Gerät ist im Tab Entdecken; das erste Bild kommt innerhalb einer Minute.',
    es: 'Zona n.º {number} «{name}» añadida: una vista de {size} alrededor de {point}. Su dispositivo está en la pestaña Descubrir; la primera imagen llega en un minuto.',
  },
  zoneEdited: {
    en: 'Zone “{name}” changed: a {size} view around {point}.',
    fr: 'Zone « {name} » modifiée : une vue de {size} autour de {point}.',
    de: 'Zone „{name}“ geändert: ein Ausschnitt von {size} um {point}.',
    es: 'Zona «{name}» modificada: una vista de {size} alrededor de {point}.',
  },
  zoneMoved: {
    en: 'Its point moved: its readings start again.',
    fr: 'Son point a bougé : ses relevés repartent de zéro.',
    de: 'Ihr Punkt wurde verschoben: Ihre Messwerte beginnen neu.',
    es: 'Su punto se ha movido: sus lecturas empiezan de nuevo.',
  },
  zoneRemoved: {
    en: 'Zone “{name}” removed. Its device stays in Gladys until you delete it.',
    fr: 'Zone « {name} » retirée. Son appareil reste dans Gladys jusqu’à ce que vous le supprimiez.',
    de: 'Zone „{name}“ entfernt. Ihr Gerät bleibt in Gladys, bis du es löschst.',
    es: 'Zona «{name}» quitada. Su dispositivo sigue en Gladys hasta que lo borres.',
  },
  listEmpty: {
    en: 'No zone yet: add one with “Add a zone”.',
    fr: 'Aucune zone pour l’instant : ajoutez-en une avec « Ajouter une zone ».',
    de: 'Noch keine Zone: Füge eine mit „Zone hinzufügen“ hinzu.',
    es: 'Todavía no hay zonas: añade una con «Añadir una zona».',
  },
  listRow: {
    en: '#{number} {name}: {size} around {point}{house}. {state}',
    fr: 'N° {number} {name} : {size} autour de {point}{house}. {state}',
    de: 'Nr. {number} {name}: {size} um {point}{house}. {state}',
    es: 'N.º {number} {name}: {size} alrededor de {point}{house}. {state}',
  },
  listHouse: {
    en: ' (follows the house)',
    fr: ' (suit la maison)',
    de: ' (folgt dem Haus)',
    es: ' (sigue la casa)',
  },
  listState: {
    en: 'Image of {time} UTC, rain {rain} mm/h, clouds {cloud} %, lightning {lightning}.',
    fr: 'Image de {time} UTC, pluie {rain} mm/h, nuages {cloud} %, éclairs {lightning}.',
    de: 'Bild von {time} UTC, Regen {rain} mm/h, Wolken {cloud} %, Blitze {lightning}.',
    es: 'Imagen de las {time} UTC, lluvia {rain} mm/h, nubes {cloud} %, rayos {lightning}.',
  },
  listNoState: {
    en: 'Not read yet.',
    fr: 'Pas encore lue.',
    de: 'Noch nicht gelesen.',
    es: 'Aún no leída.',
  },
  listNoLightning: { en: 'none', fr: 'aucun', de: 'keine', es: 'ninguno' },
  listLightningAt: { en: 'at {km} km', fr: 'à {km} km', de: 'in {km} km', es: 'a {km} km' },
  testOk: {
    en: 'Connection OK: the newest Meteosat image is from {time} UTC. {zones} zone(s) read again now.',
    fr: 'Connexion OK : la plus récente image Meteosat date de {time} UTC. {zones} zone(s) relue(s) maintenant.',
    de: 'Verbindung OK: Das neueste Meteosat-Bild ist von {time} UTC. {zones} Zone(n) werden jetzt neu gelesen.',
    es: 'Conexión OK: la imagen de Meteosat más reciente es de las {time} UTC. {zones} zona(s) se vuelven a leer ahora.',
  },

  // form errors
  errorName: {
    en: 'Give the zone a name of 1 to {max} characters.',
    fr: 'Donnez à la zone un nom de 1 à {max} caractères.',
    de: 'Gib der Zone einen Namen mit 1 bis {max} Zeichen.',
    es: 'Da a la zona un nombre de 1 a {max} caracteres.',
  },
  errorPoint: {
    en: 'Type the point as “latitude, longitude” in decimal degrees (e.g. 48.8566, 2.3522).',
    fr: 'Tapez le point sous la forme « latitude, longitude » en degrés décimaux (ex. 48.8566, 2.3522).',
    de: 'Gib den Punkt als „Breite, Länge“ in Dezimalgrad ein (z. B. 48.8566, 2.3522).',
    es: 'Escribe el punto como «latitud, longitud» en grados decimales (p. ej. 48.8566, 2.3522).',
  },
  errorCoverage: {
    en: 'Meteosat does not see this point well: it covers Europe, Africa, the Middle East, the Atlantic and the east of South America.',
    fr: 'Meteosat ne voit pas bien ce point : il couvre l’Europe, l’Afrique, le Moyen-Orient, l’Atlantique et l’est de l’Amérique du Sud.',
    de: 'Meteosat sieht diesen Punkt nicht gut: Er deckt Europa, Afrika, den Nahen Osten, den Atlantik und den Osten Südamerikas ab.',
    es: 'Meteosat no ve bien este punto: cubre Europa, África, Oriente Medio, el Atlántico y el este de Sudamérica.',
  },
  errorHouse: {
    en: 'This house has no location in Gladys: set it in Settings → Houses, or type a point.',
    fr: 'Cette maison n’a pas d’emplacement dans Gladys : réglez-le dans Paramètres → Maisons, ou tapez un point.',
    de: 'Dieses Haus hat keinen Standort in Gladys: Lege ihn unter Einstellungen → Häuser fest oder gib einen Punkt ein.',
    es: 'Esta casa no tiene ubicación en Gladys: defínela en Ajustes → Casas, o escribe un punto.',
  },
  errorNoPlace: {
    en: 'Choose a house or type a point.',
    fr: 'Choisissez une maison ou tapez un point.',
    de: 'Wähle ein Haus oder gib einen Punkt ein.',
    es: 'Elige una casa o escribe un punto.',
  },
  errorSize: {
    en: 'Choose one of the sizes of the list.',
    fr: 'Choisissez une des tailles de la liste.',
    de: 'Wähle eine der Größen der Liste.',
    es: 'Elige uno de los tamaños de la lista.',
  },
  errorFull: {
    en: '{max} zones at most: remove one first.',
    fr: '{max} zones au maximum : retirez-en une d’abord.',
    de: 'Höchstens {max} Zonen: Entferne zuerst eine.',
    es: '{max} zonas como máximo: quita una primero.',
  },
  errorTarget: {
    en: 'Type the number of the zone (see “List the zones”) or its name.',
    fr: 'Tapez le numéro de la zone (voir « Lister les zones ») ou son nom.',
    de: 'Gib die Nummer der Zone (siehe „Zonen auflisten“) oder ihren Namen ein.',
    es: 'Escribe el número de la zona (ver «Listar las zonas») o su nombre.',
  },
  errorAmbiguous: {
    en: 'Several zones are called “{query}” ({numbers}): type the number.',
    fr: 'Plusieurs zones s’appellent « {query} » ({numbers}) : tapez le numéro.',
    de: 'Mehrere Zonen heißen „{query}“ ({numbers}): Gib die Nummer ein.',
    es: 'Varias zonas se llaman «{query}» ({numbers}): escribe el número.',
  },
  errorNotFound: {
    en: 'No zone “{query}”: see “List the zones”.',
    fr: 'Aucune zone « {query} » : voir « Lister les zones ».',
    de: 'Keine Zone „{query}“: siehe „Zonen auflisten“.',
    es: 'Ninguna zona «{query}»: ver «Listar las zonas».',
  },
  errorZoneDevice: {
    en: 'Choose a zone device of the integration.',
    fr: 'Choisissez un appareil zone de l’intégration.',
    de: 'Wähle ein Zonen-Gerät der Integration.',
    es: 'Elige un dispositivo de zona de la integración.',
  },
};

/**
 * @description Whether a value is one of the languages of the integration.
 * @param {unknown} value - The value.
 * @returns {boolean} True for en, fr, de, es.
 */
function isLanguage(value) {
  return LANGUAGES.includes(value);
}

/**
 * @description A text in a language (English fallback), with its
 * substitutions.
 * @param {string} key - The TEXTS key.
 * @param {string} language - The language.
 * @param {object} [values] - The substitutions.
 * @returns {string} The text.
 * @example
 * t('tileRain', 'fr'); // -> 'Pluie'
 */
function t(key, language, values = {}) {
  const entry = TEXTS[key];
  if (!entry) {
    return key;
  }
  const template = entry[language] ?? entry.en;
  return template.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''));
}

/**
 * @description The text in every language, for a multi-language message.
 * @param {string|Function} key - The TEXTS key, or `(language) => string`.
 * @param {object} [values] - The substitutions.
 * @returns {{ en: string, fr: string, de: string, es: string }} The message.
 */
function all(key, values = {}) {
  return Object.fromEntries(
    LANGUAGES.map((language) => [
      language,
      typeof key === 'function' ? key(language) : t(key, language, values),
    ]),
  );
}

const locale = (language) => (isLanguage(language) ? language : 'en');

/**
 * @description A time of day in a language and timezone: "21:40", "9:40 PM".
 * @param {string} iso - An ISO time.
 * @param {string} language - The language.
 * @param {string} [timezone] - IANA timezone (UTC when absent or unknown).
 * @returns {string} The text.
 */
function formatTime(iso, language, timezone) {
  const date = new Date(iso);
  const options = { hour: 'numeric', minute: '2-digit' };
  try {
    return new Intl.DateTimeFormat(locale(language), {
      ...options,
      timeZone: timezone || 'UTC',
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat(locale(language), { ...options, timeZone: 'UTC' }).format(date);
  }
}

/**
 * @description A number written in a language ("2,5", "2.5").
 * @param {number} value - The number.
 * @param {string} language - The language.
 * @param {number} [digits] - Decimals at most.
 * @returns {string} The text.
 */
const formatNumber = (value, language, digits = 1) =>
  new Intl.NumberFormat(locale(language), { maximumFractionDigits: digits }).format(value);

/**
 * @description A view width, "500 km × 500 km".
 * @param {number} km - The width.
 * @param {string} language - The language.
 * @returns {string} The text.
 */
const formatSize = (km, language) => {
  const value = new Intl.NumberFormat(locale(language)).format(km);
  return `${value} km × ${value} km`;
};

export { LANGUAGES, TEXTS, isLanguage, t, all, formatTime, formatNumber, formatSize };
