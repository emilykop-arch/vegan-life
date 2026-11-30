# Vegan Life

Application de cuisine végétale et de suivi des nutriments, **sans calories, sans suivi du poids, sans jugement**.
Elle fonctionne entièrement sur l’appareil (application web installable, hors ligne), sans compte, sans abonnement et sans IA obligatoire.

## Démarrer

Prérequis : Node.js 20 ou plus récent.

```bash
npm install
npm run dev        # http://localhost:5173 (ouvrir aussi depuis l’iPhone sur le même réseau : npm run dev -- --host)
```

Version de production (hors ligne, installable sur l’écran d’accueil de l’iPhone via « Partager > Sur l’écran d’accueil ») :

```bash
npm run build      # vérification des types + build dans dist/
npm run preview    # sert dist/ sur http://localhost:4173
```

`dist/` est un site statique : il peut être hébergé gratuitement (GitHub Pages, Netlify, Cloudflare Pages…). Pour un sous-dossier : `VL_BASE=/vegan-life/ npm run build`.

## Tests

```bash
npm test           # 115 tests unitaires (moteur nutritionnel, conversions, portions, recettes, associations, données manquantes, moyennes, sauvegarde, courses, budget, planning, assistant)
npm run build && npm run preview &   # puis :
npm run test:e2e   # parcours navigateur sur iPhone émulé (Playwright requis : npm i -D playwright)
```

## Données

- Composition : **CIQUAL 2025** (Anses), aliments végétaux uniquement (1 476 sur 3 484), colonnes d’énergie exclues. Régénérer : `npm run data:ciqual`.
- Produits scannés : **Open Food Facts** (à la demande, depuis l’appareil).
- Références nutritionnelles : **Anses 2021** et **EFSA 2017**.

Détails, licences et limites : [docs/DONNEES.md](docs/DONNEES.md).

## Documentation

- [Architecture et décisions techniques](docs/ARCHITECTURE.md)
- [Données, sources et règles de calcul](docs/DONNEES.md)
- [Stratégie de sauvegarde](docs/SAUVEGARDE.md)
- [Fonctionnalités terminées et restantes](docs/FONCTIONNALITES.md)
- [Étude : reconnaissance photo](docs/PHOTO.md)
