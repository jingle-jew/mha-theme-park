<h1 align="center">myHA Theme Park</h1>
<p align="center"><strong>Un Home Assistant qui vous ressemble.</strong></p>
<p align="center"><a href="README.md">English</a> · <a href="#premiers-pas">Premiers pas</a> · <a href="docs/usage.fr.md">Guide d’utilisation</a></p>

**Vos dashboards. Vos appareils. Votre style.**

myHA Theme Park est un studio de personnalisation visuelle pour Home Assistant. Donnez à votre interface une apparence qui vous ressemble, sans reconstruire vos dashboards, remplacer vos cartes ou écrire du YAML. Ouvrez **Theme Park** dans la barre latérale, choisissez un module et personnalisez-le.

> Home Assistant 2026.11.3 ou plus récent · [Dernière version](https://github.com/jingle-jew/mha-theme-park/releases/latest) · [Compatibilité](docs/compatibility.fr.md)

## Avant et après Theme Park

Sélectionnez une capture pour l’agrandir.

| Avant | Après |
| :---: | :---: |
| [![Tableau de bord d’accueil – avant Theme Park](docs/images/screenshots/home-before.png)](docs/images/screenshots/home-before.png) | [![Tableau de bord d’accueil – après Theme Park](docs/images/screenshots/home-after.png)](docs/images/screenshots/home-after.png) |

<details>
<summary><strong>Voir 10 autres comparaisons et le panneau d’alertes</strong></summary>

### Theme Park

| Avant | Après |
| :---: | :---: |
| [![Modules de Theme Park – avant personnalisation](docs/images/screenshots/theme-park-before.png)](docs/images/screenshots/theme-park-before.png) | [![Modules de Theme Park – après personnalisation](docs/images/screenshots/theme-park-after.png)](docs/images/screenshots/theme-park-after.png) |

### Calendrier

| Avant | Après |
| :---: | :---: |
| [![Calendrier – avant Theme Park](docs/images/screenshots/calendar-before.png)](docs/images/screenshots/calendar-before.png) | [![Calendrier – après Theme Park](docs/images/screenshots/calendar-after.png)](docs/images/screenshots/calendar-after.png) |

### Listes de tâches

| Avant | Après |
| :---: | :---: |
| [![Listes de tâches – avant Theme Park](docs/images/screenshots/todo-before.png)](docs/images/screenshots/todo-before.png) | [![Listes de tâches – après Theme Park](docs/images/screenshots/todo-after.png)](docs/images/screenshots/todo-after.png) |

### Sources multimédias

| Avant | Après |
| :---: | :---: |
| [![Sources multimédias – avant Theme Park](docs/images/screenshots/media-before.png)](docs/images/screenshots/media-before.png) | [![Sources multimédias – après Theme Park](docs/images/screenshots/media-after.png)](docs/images/screenshots/media-after.png) |

### Carte

| Avant | Après |
| :---: | :---: |
| [![Carte – avant Theme Park](docs/images/screenshots/map-before.png)](docs/images/screenshots/map-before.png) | [![Carte – après Theme Park](docs/images/screenshots/map-after.png)](docs/images/screenshots/map-after.png) |

### Activité

| Avant | Après |
| :---: | :---: |
| [![Activité – avant Theme Park](docs/images/screenshots/activity-before.png)](docs/images/screenshots/activity-before.png) | [![Activité – après Theme Park](docs/images/screenshots/activity-after.png)](docs/images/screenshots/activity-after.png) |

### Historique

| Avant | Après |
| :---: | :---: |
| [![Historique – avant Theme Park](docs/images/screenshots/history-before.png)](docs/images/screenshots/history-before.png) | [![Historique – après Theme Park](docs/images/screenshots/history-after.png)](docs/images/screenshots/history-after.png) |

### Profil

| Avant | Après |
| :---: | :---: |
| [![Profil – avant Theme Park](docs/images/screenshots/profile-before.png)](docs/images/screenshots/profile-before.png) | [![Profil – après Theme Park](docs/images/screenshots/profile-after.png)](docs/images/screenshots/profile-after.png) |

### Notifications

| Avant | Après |
| :---: | :---: |
| [![Notifications – avant Theme Park](docs/images/screenshots/notification-panel-before.png)](docs/images/screenshots/notification-panel-before.png) | [![Notifications – après Theme Park](docs/images/screenshots/notification-panel-after.png)](docs/images/screenshots/notification-panel-after.png) |

### Paramètres

| Avant | Après |
| :---: | :---: |
| [![Paramètres – avant Theme Park](docs/images/screenshots/settings-before.png)](docs/images/screenshots/settings-before.png) | [![Paramètres – après Theme Park](docs/images/screenshots/settings-after.png)](docs/images/screenshots/settings-after.png) |

### Panneau d’alertes des paramètres avec Theme Park

[![Panneau d’alertes des paramètres avec Theme Park](docs/images/screenshots/settings-alert-panel-after.png)](docs/images/screenshots/settings-alert-panel-after.png)

</details>

## Explorez votre style

| | |
| --- | --- |
| **Palette**<br>Choisissez Forêt, Océan, Argile ou Lavande, créez une palette à partir d’une couleur ou ajustez chaque teinte. Personnalisez les modes clair et sombre. | **Mise en forme et cartes**<br>Des lignes nettes aux formes douces : ajustez les rayons, bordures, ombres, transparence, flou et curseurs de tuiles. |
| **Sidebar, en-tête et onglets**<br>Repensez la navigation grâce aux surfaces flottantes, aux icônes personnalisées, aux dispositions et aux onglets en pilules. | **Arrière-plan**<br>Créez une ambiance cohérente avec des couleurs, des dégradés ou des images, du flou et de l’assombrissement. |
| **Graphiques**<br>Transformez les graphiques compatibles en courbes pleines, barres verticales ou horizontales. Ajustez le quadrillage, les axes et plus encore. | **Pages natives**<br>Appliquez votre style aux paramètres, au calendrier, aux tâches, aux activités, à l’historique et aux médias compatibles. |
| **Jauges**<br>Adaptez les jauges natives avec un cadran gradué, une échelle horizontale, une batterie ou un thermomètre. Activez la sélection automatique ou définissez des exceptions par entité. | **Aperçus**<br>Gardez le résultat en vue pendant vos réglages. Sur téléphone, les aperçus se réduisent au défilement. |
| **Animations**<br>Ajoutez des mouvements discrets à la navigation et aux activités en direct, en respectant les préférences de réduction des animations. | **Écran de veille et ClockFaces**<br>Transformez un écran inactif en horloge parmi 15 cadrans, avec couleurs, fonds et météo facultative. |

## Conçu pour le Home Assistant que vous utilisez déjà

- **Aucun YAML nécessaire.** Un éditeur visuel familier, des aperçus contextuels et la sauvegarde automatique.
- **Le rendu natif comme point de départ.** Activez uniquement les modules souhaités. Désactivez-les pour retrouver l’apparence native tout en conservant vos choix.
- **Gardez votre thème actuel.** Theme Park hérite de ses couleurs et de ses styles tant que vous ne modifiez pas les réglages correspondants.
- **Un style pour chaque écran.** Les préférences restent dans ce navigateur, pour votre compte Home Assistant. Personnalisez séparément votre ordinateur, tablette ou écran mural.
- **Emportez votre style.** Exportez et importez vos presets pour retrouver vos réglages sur un autre appareil.

<!-- ha-marketplace:exclude-start -->
## Premiers pas

[![Ajouter à Home Assistant avec Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=jingle-jew&repository=mha-theme-park&category=integration)

1. Cliquez sur [Ajouter à Home Assistant avec Marketplace](https://my.home-assistant.io/redirect/marketplace_repository/?owner=jingle-jew&repository=mha-theme-park&category=integration) pour ouvrir **myHA Theme Park**.
2. Installez l’intégration, puis redémarrez Home Assistant.
3. Ouvrez **Paramètres → Appareils et services → Ajouter une intégration** et recherchez **Theme Park**.
4. Dans la barre latérale, ouvrez **Theme Park** et activez votre premier module.

Vous pouvez aussi coller `https://github.com/jingle-jew/mha-theme-park` dans **Paramètres → Marketplace → Ajouter à partir d’un lien** ou suivre le [guide d’installation manuelle](docs/usage.fr.md#installation-manuelle).
<!-- ha-marketplace:exclude-end -->

## Mettre à jour ou retirer Theme Park

Installez les mises à jour dans **Paramètres → Marketplace**, puis redémarrez Home Assistant et actualisez les onglets ouverts. Pour une installation manuelle, utilisez le nouveau ZIP manuel pour remplacer le dossier de l’intégration avant de redémarrer. Les mises à jour conservent les préférences du navigateur.

Pour désinstaller, supprimez **Theme Park** dans **Appareils et services**, puis désinstallez **myHA Theme Park** dans Marketplace ou retirez son dossier si l’installation était manuelle. Redémarrez Home Assistant et actualisez les onglets ouverts. Pour effacer les préférences d’apparence de cet appareil, réinitialisez-le d’abord dans les diagnostics de Theme Park.

## En savoir plus

| | |
| --- | --- |
| [Guide d’utilisation](docs/usage.fr.md) | Installation, personnalisation, presets, récupération et désinstallation |
| [Compatibilité](docs/compatibility.fr.md) | Composants natifs pris en charge et limites |
| [Feuille de route](ROADMAP.fr.md) · [Changelog](CHANGELOG.md) | Évolution du projet |
| [Signaler un problème](https://github.com/jingle-jew/mha-theme-park/issues) | Suggestions et rapports de bogues |
| [Contribuer](CONTRIBUTING.md) · [Documentation technique](docs/architecture.fr.md) | Développement, architecture et tests |

myHA Theme Park est un projet indépendant et open source, sous [licence MIT](LICENSE). Ce n’est pas un produit officiel Home Assistant. Home Assistant conserve le contrôle de vos données, appareils et actions. Les cartes tierces et les nouvelles versions du frontend peuvent nécessiter des adaptations.
