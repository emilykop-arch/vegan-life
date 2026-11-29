# Stratégie de sauvegarde

Les données (profil, recettes, photos, journal, planning, courses, stocks, prix, dépenses) sont stockées dans IndexedDB, sur l’appareil.

## Protections en place

1. **Stockage persistant** : l’application demande au navigateur de ne pas effacer ses données (`navigator.storage.persist`). Sur iPhone, ajouter l’application à l’écran d’accueil renforce cette persistance.
2. **Export manuel** (Profil > Sauvegarde) : un fichier JSON daté contenant toutes les tables, avec numéro de version du schéma. Le profil affiche la date du dernier export et le rappelle s’il date de plus de 30 jours.
3. **Import contrôlé** : le fichier est validé (zod) avant toute écriture ; en cas d’erreur rien n’est modifié. Deux modes : remplacer tout, ou fusionner (les éléments importés remplacent ceux de même identifiant). L’écriture se fait en une seule transaction.
4. **Secrets exclus** : la configuration d’IA et une éventuelle clé API ne sont jamais incluses dans un export.
5. **Données de référence** : CIQUAL est embarqué dans l’application (pas besoin de le sauvegarder).

## Recommandations

- Exporter une sauvegarde chaque mois et la ranger dans iCloud Drive / Fichiers ou un autre stockage personnel.
- Avant de changer de téléphone ou de navigateur : exporter, puis importer sur le nouvel appareil.
- Le code source doit être versionné dans un dépôt Git distant (GitHub ou autre), en dehors de cet environnement de développement temporaire.

## Évolutions possibles

Synchronisation chiffrée entre appareils (par exemple via un fichier dans un stockage personnel), migration de schéma automatique (la version est déjà enregistrée dans chaque sauvegarde ; la v1 refuse une version future).
