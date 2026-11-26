import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

import config from './config.mjs';
import routes from './controllers/index.mjs';

const Server = class Server {
  constructor() {
    this.app = express();
    this.config = config;
  }

  async dbConnect() {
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

  middleware() {
    this.app.use(cors());
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));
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

    // 404 pour toute route inconnue (toujours en dernier)
    this.app.use((req, res) => {
      res.status(404).json({ code: 404, message: 'Not Found' });
    });
  }

  async run() {
    try {
      await this.dbConnect();
      this.middleware();
      this.routes();

      this.app.listen(this.config.port, () => {
        console.log(`[INFO] API démarrée sur http://localhost:${this.config.port}`);
      });
    } catch (err) {
      console.error(`[ERROR] Démarrage impossible -> ${err}`);
      process.exit(1);
    }
  }
};

export default Server;
