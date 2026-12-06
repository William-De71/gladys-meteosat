# Gladys Meteosat

[English](README.md) · **Français** · [Deutsch](README.de.md) · [Español](README.es.md)

[![Licence : Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue.svg)](LICENSE)
[![Dernière version](https://img.shields.io/github/v/release/William-De71/gladys-meteosat?sort=semver)](https://github.com/William-De71/gladys-meteosat/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-meteosat/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-meteosat/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Meteosat pour Gladys Assistant](cover.jpg)

Intégration externe de [Gladys Assistant](https://gladysassistant.com) pour les satellites météo européens **Meteosat** (troisième génération, EUMETSAT) : la vue satellite en direct de votre région comme caméra, avec la pluie, les nuages et les éclairs autour de chez vous en appareils, déclencheurs de scène et widgets. Elle lit le service public EUMETView : sans compte ni clé.

Documentation utilisateur : [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

> Intégration communautaire, ni affiliée à EUMETSAT ni approuvée par elle.

## Fonctionnalités

- **Zones** déclarées par les boutons de configuration (ajouter, modifier, retirer, lister ; jusqu’à 10) : un point sur une **maison de Gladys** (il suit la maison) ou un point saisi, et la largeur de sa vue, de 100 à 2 000 km. Meteosat voit l’Europe, l’Afrique, le Moyen-Orient, l’Atlantique et l’est de l’Amérique du Sud.
- **Un appareil par zone** : la **vue satellite** en direct comme caméra (GeoColour, couleurs vraies, infrarouge ou brouillard, avec pluie, éclairs, côtes et frontières), le **taux de pluie** au point, les **nuages à 15 km**, les **éclairs** dans un cercle de 10 à 200 km et la **distance de l’éclair le plus proche**.
- **Déclencheurs de scène** : éclairs à proximité, orage terminé.
- **Action de scène** : prendre une image satellite, dans l’aspect voulu, avec les derniers relevés.
- **Widgets** : vue satellite, veille orage (avec un graphique des 3 à 24 dernières heures).
- **Léger pour le réseau** : environ 3 petites requêtes toutes les 5 minutes par zone et une image toutes les 10 minutes ; un relevé dont l’heure n’a pas changé n’est jamais publié deux fois.
- Anglais, français, allemand et espagnol partout.

## Fonctionnement

![Architecture : Gladys parle au conteneur de l’intégration, qui lit le WMS EUMETView d’EUMETSAT par Internet (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[Gladys Assistant] <-->|REST /api/integration/v1/* + WebSocket| I[conteneur gladys-meteosat]
  I -->|HTTPS, WMS 1.3.0, sans clé| E[view.eumetsat.int<br/>GetMap, GetFeatureInfo, GetCapabilities]
  I --- D[(/data<br/>relevés, orages, images caméra)]
```

Toutes les 5 minutes, pour chaque zone, l’intégration lit trois petites choses sur le WMS EUMETView : un PNG de la couche du **Lightning Imager** autour du point (la couleur de chaque pixel donne les éclairs des 5 dernières minutes, le pixel allumé le plus proche la distance), un PNG du **masque nuageux MSG** à 15 km (blanc = nuage, vert ou bleu = ciel dégagé) et le **taux de pluie** au point (GetFeatureInfo sur la couche H SAF H40B). L’heure de chaque réponse vient de son en-tête `Warning: 99 Default value used: time=…` : un relevé dont l’heure n’a pas changé est ignoré. Quand la couche de la vue a une image plus récente (ses capacités le disent, quelques kilo-octets), la caméra reçoit un JPEG de 512 × 512 composé par le serveur : la vue, la pluie, les éclairs, puis les côtes et frontières de Natural Earth. Les relevés d’éclairs déclenchent les scènes : éclairs à proximité après 30 minutes sans, orage terminé après 30 minutes sans.

```mermaid
sequenceDiagram
  participant U as Utilisateur
  participant G as Gladys
  participant I as Intégration
  participant E as EUMETView
  U->>G: « Ajouter une zone » (maison ou point, largeur)
  G->>I: action add_zone
  I->>G: appareil découvert « Maison (Meteosat) »
  U->>G: crée l’appareil
  G->>I: device-created
  I->>E: éclairs, nuages, pluie, image la plus récente
  I->>G: états + image caméra
  loop toutes les 5 minutes
    I->>E: éclairs, nuages, pluie (et l’image si plus récente)
    I->>G: états modifiés, image caméra, événements de scène
  end
```

### Transport

Cloud uniquement (badge « cloud » dans le catalogue) : l’intégration lit EUMETView par Internet. Les coordonnées de vos zones quittent votre réseau, dans les requêtes.

## Appareils et fonctionnalités

| Fonctionnalité        | Catégorie / type               | Unité | Plage |
| --------------------- | ------------------------------ | ----- | ----- |
| Vue satellite         | camera / image                 |       |       |
| Pluie (satellite)     | precipitation-sensor / decimal | mm/h  | 0-200 |
| Nuages à 15 km        | unknown / unknown              | %     | 0-100 |
| Éclairs à … km        | unknown / unknown              |       | 0-20  |
| Éclair le plus proche | distance-sensor / decimal      | km    | 0-200 |

Les éclairs sont une estimation lue sur l’échelle de couleurs de la couche (de 1 à 20 ou plus en 5 minutes) ; 0 veut dire aucun éclair dans le cercle. La distance n’est publiée que quand le cercle voit des éclairs ; elle garde la distance du dernier. Le Lightning Imager voit chaque éclair depuis l’espace, éclairs entre nuages compris, avec des pixels d’environ 4,5 km.

## Déclencheurs, actions de scène et widgets

![Les deux widgets : la vue satellite autour d’une zone avec pluie et éclairs, et la veille orage avec son graphique (illustration générée, pas une capture d’écran)](docs/assets/widgets.fr.png)

L’image de la vue satellite et les éclairs sont de vraies données Meteosat enregistrées au-dessus de l’Afrique centrale (© EUMETSAT, CC BY 4.0) ; les autres valeurs sont fictives.

- **Éclairs à proximité** (`lightning_nearby`) : des éclairs dans le cercle après au moins 30 minutes sans ; zone, distance, éclairs, cercle, heure.
- **Orage terminé** (`storm_over`) : 30 minutes sans éclair après un orage ; zone, durée, éclair le plus proche, cercle, dernier éclair.
- **Prendre une image satellite** (action de scène `take_image`) : l’image la plus récente sur la caméra d’une zone, dans l’aspect voulu ; heure de l’image, pluie, nuages, éclairs, éclair le plus proche, orage en cours.
- Widgets **Vue satellite** et **Veille orage** ; chacun porte le crédit « © EUMETSAT [année] » (et NASA pour GeoColour).

Exemples : éclairs à proximité → débrancher l’ordinateur et la télévision, envoyer un message ; orage terminé → ressortir les stores ; pluie au-dessus de 0,5 mm/h avec une fenêtre ouverte → envoyer une notification.

## Prérequis

- Gladys Assistant **5.3.0** ou plus récent (widgets et déclencheurs de scène des intégrations externes, mots-clés du catalogue). Les instances plus anciennes ne peuvent pas installer l’intégration.
- Un accès Internet vers `view.eumetsat.int`. Aucun compte.

## Installation

- **Depuis le store** de Gladys (Intégrations → Intégrations externes), en un clic, une fois indexée.
- **Depuis l’URL du dépôt** : `https://github.com/William-De71/gladys-meteosat`.
- **Mode développeur** : construisez l’image en local (`docker build -t gladys-meteosat .`) et installez-la depuis Gladys.

L’intégration demande l’**emplacement des maisons** (pour centrer une zone sur une maison).

## Configuration

| Champ                  | Description                                                                        |
| ---------------------- | ---------------------------------------------------------------------------------- |
| Image des caméras      | GeoColour (par défaut), couleurs vraies, infrarouge, brouillard et nuages bas.     |
| Dessiné sur les images | Pluie et éclairs (par défaut), pluie seulement, éclairs seulement, rien.           |
| Côtes et frontières    | Activé (par défaut) ou non.                                                        |
| Cercle des éclairs     | 10, 25, 50 (par défaut), 100 ou 200 km.                                            |
| Langue                 | Automatique (la langue du tableau de bord), anglais, français, allemand, espagnol. |

Boutons : **Ajouter une zone** (nom, maison ou point « latitude, longitude », largeur de la vue), **Modifier une zone** (champs vides inchangés ; un nouveau point fait repartir les relevés), **Retirer une zone**, **Lister les zones** (chaque zone et ses derniers relevés) et **Tester la connexion** (l’heure de la plus récente image).

## Utilisation

1. Appuyez sur **Ajouter une zone** et choisissez votre maison ; les premiers relevés arrivent dans la minute.
2. Dans l’onglet **Découverte**, créez l’appareil « … (Meteosat) ».
3. Ajoutez les widgets à un tableau de bord.
4. Construisez des scènes avec les déclencheurs ci-dessus, ou avec les fonctionnalités (pluie au-dessus d’un seuil, éclair le plus proche sous une distance).

## Développement

```bash
npm install
npm test                       # node --test, ne touche jamais le réseau
npm run lint && npm run format:check
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg depuis docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<langue>.png
node .github/scripts/release.mjs next
```

En local, le SDK lit `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` et `GLADYS_INTEGRATION_SELECTOR` ; `DEBUG=gladys-integration-sdk` affiche les journaux du SDK et vérifie chaque contenu de widget. Les tests font tourner toute l’intégration contre le faux Gladys du SDK et un faux EUMETView (`test/helpers/fake-eumetview.js`) qui répond avec de vraies réponses enregistrées sur le serveur (`test/fixtures`). Les règles du projet sont dans [CLAUDE.md](CLAUDE.md).

## Processus de release

![Pipeline de release (illustration)](docs/assets/release-pipeline.svg)

Chaque fusion sur `main` lance la CI, puis calcule la version depuis les [Conventional Commits](https://www.conventionalcommits.org/) écrits depuis le dernier tag : `feat` → mineure, `fix` / `perf` → correctif, `!` ou `BREAKING CHANGE` → majeure (une mineure sous 1.0.0) ; `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` seuls ne publient rien. La section du changelog est générée, le tag poussé, l’image multi-architecture construite, puis `main` reçoit le commit de release, la GitHub Release est créée et un dernier job vérifie l’image publique, le validateur du store et le topic.

- Le titre de la pull request devient le commit squash, puis la ligne du changelog : écrivez-le en anglais, pour l’utilisateur (`pr-title.yml` le vérifie). Ne modifiez jamais `CHANGELOG.md` à la main.
- La 1.0.0 est une décision : Actions → Release → Run workflow avec `release-as: 1.0.0`. `dry-run` montre la version et les notes sans rien publier.
- **Branche protégée** : des rulesets imposent une pull request sur `main` et verrouillent les tags `v*` ; seuls le mainteneur et les deploy keys passent. La release pousse avec la deploy key de l’environnement `release` (secret `RELEASE_DEPLOY_KEY`, `main` seulement) : un run depuis une autre branche ne l’obtient jamais. `build.yml` et `github-release.yml` ne démarrent pas sur un tag : la release les appelle, ou lancez-les à la main (Actions → Run workflow, avec `version` pour l’image) pour finir une release.
- Après la première release, rendez public le paquet `ghcr.io` (Package settings → Change visibility), sinon Gladys ne peut pas le télécharger.

## Dépannage

Voir [docs/fr.md](docs/fr.md#dépannage). Signalez un problème avec les versions de Gladys et de l’intégration, la réponse de **Lister les zones** et les journaux de l’intégration.

## Contribuer

Les issues et pull requests sont bienvenues. Lancez `npm run format:check && npm run lint && npm test` avant d’ouvrir une pull request, et gardez inchangés tous les identifiants externes et les clés stockées (voir [CLAUDE.md](CLAUDE.md)).

## Sécurité

Voir [SECURITY.md](SECURITY.md) : signalez les failles en privé. L’intégration n’a besoin d’aucun secret ; elle tourne en lecture seule, sous un utilisateur non root, dans son conteneur.

## Captures à venir

Les images ci-dessus sont des illustrations, pas des captures d’écran. Les vraies captures iront dans `docs/assets/screenshots/` (PNG, 1280 × 800) : `configuration.png`, `discovery.png`, `device.png`, `camera.png`, `scene.png`.

## Licence

[Licence Apache 2.0](LICENSE) — voir aussi [NOTICE](NOTICE). Contains modified EUMETSAT Meteosat data, lues sur EUMETView : les données d’EUMETSAT sont libres sous licence CC BY 4.0, et chaque widget porte le crédit (et NASA pour les images GeoColour, dont le fond de nuit est NASA Black Marble). Côtes et frontières : Natural Earth (domaine public). Merci à la documentation et au SDK de Gladys, et à EUMETSAT d’ouvrir ces données.
