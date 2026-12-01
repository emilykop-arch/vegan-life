# Données, sources et règles de calcul

## Composition des aliments : CIQUAL 2025

- Source : Anses, *Table de composition nutritionnelle des aliments Ciqual*, version 2025 (fichier `CIQUAL2025_FR_2025_11_03.csv`), https://ciqual.anses.fr/
- Récupération : le site de l’Anses n’était pas joignable depuis l’environnement de développement ; le fichier a été pris sur le miroir publié par Open Food Facts (dépôt GitHub `openfoodfacts/openfoodfacts-server`). Empreinte SHA-256 : `013a82d94e7c29a165a25494dd9ad45cfed64de902602c2e479a4a06ea23990a`. À recouper avec le fichier officiel quand c’est possible.
- Licence : Licence Ouverte / Etalab 2.0 (citer la source : « Anses. 2025. Table de composition nutritionnelle des aliments Ciqual »).
- Sélection : 1 476 aliments végétaux sur 3 484 ; 553 produits transformés portent la mention « à vérifier » (classement automatique d’après le nom et le groupe).
- Colonnes d’énergie (kJ, kcal) : **non importées**.

## Produits du commerce : Open Food Facts

Interrogé à la demande depuis l’appareil (code-barres). Base collaborative sous licence ODbL : qualité variable selon les fiches. Les valeurs sont converties (g → mg ou µg selon le nutriment), l’énergie est ignorée, la date de la fiche et sa référence sont conservées. Rien n’est enregistré sans relecture.

## Règles de calcul

| Situation | Traitement |
|---|---|
| Teneur absente | Ni zéro ni estimation : le total est marqué « partiel » et l’aliment listé |
| « traces » | Fourchette de 0 à un seuil, affichée « ≈ » |
| « < x » | Fourchette de 0 à x |
| Aliment sans quantité | Noté dans le journal mais exclu des sommes, signalé « non quantifié » |
| Volume (ml, cuillères, tasse) | Converti en grammes seulement si la densité est connue (eau, boissons, soupes : densité 1 ; sinon valeur saisie par la personne) |
| Pièce | Convertie seulement si la masse unitaire est renseignée |
| Moyennes | Calculées sur les jours renseignés uniquement ; nombre de jours et jours partiels affichés |

## Références nutritionnelles

- Anses (2021), *Références nutritionnelles en vitamines et minéraux* (page vérifiée en ligne).
- EFSA (2017), *Dietary Reference Values for nutrients — Summary report* (protéines 0,66 / 0,83 g/kg/j, fibres 25 g/j).
- Le manganèse n’a pas de référence retenue ; les références en oméga-3 n’ont pas été vérifiées et ne sont donc pas affichées.
- Les repères « source de » suivent le règlement (CE) 1924/2006 (≥ 15 % des valeurs de référence du règlement (UE) 1169/2011 pour 100 g ; ALA ≥ 0,3 g ; fibres ≥ 3 g).

## Encyclopédie et règles d’association

Les fiches et règles d’association sont qualitatives, avec un niveau de preuve indiqué. **Les références bibliographiques de `src/knowledge/references.ts` ont été rédigées sans accès aux articles en ligne : leurs références exactes (volumes, pages, DOI) sont à vérifier avant toute diffusion publique.** Les textes ne citent aucun taux d’absorption.

## Produits de marque

- Scan d’un paquet : caméra arrière en direct ou photo du code-barres. Lecteur natif du navigateur quand il existe, sinon lecteur ZXing en WebAssembly (paquet `barcode-detector`, licence MIT) servi par l’application elle-même, ce qui le fait fonctionner sur Safari iPhone. Le code lu est cherché dans Open Food Facts ; un produit inconnu propose la saisie depuis l’étiquette.
- Recherche par nom ou marque dans Open Food Facts (produits vendus en France ou en Allemagne ; nom allemand utilisé quand il n’y a pas de nom français). Les produits que l’analyse des ingrédients d’OFF classe « non végétaliens » sont écartés, sauf label vegan explicite ; les produits labellisés passent en premier, les incertains sont signalés « à vérifier ».
- Saisie manuelle depuis l’étiquette : seules les valeurs saisies sont enregistrées ; le sel est converti en sodium (sodium = sel ÷ 2,5, règlement 1169/2011).

## Recettes

Le carnet ne contient que les recettes de l’utilisatrice (les 12 recettes de départ des premières versions sont retirées automatiquement si elles n’ont pas été modifiées).


## Complément USDA (SR28)

17 ingrédients végétaux absents de CIQUAL (purées d'oléagineux, haricots noirs et azuki, edamame, gluten de blé, cacao maigre, etc.) viennent de la table USDA SR28 (domaine public). On les reconnaît à l'identifiant `usda:<code NDB>` et à la mention de la source sur leur fiche. Ils sont extraits par `scripts/build-usda.py` vers `src/data/generated/usda-complement.json`, avec les empreintes des fichiers sources. Ils ne remplacent jamais un aliment CIQUAL. Le détail des catégories vérifiées et des manques restants est dans [INGREDIENTS.md](INGREDIENTS.md).
