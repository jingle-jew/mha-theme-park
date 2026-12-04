# MHA Theme Park

MHA Theme Park ajoute un panneau de personnalisation à Home Assistant. Vous gardez vos dashboards, vos cartes et votre thème. Chaque réglage enregistré surcharge une propriété précise et peut être retiré indépendamment.

La bêta privée `0.1.0-beta.1` cible Home Assistant 2026.11.3 et 2026.12.0. Consultez la [compatibilité](docs/compatibility.md) et la [matrice de couverture](ROADMAP.md) pour savoir quels composants ont été essayés et quels réglages conservent le rendu natif.

## Installer la bêta

Sur une instance de test, ouvrez le ZIP manuel `mha-theme-park-0.1.0-beta.1-manual.zip` et extrayez son dossier `custom_components/mha_theme_park` sous le répertoire de configuration Home Assistant.

1. Redémarrez cette instance.
2. Ouvrez **Paramètres → Appareils et services → Ajouter une intégration** et choisissez **MHA Theme Park**.
3. Ouvrez **MHA Theme Park** dans la barre latérale. Actualisez l’onglet si la barre latérale était déjà chargée.
4. Dans **Portée**, choisissez le profil à modifier. Ouvrez **Apparence** ou **Graphiques**, modifiez un réglage et choisissez **Enregistrer**.
5. **Essayer sur le dashboard** applique le brouillon dans l’onglet courant. **Terminer l’essai MHA** ramène à l’éditeur. **Annuler** écarte le brouillon. La flèche à côté d’un réglage rétablit sa valeur héritée après l’enregistrement.

Le ZIP manuel contient le dossier `custom_components`. Le ZIP `mha_theme_park.zip` a une structure différente attendue par HACS et Marketplace. La distribution locale utilise l’archive manuelle. La disponibilité via le catalogue ou **Ajouter depuis un lien** requiert une publication séparée. [Procédure Marketplace](https://contributors.home-assistant.io/marketplace/guides/releases/)

## Utiliser les profils

- **Partagé** s’applique aux utilisateurs ayant accès à la surface. Un administrateur peut le modifier.
- **Mes préférences** suit votre compte Home Assistant. Vous pouvez sélectionner un dashboard particulier en plus du profil général.
- **Cet appareil** conserve ses réglages dans ce navigateur et pour ce compte. Le mode mural utilise ce profil.
- **Application** indique si la surcharge intervient sur les dashboards ou dans tout le frontend. Certains composants existent uniquement dans Lovelace.

La résolution s’effectue réglage par réglage, du profil partagé général au profil de cet appareil. Les profils d’un dashboard prennent le dessus dans leur catégorie. Les couleurs peuvent aussi avoir une valeur claire ou sombre. La génération d’une palette est une action manuelle dans l’éditeur.

## Graphiques et données

L’intégration personnalise les graphiques et jauges de cartes compatibles. Les commandes natives des cartes restent disponibles. Les sections **Activité** et **Historique** utilisent le journal et l’enregistreur de votre instance. Elles proposent chacune un accès à la vue native.

Dans **Historique**, ajoutez plusieurs entités, choisissez la période puis chargez les données. Les unités sont affichées séparément. **Band** apparaît lorsque l’enregistreur fournit des bornes et des intervalles. **Qui l’a fait** repose sur le contexte enregistré et les profils accessibles à votre compte.

## Mode mural

Dans **Mur**, configurez les dashboards et activez le mode sur l’appareil. Le plein écran visuel masque le menu et l’en-tête selon les réglages choisis. **Pause 15 min** suspend la présentation dans cet onglet. **Quitter le mode mural** ou **Échap** ramène à l’éditeur. L’écran de veille absorbe la première interaction qui le réveille. La veille peut également être déclenchée par un délai, puis levée par un capteur binaire autorisé.

Les fonds d’image acceptent un chemin local, par exemple `/local/scene.jpg`, ou une URL HTTPS. Une image HTTPS est chargée par le navigateur depuis son hébergeur. Les réglages de la veille et du dashboard sont indépendants.

## Récupérer ou désinstaller

- Ajoutez `?mha_safe=1` à l’URL d’une page Home Assistant, ou `&mha_safe=1` si elle contient déjà des paramètres. La suspension reste active dans cet onglet jusqu’à sa réactivation dans **Diagnostics**.
- Un administrateur peut suspendre les effets pour tout le monde dans **Diagnostics**. Les préférences restent disponibles.
- Pour désinstaller, supprimez **MHA Theme Park** dans **Paramètres → Appareils et services**. Retirez ensuite son dossier sous `custom_components` et redémarrez l’instance.
- Pour effacer les réglages avant une désinstallation, réinitialisez les profils voulus dans **Portée**. La désinstallation conserve le fichier de préférences pour une éventuelle réinstallation. Pour l’effacer manuellement, sauvegardez puis retirez le fichier `.storage/mha_theme_park` pendant que l’instance est arrêtée. Les données de cet appareil peuvent aussi être retirées dans la section **Portée**.

## Développer

Avec Node.js 22.12 ou plus récent et Python 3, exécutez les commandes suivantes.

```sh
npm ci
npm run check
npm test
npm run package
```

Les archives et leurs sommes SHA-256 sont dans `dist/`. Les [tests en isolation](docs/testing.md) décrivent le banc Home Assistant et les différents navigateurs.

L’implémentation est originale et indépendante de Fluvy. Les obligations de redistribution des dépendances sont incluses dans les archives. La licence du projet reste à confirmer avant diffusion. Voir les [décisions](docs/decisions.md).
