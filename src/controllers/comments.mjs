import CommentModel from '../models/comment.mjs';
import getThreadAccess from '../utils/thread-access.mjs';
import sendError from '../utils/errors.mjs';

const Comments = class Comments {
  constructor(app, connect) {
    this.app = app;
    this.connect = connect;
    this.CommentModel = connect.model('Comment', CommentModel);

    this.run();
  }

  // POST /comments -> commenter un message
  create() {
    this.app.post('/comments', async (req, res) => {
      try {
        const comment = new this.CommentModel({ ...req.body, author: req.user.id });

        // Champs obligatoires présents et valides ? (sinon -> catch -> 400)
        await comment.validate();

        const message = await this.connect.model('Message').findById(comment.message);

        if (!message) {
          res.status(404).json({ code: 404, message: 'Message not found' });
          return;
        }

        const thread = await this.connect.model('Thread').findById(message.thread);

        if (!thread) {
          res.status(404).json({ code: 404, message: 'Thread not found' });
          return;
        }

        // Tout membre/participant (ou admin/organisateur) peut commenter
        const access = await getThreadAccess(this.connect, thread, comment.author);

        if (!access.role) {
          res.status(403).json({ code: 403, message: 'Not allowed to comment in this thread' });
          return;
        }

        const savedComment = await comment.save();

        res.status(201).json(savedComment);
      } catch (err) {
        console.error(`[ERROR] POST /comments -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /comments -> récupérer les commentaires (filtrables avec ?message=...)
  showAll() {
    this.app.get('/comments', async (req, res) => {
      try {
        const filter = {};

        if (req.query.message) filter.message = req.query.message;

        const comments = await this.CommentModel.find(filter)
          .sort({ createdAt: 1 })
          .populate('author', 'firstname lastname avatar');

        res.status(200).json(comments);
      } catch (err) {
        console.error(`[ERROR] GET /comments -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /comments/:id -> récupérer un commentaire
  showById() {
    this.app.get('/comments/:id', async (req, res) => {
      try {
        const comment = await this.CommentModel.findById(req.params.id)
          .populate('author', 'firstname lastname avatar');

        if (!comment) {
          res.status(404).json({ code: 404, message: 'Comment not found' });
          return;
        }

        res.status(200).json(comment);
      } catch (err) {
        console.error(`[ERROR] GET /comments/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // PUT /comments/:id -> modifier le contenu d'un commentaire
  update() {
    this.app.put('/comments/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.CommentModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Comment not found' });
          return;
        }

        if (String(existing.author) !== req.user.id) {
          res.status(403).json({ code: 403, message: 'Only the author can do this' });
          return;
        }

        const comment = await this.CommentModel.findByIdAndUpdate(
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
        console.error(`[ERROR] PUT /comments/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // DELETE /comments/:id -> supprimer un commentaire
  delete() {
    this.app.delete('/comments/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.CommentModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Comment not found' });
          return;
        }

        if (String(existing.author) !== req.user.id) {
          res.status(403).json({ code: 403, message: 'Only the author can do this' });
          return;
        }

        const comment = await this.CommentModel.findByIdAndDelete(req.params.id);

        if (!comment) {
          res.status(404).json({ code: 404, message: 'Comment not found' });
          return;
        }

        res.status(200).json(comment);
      } catch (err) {
        console.error(`[ERROR] DELETE /comments/:id -> ${err}`);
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

export default Comments;
