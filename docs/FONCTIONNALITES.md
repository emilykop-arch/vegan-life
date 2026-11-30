# Fonctionnalités

État au 30 novembre 2026. « Testé » signifie couvert par les tests unitaires et/ou le parcours navigateur (iPhone 13 émulé, `e2e/smoke.mjs`), tous au vert.

## Terminées

| # | Fonctionnalité | Tests |
|---|---|---|
| 1 | Socle : application installable hors ligne, thèmes clair/sombre, navigation (barre latérale sur grand écran, onglets sur iPhone), base locale | build, parcours navigateur, absence de défilement horizontal |
| 2 | Profil : régime, préférences, allergies, intolérances, exclusions, goûts, équipement, foyer, budget, temps de cuisine, choix des références affichées | parcours navigateur |
| 3 | Base alimentaire CIQUAL 2025 végétale, recherche, familles, tri par nutriment, comparaison, produits de marque : recherche par nom ou marque (Open Food Facts, produits non végétaliens écartés), code-barres, ou saisie depuis l’étiquette | unitaires (recherche, import OFF) |
| 4 | Moteur de calcul : conversions, portions, totaux avec fourchettes et couverture, données manquantes, moyennes et semaines | 32 tests unitaires |
| 5 | Recettes : création, édition, import (texte collé, page avec données schema.org), ingrédients reliés à un aliment ou un produit de marque, photos locales, favoris, collections, duplication, mise à l’échelle des parts, mode cuisine, apports par portion | unitaires (import, recettes), parcours navigateur |
| 6 | Journal facultatif : aliments, produits de marque ou recettes, avec ou sans quantité, par repas ; une recette entière s’ajoute au journal du jour en un geste (« Ajouter à aujourd’hui », annulable) | parcours navigateur |
| 7 | Nutri Track : protéines et fibres, minéraux, vitamines, acides gras ; moyennes 7/30/90 jours ; détail par nutriment (sources, répartition par repas, références) | unitaires (moyennes, références), parcours navigateur |
| 7b | Jauges du jour (journal et accueil) : protéines, fibres, fer, calcium, magnésium, zinc, iode, sélénium, potassium, vitamines ; repères calculés selon âge, sexe et poids saisis dans Profil ; glucides affichés sans jauge (repère en part d’énergie) | unitaires (`gauges.test.ts`, références), parcours navigateur (profil puis jauges) |
| 7c | Scanner un paquet depuis « Produit de marque » (caméra ou photo, compatible Safari iPhone) ; recherche étendue aux produits vendus en Allemagne | unitaires (code-barres, produits allemands), parcours navigateur avec caméra factice et photo |
| 8 | Biodisponibilité et analyse des repas : associations favorables, points d’attention, suggestions, avec niveau de preuve | 10 tests unitaires |
| 9 | Assistant culinaire local : avec ce que j’ai, bol composé, substitutions expliquées, adaptation d’une recette au profil, discussion ; fournisseur d’IA facultatif (Ollama local ou Claude avec sa clé) | 13 tests unitaires, parcours navigateur (mode local) |
| 10 | Fiches aliments : composition, étiquettes « source de », conseils de cuisine, conservation, substitutions, portions personnalisées | parcours navigateur |
| 11 | Encyclopédie : articles et fiches nutriments avec références | parcours navigateur |
| 12 | Planning hebdomadaire : glisser-déposer, repas libres, semaines thématiques, apports prévisionnels | 5 tests unitaires, parcours navigateur |
| 13 | Courses : liste générée depuis le planning ou une recette, regroupement par rayon, déduction des stocks | unitaires, parcours navigateur |
| 14 | Stocks et anti-gaspillage : dates limites, produits à utiliser vite, recettes qui les utilisent | unitaires |
| 15 | Budget : prix et comparaison par prix unitaire, dépenses par mois, budget mensuel facultatif, coût estimé des recettes | unitaires, parcours navigateur |
| — | Sauvegarde : export/import validé, rappel après 30 jours, stockage persistant, secrets exclus | 6 tests unitaires |

## Non vérifié

- Appel réel à un fournisseur d’IA (Ollama ou Claude) : le code est écrit et vérifié par le compilateur, mais aucun appel n’a été fait faute de clé ou de serveur Ollama dans l’environnement de développement.
- Appel réel à Open Food Facts (recherche par marque et code-barres) : le réseau de l’environnement de développement le bloque ; l’interface est testée avec une réponse factice et le filtrage végétal par tests unitaires ; les adresses utilisées ont été vérifiées depuis un vrai navigateur (CORS autorisé).
- Scan de code-barres par caméra : dépend du navigateur (non disponible dans Safari iOS).
- Installation sur un vrai iPhone : testée uniquement en émulation.

## Restantes

- Étape 16, reconnaissance photo : étude faite ([PHOTO.md](PHOTO.md)), non implémentée (scan de code-barres sur iPhone via ZXing, OCR d’étiquette).
- Synchronisation entre appareils (aujourd’hui : export/import).
- Vérification des références bibliographiques et recoupement du fichier CIQUAL avec le site de l’Anses.
- Traduction ou autres langues (l’interface est en français uniquement).
