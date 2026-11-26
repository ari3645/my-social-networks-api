import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

import config from './config.mjs';

export default class Server {
  constructor() {
    this.app = express();
    this.config = config;
  }

  async dbConnect() {
    mongoose.connection.on('connected', () => console.log('[INFO] Connecté à MongoDB'));
    mongoose.connection.on('error', (err) => console.error(`[ERROR] MongoDB : ${err.message}`));
    mongoose.connection.on('disconnected', () => console.warn('[WARN] Déconnecté de MongoDB'));

    await mongoose.connect(this.config.mongodbUri);
  }

  middleware() {
    this.app.use(cors());
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));
  }

  routes() {
    // Route de santé : vérifie que l'API et la base répondent
    this.app.get('/', (req, res) => {
      res.status(200).json({
        name: 'My Social Networks API',
        status: 'ok',
        database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
      });
    });

    // Les contrôleurs (users, events, groups...) seront branchés ici

    // 404 pour toute route inconnue
    this.app.use((req, res) => {
      res.status(404).json({ code: 404, message: 'Not Found' });
    });
  }

  errorHandler() {
    // eslint-disable-next-line no-unused-vars
    this.app.use((err, req, res, next) => {
      console.error(`[ERROR] ${err.stack || err}`);
      res.status(err.status || 500).json({
        code: err.status || 500,
        message: err.message || 'Internal Server Error'
      });
    });
  }

  async run() {
    try {
      await this.dbConnect();
      this.middleware();
      this.routes();
      this.errorHandler();

      this.app.listen(this.config.port, () => {
        console.log(`[INFO] API démarrée sur http://localhost:${this.config.port}`);
      });
    } catch (err) {
      console.error(`[ERROR] Démarrage impossible : ${err.message}`);
      process.exit(1);
    }
  }
}
