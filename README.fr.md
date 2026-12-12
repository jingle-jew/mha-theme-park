<p align="center">
  <img src="brand/logo@2x.png" alt="myHA Theme Park — Your Home. Your Interface." width="768">
</p>

<h1 align="center">myHA Theme Park</h1>
<p align="center"><strong>Un Home Assistant qui vous ressemble.</strong></p>
<p align="center"><a href="README.md">English</a> · <a href="#premiers-pas">Premiers pas</a> · <a href="docs/usage.fr.md">Guide d’utilisation</a></p>

**Vos dashboards. Vos appareils. Votre style.**

myHA Theme Park est un studio de personnalisation visuelle pour Home Assistant. Donnez à votre interface une apparence qui vous ressemble, sans reconstruire vos dashboards, remplacer vos cartes ou écrire du YAML. Ouvrez **Theme Park** dans la barre latérale, choisissez un module et personnalisez-le.

> Candidate à la bêta publique · Conçue pour Home Assistant 2026.12.2 · [Compatibilité](docs/compatibility.fr.md)

<!-- SCREENSHOTS: vitrine dashboard / avant et après. Insérer ici les captures réelles anonymisées dès leur réception. -->

## Explorez votre style

| | |
| --- | --- |
| **Palette**<br>Choisissez Forêt, Océan, Argile ou Lavande, créez une palette à partir d’une couleur ou ajustez chaque teinte. Personnalisez les modes clair et sombre. | **Mise en forme et cartes**<br>Des lignes nettes aux formes douces : ajustez les rayons, bordures, ombres, transparence, flou et curseurs de tuiles. |
| **Sidebar, en-tête et onglets**<br>Repensez la navigation grâce aux surfaces flottantes, aux icônes personnalisées, aux dispositions et aux onglets en pilules. | **Arrière-plan**<br>Créez une ambiance cohérente avec des couleurs, des dégradés ou des images, du flou et de l’assombrissement. |
| **Graphiques**<br>Transformez les graphiques compatibles en courbes pleines, barres verticales ou horizontales. Ajustez le quadrillage, les axes et plus encore. | **Pages natives**<br>Appliquez votre style aux paramètres, au calendrier, aux tâches, aux activités, à l’historique et aux médias compatibles. |
| **Animations**<br>Ajoutez des mouvements discrets à la navigation et aux activités en direct, en respectant les préférences de réduction des animations. | **Écran de veille et ClockFaces**<br>Transformez un écran inactif en horloge parmi 15 cadrans, avec couleurs, fonds et météo facultative. |

<!-- SCREENSHOTS: Palette / Mise en forme / pages natives / galerie ClockFaces. -->

## Conçu pour le Home Assistant que vous utilisez déjà

- **Aucun YAML nécessaire.** Un éditeur visuel familier, des aperçus contextuels et la sauvegarde automatique.
- **Le rendu natif comme point de départ.** Activez uniquement les modules souhaités ; désactivez-les pour retrouver l’apparence native sans perdre vos choix.
- **Un style pour chaque écran.** Les préférences restent dans ce navigateur, pour votre compte Home Assistant. Personnalisez séparément votre ordinateur, tablette ou écran mural.
- **Emportez votre style.** Exportez et importez vos presets pour retrouver vos réglages sur un autre appareil.

## Premiers pas

myHA Theme Park est actuellement une **candidate à la bêta**, pas encore publiée dans le catalogue HACS. Essayez-la d’abord sur une instance de test. Les archives et l’état des publications sont accessibles depuis [GitHub Actions](https://github.com/jingle-jew/mha-theme-park/actions) et [Releases](https://github.com/jingle-jew/mha-theme-park/releases).

1. Installez le ZIP manuel selon le [guide d’installation](docs/usage.fr.md#installer-la-bêta), puis redémarrez Home Assistant.
2. Accédez à **Paramètres → Appareils et services → Ajouter une intégration → Theme Park**.
3. Ouvrez **Theme Park** dans la barre latérale, activez un module et explorez ses réglages.

Après publication d’une release, le dépôt pourra aussi être ajouté à HACS comme dépôt d’intégration personnalisé. L’inclusion au catalogue HACS est une étape distincte.

## En savoir plus

| | |
| --- | --- |
| [Guide d’utilisation](docs/usage.fr.md) | Installation, personnalisation, presets, récupération et désinstallation |
| [Compatibilité](docs/compatibility.fr.md) | Composants natifs pris en charge et limites |
| [Feuille de route](ROADMAP.fr.md) · [Changelog](CHANGELOG.md) | Évolution du projet |
| [Signaler un problème](https://github.com/jingle-jew/mha-theme-park/issues) | Suggestions et rapports de bogues |
| [Contribuer](CONTRIBUTING.md) · [Documentation technique](docs/architecture.fr.md) | Développement, architecture et tests |

myHA Theme Park est un projet indépendant et open source, sous [licence MIT](LICENSE). Ce n’est pas un produit officiel Home Assistant. Home Assistant conserve le contrôle de vos données, appareils et actions. Les cartes tierces et les nouvelles versions du frontend peuvent nécessiter des adaptations.
