# MHA Theme Park

[English](README.md)

![MHA Theme Park](brand/logo.png)

**Personnalisez Home Assistant lui-même, sans remplacer vos dashboards.** MHA Theme Park ajoute un studio de personnalisation d’apparence native. Gardez vos dashboards, cartes et thème existants. Modifiez uniquement les propriétés souhaitées et suspendez chaque module indépendamment, sans réécrire le YAML Lovelace.

La candidate à la bêta publique `0.1.0-beta.15` cible Home Assistant 2026.12.2, avec une couverture antérieure de 2026.11.3 et 2026.12.0. Les composants essayés et leurs limites sont décrits dans la [compatibilité](docs/compatibility.fr.md) et la [matrice de couverture](ROADMAP.fr.md).

## Installer la bêta

Sur une instance de test, ouvrez le ZIP manuel `mha-theme-park-0.1.0-beta.15-manual.zip` et extrayez son dossier `custom_components/mha_theme_park` sous le répertoire de configuration Home Assistant. Pour mettre à jour la bêta, remplacez le dossier de l’ancienne version puis redémarrez Home Assistant. L’entrée et les profils enregistrés sont réutilisés.

1. Redémarrez cette instance.
2. Ouvrez **Paramètres → Appareils et services → Ajouter une intégration** et choisissez **Theme Park**.
3. Ouvrez **Theme Park** dans la barre latérale. Actualisez l’onglet si la barre latérale était déjà chargée.
4. Sur la page d’accueil **Theme Park**, ouvrez le module souhaité. **Palette** et **Mise en forme** regroupent notamment les couleurs et les rayons. **Les deux** applique les couleurs aux modes clair et sombre. Sélectionnez **Clair** ou **Sombre** pour modifier un mode à la fois.
5. Les choix sont enregistrés automatiquement sur cet appareil. Les aperçus contextuels montrent les styles sélectionnés ; ouvrez normalement votre dashboard pour les voir appliqués.

Le ZIP manuel contient le dossier `custom_components`. Le ZIP `mha_theme_park.zip` a une structure différente attendue par HACS et Marketplace. La distribution locale utilise l’archive manuelle. Après publication d’une release GitHub, le dépôt pourra être ajouté comme dépôt personnalisé de type Intégration dans HACS. Cette bêta ne figure pas encore au catalogue HACS par défaut. La disponibilité dans les catalogues nécessite une publication séparée. [Procédure Marketplace](https://contributors.home-assistant.io/marketplace/guides/releases/)

## Personnaliser cet appareil

MHA enregistre automatiquement les surcharges explicites dans ce navigateur, séparément pour chaque compte Home Assistant et origine. Il n’existe plus de portée partagée, personnelle ou par dashboard. Les fonctions propres aux dashboards restent limitées à ces surfaces ; les autres suivent l’interface entière. Les valeurs claires et sombres sont conservées.

Au premier chargement du modèle de préférences locales, MHA fusionne les anciennes préférences du dashboard par défaut avec celles de l’appareil, suivant l’ancienne priorité. Les anciennes données serveur et locales restent intactes. Les réglages spécifiques aux autres dashboards ne sont pas repris automatiquement. Une réinitialisation locale ne réexécute pas cette migration. Utilisez les presets JSON pour transférer les réglages à un autre navigateur.

Dans **Cartes → Style des curseurs de tuile**, choisissez **Natif** pour le rendu Home Assistant, **OneUI** pour arrondir la piste en pilule ou **Material** pour la piste segmentée et la poignée verticale de Material Design 3. Avec Material, les curseurs à dégradé comme la température de couleur gardent leur rendu Home Assistant.

Dans **Global → Pages natives**, activez **Mise en forme des listes de tâches** pour arrondir les listes, masquer leurs séparateurs et mettre en valeur la création d’une liste.

Les contrôles affichent leurs valeurs héritées : couleurs, rayons, bordures, opacité du fond, flou et ombres du thème HA actif. Les contrôles non modifiés reflètent les valeurs natives observées lorsqu’elles sont disponibles. Une valeur inconnue ne devient pas une surcharge. Ces indications ne créent aucune surcharge enregistrée. Une valeur native qui varie selon les composants ou la configuration est signalée ; une ombre personnalisée conserve sa définition CSS dans la liste.

## Interface et pages natives

Dans **Global**, réglez le cadre flottant ; dans **Mise en forme**, le flou derrière les dialogues ; dans **En-tête**, le regroupement des actions. Les boutons de la barre latérale suivent le **Rayon des boutons** dans **Mise en forme**.

Dans **Sidebar**, activez **Barre latérale flottante** pour détacher la barre des bords de l’écran. Le rayon des coins suit le thème actif tant que vous ne le personnalisez pas. Vous pouvez ajuster l’épaisseur et la couleur du contour, ainsi que l’ombre. Le **Titre de la barre latérale** s’affiche dans la barre déployée, avec ou sans mode flottant.

Dans **Global → Pages natives**, activez la mise en forme des Activités, de l’Historique, des tâches ou du calendrier, le lecteur médias flottant, les cartes des paramètres sur mobile, les icônes des paramètres ou les alertes repliables. Les cartes des paramètres retrouvent leurs coins arrondis et leurs marges jusqu’à 600 px de largeur. Le lecteur flottant reprend l’apparence et l’ombre des cartes. Dans **Animations**, activez le mouvement des icônes ou le fondu et le glissement des nouvelles activités. La durée est commune et les préférences de réduction des animations sont respectées. Les filtres, données et commandes restent natifs.

Dans **Arrière-plan**, une couleur, un dégradé ou une image globale s’applique aux dashboards et aux pages natives de Home Assistant. Le flou et l’atténuation agissent sur le fond. Les préférences globales existantes sont conservées ; les surcharges propres à un dashboard restent locales. La suspension ou la réinitialisation du module restaure le fond natif. Les applications externes intégrées et les contenus opaques comme les cartes géographiques gardent leur propre rendu.

## Graphiques et jauges

Le module **Graphiques** propose Natif, Plein, Barres verticales et Barres horizontales. Les options indépendantes contrôlent le quadrillage, les axes, le tracé, le remplissage et les info-bulles. Le module **Jauges** propose Natif, Graduée, Slider vertical et Slider horizontal, ainsi que des familles contextuelles compatibles comme les thermomètres et les réservoirs. Les sliders sont des indicateurs, pas des commandes d’entités. Les composants incompatibles gardent leur rendu HA. La transposition horizontale neutralise le zoom horizontal natif jusqu’au retour à un autre style.

Les séries temporelles numériques compatibles peuvent être regroupées avec les courbes comme avec les barres selon la place disponible et la période du graphique. L’intervalle manuel (5 à 240 minutes), la méthode (moyenne des échantillons, minimum, maximum, dernière valeur ou somme) et l’espacement (30 % par défaut) sont réglables. La somme doit être réservée aux quantités additives ; les températures, puissances instantanées et compteurs cumulatifs ne doivent pas être additionnés. Les horodatages des barres représentent le centre de leur intervalle. Les données Recorder ne sont jamais réécrites. Les séries incompatibles ou déjà agrégées gardent leur comportement natif lorsque nécessaire. Les séries complexes conservent leurs valeurs d’origine.

## Modules, variables et transferts

Les changements sont enregistrés automatiquement sur cet appareil. La suspension conserve les surcharges enregistrées mais retire les effets du module. Le module **Avancé** inspecte les variables CSS accessibles et accepte des surcharges validées ; les variables associées à un réglage typé peuvent rediriger vers leur module.

**Importer / exporter** permet de sélectionner des modules pour exporter les surcharges enregistrées de cet appareil en JSON. Un import présente les changements à confirmer avant enregistrement local. L’export YAML ne contient que les variables compatibles, pas une copie complète du thème actif ; consultez son rapport de compatibilité. Les effets propres à MHA exigent toujours l’intégration.

## Écran de veille

Dans **Écran de veille**, activez le module pour cet appareil et choisissez le délai d’inactivité, l’horloge, l’assombrissement et le fond. La veille couvre toute l’interface Home Assistant, avec une pause pendant l’édition Lovelace. Elle absorbe la première interaction qui la réveille. Le premier démarrage laisse le module suspendu. La configuration reste locale à ce compte et navigateur.

Les fonds d’image acceptent un chemin local, par exemple `/local/scene.jpg`, ou une URL HTTPS. Une image HTTPS est chargée par le navigateur depuis son hébergeur. Les anciennes préférences de veille du mode mural sont reprises ; les fonctions de plein écran, de masquage, de verrouillage de l’écran et de gestion jour/nuit sont retirées.

La galerie ClockFaces propose quinze cadrans : Classic, Air, Outline, Editorial, Stack, Monolith, Split, Aurora, Dial, Dot, Flip, Orbit, Eclipse, Horizon et Liquid Glass. La palette, les deux couleurs, la taille, l’opacité, la position verticale, la date et le format horaire sont personnalisables. Le fond artistique est facultatif ; lorsqu’il est désactivé, le fond configuré de la veille reste utilisé. Classic reste le cadran par défaut. L’option météo affiche l’état et la température d’une entité `weather.*` choisie, dans son unité native, sans API supplémentaire. L’affichage météo disparaît si l’entité n’est plus disponible. La protection OLED déplace légèrement le cadran chaque minute ; elle réduit l’immobilité du cadran sans garantir l’absence de marquage, notamment pour les fonds statiques.

## Récupérer ou désinstaller

- Ajoutez `?mha_safe=1` à l’URL d’une page Home Assistant, ou `&mha_safe=1` si elle contient déjà des paramètres. La suspension reste active dans cet onglet jusqu’à sa réactivation dans **Diagnostics**.
- L’interrupteur général de **Diagnostics** suspend les effets sur cet appareil seulement. Les préférences restent disponibles.
- Pour désinstaller, supprimez **Theme Park** dans **Paramètres → Appareils et services**. Retirez ensuite son dossier sous `custom_components` et redémarrez l’instance.
- Pour effacer les réglages avant une désinstallation, réinitialisez cet appareil dans **Diagnostics**. La désinstallation conserve le fichier de préférences pour une éventuelle réinstallation. Pour l’effacer manuellement, sauvegardez puis retirez le fichier `.storage/mha_theme_park` pendant que l’instance est arrêtée. Rechargez les autres onglets après désinstallation.

## Développer

Avec Node.js 22.12 ou plus récent et Python 3, exécutez les commandes suivantes.

```sh
npm ci
npm run check
npm test
npm run package
```

Les archives et leurs sommes SHA-256 sont dans `dist/`. Les [tests en isolation](docs/testing.fr.md) décrivent le banc Home Assistant et les différents navigateurs.

L’implémentation est originale. Les obligations de redistribution des dépendances sont incluses dans les archives. Le projet est distribué sous [licence MIT](LICENSE). Voir les [décisions](docs/decisions.fr.md).
