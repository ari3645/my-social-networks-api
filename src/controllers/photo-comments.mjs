import PhotoCommentModel from '../models/photo-comment.mjs';
import getEventAccess from '../utils/event-access.mjs';
import sendError from '../utils/errors.mjs';

const PhotoComments = class PhotoComments {
  constructor(app, connect) {
    this.app = app;
    this.connect = connect;
    this.PhotoCommentModel = connect.model('PhotoComment', PhotoCommentModel);

    this.run();
  }

  // POST /photo-comments -> commenter une photo
  create() {
    this.app.post('/photo-comments', async (req, res) => {
      try {
        const comment = new this.PhotoCommentModel({ ...req.body, author: req.user.id });

        await comment.validate();

        const photo = await this.connect.model('Photo').findById(comment.photo);

        if (!photo) {
          res.status(404).json({ code: 404, message: 'Photo not found' });
          return;
        }

        const album = await this.connect.model('Album').findById(photo.album);

        if (!album) {
          res.status(404).json({ code: 404, message: 'Album not found' });
          return;
        }

        // Seuls les participants (ou organisateurs) de l'événement commentent
        const access = await getEventAccess(this.connect, album.event, comment.author);

        if (!access.role) {
          res.status(403).json({ code: 403, message: 'Only event participants can comment photos' });
          return;
        }

        const savedComment = await comment.save();

        res.status(201).json(savedComment);
      } catch (err) {
        console.error(`[ERROR] POST /photo-comments -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /photo-comments -> récupérer les commentaires (filtrables avec ?photo=...)
  showAll() {
    this.app.get('/photo-comments', async (req, res) => {
      try {
        const filter = {};

        if (req.query.photo) filter.photo = req.query.photo;

        const comments = await this.PhotoCommentModel.find(filter)
          .sort({ createdAt: 1 })
          .populate('author', 'firstname lastname avatar');

        res.status(200).json(comments);
      } catch (err) {
        console.error(`[ERROR] GET /photo-comments -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /photo-comments/:id -> récupérer un commentaire
  showById() {
    this.app.get('/photo-comments/:id', async (req, res) => {
      try {
        const comment = await this.PhotoCommentModel.findById(req.params.id)
          .populate('author', 'firstname lastname avatar');

        if (!comment) {
          res.status(404).json({ code: 404, message: 'Comment not found' });
          return;
        }

        res.status(200).json(comment);
      } catch (err) {
        console.error(`[ERROR] GET /photo-comments/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // PUT /photo-comments/:id -> modifier le contenu d'un commentaire
  update() {
    this.app.put('/photo-comments/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.PhotoCommentModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Comment not found' });
          return;
        }

        if (String(existing.author) !== req.user.id) {
          res.status(403).json({ code: 403, message: 'Only the author can do this' });
          return;
        }

        const comment = await this.PhotoCommentModel.findByIdAndUpdate(
          req.params.id,
          { content: req.body.content },
          { new: true, runValidators: true }
        );

        if (!comment) {
          res.status(404).json({ code: 404, message: 'Comment not found' });
          return;
        }

        res.status(200).json(comment);
      } catch (err) {
        console.error(`[ERROR] PUT /photo-comments/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // DELETE /photo-comments/:id -> supprimer un commentaire
  delete() {
    this.app.delete('/photo-comments/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.PhotoCommentModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Comment not found' });
          return;
        }

        if (String(existing.author) !== req.user.id) {
          res.status(403).json({ code: 403, message: 'Only the author can do this' });
          return;
        }

        const comment = await this.PhotoCommentModel.findByIdAndDelete(req.params.id);

        if (!comment) {
          res.status(404).json({ code: 404, message: 'Comment not found' });
          return;
        }

        res.status(200).json(comment);
      } catch (err) {
        console.error(`[ERROR] DELETE /photo-comments/:id -> ${err}`);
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

export default PhotoComments;
