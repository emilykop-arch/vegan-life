# Étude : reconnaissance photo (étape 16)

## Déjà disponible

- **Scan de code-barres** (fiche Aliments) : utilise l’API `BarcodeDetector` quand le navigateur la fournit, sinon saisie manuelle du code. Les données viennent d’Open Food Facts et sont enregistrées comme aliment personnalisé après relecture.
- **Photo de recette** : la photo est stockée localement (compressée), sans analyse.

Limite : Safari sur iPhone ne fournit pas `BarcodeDetector` à ce jour ; la saisie manuelle du code fonctionne partout.

## Pistes étudiées (non implémentées)

| Besoin | Option libre et locale | Remarques |
|---|---|---|
| Scan de code-barres sur iPhone | ZXing (`@zxing/browser`, Apache 2.0) | Fonctionne dans Safari via la caméra ; environ 400 Ko, chargé à la demande |
| Lire un tableau nutritionnel (OCR) | Tesseract.js (Apache 2.0) + données de langue française | 5 à 15 Mo à télécharger une fois ; précision moyenne sur photos inclinées. Chaque valeur lue doit être confirmée champ par champ avant enregistrement |
| Lire une recette photographiée | Tesseract.js puis l’import de texte existant | Même principe : texte reconnu → import → relecture |
| Reconnaître un plat ou un aliment | Modèle de vision (fournisseur d’IA choisi) | Résultat incertain : uniquement une suggestion de nom d’aliment, jamais une quantité ni une composition |

## Règles retenues pour une future implémentation

- Toute donnée reconnue est présentée comme une proposition à vérifier ; rien n’est enregistré sans confirmation.
- Les valeurs d’énergie lues sur une étiquette sont ignorées.
- Une valeur non lue reste absente (jamais complétée).

Prochaine étape suggérée : ZXing pour le code-barres sur iPhone, puis OCR d’étiquette avec Tesseract.js.
