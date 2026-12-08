import PhotoModel from '../models/photo.mjs';
import getEventAccess from '../utils/event-access.mjs';
import sendError from '../utils/errors.mjs';

const Photos = class Photos {
  constructor(app, connect) {
    this.app = app;
    this.connect = connect;
    this.PhotoModel = connect.model('Photo', PhotoModel);

    this.run();
  }

  // POST /photos -> poster une photo dans un album
  create() {
    this.app.post('/photos', async (req, res) => {
      try {
        const photo = new this.PhotoModel({ ...req.body, author: req.user.id });

        await photo.validate();

        const album = await this.connect.model('Album').findById(photo.album);

        if (!album) {
          res.status(404).json({ code: 404, message: 'Album not found' });
          return;
        }

        // Seuls les participants (ou organisateurs) de l'événement postent des photos
        const access = await getEventAccess(this.connect, album.event, photo.author);

        if (!access.role) {
          res.status(403).json({ code: 403, message: 'Only event participants can post photos' });
          return;
        }

        const savedPhoto = await photo.save();

        res.status(201).json(savedPhoto);
      } catch (err) {
        console.error(`[ERROR] POST /photos -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /photos -> récupérer les photos (filtrables avec ?album=...)
  showAll() {
    this.app.get('/photos', async (req, res) => {
      try {
        const filter = {};

        if (req.query.album) filter.album = req.query.album;

        const photos = await this.PhotoModel.find(filter)
          .populate('author', 'firstname lastname avatar');

        res.status(200).json(photos);
      } catch (err) {
        console.error(`[ERROR] GET /photos -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /photos/:id -> récupérer une photo
  showById() {
    this.app.get('/photos/:id', async (req, res) => {
      try {
        const photo = await this.PhotoModel.findById(req.params.id)
          .populate('author', 'firstname lastname avatar');

        if (!photo) {
          res.status(404).json({ code: 404, message: 'Photo not found' });
          return;
        }

        res.status(200).json(photo);
      } catch (err) {
        console.error(`[ERROR] GET /photos/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // PUT /photos/:id -> modifier l'url / la légende d'une photo
  update() {
    this.app.put('/photos/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.PhotoModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Photo not found' });
          return;
        }

        if (String(existing.author) !== req.user.id) {
          res.status(403).json({ code: 403, message: 'Only the author can do this' });
          return;
        }

        const photo = await this.PhotoModel.findByIdAndUpdate(
          req.params.id,
          { url: req.body.url, caption: req.body.caption },
          { new: true, runValidators: true }
        );

        if (!photo) {
          res.status(404).json({ code: 404, message: 'Photo not found' });
          return;
        }

        res.status(200).json(photo);
      } catch (err) {
        console.error(`[ERROR] PUT /photos/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // DELETE /photos/:id -> supprimer une photo et ses commentaires
  delete() {
    this.app.delete('/photos/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.PhotoModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Photo not found' });
          return;
        }

        if (String(existing.author) !== req.user.id) {
          res.status(403).json({ code: 403, message: 'Only the author can do this' });
          return;
        }

        const photo = await this.PhotoModel.findByIdAndDelete(req.params.id);

        if (!photo) {
          res.status(404).json({ code: 404, message: 'Photo not found' });
          return;
        }

        await this.connect.model('PhotoComment').deleteMany({ photo: photo.id });

        res.status(200).json(photo);
      } catch (err) {
        console.error(`[ERROR] DELETE /photos/:id -> ${err}`);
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

export default Photos;
