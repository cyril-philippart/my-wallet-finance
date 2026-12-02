# Changelog

Toutes les évolutions notables de My Wallet Finance sont documentées ici.

## À venir

### Ajouté

- Affichage compact des liens Vinted dans les ventes Pokémon avec ouverture dans un nouvel onglet.
- Choix du canal de vente Pokémon entre Vinted et vente physique, modifiable après enregistrement et visible dans l’historique.
- Gestion des séries Pokémon séparément du nom des produits dans l’activité d’achat-revente.
- Mémorisation et autocomplétion des séries et des produits lors de l’ajout ou de la modification d’un achat.
- Distinction du stock et des ventes par série et par produit.
- Tableau de gestion enrichi pour l’achat-revente Pokémon : capital engagé, chiffre d’affaires, bénéfice, marge et capital récupéré.
- Statistiques opérationnelles et graphique mensuel des achats, ventes et bénéfices.
- Répartition du stock selon les quantités restantes, sans valorisation en euros.
- Choix d’un actif déjà détenu dans la saisie des transactions (Actions, ETF, SCPI, Milàn), avec remplissage automatique du code de cotation, ou création d’un nouvel actif.
- Menu burger sur téléphone : barre supérieure fixe et menu latéral coulissant sur toutes les pages.
- Accordéons d’actifs sur téléphone dans les pages Portefeuilles et Milàn : variation du jour visible, détail au toucher, sans défilement horizontal.
- Titres des catégories du dashboard cliquables vers la page du portefeuille correspondant.
- Migration PostgreSQL des séries Pokémon avec classement automatique des anciens achats dans « Non classée ».

### Modifié

- Refonte des sections Achats et Ventes avec des tableaux compacts, triables et alignés.
- Simplification de la section Achats : date, série, produit, quantité, coût unitaire et total acheté.
- Affichage des actions directement sur les achats uniques ; accordéon conservé uniquement pour les produits achetés plusieurs fois.
- Harmonisation des boutons de modification et de suppression entre Achats et Ventes.
- Suppression du bloc redondant « Stock disponible » au profit de la répartition du stock.
- Séparation des performances en pourcentage et en euros dans les tableaux Actions, ETF, Crypto et Milàn pour permettre leur tri indépendant.
- Saisie des transactions harmonisée avec l’achat-revente Pokémon : listes Type, Opération et Actif au même style, ligne grisée tant que le type n’est pas choisi.
- Dashboard réorganisé : patrimoine et performances du jour et globale mis en avant, indicateurs secondaires regroupés dans un bandeau compact.
- Dashboard visible d’un seul coup sur grand écran (deux colonnes à partir de 1 700 px), graphique jusqu’au bord droit.
- Dashboard adapté au téléphone et à la tablette : catégories et marchés en cartes compactes, graphique à la largeur de l’écran, sans défilement horizontal.
- Une valeur arrondie à zéro s’affiche « 0 % » sans signe ni couleur.
- Remplacement de l’ouverture automatique du formulaire BTC hebdomadaire par un rappel explicite avec les actions « Saisir mes BTC » et « Plus tard ».

### Technique

- Actualisation des cours en arrière-plan toutes les 5 minutes, même lorsque l’application n’est pas ouverte.
- Affichage de la dernière synchronisation réellement enregistrée par le serveur.
- Alignement de l’historique quotidien sur la performance globale réellement calculée.
- Ajout d’un point provisoire pour la journée en cours dans la courbe du dashboard.
- Rafraîchissement automatique du dashboard toutes les 5 minutes et au retour sur l’onglet, sans nouvel appel inutile à Google Sheets.
- Sauvegarde automatique de la base PostgreSQL avant chaque migration de production, vérifiée avec `pg_restore` et conservée sur le serveur (14 dernières).
- Authentification du serveur au registre d’images GHCR à chaque déploiement avec le jeton temporaire du workflow, au lieu d’un identifiant stocké qui expirait.
- Script de déploiement lu en entier avant exécution : une commande Docker ne peut plus avaler la suite du script et laisser l’ancienne version en ligne avec un déploiement marqué réussi.
- Sauvegarde quotidienne de la base PostgreSQL sur le serveur de production par un service `backup` dédié, avec 30 jours d’historique.
- Mise à jour de Next.js en 16.4.6 pour corriger des vulnérabilités critiques (dont une exécution de code à distance via l’optimisation d’images).
- Tests unitaires du calcul de l’achat-revente Pokémon : répartition FIFO des ventes sur les lots, stock restant, coût moyen et bénéfice.
- Normalisation des noms de série et de produit lors de la modification d’un achat Pokémon, comme lors de sa création.
- Schéma de base géré uniquement par les migrations : suppression des créations de tables au démarrage (Pokémon, événements, historique quotidien, cache ZebraDex).
- Découpage de l’écran d’achat-revente Pokémon en composants dédiés (tableaux des ventes et des achats, fenêtres d’ajout, de modification et de suppression), sans changement d’affichage.
- Extraction et tests des calculs du dashboard (positions ouvertes, valorisation au cours, SCPI au coût, performance du jour et du mois) ; mise en forme du code avec Prettier.
- Lancement fiable des tests sous Windows quel que soit le format du chemin du terminal.
