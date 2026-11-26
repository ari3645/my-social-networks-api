# My Social Networks API

API REST (Node.js 18, Express, MongoDB/Mongoose) pour la gestion d'utilisateurs, d'événements, de groupes, de fils de discussion, d'albums photo, de sondages, de billetterie, de shopping list et de covoiturage.

## Documentation Postman

> Lien de la documentation publiée : _à compléter_

## Installation

```bash
git clone https://github.com/<ton-compte>/my-social-networks-api.git
cd my-social-networks-api
npm install
cp .env.example .env   # sous Windows : copy .env.example .env
```

Renseigne ensuite `MONGODB_URI` dans `.env`.

## Lancement

```bash
npm run dev   # avec rechargement automatique (nodemon)
npm start     # mode normal
```

L'API écoute sur `http://localhost:3000`.

## Structure

```
src/
  index.mjs        point d'entrée
  server.mjs       configuration Express + connexion MongoDB
  config.mjs       lecture des variables d'environnement
  controllers/     routes par ressource
  models/          schémas Mongoose
```
