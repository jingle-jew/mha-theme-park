# Compatibilité et replis

La bêta cible Home Assistant 2026.11.3 et 2026.12.0. Le [bilan de tests](testing.md) distingue les combinaisons exécutées sur un vrai Core, les tests unitaires et les appareils physiques à valider.

| Surface | Condition de prise en charge | Repli |
| --- | --- | --- |
| Vue Accueil de Home Assistant (`/home`) | Les réglages ayant une portée frontend s’appliquent par les jetons que cette vue consomme | La sélection par dashboard et les adaptateurs d’en-tête, de fond et de mode mural ciblent les dashboards Lovelace |
| Palette et formes | Variables CSS du frontend et composants qui les consomment | Les cartes qui définissent leur propre jeton local ou utilisent un DOM fermé gardent leur style propre |
| Cartes, contrôles et champs | `ha-card`, champs et contrôles HA reconnus, parties CSS publiques ou sélecteurs vérifiés | Les contrôles non reconnus gardent leur rendu. Les styles des champs désactivés, invalides ou avec focus utilisent les règles HA |
| Onglets et en-tête | `hui-root`, barre d’outils et configuration des vues exposées | Les sous-vues gardent leur titre et retour natifs hors mode mural. L’éditeur Lovelace garde sa navigation. Un onglet sans icône garde son nom |
| Icônes | La destination fournit un chemin et une icône native dans une liste reconnue | La remise à zéro retire l’icône ajoutée. Les lignes d’applications externes ou de composants inconnus gardent leur icône |
| Arrière-plan Lovelace | Le fond MHA complet remplace la peinture de `hui-view-background` après choix d’un type et de ses valeurs | Si le choix est incomplet, le fond de vue, le fond Lovelace puis celui du thème restent utilisables selon la cascade HA |
| Flou et atténuation | Le flou agit sur la couche de fond, ou derrière une surface pour le flou de carte, d’en-tête ou de barre latérale | Une surface opaque masque le flou derrière elle. Modifiez l’opacité séparément si cet effet est souhaité |
| Fond d’en-tête identique à la page | Fond uni choisi dans MHA, sinon couleur de surface principale HA | Les images et dégradés restent sur le fond du dashboard |
| Cadre flottant | Conteneur Lovelace compatible, marge plafonnée à 5 % du viewport avec zones sûres | Les dialogues et tiroirs gardent leur placement HA. Les configurations complexes demandent des essais par appareil |
| Graphiques ECharts | `ha-chart-base` expose son instance et des séries compatibles | Séries catégorielles, empilées, cartes tierces et graphiques spécialisés peuvent garder leur tracé. Bars horizontal nécessite un axe compatible et est disponible dans la vue Historique |
| Band | Valeurs min/max de statistiques et intervalles réels, ou paire de séries déjà empilées et nommées par HA | Le rendu linéaire reste visible lorsqu’une borne manque |
| Jauges | Carte `hui-gauge-card` et jauge `ha-gauge` avec valeur finie, bornes cohérentes et métadonnées adaptées | Message d’indisponibilité ou jauge native. Une unité seule ne suffit pas pour certains styles comme Battery et Air |
| Détails | Fenêtre HA avec graphique historique ECharts et option explicite activée | Le reste de la fenêtre et les graphiques de composants non reconnus gardent leur rendu |
| Activité | Journal et contexte accessibles. Les avatars utilisent les images de profils Person disponibles sur la même origine | Attribution indisponible si HA ne fournit pas d’auteur. Le journal natif demeure accessible |
| Historique | Enregistreur actif et données disponibles sur la période | Les unités restent séparées. Des vides sont affichés pour les mesures absentes. Le lien natif reste disponible |
| Mur | Route Lovelace choisie par appareil et hors édition | Le panneau MHA demeure accessible. Une pause ou la sortie désactive les règles locales |
| Veille, réveil par capteur, veille de l’appareil | Navigateur avec dialogue modal, capteur binaire visible par le compte et API Wake Lock avec contexte sécurisé | Veille et sortie manuelles restent utilisables. Wake Lock s’arrête lorsque la page perd sa visibilité |
| Jour et nuit | Préférences HA, appareil, horaire local du navigateur, capteur `sun.sun` ou forçage | Le forçage ajuste les rôles de surface locaux. Les couleurs de cartes ou de fragments tiers peuvent rester celles de leur thème |
| Restauration et désinstallation | Commandes dans Diagnostics, paramètre d’URL et retrait du Config Flow | Après retrait du code et redémarrage, le frontend charge ses propres ressources. Les préférences du Store sont conservées jusqu’à effacement volontaire |

Les adaptateurs de Shadow DOM et de graphiques reposent sur des points internes. Leurs cibles et replis doivent être rejoués sur les nouvelles versions de HA avant d’élargir la compatibilité annoncée.
