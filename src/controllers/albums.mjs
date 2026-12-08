import mongoose from 'mongoose';

import AlbumModel from '../models/album.mjs';
import sendError from '../utils/errors.mjs';
import getEventAccess from '../utils/event-access.mjs';

const Albums = class Albums {
  constructor(app, connect) {
    this.app = app;
    this.connect = connect;
    this.AlbumModel = connect.model('Album', AlbumModel);

    this.run();
  }

  // POST /albums -> créer un album pour un événement
  create() {
    this.app.post('/albums', async (req, res) => {
      try {
        const album = new this.AlbumModel(req.body);

        await album.validate();

        const access = await getEventAccess(this.connect, album.event, req.user.id);

        if (!access.event) {
          res.status(404).json({ code: 404, message: 'Event not found' });
          return;
        }

        // Seul un organisateur de l'événement crée un album
        if (access.role !== 'organizer') {
          res.status(403).json({ code: 403, message: 'Only an organizer of the event can create an album' });
          return;
        }

        const savedAlbum = await album.save();

        res.status(201).json(savedAlbum);
      } catch (err) {
        console.error(`[ERROR] POST /albums -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /albums -> récupérer les albums (filtrables avec ?event=...)
  showAll() {
    this.app.get('/albums', async (req, res) => {
      try {
        const filter = {};

        if (req.query.event) filter.event = req.query.event;

        const albums = await this.AlbumModel.find(filter);

        res.status(200).json(albums);
      } catch (err) {
        console.error(`[ERROR] GET /albums -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /albums/:id -> récupérer un album
  showById() {
    this.app.get('/albums/:id', async (req, res) => {
      try {
        const album = await this.AlbumModel.findById(req.params.id);

        if (!album) {
          res.status(404).json({ code: 404, message: 'Album not found' });
          return;
        }

        res.status(200).json(album);
      } catch (err) {
        console.error(`[ERROR] GET /albums/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // PUT /albums/:id -> modifier le nom / la description d'un album
  update() {
    this.app.put('/albums/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.AlbumModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Album not found' });
          return;
        }

        if ((await getEventAccess(this.connect, existing.event, req.user.id)).role !== 'organizer') {
          res.status(403).json({ code: 403, message: 'Only an organizer of the event can do this' });
          return;
        }

        const album = await this.AlbumModel.findByIdAndUpdate(
          req.params.id,
          { name: req.body.name, description: req.body.description },
          { new: true, runValidators: true }
        );

        if (!album) {
          res.status(404).json({ code: 404, message: 'Album not found' });
          return;
        }

        res.status(200).json(album);
      } catch (err) {
        console.error(`[ERROR] PUT /albums/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // DELETE /albums/:id -> supprimer un album, ses photos et leurs commentaires
  delete() {
    this.app.delete('/albums/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.AlbumModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Album not found' });
          return;
        }

        if ((await getEventAccess(this.connect, existing.event, req.user.id)).role !== 'organizer') {
          res.status(403).json({ code: 403, message: 'Only an organizer of the event can do this' });
          return;
        }

        const album = await this.AlbumModel.findByIdAndDelete(req.params.id);

        if (!album) {
          res.status(404).json({ code: 404, message: 'Album not found' });
          return;
        }

        const photos = await this.connect.model('Photo').find({ album: album.id });
        const photoIds = photos.map((photo) => photo.id);

        // trusted() : $in est voulu ici (sinon sanitizeFilter le neutraliserait)
        await this.connect.model('PhotoComment').deleteMany({ photo: mongoose.trusted({ $in: photoIds }) });
        await this.connect.model('Photo').deleteMany({ album: album.id });

        res.status(200).json(album);
      } catch (err) {
        console.error(`[ERROR] DELETE /albums/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  run() {
    this.create();
    this.showAll();
    this.showById();
    this.update();
    this.delete();
  }
};

export default Albums;
