# My Social Networks API

API REST réalisée avec **Node.js**, **Express 5** et **MongoDB (Mongoose)**, sécurisée avec JWT, Helmet, CORS, du rate limiting et HTTPS. Elle gère :

- les utilisateurs et l'authentification ;
- les groupes et les événements ;
- les fils de discussion, leurs messages et leurs commentaires ;
- les albums photo, les photos et leurs commentaires ;
- les sondages et les votes ;
- la billetterie (types de billets et billets achetés) ;
- la shopping list ;
- le covoiturage (bonus).

## Documentation Postman

- **Documentation publiée :** _à compléter avec le lien obtenu via « Publish » dans Postman_
- **Collection à importer :** [`postman/my-social-networks-api.postman_collection.json`](postman/my-social-networks-api.postman_collection.json)

La collection contient toutes les routes, avec pour chacune une explication, un exemple de body et les codes de réponse.
- Commence par **Auth → S'inscrire** ou **Se connecter** : le token est enregistré dans `{{token}}` et ajouté automatiquement à toutes les requêtes.
- Les requêtes « Créer » enregistrent l'id renvoyé dans une variable (`{{eventId}}`…). Pour un scénario complet, lance-les dans l'ordre des dossiers.
- Le dossier **Tests de sécurité** montre chaque protection en action.

## Installation

Prérequis : **Node.js 20 ou plus** (les dernières versions de Mongoose et du driver MongoDB ne fonctionnent plus avec Node 18, qui n'est plus maintenu), et une base MongoDB (par exemple MongoDB Atlas).

```bash
git clone https://github.com/<ton-compte>/my-social-networks-api.git
cd my-social-networks-api
npm install
copy .env.example .env      # Windows (cp .env.example .env sous macOS/Linux)
```

Renseigne ensuite les variables dans `.env` :

| Variable | Rôle |
|---|---|
| `PORT` | port de l'API (3000) |
| `MONGODB_URI` | chaîne de connexion MongoDB |
| `JWT_SECRET` | clé secrète de signature des tokens (32 caractères minimum) |
| `JWT_EXPIRES_IN` | durée de validité d'un token (`1h`) |
| `CORS_ORIGINS` | origines autorisées, séparées par des virgules |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_MINUTES` | nombre de requêtes max par IP sur la fenêtre (100 / 60) |
| `HTTPS` | `true` pour servir en HTTPS, `false` pour HTTP |
| `SSL_KEY_PATH` / `SSL_CERT_PATH` | chemins de la clé et du certificat |

Pour générer une clé secrète JWT :

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Certificat HTTPS auto-signé

Le dossier `certs/` n'est pas versionné. Pour générer un certificat local, valable un an (depuis **Git Bash** sous Windows, où `openssl` est installé avec Git) :

```bash
mkdir certs
openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 365 \
  -keyout certs/key.pem -out certs/cert.pem \
  -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
```

Comme le certificat est auto-signé, désactive la vérification dans Postman : **Settings → General → SSL certificate verification : OFF**.

## Lancement

```bash
npm run dev    # avec rechargement automatique (nodemon)
npm start      # mode normal
```

L'API écoute sur `https://localhost:3000`. Un `GET /` permet de vérifier qu'elle tourne et que la base est connectée.

## Sécurité

### 1. En-têtes HTTP (Helmet) et CORS

- **Helmet** ajoute les en-têtes de sécurité, notamment `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options` et `X-Frame-Options`, et retire `X-Powered-By`. Ça réduit les risques de XSS, de clickjacking et de détection de la techno du serveur.
- **CORS** : seules les origines listées dans `CORS_ORIGINS` peuvent appeler l'API depuis un navigateur. Une autre origine reçoit **403**. Les requêtes sans origine (Postman, curl, serveur à serveur) sont acceptées. Seules les méthodes `GET`, `POST`, `PUT`, `DELETE` et les en-têtes `Content-Type`, `Authorization` sont autorisés.

### 2. Authentification et autorisation (JWT)

- **Inscription et connexion** :
  - `POST /auth/register` crée un compte ;
  - `POST /auth/login` vérifie l'email et le mot de passe ;
  - les deux renvoient un **token JWT** signé avec `JWT_SECRET` (HS256, expiration `JWT_EXPIRES_IN`).
- **Mot de passe** : il est hashé avec **bcrypt** avant d'être enregistré. Il n'est jamais renvoyé par l'API (`select: false` et retiré du `toJSON`).
- **Middleware `middlewares/auth.mjs`** :
  - il vérifie la présence et la validité du token dans `Authorization: Bearer <token>` ;
  - il refuse avec **401** si le token est manquant, invalide ou expiré ;
  - il met l'utilisateur connecté dans `req.user`.
- **Routes publiques** : `GET /`, `POST /auth/register`, `POST /auth/login` et `POST /tickets` (achat de billet par une personne extérieure). Toutes les autres routes demandent un token.
- **Autorisation** :
  - **L'auteur est pris dans le token**, et non plus dans le body. Les champs `author`, `user`, `createdBy`, `driver`, le 1er organisateur d'un événement et le 1er admin d'un groupe sont remplis automatiquement. On ne peut donc plus agir au nom de quelqu'un d'autre.
  - **Seul le propriétaire** peut modifier ou supprimer un élément. Pour un événement, c'est un organisateur ; pour un groupe, un admin ; pour un fil, un admin du groupe ou un organisateur de l'événement ; pour un message, une photo, un commentaire ou un vote, son auteur ; pour son compte, l'utilisateur lui-même. Sinon : **403**.
  - Les **billets** contiennent des données personnelles. Seuls les organisateurs de l'événement peuvent les consulter.

### 3. Validation des entrées (Mongoose)

- **Validateurs** : chaque modèle a des validateurs Mongoose (`required`, `minlength`/`maxlength`, `min`/`max`, `enum`, `match`) et `trim` pour nettoyer les espaces. Par exemple :
  - prénom et nom : 2 à 50 lettres ;
  - email : format valide ;
  - mot de passe : 8 à 72 caractères avec au moins une minuscule, une majuscule et un chiffre ;
  - URL : `http(s)` ;
  - longueur maximale sur tous les textes.
- **Erreur détaillée** : si les données sont invalides, l'API répond **400** avec le détail de chaque champ :
  ```json
  {
    "code": 400,
    "message": "Validation failed",
    "errors": [
      { "field": "email", "message": "email is not valid" },
      { "field": "password", "message": "password must be 8 to 72 characters with at least one lowercase letter, one uppercase letter and one digit" }
    ]
  }
  ```
- **Injections NoSQL** :
  - `mongoose.set('sanitizeFilter', true)` neutralise les opérateurs (`$gt`, `$ne`…) glissés dans les filtres ;
  - le login n'accepte que des chaînes de caractères ;
  - le body est limité à 1 Mo.

### 4. Rate limiting (express-rate-limit)

- **100 requêtes par heure et par IP** sur toute l'API (configurable dans `.env`). Au-delà, l'API répond **429** `Too many requests`.
- **10 tentatives de connexion ratées par 15 minutes** sur `/auth/login`, contre la force brute.
- Les en-têtes `RateLimit-*` indiquent au client combien de requêtes il lui reste.

> Le sujet cite `express-limiter`, mais ce paquet n'est plus maintenu et nécessite Redis. `express-rate-limit` est la solution standard et maintenue pour Express.

### 5. HTTPS

- Avec `HTTPS=true`, le serveur démarre avec `https.createServer()` et le certificat de `certs/`. Les échanges, y compris les mots de passe et les tokens, sont chiffrés.
- Pour les tests en local, on utilise un certificat auto-signé (voir « Certificat HTTPS auto-signé »).

### 6. Gestion des erreurs

- **Format** : toutes les erreurs ont la même forme, `{ "code": <status>, "message": "..." }`, avec des messages clairs. Par exemple : `Missing token`, `Token expired, please log in again`, `Invalid JSON body`, `Invalid value for field '_id'`.
- **Aucune information sensible** :
  - **jamais de stack trace** ni de détail sur la base de données dans les réponses ;
  - les erreurs inattendues renvoient `500 Internal Server error` ;
  - le détail reste dans les logs du serveur.
- **Gestionnaires communs** : `utils/errors.mjs` gère les erreurs dans les routes, et un middleware global dans `server.mjs` gère le JSON mal formé, le body trop gros, CORS et les erreurs imprévues.

### 7. Versions des paquets

- **Mise à jour** : toutes les dépendances sont passées aux dernières versions majeures : Express 5, Mongoose 9, Helmet 8, express-rate-limit 8, dotenv 17, bcryptjs 3 et jsonwebtoken 9.
- **Commandes utilisées pour l'audit et la mise à jour** :
  ```bash
  npm outdated                    # liste des paquets en retard
  npx npm-check-updates -u        # passe package.json aux dernières versions
  npm install
  npm audit                       # recherche de vulnérabilités
  npm audit fix                   # corrige ce qui peut l'être automatiquement
  ```
- **Résultat attendu** : `found 0 vulnerabilities`.

## Structure du projet

```
src/
  index.mjs              point d'entrée
  server.mjs             Express, sécurité (Helmet, CORS, rate limit), HTTPS, erreurs
  config.mjs             lecture des variables d'environnement (.env)
  middlewares/
    auth.mjs             vérification du token JWT
  models/                schémas Mongoose avec validateurs (1 fichier par ressource)
  controllers/           routes (1 classe par ressource), dont auth.mjs
  utils/
    errors.mjs           réponses d'erreur propres (validation, cast, doublon, 500)
    event-access.mjs     rôle d'un utilisateur dans un événement (organisateur / participant)
    thread-access.mjs    droits d'un utilisateur dans un fil de discussion
postman/
  my-social-networks-api.postman_collection.json
certs/                   certificat HTTPS local (non versionné)
```

## Endpoints

### Authentification

| Méthode | Route | Accès | Rôle |
|---|---|---|---|
| POST | `/auth/register` | public | créer un compte, renvoie `{ token, user }` |
| POST | `/auth/login` | public | se connecter, renvoie `{ token, user }` |
| GET | `/auth/me` | token | utilisateur connecté |

### Ressources

Chaque ressource a les routes CRUD ci-dessous, toutes protégées par token, sauf `POST /tickets`. Les listes acceptent des filtres en query string (par exemple `?event=<id>`).

```
POST   /<ressource>        créer
GET    /<ressource>        lister
GET    /<ressource>/:id    afficher
PUT    /<ressource>/:id    modifier (propriétaire uniquement)
DELETE /<ressource>/:id    supprimer (propriétaire uniquement)
```

| Ressource | Route | Filtres de liste |
|---|---|---|
| Utilisateurs | `/users` (création via `/auth/register`) | |
| Groupes | `/groups` | |
| Événements | `/events` | |
| Fils de discussion | `/threads` | `group`, `event` |
| Messages | `/messages` | `thread` |
| Commentaires de messages | `/comments` | `message` |
| Albums photo | `/albums` | `event` |
| Photos | `/photos` | `album` |
| Commentaires de photos | `/photo-comments` | `photo` |
| Sondages | `/polls` (+ `GET /polls/:id/results`) | `event` |
| Votes | `/votes` | `poll` |
| Types de billets | `/ticket-types` | `event` |
| Billets | `/tickets` | `event` (obligatoire, organisateurs uniquement), `ticketType` |
| Shopping list | `/shopping-items` | `event` |
| Covoiturages (bonus) | `/carpools` | `event` |

### Codes de réponse

| Code | Signification |
|---|---|
| 200 / 201 | succès / ressource créée |
| 400 | données manquantes ou invalides (détail par champ), règle métier non respectée |
| 401 | token manquant, invalide ou expiré, ou identifiants incorrects |
| 403 | action non autorisée (pas propriétaire, pas membre, origine CORS refusée) |
| 404 | ressource introuvable |
| 409 | doublon (email, vote, billet, article de shopping list…) |
| 413 | body trop volumineux |
| 429 | trop de requêtes (rate limiting) |
| 500 | erreur serveur (sans détail) |

## Règles métier implémentées

**Utilisateurs**
- L'email est obligatoire et unique. Un doublon renvoie 409.
- Le mot de passe est obligatoire et suffisamment robuste.

**Événements**
- Le créateur est automatiquement le 1er organisateur.
- La date de fin doit être après la date de début.
- La visibilité vaut `public` ou `private`. La billetterie n'est possible que sur un événement public.
- Un événement peut être créé dans un groupe (`group`) :
  - le créateur doit être admin du groupe, ou membre si `allowMembersToCreateEvents` est activé ;
  - avec `inviteAllMembers: true`, tous les membres du groupe deviennent participants.

**Groupes**
- Le type vaut `public`, `private` ou `secret`.
- Le créateur est automatiquement admin et membre.
- Les options `allowMembersToPost` et `allowMembersToCreateEvents` règlent ce que les membres peuvent faire.

**Fils de discussion**
- Un fil est lié à 1 groupe **ou** 1 événement, jamais les deux.
- Il faut en faire partie pour y ouvrir un fil.
- Seuls les membres ou admins (groupe), ou les participants ou organisateurs (événement), peuvent publier. Dans un groupe qui l'interdit, seuls les admins publient.
- Tout membre ou participant peut commenter un message.

**Albums photo**
- Un album est associé à 1 événement et créé par un organisateur.
- Seuls les participants ou organisateurs de l'événement postent et commentent des photos.

**Sondages**
- Un sondage est créé par un organisateur. Il a au moins 1 question, et chaque question a au moins 2 réponses.
- Chaque participant répond une seule fois (sinon 409), avec exactement 1 réponse par question.
- `GET /polls/:id/results` donne le décompte des votes.

**Billetterie**
- Les types de billets sont créés par un organisateur, sur un événement public avec `hasTicketing: true`. Chaque type a un nom, un montant et une quantité limitée.
- Un billet enregistre le type, le nom, le prénom, l'email, l'adresse complète et la date d'achat.
- Une même personne (même email) ne peut avoir qu'un seul billet par événement.
- La vente s'arrête quand la quantité est atteinte (409).

**Shopping list**
- Elle n'est disponible que si `hasShoppingList: true`.
- Chaque article (nom, quantité, heure d'arrivée) est unique par événement (409). La comparaison ne tient pas compte des majuscules.

**Covoiturage (bonus)**
- Il n'est disponible que si `hasCarpooling: true`.
- Un trajet a un lieu et une heure de départ, un prix, un nombre de places et un détour maximum en minutes.

Les suppressions sont faites en cascade : supprimer un fil supprime ses messages et leurs commentaires, supprimer un album supprime ses photos et leurs commentaires, et supprimer un sondage supprime ses votes.
