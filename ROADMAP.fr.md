# Couverture et feuille de route

[English](ROADMAP.md)

Périmètre de la candidate 0.1.0-beta.15. Une fonction implémentée n’est pas
nécessairement validée sur toutes les versions et tous les clients HA ;
consultez les [tests](docs/testing.fr.md).

| Domaine | Périmètre implémenté |
| --- | --- |
| Installation | Config Flow natif, panneau latéral, installation initialement inactive |
| Préférences | Surcharges locales, modes clair/sombre, sauvegarde automatique, suspension, réinitialisation et migration |
| Palette et mise en forme | Variables natives, aperçus contextuels, presets, couleurs typées, rayons et surfaces |
| Cartes et tuiles | Opacité, flou, ombres, bordures, curseurs Natif/OneUI/Material |
| Barre latérale et en-tête | Position, surfaces flottantes, onglets, commandes natives regroupées et cadre |
| Pages natives | Activités, Historique, calendrier, tâches, médias, paramètres et alertes |
| Graphiques et jauges | Séries compatibles, agrégation, familles graphiques et repli natif |
| Animations | Icônes de navigation, transitions des nouvelles activités, réduction des mouvements |
| Écran de veille | Délai, 15 ClockFaces, fonds, météo, déplacement OLED |
| Transfert et diagnostic | Presets JSON, variables YAML compatibles, mode sans échec et récupération |

## Prochaines étapes

- Étendre la couverture des navigateurs et des appareils Companion physiques.
- Valider d’autres familles de cartes natives et tierces avec des fixtures reproductibles.
- Mesurer les historiques volumineux, l’accessibilité et les appareils modestes.
- Tester les futures versions du frontend avant d’étendre la compatibilité annoncée.
- Publier uniquement après autorisation ; l’acceptation dans le catalogue HACS est distincte.
