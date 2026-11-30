# Architecture

## Principes

1. **Local d’abord** : toutes les données restent sur l’appareil (IndexedDB). Pas de serveur, pas de compte.
2. **Calculs déterministes** : les apports sont calculés par un moteur TypeScript testé, jamais par une IA.
3. **Aucune donnée inventée** : une teneur absente reste absente (total signalé « partiel »), jamais remplacée par zéro.
4. **Aucun comptage d’énergie** : les colonnes d’énergie CIQUAL ne sont pas importées ; aucune notion de calorie ni d’objectif n’existe dans le modèle de données. Le profil peut contenir un poids actuel (une seule valeur, sans historique) qui sert uniquement à convertir le repère protéines exprimé en g/kg ; il n’est jamais suivi ni affiché comme une donnée à faire évoluer.
5. **IA facultative et interchangeable** : l’application fonctionne sans fournisseur ; un adaptateur unique permet d’en brancher un.

## Pile technique

| Rôle | Choix | Pourquoi |
|---|---|---|
| Interface | React 18 + TypeScript strict, Vite 5 | Écosystème standard, build statique rapide |
| Navigation | react-router-dom 6 (HashRouter) | Fonctionne sur n’importe quel hébergement statique |
| Base locale | Dexie 4 (IndexedDB) + dexie-react-hooks | Persistance durable, requêtes indexées, affichage réactif |
| Validation | zod | Import de sauvegardes sûr |
| Hors ligne | vite-plugin-pwa (Workbox) | Installable sur iPhone, données CIQUAL mises en cache |
| Polices | Fraunces, Inter (@fontsource, licence OFL) | Embarquées, pas d’appel réseau |
| Tests | Vitest + jsdom + fake-indexeddb ; Playwright pour le parcours navigateur | |
| IA (option) | Ollama (local, libre) ou Claude via @anthropic-ai/sdk chargé à la demande | Aucun coût ni envoi de données par défaut |

## Organisation du code

```
scripts/            build-ciqual.ts (CSV CIQUAL → JSON végétal), plantClassifier.ts
data/raw/           fichier CIQUAL source (empreinte SHA-256 dans les métadonnées)
src/engine/         moteur pur, sans React : nutriments, valeurs (traces, « < x »), unités et portions,
                    totaux avec bornes et couverture, moyennes, recettes, étiquettes « source de »,
                    analyse des repas (associations), import de recettes (texte, JSON-LD)
src/references/     valeurs de référence Anses/EFSA et choix de la référence affichée
src/knowledge/      encyclopédie : fiches nutriments, articles, guides culinaires, bibliographie
src/data/           chargement CIQUAL, recherche, Open Food Facts, recettes de départ
src/db/             schéma, base Dexie, sauvegarde/restauration
src/ai/             adaptateur de fournisseurs d’IA (aucun, Ollama, Claude)
src/features/       écrans : accueil, recettes, assistant, planning, courses (stocks, anti-gaspi),
                    aliments, Nutri Track (journal, vues, détail), encyclopédie, budget, profil
src/ui/             styles (thèmes clair/sombre), composants
e2e/                parcours navigateur
```

## Moteur de calcul (src/engine)

- `values.ts` : une teneur est un nombre, « traces », « < x » ou absente.
- `units.ts` : conversion vers des grammes (masse directe ; volume via densité connue de l’aliment ou de la personne ; pièce via masse unitaire). Si la conversion est impossible, l’élément est compté comme « non quantifié », jamais estimé.
- `compute.ts` : somme par nutriment avec borne basse/haute (« traces » → 0 à un seuil, « < x » → 0 à x), couverture (complète, partielle, aucune), liste des sources et des éléments non quantifiés.
- `averages.ts` : moyennes sur les seuls jours renseignés (un jour vide n’est pas un zéro), semaines ISO.
- `analysis.ts` : règles qualitatives d’association (fer + vitamine C, polyphénols, phytates, oxalates, calcium du tofu ou enrichi, oméga-3, caroténoïdes + matières grasses, iode des algues, sélénium de la noix du Brésil…), chacune avec niveau de preuve et références. Aucun pourcentage d’absorption.

## Assistant culinaire

- **Local (toujours disponible)** : recettes du carnet réalisables avec les ingrédients disponibles, bol composé par règles, table de substitutions avec conséquences culinaires et nutritionnelles qualitatives, vérification d’une recette par rapport aux allergies, exclusions, goûts et équipement.
- **Fournisseur facultatif** (Profil > Assistant IA) : Ollama en local (gratuit, open source) ou Claude avec la clé de la personne. Consignes imposées : végétal, aucune calorie ni poids, aucun jugement, aucun chiffre nutritionnel. Une recette proposée est importée puis relue ; ses apports sont calculés par le moteur. La configuration et la clé ne sont jamais exportées dans les sauvegardes. En cas d’échec du fournisseur, l’assistant local répond.

## Décisions documentées

- **Pas de backend** : évite hébergement payant et données personnelles sur un serveur. Conséquence : pas de synchronisation automatique entre appareils (export/import de sauvegarde à la place).
- **CIQUAL depuis le miroir GitHub d’Open Food Facts** : le site de l’Anses n’était pas joignable depuis l’environnement de développement. Le fichier est identique à la publication 2025 (provenance et SHA-256 conservés).
- **Classification végétale automatique** : par groupes CIQUAL et mots-clés ; 553 produits transformés sont marqués « à vérifier » (étiquette à contrôler).
- **Référence affichée** : quand elle dépend du sexe ou d’un paramètre non renseigné (poids pour les protéines, apport en phytates pour le zinc), plusieurs valeurs sont montrées plutôt qu’une seule choisie arbitrairement.
- **Jauges du jour** (`src/engine/gauges.ts`, fonction pure testée) : apport noté (borne basse) ÷ repère du profil (RNP sinon AS), plafonné à 100 %. Protéines = 0,83 g/kg × poids (EFSA 2017) ; zinc = repère EFSA au niveau de phytates choisi (900 mg/j par défaut) ; glucides sans jauge car leur repère est une part de l’énergie. Pas de couleur d’alerte, pas de score, pas de classement de journée ; un dépassement de limite supérieure est signalé sobrement.
- **Portions** : petite, moyenne, grande portion par famille d’aliments (conventions de l’application, ajustables par aliment dans sa fiche).
- **Nom de branche / dépôt** : en attente d’un dépôt GitHub fourni par la propriétaire du projet.
