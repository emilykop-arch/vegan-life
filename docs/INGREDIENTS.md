# État des lieux des ingrédients vegan

Dernière revue : 1er décembre 2026. On a vérifié 154 ingrédients courants de la cuisine végétale, rangés par catégorie, dans les tables de référence de l'application.

## Résumé

- **La grande majorité est déjà dans CIQUAL** (Anses 2025). C'est le cas des légumineuses courantes, des céréales, des farines, du tofu, du tempeh, du seitan, des boissons végétales, des graines, des sucres, des huiles et des épices.
- **17 ingrédients ont été ajoutés depuis la table USDA SR28.** Ils sont listés ci-dessous et signalés « USDA ».
- **Une douzaine de noms courants mènent à l'aliment de la table**, par exemple « lait de soja » vers « Boisson au soja ».
- **11 ingrédients n'existent dans aucune table officielle accessible.** Pour eux, il faut passer par « Produit de marque » ou scanner le paquet : les valeurs viennent alors de l'étiquette (Open Food Facts).

CIQUAL reste la source prioritaire. USDA ne sert que pour les aliments que CIQUAL n'a pas. Aucune valeur n'est inventée ni complétée. Les glucides USDA sont convertis comme CIQUAL (fibres retirées), et l'iode, que la table USDA ne mesure pas, reste vide.

## Ajoutés depuis USDA SR28

- Purées d'oléagineux : purée d'amande, purée de noix de cajou, purée de graines de tournesol
- Oléagineux : noix de coco râpée non sucrée, pignons de pin, pistache crue
- Légumineuses : haricot noir (sec et cuit), haricot azuki (sec et cuit), edamame (cru et cuit)
- Protéines végétales : gluten de blé (gluten vital, pour seitan maison)
- Crèmes : crème de coco
- Céréales : millet cru (CIQUAL n'avait que la farine)
- Cacao : cacao maigre en poudre non sucré, à 13,7 % de matières grasses, contre 20,6 % pour le cacao de CIQUAL. Compare avec ton étiquette.
- Caroube : farine de caroube

## Trouvés sous un autre nom

| Tu tapes | L'app propose |
|---|---|
| lait de soja, d'avoine, d'amande, de riz | Boisson au soja, à l'avoine, à l'amande, au riz (nature) |
| yaourt soja, yaourt végétal | Dessert au soja nature, fermenté |
| poudre d'amande, farine d'amande | Amande émondée (c'est la même chose moulue) |
| levure maltée, levure nutritionnelle | Levure de bière en paillettes |
| tahini, purée de sésame | Tahin ou purée de sésame |
| purée de cacahuète | Beurre de cacahuète ou pâte d'arachide |
| couscous | Semoule de blé dur crue |
| maïzena | Amidon de maïs |
| PST, protéines de soja texturées | Protéine de soja texturée |

## Absents des tables officielles

Pour ces ingrédients, utilise « Produit de marque » (recherche ou scan). Les valeurs viennent alors de l'étiquette du produit, qui donne souvent moins de vitamines et minéraux qu'une table officielle.

- Purée de noisette, purée de pistache
- Farine de coco
- Matcha en poudre (CIQUAL n'a que le thé vert infusé)
- Protéine de pois en poudre
- Sucre de coco, sucre complet type rapadura (le sucre roux est le plus proche)
- Sirop de riz
- Crème d'avoine pour la cuisine (la crème de soja est dans CIQUAL)
- Yuba (peau de tofu)
- Lentilles béluga (les lentilles vertes sèches sont les plus proches)

À savoir : beaucoup de levures nutritionnelles du commerce sont enrichies en B12. Pour que cette B12 soit comptée, choisis ton produit en « Produit de marque ».

## Classement des propositions

Quand on relie un ingrédient de recette, l'app propose d'abord la forme qu'on pèse : sèche ou crue. Par exemple, « flocons d'avoine » donne « Flocons d'avoine », puis « bouillis/cuits à l'eau ». Les formes cuites, en conserve, séchées ou surgelées passent après, sauf si tu les demandes (« flocons d'avoine bouillis »).

## Sources

- Anses, table CIQUAL 2025.
- USDA ARS, National Nutrient Database for Standard Reference, Legacy Release 28 (domaine public). Fichiers ASCII officiels récupérés depuis une copie publique sur GitHub. Les empreintes SHA-256 sont dans `src/data/generated/usda-complement.json`, et l'extraction est faite par `scripts/build-usda.py`.
- Open Food Facts (ODbL) pour les produits de marque.
