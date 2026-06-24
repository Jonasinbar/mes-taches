# Requirements — Application web personnelle de gestion de tâches

## Contexte et objectif

Je veux construire une application web personnelle de gestion de tâches, pensée
comme un **tableau** où chaque ligne est une tâche. Usage mono-utilisateur pour
l'instant (pas d'authentification). Elle doit fonctionner aussi bien sur
ordinateur que sur mobile, avec des données **totalement synchronisées entre
appareils** (donc un backend + une base hébergée, pas du stockage navigateur).

Construis l'application complète, prête à tourner. Fournis les instructions pour
la lancer en local **et** pour la déployer sur un service gratuit.

## Stack technique imposée

- **Backend** : Python + Flask, exposant une API REST JSON.
- **Base de données** : MongoDB (NoSQL). C'est un choix volontaire : je veux
  pouvoir **ajouter des catégories, des statuts, des tags et même des champs
  arbitraires à tout moment**, sans contrainte de schéma rigide. Conçois les
  documents pour que l'ajout de nouveaux champs n'oblige jamais une migration.
- **Frontend** : au choix, mais privilégie quelque chose de simple à servir
  depuis Flask et responsive (mobile + desktop). React est acceptable s'il reste
  facile à builder. Évite toute complexité inutile.
- **Déploiement** : doit pouvoir tourner en local en une commande, et se
  déployer facilement sur un hébergement gratuit. Recommandation par défaut :
  **Render** (ou Railway / Fly.io) pour le backend, **MongoDB Atlas** (tier
  gratuit) pour la base. La configuration (URI Mongo, etc.) doit passer par des
  **variables d'environnement** via un fichier `.env`, avec un `.env.example`
  fourni. Inclus un `README` clair avec les deux scénarios (local et déploiement).

## Modèle de données — une tâche

Chaque tâche est un document. Champs de base :

- `id` (généré)
- `title` (texte)
- `status` — valeur parmi une liste **modifiable par l'utilisateur**. Valeurs par
  défaut : `TODO`, `TODO TODAY`, `IN PROGRESS`, `DONE`, `RECURRENT`.
- `category` — valeur parmi une liste **modifiable par l'utilisateur**. Valeurs
  par défaut : `Pro`, `Perso`. Je dois pouvoir en créer de nouvelles à la volée.
- `tags` — liste de tags libres, ajoutables à tout moment, sans liste prédéfinie.
- `created_at` — date de création, automatique.
- `project_link` — URL vers le projet associé.
- `priority_order` — position dans le classement manuel par priorité (voir plus bas).
- `notes_md` — contenu en Markdown attaché à la tâche (voir éditeur plus bas).
- `attachments` — liste de fichiers attachés (voir plus bas).
- `archived` — booléen. Une tâche archivée disparaît des vues par défaut mais
  n'est pas supprimée (voir Archivage).
- `parent_id` — référence éventuelle vers une tâche parente (voir Sous-tâches).

## Sous-tâches

- Une tâche peut avoir des **sous-tâches**, sur **un seul niveau de profondeur
  maximum** : une tâche parente peut avoir des sous-tâches, mais une sous-tâche
  ne peut pas elle-même en avoir. Empêche la création de sous-sous-tâches.
- Une sous-tâche est une tâche normale (mêmes champs : statut, tags, notes,
  pièces jointes, etc.) rattachée à un parent via `parent_id`.
- Dans la vue tableau, les sous-tâches doivent être visuellement rattachées à
  leur parent (ex. lignes imbriquées / repliables sous la ligne parente), avec
  la possibilité de déplier / replier.
- Je dois pouvoir ajouter une sous-tâche depuis le détail de la tâche parente
  et/ou directement dans le tableau.

## Archivage

- Je peux **archiver** une tâche (et la désarchiver). L'archivage ne supprime
  pas la tâche.
- Par défaut, les tâches archivées sont **masquées** de toutes les vues.
- Je dois pouvoir basculer un filtre pour **afficher les tâches archivées** (et
  cet état d'affichage fait partie des filtres encodés dans l'URL).
- Quand on archive une tâche parente, propose un comportement raisonnable pour
  ses sous-tâches (par défaut : les sous-tâches sont archivées aussi) et
  documente le choix.

**Important** : les statuts et catégories ne sont pas codés en dur. Ils sont
stockés en base et gérables (ajout / renommage / suppression) depuis une petite
interface de réglages. Le modèle doit aussi permettre d'ajouter d'autres champs
personnalisés plus tard sans tout casser.

## Vue tableau principale

- Affichage en **tableau**, une ligne par tâche.
- Toutes les colonnes sont **triables** (sortable) et **filtrables**.
- Filtrage par n'importe quel champ : statut, catégorie, tags, etc.
- Recherche texte sur le titre.

### Personnalisation de la vue (les deux mécanismes)

1. **Colonnes affichées** : je peux choisir quelles colonnes afficher ou masquer,
   y compris des catégories/champs ajoutés dynamiquement.
2. **Vues sauvegardées via l'URL** : l'état des filtres, du tri et des colonnes
   visibles doit être **encodé dans l'URL** (query params). Ainsi je peux mettre
   une URL en favori pour retrouver une vue précise (ex. « Pro + TODO TODAY »).
   Si tu vois une meilleure approche que l'URL pour sauvegarder des vues nommées,
   propose-la, mais l'URL est le minimum attendu.

## Tri par priorité (drag & drop)

- Je veux réordonner manuellement les lignes par priorité, par **glisser-déposer**.
  Le plus haut = le plus urgent.
- Cet ordre manuel doit être disponible comme **option de tri dans n'importe quelle
  vue**, qu'elle soit globale ou filtrée. Quand je trie par priorité dans une vue
  filtrée, le drag & drop doit fonctionner sur les lignes visibles et persister
  l'ordre.
- Persiste cet ordre en base (`priority_order`).

## Détail d'une tâche (clic sur une ligne)

Cliquer sur une ligne ouvre le détail de la tâche (panneau latéral ou page), où je peux :

- Lire et écrire des **notes en Markdown** via un **bel éditeur Markdown**
  (édition confortable, prévisualisation ou rendu en direct).
- **Attacher des fichiers**. Cas d'usage : surtout des fichiers Word et PowerPoint
  occasionnels. Implémente l'upload et le stockage des fichiers (référencés depuis
  le document de la tâche). Si le stockage de fichiers ajoute trop de complexité
  au déploiement gratuit, garde la fonctionnalité mais documente clairement
  l'option choisie et comment la configurer — cette feature n'est pas la priorité
  numéro un, mais je veux l'avoir.
- Éditer tous les champs de la tâche.

## Bouton « Quoi faire aujourd'hui »

- Un bouton qui construit un **résumé de mes tâches** et l'envoie à l'**API
  Anthropic (Claude)**, qui me renvoie une **ébauche d'emploi du temps pour la
  journée, découpé par heures**.
- Je veux seulement **lire** cette ébauche pour l'instant (pas besoin de la
  sauvegarder ni de la convertir en tâches).
- **Prépare toute l'infrastructure** pour cet appel : route backend dédiée,
  construction du prompt à partir des tâches pertinentes (ex. statuts TODO /
  TODO TODAY / IN PROGRESS), gestion de la réponse, affichage propre côté front.
- La **clé API** doit se lire depuis une variable d'environnement
  (`ANTHROPIC_API_KEY`). Je l'ajouterai moi-même plus tard. L'appel doit passer
  par le **backend** (jamais exposer la clé côté navigateur).

## Thème

- Bascule entre **mode sombre et mode clair**.

## Attentes générales

- Code propre, organisé, commenté là où c'est utile.
- Interface **responsive** (utilisable confortablement sur mobile).
- `README` complet : prérequis, lancement local, variables d'environnement,
  déploiement gratuit étape par étape, où mettre la clé Anthropic.
- Si tu dois faire un choix non spécifié ici, choisis l'option la plus simple et
  la plus standard, et note-la dans le README.