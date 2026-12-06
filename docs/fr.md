# Meteosat

## Présentation

Cette intégration amène dans Gladys les satellites météo européens **Meteosat** (troisième génération, exploités par EUMETSAT), par le service public EUMETView : **sans compte ni clé**. Pour chaque zone que vous déclarez (une maison de Gladys ou un point saisi), vous obtenez :

- un **appareil** : la vue satellite en direct comme caméra (une nouvelle image toutes les 10 minutes, avec la pluie et les éclairs dessinés dessus), le taux de pluie au point, les nuages à 15 km, les éclairs dans un cercle autour et la distance de l’éclair le plus proche ;
- des **déclencheurs de scène** : éclairs à proximité, orage terminé ;
- une **action de scène** : prendre une image satellite ;
- deux **widgets de tableau de bord** : la vue satellite et la veille orage.

Meteosat voit l’Europe, l’Afrique, le Moyen-Orient, l’Atlantique et l’est de l’Amérique du Sud. Les zones situées ailleurs (Amériques à l’ouest du Brésil, Asie, Océanie) sont refusées.

## Prérequis

- Gladys Assistant 5.3.0 ou plus récent.
- Un accès Internet de Gladys vers `view.eumetsat.int`.
- Pour centrer une zone sur une maison : l’emplacement de la maison réglé dans **Paramètres → Maisons**.

## Configuration

Ouvrez **Intégrations → Meteosat**. Rien à saisir pour commencer : ajoutez une zone avec **Ajouter une zone**, puis ajoutez son appareil depuis l’onglet **Découverte**.

| Champ                  | Rôle                                                                                                                                                 |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Image des caméras      | GeoColour (couleurs naturelles le jour, lumières des villes la nuit), couleurs vraies, infrarouge (nuages jour et nuit) ou brouillard et nuages bas. |
| Dessiné sur les images | Pluie et éclairs, l’un des deux, ou rien.                                                                                                            |
| Côtes et frontières    | Tracées sur les images pour vous repérer : votre zone est toujours au centre de l’image.                                                             |
| Cercle des éclairs     | 10 à 200 km : les éclairs comptent, et déclenchent les scènes, à moins de cette distance du point.                                                   |
| Langue                 | Langue des noms de fonctionnalités (automatique : la langue de votre tableau de bord).                                                               |

Les boutons **Ajouter une zone**, **Modifier une zone**, **Retirer une zone** et **Lister les zones** gèrent jusqu’à 10 zones. Une zone est un point et la largeur de sa vue (100 à 2 000 km). **Tester la connexion** demande à EUMETView l’heure de sa plus récente image.

## Utilisation

### Appareils

Un appareil par zone, nommé « <zone> (Meteosat) » :

| Fonctionnalité        | Valeurs                                                                                                               |
| --------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Vue satellite         | Caméra : l’image la plus récente, toutes les 10 minutes (elle arrive environ 25 minutes après la prise de vue).       |
| Pluie (satellite)     | mm/h au point, toutes les 10 minutes (H SAF H40B : l’infrarouge de Meteosat étalonné par des satellites micro-ondes). |
| Nuages à 15 km        | Pourcentage de ciel couvert autour du point, toutes les 15 minutes (masque nuageux MSG).                              |
| Éclairs à … km        | Éclairs des 5 dernières minutes dans le cercle, de 0 à 20 (estimation lue sur l’échelle de couleurs de la couche).    |
| Éclair le plus proche | km : publié quand le cercle voit des éclairs ; il garde ensuite la distance du dernier.                               |

Le Lightning Imager de Meteosat voit les éclairs depuis l’espace, éclairs entre nuages compris, toutes les 5 minutes, avec des pixels d’environ 4,5 km : il dit qu’un orage est proche, pas où la foudre est tombée.

### Widgets du tableau de bord

- **Vue satellite** : l’image autour d’une zone dans un cadre large, avec sa pluie, ses nuages et ses éclairs. Son aspect peut différer de la caméra.
- **Veille orage** : des éclairs dans le cercle ou non, l’éclair le plus proche, la pluie, les éclairs par 5 minutes et un graphique des 3 à 24 dernières heures.

![Les deux widgets : la vue satellite autour d’une zone avec pluie et éclairs, et la veille orage avec son graphique (illustration générée, pas une capture d’écran)](https://raw.githubusercontent.com/William-De71/gladys-meteosat/main/docs/assets/widgets.fr.png)

### Scènes

- **Éclairs à proximité** se déclenche quand des éclairs apparaissent dans le cercle après au moins 30 minutes sans. Variables : zone, distance de l’éclair le plus proche, éclairs, cercle, heure.
- **Orage terminé** se déclenche après 30 minutes sans éclair. Variables : zone, durée, éclair le plus proche, cercle, dernier éclair.
- **Prendre une image satellite** met l’image la plus récente sur la caméra d’une zone, dans l’aspect voulu, et donne ses derniers relevés (pluie, nuages, éclairs, éclair le plus proche, orage en cours).

Exemples :

- Éclairs à proximité → éteindre et débrancher l’ordinateur et la télévision, envoyer un message.
- Orage terminé → ressortir les stores.
- Pluie (satellite) au-dessus de 0,5 mm/h alors qu’une fenêtre est ouverte → envoyer une notification.

### Transport

Cloud uniquement : chaque image et chaque relevé vient d’EUMETView (`view.eumetsat.int`), un service public d’EUMETSAT. Seules les coordonnées des zones quittent votre réseau, dans les requêtes. Environ 3 petites requêtes toutes les 5 minutes par zone, et une image toutes les 10 minutes.

### Licence des données

Les données d’EUMETSAT sont libres sous licence Creative Commons Attribution 4.0 : Contains modified EUMETSAT Meteosat data 2026. Les images GeoColour créditent aussi la NASA (leur fond de nuit est NASA Black Marble). Les côtes et frontières viennent de Natural Earth (domaine public). Cette intégration communautaire n’est pas affiliée à EUMETSAT.

## Dépannage

- **« EUMETView est injoignable »** : vérifiez la connexion Internet de Gladys, puis appuyez sur **Tester la connexion**.
- **« Meteosat ne voit pas bien ce point »** : le point est hors de la vue du satellite (voir la présentation).
- **L’image date de quelques minutes** : normal, EUMETView publie une image environ 25 minutes après la prise de vue.
- **L’image est noire** : les couleurs vraies ne montrent rien la nuit ; choisissez GeoColour ou l’infrarouge.
- **Journaux** : lancez l’intégration avec `DEBUG=gladys-integration-sdk` et cherchez les lignes qui commencent par « Meteosat ».
