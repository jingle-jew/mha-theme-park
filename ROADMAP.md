# Couverture de la bêta privée

Les états suivent le niveau de preuve disponible pour chaque ligne. **Testé** désigne une vérification automatisée ou locale hors du frontend Home Assistant réel. **Validé sur Home Assistant réel** désigne une observation dans l’instance de test et sur les clients listés dans [Testing](docs/testing.md). Une ligne **Partiellement compatible** inclut une capacité opérationnelle et un périmètre limité.

| Domaine | Fonctionnalité | État | Périmètre ou vérification |
| --- | --- | --- | --- |
| Amorçage | Installation Config Flow, menu et module ES | Validé sur Home Assistant réel | Installation depuis ZIP et ouverture du panneau |
| Différentiel | Installation vide, héritage, combinaison et suppression individuelle | Validé sur Home Assistant réel | Styles explicites et nettoyage des surcharges |
| Différentiel | Valeurs `false`, `0`, `0px`, transparent | Validé sur Home Assistant réel | Les essais HA couvrent les booléens et les zéros explicites. Une valeur transparente est couverte par les tests du registre et du moteur. |
| Palette | Primaire, accent, textes, fonds, cartes, bordures et états | Implémenté | Rôles CSS HA explicites |
| Palette | Clair et sombre, changement de thème à chaud | Validé sur Home Assistant réel | Modèle à deux modes et couleurs indépendantes |
| Palette | Génération à la demande | Testé | Tous les rôles du registre, avec brouillon |
| Formes | Cartes, tuiles, boutons, puces, badges et champs | Partiellement compatible | Composants ciblés et jetons connus |
| Surfaces | Fond, opacité, transparence, flou, bordures, ombres | Partiellement compatible | Cartes, barre latérale et en-tête Lovelace |
| Contrôles | Variantes de boutons, puces et badges, états actifs, inactifs et survol | Partiellement compatible | Contrôles natifs exposant les attributs et parties attendus |
| Onglets | Hérité, natif, souligné, pills, masqué | Implémenté | Le mode masqué et l’accès aux autres vues ont été vérifiés avec le menu Vues. Les styles visuels suivent le composant natif. |
| Onglets | Nom, icône ou les deux | Partiellement compatible | Utilise l’icône configurée et conserve le nom quand elle manque |
| Titre | Afficher ou masquer le nom natif du dashboard | Implémenté | Aucun changement de configuration Lovelace |
| En-tête | Fond de la page, regroupement des actions et séparateur | Partiellement compatible | En-tête Lovelace et actions reconnues, édition native |
| Barre latérale | Surface et séparateurs | Implémenté | Shell du frontend |
| Champs | Hérité, natif, Soft, Outline et Filled | Partiellement compatible | Intérieurs compatibles. Les états focus, erreur et désactivé gardent leur style natif |
| Arrière-plan | Hérité, uni, dégradé, image, atténuation et flou | Implémenté | Atténuation et flou sur la couche de fond |
| Graphiques | Classic, Soft, Glow, Minimal, Step | Validé sur Home Assistant réel | Variantes de la vue Historique et transformation Step sur ECharts natif. |
| Graphiques | Bars, Columns | Partiellement compatible | Barres horizontales dans Historique, colonnes sur les axes natifs compatibles |
| Graphiques | Band | Partiellement compatible | Min/max et intervalles réels dans Historique, statistiques natives déjà structurées en bande |
| Graphiques | Épaisseur, remplissage, dégradé, halo, grille, points finaux, arrondis, temps, animation et couleurs | Partiellement compatible | Paramètres appliqués selon le type de série |
| Jauges | Ticks, Dial, Ring, Ruler, Liquid | Validé sur Home Assistant réel | Géométries SVG essayées sur les cartes Gauge du banc. |
| Jauges | Thermo, Tank, Battery, Pulse, Air, Sun | Partiellement compatible | Les six styles ont été essayés sur des cartes du banc avec les métadonnées adaptées. Le repli Battery sur un autre capteur est vérifié. |
| Jauges | Valeurs, unités, bornes, seuils, actions et indisponibilité | Implémenté | Le texte, les interactions et les messages viennent de la carte HA |
| Portée | Dashboards, frontend, dashboards sélectionnés | Validé sur Home Assistant réel | Résolution par route et par réglage |
| Portée | Partagé, dashboard partagé, utilisateur, utilisateur sur dashboard, appareil | Validé sur Home Assistant réel | Les tests de résolution couvrent les cinq couches. Le banc vérifie les écritures partagées, les profils personnels, l’appareil et l’isolation entre comptes. |
| Cadre flottant | Activation, marges, rayon, bordure et zones sûres | Partiellement compatible | Conteneur Lovelace, marges plafonnées à la largeur disponible |
| Icônes | Remplacement et restauration de la barre latérale et de Paramètres | Partiellement compatible | Remplacement et restauration vérifiés dans la barre latérale et Paramètres. Les destinations compatibles fournissent une icône remplaçable. |
| Activité | Événements, filtres, navigation temporelle et entités | Validé sur Home Assistant réel | Événements enregistrés et filtre d’entité validés. Vue additionnelle et lien vers le journal natif. |
| Activité | Qui l’a fait, utilisateurs, avatar et contexte de script ou d’automatisation | Partiellement compatible | Données présentes et autorisées par HA. Profil inaccessible ou attribution indisponible explicités |
| Historique | Entités, périodes, états, statistiques, unités et retour natif | Validé sur Home Assistant réel | Mesures, états et statistiques en plusieurs unités. Requêtes ponctuelles et tableau des valeurs enregistrées. |
| Détails | Surcharge de la portion graphique d’une entité | Partiellement compatible | Transformation et retour au tracé natif validés sur un capteur numérique. Les autres dialogues dépendent du composant graphique exposé. |
| Mur | Appareil, dashboards, plein écran visuel, menu, en-tête, pause et sortie | Validé sur Home Assistant réel | Masquage, sortie, pause et reprise après rechargement du client de test. |
| Mur | Veille, délai, horloge, fond, assombrissement, essai, réveil et Wake Lock | Partiellement compatible | Veille modale, capteur binaire autorisé, Wake Lock soumis au navigateur et à la visibilité |
| Mur | Retour de sous-vue natif, bouton ou masqué | Validé sur Home Assistant réel | Le bouton suit le retour Lovelace, avec l’accès à la sortie murale. |
| Mur | Source HA, système, horaire, soleil ou mode forcé | Partiellement compatible | Couleurs de surface locales, thème du compte inchangé |
| Mur | Assombrissement et fond mural indépendants | Implémenté | Couches réversibles, fond de veille dédié |
| Éditeur | Apparence, Graphiques, Portée, Mur et diagnostics | Implémenté | Contrôles générés à partir du registre |
| Éditeur | Aperçus, essai en contexte, annulation et enregistrement | Validé sur Home Assistant réel | Brouillon distinct, essai sur dashboard et restauration lors d’un nouvel affichage de l’éditeur. |
| Éditeur | Réinitialisation individuelle, par groupe et section, complète avec confirmation | Testé | Réinitialisation globale par propriétaire avec contrôle de révisions |
| Stockage | Documents clairsemés, schéma, migration, validation, abonnements et redémarrage | Validé sur Home Assistant réel | Les révisions et les surcharges réapparaissent après redémarrage. La migration est couverte par les tests Python. |
| Stockage | Permissions, isolation, écritures concurrentes | Validé sur Home Assistant réel | Deux comptes du banc et une paire d’écritures sur la même révision. |
| Compatibilité | Clair, sombre et thème personnalisé | Validé sur Home Assistant réel | Voir les combinaisons effectivement essayées dans Testing |
| Compatibilité | Cartes tierces, Companion et appareils physiques | Partiellement compatible | Repli prévu. Validation sur matériel à faire |
| Sécurité | Entrées typées, coupure générale, récupération et diagnostics sans identifiants | Testé | Serveur authentifié, suspension par onglet, diagnostic sans export de données |
| Performance | Chargement différé, animations réduites, arrêt des effets et observateurs | Testé | Mesures et résultats détaillés dans Testing |
| Distribution | ZIP manuel, ZIP HACS et Marketplace, build, CI et Hassfest | Testé | Archives locales. Les canaux de publication restent soumis à autorisation |
| Distribution | Licence définitive | Bloqué | Décision du propriétaire requise avant diffusion |

## Suites proposées

- Tester les gestes, la mise en veille système et le retour des sous-vues sur une tablette murale et dans Companion.
- Élargir les cibles compatibles avec des fixtures pour chaque famille de carte tierce ou de champ.
- Mesurer les grandes installations, les historiques denses sur matériel modeste et l’accessibilité avec lecteur d’écran.
- Rejouer la suite contre la prochaine version de Home Assistant avant d’élargir la plage annoncée.
