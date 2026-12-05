# Tests

Le banc utilise les images officielles Home Assistant Core. Il crée ses propres dossiers `.lab/config-PORT`, son compte de test et ses fixtures. Son HTTP écoute sur la boucle locale. Les scripts du banc n’acceptent que des URL de la forme `http://127.0.0.1:PORT`.

## Reproduire

```sh
npm ci
npm run check
npm test
npm run package
scripts/start-lab.sh installed
node tests/lab/provision.mjs --install
node tests/lab/persistence.mjs
npx playwright install chromium firefox webkit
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

L’image officielle Playwright `mcr.microsoft.com/playwright:v1.61.0-noble` fournit les dépendances Linux pour Firefox et WebKit. Le conteneur de navigateur doit pouvoir atteindre la boucle locale du banc. Le job CI installe ces dépendances sur Ubuntu.

## Traces et critères

- Le scénario d’installation retire puis réinstalle l’entrée du banc. Il compare la carte Entités pixel par pixel. Pour la barre du dashboard, il tolère de faibles écarts d’anticrénelage sur au plus 0,05 % des pixels. Il vérifie ensuite la navigation avec les onglets natifs.
- Les tests de portée combinent un profil partagé, personnel et un dashboard ciblé. Ils changent le thème actif sans recharger la page, vérifient l’héritage puis retirent les surcharges.
- Le test des pages natives utilise Recorder et les états des entités du banc. Il contrôle les filtres et graphiques HA, l’essai temporaire et la restauration du style.
- Le test de redémarrage écrit un profil, redémarre uniquement le conteneur lié à la configuration du banc, puis vérifie le document et sa révision.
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
- Jauges sur les cartes HA du banc, édition et navigation Lovelace, premier geste de réveil, réveil par capteur et sortie du mode mural.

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
