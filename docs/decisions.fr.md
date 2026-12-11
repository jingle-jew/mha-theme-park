# Décisions techniques

[English](decisions.md)

| Décision | Motif |
| --- | --- |
| Frontend additionnel chargé par l’intégration | Les tableaux de bord restent gérés par Lovelace et les utilisateurs gardent leurs cartes. Le Config Flow contrôle l’installation. |
| Registre JSON unique et documents clairsemés | Python valide les mêmes valeurs que TypeScript. La réinitialisation retire l’entrée. |
| Store HA privé, révisions par document et annulation des brouillons (ancien modèle) | Les documents appartenaient au compte courant ou à un profil partagé administrateur. Un conflit conservait le brouillon et demandait de recharger sa base. Voir l’[architecture locale actuelle](architecture.fr.md). |
| Adaptation des graphiques sur place | Les cartes et la page Historique conservent leur instance ECharts et leurs outils natifs. Les choix de tracé s’appliquent aux séries compatibles. |
| Géométries de jauge dans le composant existant | Les seuils, unités, valeurs, actions, états d’erreur et clics restent gérés par HA. |
| Présentation des pages Activité et Historique de Home Assistant | Une feuille locale adapte la chronologie, les filtres et les groupes de graphiques sur les routes existantes. Le chargement, les données et les actions restent gérés par HA. |
| Veille modale et compte par navigateur | Une surface de premier plan capte le geste entier de réveil. Les données locales restent par origine et compte. |
| Langues de documentation et de développement | L’anglais est la langue principale de la documentation et du code ; les versions françaises de la documentation sont conservées. |
| Deux ZIP avec mêmes fichiers d’intégration | L’installation manuelle attend `custom_components/mha_theme_park`. HACS et Marketplace décompressent l’archive de publication directement dans le dossier de l’intégration. |

## Provenance et licences

Les sources originales de Home Assistant servent à vérifier les interfaces. Les versions Core 2026.11.3 et 2026.12.0 correspondent respectivement aux tags frontend 20261028.8 et 20261125.4. Les noms de variables CSS, éléments DOM et commandes réseau viennent de ces sources. Les traitements de préférences, les règles CSS, les géométries et la composition du panneau ont été développés dans ce dépôt. [Core 2026.11.3](https://github.com/home-assistant/core/tree/2026.11.3), [Core 2026.12.0](https://github.com/home-assistant/core/tree/2026.12.0), [Frontend 20261028.8](https://github.com/home-assistant/frontend/tree/20261028.8), [Frontend 20261125.4](https://github.com/home-assistant/frontend/tree/20261125.4)

Lit et ses modules intégrés au navigateur sont sous BSD-3-Clause. Les avis sont présents dans chaque archive. ECharts vient du frontend de l’instance Home Assistant. L’intégration ne redistribue pas sa bibliothèque. Les icônes MDI sont résolues par HA à partir de leurs identifiants. L’éditeur ne fournit pas de pack d’icônes. [Licence Lit](https://github.com/lit/lit/blob/main/LICENSE), [Licence Apache ECharts](https://github.com/apache/echarts/blob/master/LICENSE), [Licence Material Design Icons](https://github.com/Templarian/MaterialDesign/blob/master/LICENSE)

Les outils de développement Vite et Vitest déclarent MIT, TypeScript et Playwright Apache-2.0, axe-core/playwright MPL-2.0, et PNGJS MIT. Ils ne sont pas distribués dans l’archive de l’intégration. Les versions exactes et les dépendances transitives sont dans `package-lock.json`. MHA Theme Park est sous [licence MIT](../LICENSE). Le virtualiseur @lit-labs/virtualizer, utilisé uniquement dans les tests, est sous BSD-3-Clause.
