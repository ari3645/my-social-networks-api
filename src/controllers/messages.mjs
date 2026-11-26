import MessageModel from '../models/message.mjs';
import getThreadAccess from '../utils/thread-access.mjs';

const Messages = class Messages {
  constructor(app, connect) {
    this.app = app;
    this.connect = connect;
    this.MessageModel = connect.model('Message', MessageModel);

    this.run();
  }

  // POST /messages -> publier un message dans un fil
  create() {
    this.app.post('/messages', async (req, res) => {
      try {
        const message = new this.MessageModel(req.body);

        // Champs obligatoires présents et valides ? (sinon -> catch -> 400)
        await message.validate();

        const thread = await this.connect.model('Thread').findById(message.thread);

        if (!thread) {
          res.status(404).json({ code: 404, message: 'Thread not found' });
          return;
        }

        // L'auteur doit être membre/admin du groupe ou participant/organisateur de l'événement
        const access = await getThreadAccess(this.connect, thread, message.author);

        if (!access.canPost) {
          res.status(403).json({ code: 403, message: 'Not allowed to post in this thread' });
          return;
        }

        const savedMessage = await message.save();

        res.status(201).json(savedMessage);
      } catch (err) {
        console.error(`[ERROR] POST /messages -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // GET /messages -> récupérer les messages (filtrables avec ?thread=...)
  showAll() {
    this.app.get('/messages', async (req, res) => {
      try {
        const filter = {};

        if (req.query.thread) filter.thread = req.query.thread;

        const messages = await this.MessageModel.find(filter)
          .sort({ createdAt: 1 })
          .populate('author', 'firstname lastname avatar');

        res.status(200).json(messages);
      } catch (err) {
        console.error(`[ERROR] GET /messages -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // GET /messages/:id -> récupérer un message
  showById() {
    this.app.get('/messages/:id', async (req, res) => {
      try {
        const message = await this.MessageModel.findById(req.params.id)
          .populate('author', 'firstname lastname avatar');

        if (!message) {
          res.status(404).json({ code: 404, message: 'Message not found' });
          return;
        }

        res.status(200).json(message);
      } catch (err) {
        console.error(`[ERROR] GET /messages/:id -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // PUT /messages/:id -> modifier le contenu d'un message
  update() {
    this.app.put('/messages/:id', async (req, res) => {
      try {
        // Seul le contenu est modifiable (pas l'auteur ni le fil)
        const message = await this.MessageModel.findByIdAndUpdate(
          req.params.id,
          { content: req.body.content },
          { new: true, runValidators: true }
        );

        if (!message) {
          res.status(404).json({ code: 404, message: 'Message not found' });
          return;
        }

        res.status(200).json(message);
      } catch (err) {
        console.error(`[ERROR] PUT /messages/:id -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // DELETE /messages/:id -> supprimer un message et ses commentaires
  delete() {
    this.app.delete('/messages/:id', async (req, res) => {
      try {
        const message = await this.MessageModel.findByIdAndDelete(req.params.id);

        if (!message) {
          res.status(404).json({ code: 404, message: 'Message not found' });
          return;
        }

        await this.connect.model('Comment').deleteMany({ message: message.id });

        res.status(200).json(message);
      } catch (err) {
        console.error(`[ERROR] DELETE /messages/:id -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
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

export default Messages;
