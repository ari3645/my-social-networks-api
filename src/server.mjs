import fs from 'node:fs';
import https from 'node:https';

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { rateLimit } from 'express-rate-limit';

import config from './config.mjs';
import routes from './controllers/index.mjs';
import authenticate from './middlewares/auth.mjs';

const Server = class Server {
  constructor() {
    this.app = express();
    this.config = config;
  }

  async dbConnect() {
    // Protection contre les injections d'opérateurs MongoDB ({ "$gt": "" }...)
    mongoose.set('sanitizeFilter', true);

    this.connect = mongoose.createConnection(this.config.mongodbUri);

    this.connect.on('error', (err) => {
      console.error(`[ERROR] MongoDB -> ${err}`);
    });

    this.connect.on('disconnected', () => {
      console.warn('[WARN] Déconnecté de MongoDB');
    });

    await this.connect.asPromise();
    console.log('[INFO] Connecté à MongoDB');
  }

  security() {
    // 1. Helmet : en-têtes HTTP de sécurité (XSS, clickjacking, sniffing...)
    this.app.use(helmet());

    // 1. CORS : seules les origines listées dans CORS_ORIGINS sont autorisées.
    // Les requêtes sans origine (Postman, curl) restent acceptées.
    this.app.use(cors({
      origin: (origin, callback) => {
        if (!origin || this.config.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }

        const err = new Error('Origin not allowed by CORS');
        err.status = 403;
        callback(err);
      },
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization']
    }));

    // 4. Rate limiting : 100 requêtes par heure et par IP (configurable dans .env)
    this.app.use(rateLimit({
      windowMs: this.config.rateLimit.windowMinutes * 60 * 1000,
      limit: this.config.rateLimit.max,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { code: 429, message: 'Too many requests, please try again later' }
    }));

    // Limite plus stricte sur la connexion, contre les attaques par force brute
    this.app.use('/auth/login', rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 10,
      skipSuccessfulRequests: true,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { code: 429, message: 'Too many login attempts, please try again in 15 minutes' }
    }));
  }

  middleware() {
    // Taille du body limitée pour éviter les requêtes énormes
    this.app.use(express.json({ limit: '1mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '1mb' }));

    // Avec Express 5, req.body vaut undefined s'il n'y a pas de body
    this.app.use((req, res, next) => {
      if (!req.body) req.body = {};
      next();
    });

    // 2. Vérification du token JWT (sauf routes publiques)
    this.app.use(authenticate);
  }

  routes() {
    // Route de santé
    this.app.get('/', (req, res) => {
      res.status(200).json({
        name: 'My Social Networks API',
        status: 'ok',
        database: this.connect.readyState === 1 ? 'connected' : 'disconnected'
      });
    });

    new routes.Auth(this.app, this.connect);
    new routes.Users(this.app, this.connect);
    new routes.Events(this.app, this.connect);
    new routes.Groups(this.app, this.connect);
    new routes.Threads(this.app, this.connect);
    new routes.Messages(this.app, this.connect);
    new routes.Comments(this.app, this.connect);
    new routes.Albums(this.app, this.connect);
    new routes.Photos(this.app, this.connect);
    new routes.PhotoComments(this.app, this.connect);
    new routes.Polls(this.app, this.connect);
    new routes.Votes(this.app, this.connect);
    new routes.TicketTypes(this.app, this.connect);
    new routes.Tickets(this.app, this.connect);
    new routes.ShoppingItems(this.app, this.connect);
    new routes.Carpools(this.app, this.connect);

    // 404 pour toute route inconnue
    this.app.use((req, res) => {
      res.status(404).json({ code: 404, message: 'Not Found' });
    });
  }

  // 6. Gestion des erreurs : réponse claire, sans stack ni détail interne
  errorHandler() {
    // eslint-disable-next-line no-unused-vars
    this.app.use((err, req, res, next) => {
      console.error(`[ERROR] ${req.method} ${req.path} -> ${err.stack || err}`);

      if (err.type === 'entity.parse.failed') {
        res.status(400).json({ code: 400, message: 'Invalid JSON body' });
        return;
      }

      if (err.type === 'entity.too.large') {
        res.status(413).json({ code: 413, message: 'Request body too large' });
        return;
      }

      if (err.status === 403) {
        res.status(403).json({ code: 403, message: err.message });
        return;
      }

      res.status(500).json({ code: 500, message: 'Internal Server error' });
    });
  }

  // 5. HTTPS avec un certificat auto-signé (ou HTTP si HTTPS=false)
  listen() {
    const { port } = this.config;

    if (!this.config.https.enabled) {
      this.app.listen(port, () => {
        console.log(`[INFO] API démarrée sur http://localhost:${port}`);
      });
      return;
    }

    const options = {
      key: fs.readFileSync(this.config.https.keyPath),
      cert: fs.readFileSync(this.config.https.certPath)
    };

    https.createServer(options, this.app).listen(port, () => {
      console.log(`[INFO] API démarrée sur https://localhost:${port}`);
    });
  }

  async run() {
    try {
      await this.dbConnect();
      this.security();
      this.middleware();
      this.routes();
      this.errorHandler();
      this.listen();
    } catch (err) {
      console.error(`[ERROR] Démarrage impossible -> ${err.message}`);
      process.exit(1);
    }
  }
};

export default Server;
