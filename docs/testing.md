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
- Les tests de données utilisent Recorder, des états HA et des statistiques importées dans le banc. Les tests unitaires ajoutent des séries denses et des cas limites de validation.
- Le test de redémarrage écrit un profil, redémarre uniquement le conteneur lié à la configuration du banc, puis vérifie le document et sa révision.
- Les captures et traces de Playwright sont dans `test-results/`. Les tests Python utilisent le Python de l’image Home Assistant.
- Le job de paquet vérifie le contenu des deux archives et leur intégrité. Hassfest valide le manifeste, les traductions et le Config Flow.

## Résultats du 4 décembre 2026

| Home Assistant Core | Chromium 149.0.7827.55 | Firefox 151.0 | WebKit 26.5 |
| --- | ---: | ---: | ---: |
| 2026.11.3 | 10 réussis | 9 réussis | 9 réussis |
| 2026.12.0 | 10 réussis | 9 réussis | 9 réussis |

Les 56 scénarios de bout en bout utilisent le ZIP manuel de la bêta. Le scénario tactile s’exécute uniquement sur Chromium avec un écran émulé de 390 × 844. Les autres scénarios utilisent les versions Linux sans interface de Playwright 1.61.0. L’éditeur est vérifié aux largeurs de 320, 768, 1024 et 1440 px. L’analyse axe couvre le panneau dans l’état vérifié. Companion, les lecteurs d’écran et les appareils muraux physiques restent à essayer.

Les 11 tests TypeScript et les 6 tests Python passent. Les tests Python et le redémarrage complet ont été exécutés sur les deux versions de Core. Hassfest a validé l’intégration. Les deux ZIP contiennent les mêmes 25 fichiers sous les chemins attendus. Les tests d’intégrité et les sommes SHA-256 passent. Un second build dans un répertoire indépendant, après `npm ci`, a produit des archives identiques octet pour octet.

La carte Entités comparée a zéro pixel différent dans les six combinaisons. La barre du dashboard a zéro différence sur Firefox et WebKit. Chromium a montré six pixels d’écart d’anticrénelage sur 57 344, avec un écart maximal de 11 sur un canal de couleur. La navigation native par onglets reste fonctionnelle.

Les 11 jauges ont été essayées sur des cartes Home Assistant avec valeurs et métadonnées du banc. Les huit rendus de l’Historique ont été activés sur des réponses de l’enregistreur. Le scénario mural vérifie une première interaction sans action sur l’interrupteur, le réveil par capteur, le retour d’une sous-vue et la sortie. L’essai tactile vérifie aussi que le deuxième appui actionne l’interrupteur et qu’une préférence locale explicite réapparaît après rechargement.

Un essai supplémentaire sur 2026.12.0 et Chromium a vérifié le retrait de l’intégration dans un client connecté, la restauration de son profil après réinstallation, la fin d’une pause murale après rechargement et l’arrêt général répercuté chez un autre compte. La vue Accueil native a également été essayée avec un réglage de palette de portée frontend. Un autre essai Chromium a vérifié la transformation et la restauration du tracé dans les détails d’un capteur, ainsi que le remplacement et la restauration d’une icône dans Paramètres.

## Mesures sur le banc

Sur une installation vide, le navigateur télécharge un seul module MHA pour le dashboard observé. Le module d’amorçage mesure 26 668 octets, soit 8 167 octets avec gzip. Il n’ajoute aucune feuille de style. Les modules de l’éditeur et des adaptateurs sont chargés à la demande.

Avec les effets de carte et de jauge du scénario de mesure, le banc observe un pic de 55 observateurs MHA. Les quatre cycles d’application et retrait reviennent chacun à un seul observateur au repos et zéro feuille de style MHA. La première apparition d’un effet est observée entre 161 et 1 532 ms. Les cycles suivants sont observés entre 38 et 116 ms. Ces délais incluent l’écriture WebSocket, le chargement des modules au premier cycle et l’attente du test jusqu’au rendu visible.

Les mesures concernent le dashboard de test. La consommation à long terme, les grandes installations et les performances sur tablette restent à mesurer.
