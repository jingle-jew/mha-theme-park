# Reprise du correctif d’en-tête

## Demande de Julien

Avec la barre latérale flottante, « Fond identique à la page » doit donner un en-tête entièrement transparent. Quand le réglage est désactivé, la couleur d’en-tête doit former un bandeau sur toute la largeur, prolongé par un cadre fin sur les trois autres côtés. Les deux captures du 5 décembre sont dans le fil de conversation. La seconde montre la forme du cadre voulue. Le contraste des textes et des icônes doit continuer à s’adapter lorsque l’en-tête transparent survole un fond natif.

## État local

- `frontend/src/adapters/styles.ts` contient la première implémentation des deux états. Elle respecte le réglage effectif, y compris la valeur héritée visible dans l’éditeur. L’en-tête transparent enlève le filtre de flou ainsi que le fond. L’état distinct utilise `::before` pour le bandeau pleine largeur et `::after` pour les trois côtés de 5 px. Les deux décorations ignorent les clics et sont exclues en mode édition.
- `frontend/src/adapters/native-background.ts` conserve l’échantillonnage des fonds natifs pour choisir le texte noir ou blanc lorsque l’en-tête est transparent. Le repli utilise une ombre sur le texte et les icônes. L’ancien bandeau teinté et le contour déclenché par la présence d’une image ont été retirés de cet adaptateur.
- `frontend/src/adapters/sidebar.ts` ne définit plus les deux variables du précédent contour local. Les en-têtes des pages natives étaient hors du changement.
- `tests/e2e/beta.spec.ts` a été mis à jour pour vérifier les deux états, la priorité de « Fond identique à la page » même si une couleur reste enregistrée, les bords de 5 px et le contraste clair/sombre. Les fixtures de vues claires et sombres sont déjà dans `tests/lab/alternate.yaml`.

## Vérifications à reprendre

La commande `npm run check && npm test && npm run package && git diff --check` avait été lancée au moment de l’arrêt. Son résultat n’a pas été vérifié. Relancer au besoin, puis charger le paquet dans les bancs isolés 18130 (Core 2026.12.0) et 18131 (Core 2026.11.3). Exécuter au moins les scénarios Playwright « floating sidebar keeps », « native dashboard backgrounds » et « returns to idle », idéalement sous Chromium, Firefox et WebKit. Inspecter une capture du cadre pour vérifier le raccord bandeau/côtés aux coins, avec et sans le cadre flottant général. Vérifier également le tiroir mobile et le cas où la couleur distincte ou l’opacité est transparente. Mettre à jour `docs/testing.md` après les essais, car la section sur les fonds Lovelace décrit encore le comportement précédent.

Les modifications sont locales et non commitées. L’instance de Julien utilise toujours la version précédente, qui active le bandeau teinté et le filet en fonction de la présence d’un fond natif. Aucun déploiement ni redémarrage n’a été lancé pour cette correction. Le dépôt contient d’autres modifications préexistantes, à conserver.
