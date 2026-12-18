# Architecture implémentée

[English](architecture.md)

Le module Python inscrit un Config Flow unique, une commande WebSocket authentifiée de migration en lecture seule et un panneau HA `panel_custom`. L’aide `frontend.add_extra_js_url` charge le module ES après connexion. Les URL de ressources incluent la version issue du manifeste. Au retrait de l’entrée, le serveur retire le panneau et l’URL ; les clients déjà chargés doivent être actualisés.

## Préférences exclusivement locales

Le registre définit les valeurs validées et leurs surfaces intrinsèques. Le runtime utilise un seul document actif par origine, navigateur et compte HA (clé locale v2). Les modes clair et sombre restent distincts. Les modules sans réglage explicite démarrent suspendus. L’interrupteur général, les révisions, la sauvegarde automatique et les réinitialisations sont locaux. Les onglets de la même origine reçoivent les événements de stockage ; Web Locks protège les écritures concurrentes quand disponible.

Au premier chargement seulement, la commande authentifiée historique `mha_theme_park/get` permet de lire les anciens documents visibles au compte courant. La migration aplatit les surcharges explicites du dashboard par défaut et du navigateur, en conservant les valeurs génériques et par mode, les valeurs nulles au sens zéro, les cartes d’icônes et les suspensions. Les autres dashboards, l’ancien document local v1 et le Store serveur restent intacts pour récupération. Les commandes de modification serveur ne sont plus enregistrées. Les nouveaux chargements ne lisent pas le Store une fois le document v2 présent. Une réinitialisation conserve un document v2 vide afin de ne pas réimporter les anciennes valeurs. Si le stockage local est indisponible, l’éditeur signale une erreur plutôt que d’écraser les données.

Les images téléversées restent hébergées par Home Assistant via son API native, seules leurs références sont locales. Les modifications en attente et les démonstrations contextuelles restent en mémoire. Il n’existe pas de session de prévisualisation sur un dashboard. Le mode de récupération d’un onglet reste dans sessionStorage.

## Application frontend

Les rôles CSS reconnus utilisent une unique feuille ajoutée à la racine du document, qui disparaît quand tous ses jetons sont retirés. Le registre et la validation limitent les valeurs injectées. Les modes peuvent suivre le thème actif à chaque changement.

Un module différé découvre les Shadow DOM ouverts et les nouveaux sous-arbres. Il retire les observateurs des composants démontés et les styles devenus inutiles. Les adaptateurs ciblent des composants HA connus, vérifient les propriétés nécessaires et traitent indépendamment styles, commandes du dashboard, icônes, graphiques, jauges et écran de veille. Le menu regroupé utilise le composant natif `ha-dropdown` et déclenche les callbacks des commandes d’origine. Le cadre adapte la géométrie de `home-assistant-main`, `ha-drawer` et `hui-root` sur Accueil et Lovelace. Le flou utilise le jeton du voile des dialogues HA.

Les graphiques utilisent les composants et données de Home Assistant. Le rendu expérimental des jauges est réservé à `dev` ; la version publique conserve leurs préférences enregistrées mais les exclut des valeurs actives, de la navigation et des transferts de presets. Leur disponibilité est définie dans `frontend/src/modules/availability.ts`.

## Activités, Historique, médias et écran de veille

Les deux réglages de présentation visent les panneaux natifs `ha-panel-logbook` et `ha-panel-history` et quelques composants descendants reconnus. Home Assistant conserve la navigation, les filtres, les requêtes, les attributions et les permissions. Les autres usages d’un graphique ou d’une chronologie reprennent leur rendu habituel.

L’écran de veille possède un contrôleur autonome : toutes les routes HA, dialogue modal, écouteurs et minuterie d’inactivité. Il libère toutes les ressources à sa désactivation et ne modifie ni la disposition ni le thème.

Les ClockFaces partagent un moteur SVG entre les miniatures et le dialogue de veille. Le modèle de sélection reste indépendant du rendu chargé à la demande. Les préférences sont locales, les données météo sont lues dans l’état HA courant, et la minuterie du dialogue actualise le rendu sans nouvelle souscription ni appel réseau supplémentaire.

Les aperçus sont contextuels : aucun dashboard d’essai ni session de prévisualisation externe. Le lecteur médias flottant conserve ses commandes natives, réserve sa propre rangée et reprend le style des cartes. Les animations des activités attendent la stabilisation des positions du virtualiseur et ne modifient ni les données ni la géométrie native.

## Listes natives flottantes

`native.floatingLists` appartient au module Global / Pages natives et reste désactivé par défaut. L’adaptateur `native-lists` transforme le `.container` de `hass-tabs-subpage-data-table` en une seule surface, espace vide et panneau de filtres desktop compris. Il réutilise la couleur, l’opacité, le flou, les bordures, l’ombre et le rayon des cartes, avec l’espacement de la sidebar flottante. L’en-tête et les onglets restent à l’extérieur. Les tableaux dans les dialogues, les feuilles mobiles et les cartes sont exclus ; les autres structures de liste conservent leur rendu natif.

Le tableau natif conserve son défilement, ses lignes virtualisées, ses en-têtes fixes et sa sélection. Sur écran étroit, le contrôle de recherche original utilise le slot de contenu et toute la rangée d’outils rejoint le slot d’en-tête natif. Les contrôles et leurs callbacks sont conservés. La désactivation, la suspension ou la sortie de page restaure les emplacements. Si HA a déjà remplacé son modèle mobile pendant un redimensionnement, le nettoyage retire la rangée déplacée devenue obsolète.
