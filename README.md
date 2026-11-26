# My Social Networks API

API REST réalisée avec **Node.js 18**, **Express** et **MongoDB (Mongoose)** pour gérer :

- les utilisateurs ;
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

La collection contient toutes les routes, avec pour chacune une explication, un exemple de body et les codes de réponse. Les requêtes « Créer » enregistrent automatiquement l'id renvoyé dans une variable (`{{userId}}`, `{{eventId}}`…). Pour un scénario complet, lance les « Créer » de chaque dossier dans l'ordre (Users → Groups → Events → …).

## Installation

Prérequis : Node.js 18 ou plus, et une base MongoDB (par exemple MongoDB Atlas).

```bash
git clone https://github.com/<ton-compte>/my-social-networks-api.git
cd my-social-networks-api
npm install
copy .env.example .env      # Windows (cp .env.example .env sous macOS/Linux)
```

Renseigne ensuite `MONGODB_URI` dans `.env` :

```
PORT=3000
MONGODB_URI=mongodb+srv://<utilisateur>:<mot_de_passe>@<cluster>.mongodb.net/my_social_networks
```

## Lancement

```bash
npm run dev    # avec rechargement automatique (nodemon)
npm start      # mode normal
```

L'API écoute sur `http://localhost:3000`. Un `GET /` permet de vérifier qu'elle tourne et que la base est connectée.

## Structure du projet

```
src/
  index.mjs              point d'entrée
  server.mjs             configuration Express, connexion MongoDB, enregistrement des routes
  config.mjs             lecture des variables d'environnement (.env)
  models/                schémas Mongoose (1 fichier par ressource)
  controllers/           routes CRUD (1 classe par ressource)
  utils/
    event-access.mjs     rôle d'un utilisateur dans un événement (organisateur / participant)
    thread-access.mjs    droits d'un utilisateur dans un fil de discussion
postman/
  my-social-networks-api.postman_collection.json
```

## Endpoints

Chaque ressource a les 5 routes CRUD. Les listes acceptent des filtres en query string (par exemple `?event=<id>`).

| Ressource | Route | Filtres de liste |
|---|---|---|
| Utilisateurs | `/users` | |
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
| Billets | `/tickets` | `event`, `ticketType` |
| Shopping list | `/shopping-items` | `event` |
| Covoiturages (bonus) | `/carpools` | `event` |

Pour chaque ressource :

```
POST   /<ressource>        créer
GET    /<ressource>        lister
GET    /<ressource>/:id    afficher
PUT    /<ressource>/:id    modifier
DELETE /<ressource>/:id    supprimer
```

### Codes de réponse

Les erreurs ont toujours la forme `{ "code": <status>, "message": "..." }`.

| Code | Signification |
|---|---|
| 200 / 201 | succès / ressource créée |
| 400 | données manquantes ou invalides, règle métier non respectée |
| 403 | l'utilisateur n'a pas le droit de faire cette action |
| 404 | ressource introuvable |
| 409 | doublon (email, vote, billet, article de shopping list…) |
| 500 | erreur serveur |

## Règles métier implémentées

**Utilisateurs**
- L'email est obligatoire et unique. Un doublon renvoie 409.

**Événements**
- Il faut au moins un organisateur, et la date de fin doit être après la date de début.
- La visibilité vaut `public` ou `private`. La billetterie n'est possible que sur un événement public.
- Un événement peut être créé dans un groupe (`group`) :
  - le créateur doit être admin du groupe, ou membre si `allowMembersToCreateEvents` est activé ;
  - avec `inviteAllMembers: true`, tous les membres du groupe deviennent participants.

**Groupes**
- Le type vaut `public`, `private` ou `secret`.
- Il faut au moins un admin et au moins un membre.
- Les options `allowMembersToPost` et `allowMembersToCreateEvents` règlent ce que les membres peuvent faire.

**Fils de discussion**
- Un fil est lié à 1 groupe **ou** 1 événement, jamais les deux.
- Seuls les membres ou admins (groupe), ou les participants ou organisateurs (événement), peuvent publier un message. Dans un groupe qui l'interdit, seuls les admins publient.
- Tout membre ou participant peut commenter un message.

**Albums photo**
- Un album est associé à 1 événement.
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

## Limites connues

L'API n'a pas d'authentification. L'utilisateur qui fait l'action est indiqué dans le body (`author`, `user`, `createdBy`, `driver`, ou le premier élément de `organizers`). Les droits sont vérifiés à partir de cet id.
