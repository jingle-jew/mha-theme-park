# Compatibilité et replis

La bêta cible Home Assistant 2026.11.3 et 2026.12.0. Le [bilan de tests](testing.md) distingue les combinaisons exécutées sur un vrai Core, les tests unitaires et les appareils physiques à valider.

| Surface | Condition de prise en charge | Repli |
| --- | --- | --- |
| Vue Accueil de Home Assistant (`/home`) | Le tableau de bord Accueil est proposé dans le profil par dashboard et possède son propre `hui-root` | Accueil expose ses commandes natives, selon les droits du compte |
| Palette et formes | Variables CSS du frontend et composants qui les consomment | Les cartes qui définissent leur propre jeton local ou utilisent un DOM fermé gardent leur style propre |
| Cartes, contrôles et champs | `ha-card`, champs et contrôles HA reconnus, parties CSS publiques ou sélecteurs vérifiés | Les contrôles non reconnus gardent leur rendu. Les styles des champs désactivés, invalides ou avec focus utilisent les règles HA |
| Onglets et en-tête | `hui-root`, barre d’outils et configuration des vues exposées. Le menu regroupé utilise `ha-dropdown` | Les sous-vues gardent leur titre et retour natifs hors mode mural. L’éditeur Lovelace garde sa navigation. Un onglet sans icône garde son nom |
| Boutons de la barre latérale | Les liens HA utilisent `ha-list-item-button` | Les composants externes qui dessinent leur propre sélection gardent leur forme |
| Icônes | La destination fournit un chemin et une icône native dans une liste reconnue | La remise à zéro retire l’icône ajoutée. Les lignes d’applications externes ou de composants inconnus gardent leur icône |
| Arrière-plan Lovelace | Le fond MHA complet remplace la peinture de `hui-view-background` après choix d’un type et de ses valeurs | Si le choix est incomplet, le fond de vue, le fond Lovelace puis celui du thème restent utilisables selon la cascade HA |
| Flou et atténuation | Le flou agit sur la couche de fond, ou derrière une surface pour le flou de carte, d’en-tête ou de barre latérale | Une surface opaque masque le flou derrière elle. Modifiez l’opacité séparément si cet effet est souhaité |
| Fond d’en-tête identique à la page | Fond uni choisi dans MHA, sinon couleur de surface principale HA | Les images et dégradés restent sur le fond du dashboard |
| Cadre flottant | Enveloppe de Home Assistant sur Accueil et Lovelace, marge plafonnée à 4 % des dimensions du viewport avec zones sûres | Les dialogues gardent leur placement HA. Les zones sûres d’un appareil physique restent à essayer |
| Flou des dialogues | Voile d’un `ha-dialog`, d’une feuille adaptative ou d’un tiroir modal compatible avec `backdrop-filter` | Les fenêtres qui utilisent leur propre voile gardent le rendu exposé par leur composant |
| Activité | Panneau natif `/logbook` et chronologie HA. Les événements, leurs attributions et les filtres suivent le journal du compte | La vue native reste utilisable si un détail visuel change dans une autre version de Home Assistant |
| Historique | Panneau natif `/history` et enregistreur actif. Les groupes de graphiques conservent les unités et outils fournis par HA | Les graphiques gardent leur rendu natif si leur type est incompatible |
| Mur | Route Accueil ou Lovelace choisie par appareil et hors édition | Le panneau MHA demeure accessible. Une pause ou la sortie désactive les règles locales |
| Veille, réveil par capteur, veille de l’appareil | Navigateur avec dialogue modal, capteur binaire visible par le compte et API Wake Lock avec contexte sécurisé | Veille et sortie manuelles restent utilisables. Wake Lock s’arrête lorsque la page perd sa visibilité |
| Jour et nuit | Préférences HA, appareil, horaire local du navigateur, capteur `sun.sun` ou forçage | Le forçage ajuste les rôles de surface locaux. Les couleurs de cartes ou de fragments tiers peuvent rester celles de leur thème |
| Restauration et désinstallation | Commandes dans Diagnostics, paramètre d’URL et retrait du Config Flow | Après retrait du code et redémarrage, le frontend charge ses propres ressources. Les préférences du Store sont conservées jusqu’à effacement volontaire |

Les adaptateurs de Shadow DOM et de graphiques reposent sur des points internes. Leurs cibles et replis doivent être rejoués sur les nouvelles versions de HA avant d’élargir la compatibilité annoncée.

Les indications héritées de l’éditeur utilisent les variables du thème HA actif et les replis des composants natifs vérifiés. L’opacité correspond à l’alpha du fond, sans atténuer le texte. Les ombres CSS personnalisées et les filtres composés sont affichés tels quels ; ils ne sont pas assimilés à un préréglage MHA. Une valeur qui dépend d’un composant ou de la configuration reste signalée comme native. Les styles locaux propres à une carte, notamment via card-mod, ne constituent pas une valeur globale de thème. Une valeur native dépassant les limites d’un réglage MHA peut être indiquée sans devenir une surcharge valide.
