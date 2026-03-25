# Gmail → Crisp Add-on

## Contexte

Les équipes support et commerciales reçoivent des emails dans Gmail qui peuvent nécessiter un suivi dans Crisp. Sans passerelle entre les deux outils, les opérateurs doivent copier-coller manuellement les échanges, ce qui entraîne des pertes d'information, des délais de traitement et un risque de doublons dans les conversations Crisp.

## Objectifs

- Permettre l'import d'un email Gmail vers Crisp en un clic depuis le panneau latéral de Gmail
- Retrouver automatiquement la conversation Crisp existante du contact, ou en créer une nouvelle
- Transférer le contenu de l'email comme message entrant dans le fil de conversation Crisp
- Fournir un lien direct vers la conversation Crisp pour assurer un suivi immédiat

## Vue d'ensemble

L'add-on s'affiche dans le panneau latéral de Gmail sur chaque email.
Un clic sur **"Importer dans Crisp"** :

1. Vérifie si une conversation existe déjà pour le contact
2. Crée la conversation si besoin (ou réutilise l'existante)
3. Ajoute l'email comme message entrant (visible dans le fil de la conversation Crisp)
4. Affiche un lien direct pour ouvrir la conversation dans Crisp

## Sécurité

- Les clés API ne sont **jamais** dans le code source, uniquement dans les Script Properties.
- L'add-on ne lit que l'email actuellement ouvert (scope `gmail.readonly`).
- Seuls les messages importés sont visibles dans le fil de conversation Crisp par les opérateurs.

## Guide de déploiement

### Étape 1 — Obtenir la clé API Crisp

1. Connectez-vous à **<https://app.crisp.chat>**
2. Allez dans **Settings → Workspace Settings → Integrations**
3. Cherchez **"API"** ou **"REST API"** et créez un nouveau plugin token
4. Notez les 3 valeurs :
   - `CRISP_IDENTIFIER` (ex: `7c3ef21c-****-****-****-5605c346f73e`)
   - `CRISP_KEY` (ex: `cc29e1*****************************a80a0a`)
   - `CRISP_WEBSITE_ID` — trouvable dans **Settings → Website Settings → Setup Instructions**

### Étape 2 — Créer le projet Apps Script

1. Allez sur **<https://script.google.com>**
2. Cliquez sur **"Nouveau projet"**
3. Nommez-le `Gmail → Crisp`

### Étape 3 — Coller le code

#### Fichier `Code.gs`

- Supprimez le contenu par défaut du fichier `Code.gs`
- Collez le contenu du fichier `Code.gs` fourni

#### Fichier `appsscript.json`

1. Dans le menu Apps Script : **Affichage → Afficher le fichier manifeste**
   (ou cliquez sur l'icône ⚙️ "Paramètres du projet" et activez "Afficher le fichier manifeste")
2. Cliquez sur `appsscript.json` dans le panneau de gauche
3. Remplacez tout le contenu par le fichier `appsscript.json` fourni

### Étape 4 — Configurer les clés API (propriétés du script)

> ⚠️ Ne jamais écrire les clés directement dans le code. On utilise les **Script Properties**.

1. Dans Apps Script : **Paramètres du projet** (icône ⚙️ à gauche)
2. Faites défiler jusqu'à **"Propriétés du script"**
3. Ajoutez ces 3 propriétés une par une :

| Nom de la propriété | Valeur                         |
|---------------------|--------------------------------|
| `CRISP_IDENTIFIER`  | Votre identifiant plugin Crisp |
| `CRISP_KEY`         | Votre clé plugin Crisp         |
| `CRISP_WEBSITE_ID`  | L'ID de votre workspace Crisp  |

### Étape 5 — Tester en local (avant déploiement)

1. Dans Apps Script, sélectionnez la fonction `buildAddOn` dans le menu déroulant
2. Cliquez sur **Exécuter** → autorisez les permissions demandées
3. Vérifiez qu'il n'y a pas d'erreur dans les journaux (**Affichage → Journaux**)

### Étape 6 — Déployer comme Add-on

1. Cliquez sur **Déployer → Nouveau déploiement**
2. Choisissez le type : **"Add-on"**
3. Remplissez :
   - Description : `Gmail → Crisp v1`
   - Accès : **"Moi uniquement"** pour tester, puis changez pour les collègues
4. Cliquez **Déployer**
5. Copiez l'**ID de déploiement** affiché

### Étape 7 — Installer l'add-on sur votre Gmail (test)

1. Allez dans **Gmail → Paramètres (⚙️) → Obtenir des modules complémentaires**
2. Cliquez sur l'icône ⋮ en haut à droite → **"Installer un module par son ID"**
3. Collez l'ID de déploiement
4. Confirmez l'installation

Ouvrez un email → vous verrez l'icône Gmail → Crisp dans le panneau latéral droit.

### Étape 8 — Déployer pour tous les collègues (Admin Google Workspace)

#### Option A : déploiement interne (recommandé)

1. Dans Apps Script : **Déployer → Gérer les déploiements**
2. Modifiez l'accès : **"Domaine"** (tous les utilisateurs de votre organisation)
3. Dans la **Google Admin Console** (admin.google.com) :
   - **Applications → Google Workspace Marketplace → Apps internes**
   - Ou via **Apps → G Suite → Gmail → Modules complémentaires**
   - Ajoutez l'add-on par son ID de déploiement
   - Choisissez de le pré-installer pour tous (ou un groupe spécifique)

#### Option B : partage du lien d'installation

Partagez ce lien avec vos collègues (ils l'installent eux-mêmes) :
`https://script.google.com/macros/s/[VOTRE_ID_DE_DEPLOIEMENT]/exec`

### Dépannage fréquent

| Symptôme                    | Cause probable                          | Solution                           |
|-----------------------------|-----------------------------------------|------------------------------------|
| "Authorization required"    | Permissions non accordées               | Ré-autoriser dans Apps Script      |
| "Crisp API 401"             | Clés incorrectes                        | Vérifier les Script Properties     |
| "Crisp API 404"             | Website ID incorrect                    | Vérifier le CRISP_WEBSITE_ID       |
| Le panneau n'apparaît pas   | Add-on non installé                     | Vérifier l'installation dans Gmail |
| Note non visible dans Crisp | Type `note` non supporté sur votre plan | Contacter le support Crisp         |
