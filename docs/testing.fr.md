# Tests

[English](testing.md)

## Validation de la version 0.2.0

[GitHub Actions sur 1bb7da0](https://github.com/jingle-jew/mha-theme-park/actions/runs/50506376512) a réussi sur Core 2026.11.3 et 2026.12.2 avec Chromium, Firefox et WebKit. Le test de l’en-tête détaché mesure les quatre éléments dans la même image avec les animations réduites. L’échec initial de la CI ne s’est pas reproduit en laboratoire. Un décalage volontaire de 4 px a bien fait échouer le test. Safari et les appareils physiques avec Companion restent à vérifier.

## Validation bêta 15 — 11 décembre 2026

Les fixtures E2E utilisent les préférences locales v2 du navigateur et les surfaces définies par le registre. Les commandes WebSocket historiques d’écriture servent uniquement à vérifier leur rejet.

La matrice complète ci-dessous décrit le checkpoint `4b9bf68`. Les ajouts ultérieurs de cartes mobiles des paramètres et de fonds sur les pages natives ont passé neuf scénarios ciblés sur Core 2026.12.2 (frontend 20261125.5), ainsi que 117 tests unitaires et dix tests Python. Il s’agit d’une validation ciblée du candidat actualisé, pas d’une reprise complète de cette matrice.

| Core | Chromium | Firefox | WebKit | Couverture |
| --- | ---: | ---: | ---: | --- |
| 2026.12.0 | 155 réussis | 154 réussis, 1 ignoré | 154 réussis, 1 ignoré | Suite complète après reprises corrigées |
| 2026.11.3 | 12 réussis | 12 réussis | 12 réussis | Parcours essentiels après reprises corrigées |

Les 499 combinaisons navigateur/Core distinctes réussies comprennent des scénarios sur un vrai HA et des fixtures DOM isolées. Le scénario tactile est réservé à Chromium. Les types TypeScript, 115 tests Vitest, 9 tests Python par Core, la persistance après redémarrage de chaque Core, Hassfest, npm audit et la reproductibilité des archives passent. Le groupe final de régressions corrigées passe 18/18 ; les échecs initiaux et les reprises sont consignés dans le [rapport détaillé en anglais](development/public-beta-validation.md), avec les versions exactes et les empreintes des archives.

La suite complète n’a pas été rejouée après chaque correction de test. L’ancien Core a reçu une couverture essentielle, pas une matrice complète. Safari réel et les appareils physiques Companion restent non testés. Les sections suivantes sont des relevés historiques de développement, pas la matrice bêta 15.

## Refonte modulaire : graphiques et jauges

Correction More-info : l'adaptateur spécifique ne s'active que sous `ha-more-info-dialog > … > statistics-chart`. Il reconnaît la bande min/moyenne/max, agrège le minimum ou maximum réel (pas la différence empilée), ou les moyennes selon la méthode choisie. La moyenne de moyennes n'est pas pondérée par la durée ; dernière valeur et somme portent ici sur les moyennes disponibles. Le chemin générique de l'Historique et des cartes Lovelace est inchangé. Le scénario dédié teste le dialogue natif et 288 valeurs de démonstration injectées temporairement dans son composant, donnant six barres sur 24 h avec un intervalle de 4 h, dans les deux orientations.

Agrégation des barres : 31 tests TypeScript passent, dont un scénario de 288 points sur 24 h ramenés à 24 barres horaires pour 480 px utiles. Sur le laboratoire Core 2026.12.0 port 18136, le scénario Chromium des huit variantes passe. Une sonde ECharts sur un composant natif alimenté temporairement par 288 valeurs de démonstration vérifie 12 barres automatiques à 350 px, 96 barres manuelles à 15 min avec maximum, 24 barres horizontales à 60 min, et 288 points conservés en Plein. Le test ne modifie pas Recorder. La compatibilité de cette amélioration n’a pas encore été rejouée sous Firefox/WebKit.

Le registre propose exactement quatre styles de graphiques (Natif, Plein, Barres verticales, Barres horizontales) et quatre styles de jauges (Natif, Graduée, Slider vertical, Slider horizontal). Les miniatures sont des démonstrations et non des données d'entités.

Les adaptateurs agissent sur les composants natifs `ha-chart-base` et `ha-gauge` par instance, sans remplacer les cartes Lovelace ni modifier les entités. Les graphiques conservent leurs séries numériques et les jauges leurs valeurs, unités et bornes. La suspension et le retrait des surcharges restaurent les méthodes et styles natifs. Les chronologies d'états catégoriels restent natives. La transposition horizontale des séries simples neutralise temporairement le zoom horizontal HA ; les sélections de plage, formats complexes ou formateurs non reconnus conservent le rendu natif.

Le scénario permanent `visual-modules.spec.ts` passe sur Core 2026.12.0 avec Chromium, Firefox et WebKit (ce dernier dans le conteneur Playwright officiel). Il contrôle les huit styles, la mise à jour de température de 21 à 31 °C, la suspension et la restauration. Le formatage More-info et Historique a été sondé, sans encore couvrir toutes les surfaces et interactions. Les 29 tests TypeScript, 9 tests Python et le build passent. Huit scénarios Chromium de régression ciblés passent après correction du fixture de bordure et des attentes mobiles obsolètes ; le scénario mobile dédié passe également. Les anciennes validations ci-dessous ne constituent pas une certification de cette refonte.

Le banc utilise les images officielles Home Assistant Core. Il crée ses propres dossiers `.lab/config-PORT`, son compte de test et ses fixtures. Son HTTP écoute sur la boucle locale. Les scripts du banc n’acceptent que des URL de la forme `http://127.0.0.1:PORT`.

## Reproduire

```sh
npm ci
npm run check
npm test
npm run package
scripts/start-lab.sh installed
node tests/lab/provision.mjs --install
npx playwright install chromium firefox webkit
node tests/lab/persistence.mjs
npm run test:e2e
```

Le banc peut utiliser Docker avec `MHA_CONTAINER_ENGINE=docker`. Pour la seconde version, utilisez ces commandes.

```sh
MHA_HA_VERSION=2026.11.3 MHA_HA_PORT=18124 scripts/start-lab.sh installed
MHA_HA_URL=http://127.0.0.1:18124 node tests/lab/provision.mjs --install
MHA_HA_URL=http://127.0.0.1:18124 node tests/lab/persistence.mjs
MHA_HA_URL=http://127.0.0.1:18124 npm run test:e2e
```

Sur un Core neuf, le redémarrage matérialise aussi le dashboard Lovelace du banc. Les tests ouvrent ce dashboard dédié.

L’image officielle Playwright `mcr.microsoft.com/playwright:v1.66.0-noble` fournit les dépendances Linux pour Firefox et WebKit. Le conteneur de navigateur doit pouvoir atteindre la boucle locale du banc. Le job CI installe ces dépendances sur Ubuntu.

## Traces et critères

- Le scénario d’installation retire puis réinstalle l’entrée du banc. Il compare la carte Entités pixel par pixel. Pour la barre du dashboard, il tolère de faibles écarts d’anticrénelage sur au plus 0,05 % des pixels. Il vérifie ensuite la navigation avec les onglets natifs.
- Les tests locaux vérifient la migration unique, l’isolation des navigateurs, l’enregistrement automatique, l’héritage, la suspension et la réinitialisation.
- Le test des pages natives utilise Recorder et les états des entités du banc. Il contrôle les filtres et graphiques HA, l’essai temporaire et la restauration du style.
- Le test de redémarrage initialise les préférences locales une seule fois, redémarre uniquement le conteneur du banc et vérifie leur persistance ainsi que l’absence de modification du document serveur historique.
- Les captures et traces de Playwright sont dans `test-results/`. Les tests Python utilisent le Python de l’image Home Assistant.
- Le job de paquet vérifie le contenu des deux archives et leur intégrité. Hassfest valide le manifeste, les traductions et le Config Flow.

## Bêta 2 du 4 décembre 2026

Le ZIP manuel est essayé sur Home Assistant Core 2026.11.3 (frontend 20261028.8) et 2026.12.0 (frontend 20261125.4). Le banc utilise Playwright 1.61.0 et ses moteurs Linux Chromium 149.0.7827.55, Firefox 151.0 et WebKit 26.5. Le scénario tactile utilise Chromium à 390 × 844 px. L’éditeur est vérifié à 320, 768, 1024 et 1440 px, avec une analyse axe. Les essais sur Companion, lecteurs d’écran et tablettes murales physiques restent à effectuer.

| Home Assistant Core | Chromium | Firefox | WebKit |
| --- | ---: | ---: | ---: |
| 2026.11.3 | 11 réussis | 10 réussis | 10 réussis |
| 2026.12.0 | 11 réussis | 10 réussis | 10 réussis |

Les 62 résultats incluent les passages ciblés du scénario Activité et Historique après l’ajustement des styles des groupes de graphiques.

Les essais de la bêta couvrent les points suivants.

- Cadre de l’application, géométrie de l’en-tête sur Accueil et Lovelace, et restauration après remise à zéro.
- Rayon du lien sélectionné de la barre latérale, fond de sélection et valeur explicite de zéro.
- Ouverture et fermeture au clavier du menu d’en-tête, puis déclenchement de la commande native d’édition.
- Flou du voile de la fenêtre d’un capteur, y compris la valeur explicite de zéro pendant l’ouverture.
- Événement issu de Recorder dans Activité, graphique dans Historique et disponibilité de leurs contrôles natifs après la restauration.
- Jauges sur les cartes HA du banc, édition et navigation Lovelace, premier geste de réveil, absence de réveil par capteur et désactivation de la veille.

Les 9 tests TypeScript et les 6 tests Python passent. Les tests Python et la vérification de persistance après redémarrage utilisent les deux versions de Core. Hassfest valide l’intégration. Les deux ZIP contiennent les mêmes 22 fichiers sous les chemins d’installation attendus. Les tests d’intégrité et les sommes SHA-256 passent. Un deuxième build dans un répertoire indépendant a produit des archives identiques octet pour octet.

## Mesures sur le banc

### Bêta 13 du 4 décembre 2026

Sur Core 2026.12.0 (frontend 20261125.4), les couleurs héritées d’un thème natif exprimées en RGB sont affichées dans les pastilles et les indications des champs. Le scénario vérifie les couleurs primaire et d’accent, le changement de thème et l’absence de surcharge enregistrée. Il passe avec Playwright 1.61.0 sous Chromium 149.0.7827.55 et Firefox 151.0. Le parcours de prévisualisation, annulation, sauvegarde et remise à zéro passe sous Chromium. Les 7 tests TypeScript et la vérification des types passent.

WebKit ne démarre pas sur cet hôte, faute de dépendances système (`libicu74`, `libjpeg-turbo8`, `libwoff1`, `gstreamer1.0-libav`). Aucun résultat Safari ou Companion physique n’est revendiqué pour cette correction.

Sur une installation vide, le navigateur télécharge le module d’amorçage MHA pour le dashboard observé. Ce module mesure environ 27,8 ko, soit 8,5 ko avec gzip. L’éditeur et les adaptateurs se chargent à la demande. La comparaison visuelle contrôle la carte Entités pixel par pixel et tolère de faibles écarts d’anticrénelage sur la barre d’outils.

Après les cycles d’application et de retrait des effets sur le dashboard du banc, le scénario vérifie le retour au nombre d’observateurs du repos et le retrait des feuilles de style MHA. La consommation à long terme, les grandes installations et les performances sur tablette restent à mesurer.

## Bêta 14 du 4 décembre 2026

Les 6 scénarios ciblés passent sur Core 2026.12.0 (frontend 20261125.4), avec Playwright 1.61.0 : 3 sous Chromium 149.0.7827.55 et 3 sous Firefox 151.0. Ils couvrent les couleurs RGB héritées, les rayons, bordures, flous, opacité issue de l’alpha du fond, ombres CSS personnalisées et changement de thème. Le profil partagé apporte également des valeurs explicites `0`, `false` et `transparent` ; une surcharge personnelle est enregistrée puis supprimée pour vérifier le retour à l’héritage. La simple consultation laisse le document personnel vide.

Le parcours de prévisualisation, annulation, sauvegarde et remise à zéro passe avec les contrôles d’accessibilité axe sur les deux moteurs, après correction du contraste de deux libellés sélectionnés. Les largeurs vérifiées sont 320, 768, 1024 et 1440 px. Les 7 tests TypeScript, la vérification des types et la construction des archives passent. WebKit reste indisponible sur cet hôte pour les dépendances mentionnées plus haut ; aucun appareil Companion physique n’a été testé pour cette modification.

## Curseurs de la carte Tuile

Le banc isolé utilise Home Assistant Core 2026.11.3 (frontend 20261028.8) et 2026.12.0 (frontend 20261125.4). Les navigateurs Linux sont Chromium 149.0.7827.55, Firefox 151.0 et WebKit 26.5, exécutés dans l’image Playwright 1.61.0 Noble.

Le scénario utilise la fonction native `numeric-input` et un vrai `input_number` dans Lovelace. Il vérifie l’aperçu OneUI sans écriture du profil, la piste et la poignée Material après enregistrement, la commande au clavier et à la souris, le repli en mode curseur et le retour au style hérité après réinitialisation. Un curseur de la carte Entités sert de contrôle hors de la carte Tuile.

Les deux scénarios ciblés, le changement de style et l’installation vide, passent sur les six combinaisons de Core et de navigateur. Les 7 tests TypeScript, les 6 tests Python sur chaque version de Core et la construction du ZIP manuel passent également.

L’essai couvre la fonction numérique en navigateur de bureau. Les gestes sur un écran tactile physique et les autres fonctions de Tuile, comme la luminosité et la position des volets, restent à vérifier sur appareil.

## Cadre flottant et pages natives

Sur Core 2026.12.0 et frontend 20261125.4, le calendrier local et une liste de tâches locale ont été vérifiés dans le banc isolé avec Playwright 1.61.0, Chromium 149.0.7827.55, Firefox 151.0 et WebKit 26.5 sous Linux. Le scénario contrôle les limites du calendrier, des volets et des boutons, l’absence de défilement pour une liste courte, puis le défilement d’une liste de 30 éléments et la restauration après désactivation du cadre. Safari sur macOS et les appareils physiques restent à vérifier.

La mise en forme facultative des listes de tâches a été vérifiée sur ce même Core et ces trois navigateurs. Le scénario contrôle les arrondis, les séparateurs, l’apparence du bouton de création, la sélection d’une autre liste, l’ouverture du dialogue et la restauration du style natif. Safari sur macOS et les appareils physiques restent à vérifier.

## Barre latérale flottante

Le banc isolé utilise Home Assistant Core 2026.11.3 (frontend 20261028.8) et 2026.12.0 (frontend 20261125.4). Les clients Linux de Playwright 1.61.0 sont Chromium 149.0.7827.55, Firefox 151.0 et WebKit 26.5.

À 1280 × 840 px, le scénario vérifie le rayon hérité lors d’un changement de thème, le contour, l’ombre, le titre, le repli de la barre, l’aperçu sans écriture, la sauvegarde et la réinitialisation. À 390 × 844 px, il ouvre le tiroir Home Assistant avec le cadre flottant actif, suit un lien natif, ferme le tiroir par clic extérieur et par Échap, puis vérifie la restauration du titre et de la géométrie. Le test mobile simule la largeur d’écran dans un navigateur de bureau. Safari sur macOS et Companion sur appareil physique restent à vérifier.

Les deux scénarios et les deux régressions ciblées, installation vide et cadre flottant existant, passent sur les six combinaisons de Core et de navigateur. La vérification des types, les 8 tests TypeScript et les 6 tests Python sur chaque Core passent également.

Sous Chromium, les réglages de la barre latérale ont été contrôlés au clavier. L’éditeur tient aux largeurs de 320, 768, 1024 et 1440 px. Axe ne relève aucune violation dans cette section avec le thème natif et le thème translucide du banc.

### Raccord de l’en-tête

Sur Core 2026.12.0 (frontend 20261125.4), le scénario mobile à 390 × 844 vérifie la désactivation des deux cadres tout en conservant une couleur à 50 % et un flou de 8 px sur l’en-tête. Il passe avec Playwright 1.61.0 sous Chromium 149, Firefox 151 et WebKit 26.5 sous Linux. La disparition de la bande sous l’en-tête reste à vérifier visuellement sur un appareil réel.

Un thème du banc donne des couleurs distinctes à la page, à la barre latérale et à l’en-tête. Le scénario vérifie le raccord et le texte de l’en-tête entre Lovelace, Paramètres, Réparations et Pièces. La couleur personnalisée d’un dashboard conserve son contour et choisit un texte blanc ou noir selon le contraste du fond opaque. Le test couvre le retour au thème après réinitialisation et la navigation native à 320, 768, 1024 et 1440 px.

Les 12 essais du raccord et du tiroir mobile passent sur Core 2026.11.3 (frontend 20261028.8) et 2026.12.0 (frontend 20261125.4), avec Playwright 1.61.0 sous Chromium 149.0.7827.55, Firefox 151.0 et WebKit 26.5 dans l’image Linux Noble. Safari sur macOS et Companion sur appareil physique restent à vérifier.

Le test de navigation vérifie aussi la couleur calculée dès la première image où l’en-tête des Paramètres est visible après avoir quitté Lovelace. Le test de restauration vérifie que les feuilles de style et les observateurs reviennent à leur état de repos.

### Fonds configurés dans Lovelace

Avec la barre latérale flottante active, le réglage « Fond identique à la page » (`header.sameAsPage`), y compris la valeur héritée affichée dans l’éditeur, donne un en-tête entièrement transparent : aucun fond, aucun filtre de flou. L’en-tête est alors peint par la page, et le contraste du texte et des icônes s’adapte à ce qui passe derrière.

Le banc parcourt une vue sans fond personnalisé puis deux vues qui configurent une image par le réglage natif de Lovelace, avec des fixtures locales claires et sombres. En mode transparent, l’échantillonnage des pixels natifs du fond choisit un texte noir ou blanc lisible ; si la zone derrière l’en-tête mélange des tons clairs et foncés ou si l’image ne peut pas être échantillonnée, un contour doux protège la lisibilité des textes et des icônes. L’ancien bandeau teinté et le contour déclenché par la seule présence d’une image ont été retirés ; « Fond identique à la page » l’emporte même si une couleur d’en-tête reste enregistrée.

Quand « Fond identique à la page » est désactivé, la couleur d’en-tête `header.color` (avec `header.opacity`) forme un bandeau sur toute la largeur prolongé d’un cadre fin sur les trois autres côtés (`::before` + `::after`). Les styles du cadre fin **suivent ceux de l’en-tête** : couleur `::after` `frame.border ?? bandeau` (couleur `header.color` + `header.opacity`, comme `::before`), opacité incluse ; le `backdrop-filter` `header.blur` est porté par `::before` (le bandeau) et par `::after`, ce dernier **restreint par `clip-path` au seul anneau du cadre** pour ne pas flouter tout l’écran ; `frame.border` reste la couleur propre du cadre. La largeur du cadre fin `::after` n’est plus fixée à 5 px : elle **suit la largeur entre le bord de la barre latérale flottante et le bord de l’écran / du cadre flottant** (`--mha-sidebar-gap`). Le cadre ignore les clics, s’accorde au cadre flottant général (`frame.enabled`, marges `frame.margin`, rayon `frame.radius`, bordure `frame.border`) et est exclu en mode édition. Le raccord bandeau/côtés aux coins est continu (même couleur du bandeau et du cadre, bordure haute du cadre à zéro, rayons accordés au `border-radius` de la barre latérale flottante (`--mha-sidebar-radius`, `sidebar.radius`, repli `frame.radius` `--mha-frame-radius`)). Au coin inférieur du côté de la barre latérale, le rayon extérieur du cadre vaut ce rayon augmenté de `--mha-sidebar-gap` et le `clip-path` suit l’arc intérieur, qui coïncide avec l’arc de la barre latérale : l’arrière-plan de la page ne transparaît plus dans l’encoche entre le coin arrondi de la barre et le cadre fin (miroir en RTL via `:dir(rtl)`). La couleur distincte transparente (`transparent`, `#RRGGBBAA` à zéro) laisse un bandeau cadré transparent ; `header.opacity=0` rend le bandeau et le cadre transparents.

Le scénario vérifie le changement de contraste clair/sombre, l’absence d’interception des clics, la largeur du cadre, les styles du cadre fin suivant l’en-tête, la jonction bandeau/côtés aux coins avec et sans cadre flottant général, l’absence d’arrière-plan dans l’encoche du coin inférieur de la barre latérale (rayon du cadre égal au rayon de la barre + 8 px et pixel échantillonné entre les deux arcs), le tiroir mobile natif à 390 × 844 px, le cas transparent et la restauration après réinitialisation. Un scénario distinct contrôle « returns to idle » : les compteurs d’observateurs et de feuilles de style reviennent à l’état de repos.

Les essais sont relancés sur les bancs isolés Core 2026.12.0 (18130) et Core 2026.11.3 (18131) avec le paquet reconstruit, sur les scénarios « floating sidebar keeps », « native dashboard backgrounds », « returns to idle », « native mobile drawer » et les vérifications pixels de la jonction. Chromium et WebKit passent sur les deux Core ; Firefox est indisponible sur cet hôte (échec de lancement sandbox/framebuffer, image Linux Playwright recommandée). Les vérifications locales `npm run check`, `npm test`, `npm run package`, `git diff --check` passent. La comparaison visuelle numérique (styles calculés et pixels) a été faite sous Chromium. Pour le coin inférieur de la barre latérale, le scénario « floating sidebar keeps » a été relancé le 2026-12-05 sur le banc 18130 (Core 2026.12.0) sous Chromium et WebKit, avec la vérification du pixel de l’encoche ; Firefox n’y est toujours pas lançable sur cet hôte (sandbox/framebuffer).
## Luminosité derrière les dialogues

Le banc compare les valeurs lues dans le panneau au filtre calculé sur le voile d’un vrai dialogue Home Assistant. Les thèmes de test couvrent un filtre combinant saturation, luminosité et flou, ainsi qu’un facteur de luminosité écrit avec `px`. Le scénario vérifie l’aperçu à 0 % sans écriture, la sauvegarde, le changement de thème pendant l’ouverture du dialogue, la réinitialisation et la conservation de la luminosité native quand seul le flou est personnalisé.

Les 18 essais ciblés passent sur Core 2026.12.0 (frontend 20261125.4) et 2026.11.3 (frontend 20261028.8), avec Playwright 1.61.0 sous Chromium 149.0.7827.55, Firefox 151.0 et WebKit 26.5 dans l’image Linux Noble. Les 8 tests TypeScript et les 6 tests Python sur chaque Core passent également. Les essais utilisent des thèmes de test et des navigateurs de bureau. Safari sur macOS et Companion sur appareil physique restent à vérifier.

La compensation automatique des dialogues natifs conserve le fond sous la surface translucide et applique la luminosité au pourtour. Le scénario compare la luminosité à 0 % et à 100 % avec une surface à 40 % d’opacité. Il vérifie aussi la mise à jour du contour au redimensionnement, la fermeture par clic extérieur et la restauration au retrait du réglage. Les 24 essais ciblés passent sur les mêmes versions de Core et les trois moteurs ci-dessus. La vérification des pixels du voile utilise Chromium, car les captures Linux sans interface de Firefox et WebKit ne restituent pas ce filtre, même sur un dialogue sans découpe. Le rendu natif s’applique aux panneaux inférieurs mobiles et aux voiles avec une couleur propre. Safari sur macOS reste à vérifier visuellement.

## Cartes mobiles et fonds des pages natives — 11 décembre 2026

Les trois scénarios ciblés de cartes mobiles, de leur aperçu et de fonds sur les pages natives passent dans Chromium 149.0.7827.55, Firefox 151.0 et WebKit 26.5 via Playwright 1.61.0, dans les laboratoires isolés Core 2026.12.0 et 2026.12.2. La validation 2026.12.2 utilise le frontend 20261125.5 et réussit les neuf combinaisons navigateur/scénario ainsi que dix tests Python. Les réglages restent locaux aux contextes de navigateur. Les appareils physiques Companion et Safari sur matériel Apple restent non vérifiés.

Le 11 décembre 2026, une installation de ce paquet sur Core 2026.12.2 a été autorisée séparément par le propriétaire : contrôle de configuration, redémarrage, intégration chargée, comparaison des fichiers installés et des ressources servies avec le paquet, et conservation de l’ancien stockage vérifiés. Aucun test de fonctionnalité ni changement de préférences n’a été effectué sur la production.

### Préparation de la première publication GitHub

La dernière version stable officielle a été vérifiée sur GitHub : Core 2026.12.2. Le laboratoire par défaut et la CI ciblent désormais cette version ; la CI conserve aussi la vérification de compatibilité 2026.11.3. Les types, 117 tests unitaires et la reconstruction des archives passent à nouveau.

| Archive | Octets | SHA-256 |
| --- | ---: | --- |
| `mha-theme-park-0.1.0-beta.15-manual.zip` | 156179 | `f8c83aaa135059a515736ddd5e2bc1ac563a132f550e71ee0f5d77d68fabfcf3` |
| `mha_theme_park.zip` | 154859 | `0ef89d6af34e43559f8d2dfc75a4e7d9dc0cfa627d3d63bbcc25971cd65ad077` |

## Fond derrière la sidebar et défilement sous les en-têtes — 11 décembre 2026

Le fond explicitement choisi dans Theme Park est peint par l’application derrière la page et la sidebar flottante, à l’intérieur du cadre éventuel. Le composant de fond Lovelace conserve sa configuration mais ne peint pas une seconde fois ce même fond. Cela évite notamment le double assombrissement des couleurs transparentes. La suppression ou la suspension des surcharges restaure les fonds natifs. La carte conserve son extension actuelle sous la sidebar.

Les pages natives à défilement simple peuvent laisser passer le contenu sous leur barre lorsque l’opacité, une couleur translucide ou le flou de l’en-tête sont explicitement configurés. Un espacement conserve la position initiale du contenu ; le défilement et les actions restent ceux de Home Assistant. Les dispositions à plusieurs panneaux, les sous-pages sans défilement, les documents externes intégrés et les dialogues conservent leur comportement natif.

Les scénarios utilisent uniquement le laboratoire en boucle locale Core 2026.12.2 (frontend 20261125.5), Playwright 1.61.0, Chromium 149.0.7827.55, Firefox 151.0 et WebKit 26.5 sous Linux. Ils comparent les pixels du fond sur Accueil, Lovelace, Paramètres et l’éditeur, avec la sidebar à gauche ou à droite et avec ou sans cadre ; contrôlent les opacités 0/50/100 % ; et utilisent une surface rayée de démonstration temporaire pour vérifier le contenu défilant sous les en-têtes à 390 et 1280 px. Le flou rendu est mesuré dans Chromium. Firefox et le moteur WebKit portable ne floutent pas non plus un témoin HTML indépendant dans cet environnement : leurs contrôles portent sur les valeurs de filtre, la transparence et la visibilité du contenu, pas sur le flou rendu. WebKit utilise le navigateur Playwright en cache avec des bibliothèques copiées de son image Noble officielle dans un dossier temporaire, sans modifier les bibliothèques système. Safari sur macOS et les appareils physiques Companion restent non testés.

Validation : 12 scénarios navigateur ciblés distincts passent après reprises corrigées (quatre par moteur), ainsi que dix scénarios Chromium de régression, 117 tests unitaires, les types et la construction des archives. Le premier test de contenu défilant reproduisait bien le défaut. Les corrections ultérieures du test évitent de mesurer le texte de la barre et reprennent la mesure si WebKit remplace temporairement l’en-tête ; une exécution interrompue par le rechargement du laboratoire a été reprise après vérification de sa disponibilité. Cette couverture est ciblée et ne constitue pas une reprise complète de la matrice bêta précédente.

Après autorisation de déployer ce correctif, le paquet a été installé sur Core 2026.12.2 avec conservation d’une sauvegarde de l’intégration. Les fichiers backend étant identiques, seule l’entrée de configuration Theme Park a été rechargée. Le contrôle natif de configuration a réussi ; l’intégration est chargée sans entrée MHA dans le journal système. Les vérifications en lecture seule confirment les empreintes des 20 fichiers installés et des sept ressources frontend servies, ainsi que la conservation du stockage historique. Les préférences des navigateurs n’ont pas été modifiées. Un rechargement de l’interface est nécessaire ; le rendu sur Safari physique reste à confirmer.


## Réseau CI et synchronisation des confirmations — 12 décembre 2026

Les exécutions documentaires `48978270238` (`main`) et `48978272807` (`dev`) échouent sous WebKit. Leurs traces signalent `Network process crashed` ; le paquet Linux de Playwright 1.61.0 contient libsoup 3.6.5. Ces symptômes correspondent au défaut réseau décrit dans [Playwright #42803](https://github.com/microsoft/playwright/issues/42803), corrigé dans libsoup 3.6.6 et intégré à Playwright à partir de la version 1.64.

La chaîne de tests fixe maintenant Playwright et playwright-core à la version 1.66.0 : Chromium 160.0.8195.19, Firefox 162.0 et WebKit 27.2. Les deux paquets WebKit Linux contiennent libsoup 3.6.6. Les jobs WebKit Linux vérifient cette bibliothèque avant de lancer le laboratoire et échouent explicitement si elle manque ou si sa version est trop ancienne.

Le scénario isolé de mise à jour attend désormais la fin du clic et de chaque réponse à la confirmation. L’annulation doit toujours produire zéro appel de service ; l’acceptation doit produire exactement une demande de mise à jour native des éléments éligibles. Aucune assertion n’est supprimée, aucune relance automatique n’est ajoutée et les délais comme les tolérances restent inchangés. Les résultats historiques conservent leurs versions de navigateurs d’origine.

Sur le laboratoire Core 2026.12.2 accessible uniquement en boucle locale, les cinq scénarios ciblés passent : luminosité des dialogues, réglage du calendrier, activation et réinitialisation des modules, fonds des pages natives et confirmation des mises à jour. Le typage, les 121 tests unitaires, le build, l’intégrité des archives et les SHA-256 passent. Les changements portent sur l’outillage de test et les tests ; Safari sur matériel Apple et les appareils Companion physiques restent non vérifiés.

Le scénario de confirmation passe également dix exécutions consécutives par navigateur (30/30 sur Chromium, Firefox et WebKit), sans relance automatique.

### Suivi Chromium CSSOM et cycle de vie

La première matrice 1.66.0 réussit tous les jobs Firefox et WebKit sur les deux versions de Core, sans relance. Chromium 160 sérialise `justify-content: flex-end` en `flow-end` ; [la modification Chromium](https://issues.chromium.org/issues/555299635) définit ces valeurs comme des alias. Les contrôles acceptent uniquement ces deux écritures, exigent également une disposition flex et conservent les mesures de bord, de débordement et leurs tolérances. Les quatre scénarios Chromium concernés passent localement.

Le panneau Map natif ne rend rien lorsque sa liste initiale d’entités géographiques est vide. Son scénario attend désormais les coordonnées réelles de `zone.home` du laboratoire, puis ouvre Map par la barre latérale native de HA, y compris sa route par défaut `/map/0`. Les contrôles d’apparence, de géométrie et de restauration sont conservés. Le scénario passe localement sur les trois moteurs.

Un contrôle de persistance main/Chromium a expiré après le redémarrage du conteneur, tandis que celui de dev passait. Le contrôle redémarre maintenant le conteneur du projet de manière asynchrone pour laisser Node traiter le transport Playwright, vérifie le stockage avant son effet visuel et conserve des fichiers d’état, de capture et de trace en cas d’échec. Il garde le même contexte de navigateur, ne recrée jamais des données manquantes, vérifie l’instantané serveur inchangé et conserve le délai CSS initial. Un diagnostic local distinct a réussi après un vrai redémarrage de Core par son service natif ; le gestionnaire local de conteneurs ne répondant pas, le contrôle exact de redémarrage du conteneur doit réussir en CI.

L’exécution `49010057028` réussit les huit jobs main, et les quatre contrôles de persistance après redémarrage de conteneur passent sur main/dev et les deux versions de Core. L’exécution dev `49010060007` révèle une dernière course dans le test clavier : sa trace WebKit conserve encore l’URL more-info lorsque le test donne le focus à son point de départ, puis HA termine la fermeture et restaure le focus pendant Tab. Le test attend maintenant le nettoyage de l’URL native et la restauration du focus avant de commencer la navigation au clavier. Les contrôles de focus, de `:focus-visible`, de bordure et de réversibilité restent présents, avec les mêmes délais.

Le scénario de focus corrigé passe cinq exécutions consécutives par navigateur en local (15/15 sur Chromium, Firefox et WebKit), sans relance automatique. Le typage passe.

### Données de statistiques déterministes

L’exécution `49013292235` révèle un graphique de statistiques more-info vide sur Core 2026.11.3/Chromium : trois séries de repli restent affichées au lieu d’une série agrégée. Le scénario supposait que Recorder, fraîchement démarré, avait déjà produit des statistiques exploitables avant de fournir ses données de calcul. Le test fournit maintenant les mêmes 288 échantillons connus avant le premier contrôle d’agrégation, en conservant les métadonnées min/mean/max réelles de HA, son composant natif et son moteur de rendu. Il exige toujours exactement une série agrégée, la méthode sélectionnée, les valeurs exactes des six groupes et tous les contrôles de restauration native. Aucun changement au repli ni au calcul du produit.

Ce scénario passe deux exécutions locales consécutives par navigateur (6/6), et le typage passe. L’exécution dev `49013292139` réussit les huit jobs avec la correction précédente du focus.

L’exécution `49014978319` réussit sept jobs main ; l’exécution dev `49014978247` réussit les huit. La trace du dernier échec main/WebKit 2026.11.3 montre le clic sur Tout mettre à jour alors que son parent porte encore `data-mha-alert-moving` : le pied de panneau satisfait les contrôles de stabilité Playwright pendant que son parent en ouverture masque encore son contenu. Le test de confirmation attend maintenant aussi la fin réelle de cette ouverture. Il conserve l’animation réelle, le vrai clic, les chemins annuler/accepter de la confirmation native et les contrôles exacts d’appel de service ; aucune relance ni augmentation de délai.

Avec l’attente de fin d’ouverture, la confirmation passe dix exécutions consécutives par navigateur en local (30/30), sans relance ; le typage passe.

### Préparation du laboratoire de persistance

L’exécution `49017797314` échoue avant les tests navigateur sur Core 2026.11.3/Chromium : son diagnostic conserve exactement les préférences locales attendues, mais l’intégration ne devient pas disponible après le redémarrage du conteneur et la page reçoit une erreur native 404. Ce résultat ne démontre pas une perte des préférences du navigateur. Le contrôle acceptait la disponibilité de l’intégration sans vérifier la fin du démarrage de HA ni ses écritures différées. Sa boucle existante de 90 tentatives exige maintenant aussi l’état HA `RUNNING` et vérifie, dans le conteneur dont l’appartenance au projet est déjà contrôlée, la présence sur disque de l’intégration, du tableau de bord nommé et de sa vue principale. Les mêmes vérifications restent actives après le redémarrage, sans réinitialisation des préférences ni réinstallation. Une attente échouée indique sa dernière erreur sous-jacente ; la CI conserve aussi le journal Core du laboratoire et l’état du conteneur.

La syntaxe et le typage passent. Le contrôle des fichiers renvoie les trois indicateurs attendus sur le laboratoire local Core 2026.12.2, dont la configuration WebSocket annonce `RUNNING`. Le redémarrage exact du conteneur reste à valider en CI, le gestionnaire local de conteneurs ne répondant pas.
