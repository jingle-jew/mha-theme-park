# Architecture implémentée

Le module Python inscrit un Config Flow unique, des commandes WebSocket authentifiées et un panneau HA `panel_custom`. L’aide `frontend.add_extra_js_url` charge le module ES après connexion. Les URL de ressources incluent la version issue du manifeste. Au retrait de l’entrée, le serveur suspend la couche dans les clients abonnés puis retire le panneau et l’URL.

## Préférences et portée

Le registre `registry.json` fournit les types, les limites, les groupes, les portées et les modes utilisables aux deux langages. Une entrée présente contient une valeur et son application. L’absence d’entrée signifie hériter. Un profil est identifié par son propriétaire et, le cas échéant, la route du dashboard. Le Store privé ne renvoie que les profils partagés et ceux du compte courant.

Pour chaque réglage, le résolveur applique cet ordre, de la priorité la plus faible à la plus forte.

1. Partagé général
2. Partagé pour ce dashboard
3. Personnel général
4. Personnel pour ce dashboard
5. Cet appareil

Dans chaque profil, une valeur applicable au mode courant l’emporte sur la valeur générique. Les correspondances d’icônes et de couleurs de séries se superposent par identifiant. Les révisions croissantes restent en mémoire et sur disque après une remise à zéro pour détecter les écritures anciennes. Le verrou sérialise la vérification et l’enregistrement. La publication aux abonnés suit l’écriture du Store. La migration du format Store 1.1 enveloppe les anciennes valeurs sous leur portée historique dashboards. Le protocole client expose son propre numéro de schéma.

Le navigateur conserve le profil appareil dans `localStorage`, par origine et par compte. La suspension d’un onglet utilise `sessionStorage`. Les changements dans les autres onglets actualisent le profil local. La sauvegarde locale compare sa révision juste avant l’écriture. Les navigateurs avec Web Locks sérialisent aussi ces écritures entre onglets. Les navigateurs dépourvus de stockage local écrivable laissent les préférences serveur disponibles. Le brouillon et l’aperçu sont en mémoire. Un essai sur dashboard n’est actif que sur la destination choisie.

## Application frontend

Les rôles CSS reconnus utilisent une unique feuille ajoutée à la racine du document, qui disparaît quand tous ses jetons sont retirés. Le registre et la validation limitent les valeurs injectées. Les modes peuvent suivre le thème actif à chaque changement.

Un module différé découvre les Shadow DOM ouverts et les nouveaux sous-arbres. Il retire les observateurs des composants démontés et les styles devenus inutiles. Les adaptateurs ciblent des composants HA connus, vérifient les propriétés nécessaires et traitent indépendamment styles, commandes du dashboard, icônes, graphiques, jauges et mur. Les commandes de dashboard gardent les callbacks HA. Les suppressions rendent visibles les éléments d’origine.

La couche graphique transforme les options d’une instance ECharts native lorsqu’une série est compatible. Les marqueurs, intervalles et bornes viennent des données existantes. La restauration reprend les options HA de l’instance. Le SVG de l’Historique constitue un rendu autonome des réponses WebSocket, avec séries groupées par unité, segments discontinus et tableau des valeurs non sous-échantillonné. Les jauges remplacent la géométrie du composant `ha-gauge` dans une carte compatible, en laissant au composant HA le texte et à la carte les actions et les messages.

## Activité, Historique et Mur

Les vues Activité et Historique utilisent les commandes WebSocket d’HA depuis la connexion courante. Les réponses d’une requête ancienne sont ignorées après navigation ou modification des filtres. Les appels de données sont ponctuels. La vue Activité utilise le contexte fourni pour les attributions. Elle ne demande la liste des comptes qu’aux administrateurs et peut lire les profils Person accessibles.

Le mode mural a son propre contrôleur. Il utilise les routes Lovelace, une veille modale, des écouteurs bornés à sa durée d’activation et une souscription HA ciblée à un capteur binaire ou à `sun.sun`. Il restitue les éléments et libère les ressources à la sortie. Le mode de couleur agit sur un ensemble limité de rôles de surface locaux. Le choix de thème du compte reste celui d’Home Assistant.
