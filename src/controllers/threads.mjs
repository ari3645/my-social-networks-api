import ThreadModel from '../models/thread.mjs';

const Threads = class Threads {
  constructor(app, connect) {
    this.app = app;
    this.connect = connect;
    this.ThreadModel = connect.model('Thread', ThreadModel);

    this.run();
  }

  // POST /threads -> créer un fil de discussion
  create() {
    this.app.post('/threads', async (req, res) => {
      try {
        const thread = new this.ThreadModel(req.body);

        // 1 groupe OU 1 événement, mais pas les deux (ni aucun)
        if ((thread.group && thread.event) || (!thread.group && !thread.event)) {
          res.status(400).json({ code: 400, message: 'A thread must be linked to one group OR one event' });
          return;
        }

        // On vérifie que le groupe ou l'événement existe
        const parent = thread.group
          ? await this.connect.model('Group').findById(thread.group)
          : await this.connect.model('Event').findById(thread.event);

        if (!parent) {
          res.status(404).json({ code: 404, message: 'Group or event not found' });
          return;
        }

        const savedThread = await thread.save();

        res.status(201).json(savedThread);
      } catch (err) {
        console.error(`[ERROR] POST /threads -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // GET /threads -> récupérer les fils (filtrables avec ?group=... ou ?event=...)
  showAll() {
    this.app.get('/threads', async (req, res) => {
      try {
        const filter = {};

        if (req.query.group) filter.group = req.query.group;
        if (req.query.event) filter.event = req.query.event;

        const threads = await this.ThreadModel.find(filter);

        res.status(200).json(threads);
      } catch (err) {
        console.error(`[ERROR] GET /threads -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // GET /threads/:id -> récupérer un fil
  showById() {
    this.app.get('/threads/:id', async (req, res) => {
      try {
        const thread = await this.ThreadModel.findById(req.params.id);

        if (!thread) {
          res.status(404).json({ code: 404, message: 'Thread not found' });
          return;
        }

        res.status(200).json(thread);
      } catch (err) {
        console.error(`[ERROR] GET /threads/:id -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // PUT /threads/:id -> modifier le titre d'un fil
  update() {
    this.app.put('/threads/:id', async (req, res) => {
      try {
        // Seul le titre est modifiable : on ne change pas le groupe/événement d'un fil
        const thread = await this.ThreadModel.findByIdAndUpdate(
          req.params.id,
          { title: req.body.title },
          { new: true, runValidators: true }
        );

        if (!thread) {
          res.status(404).json({ code: 404, message: 'Thread not found' });
          return;
        }

        res.status(200).json(thread);
      } catch (err) {
        console.error(`[ERROR] PUT /threads/:id -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // DELETE /threads/:id -> supprimer un fil, ses messages et leurs commentaires
  delete() {
    this.app.delete('/threads/:id', async (req, res) => {
      try {
        const thread = await this.ThreadModel.findByIdAndDelete(req.params.id);

        if (!thread) {
          res.status(404).json({ code: 404, message: 'Thread not found' });
          return;
        }

        const messages = await this.connect.model('Message').find({ thread: thread.id });
        const messageIds = messages.map((message) => message.id);

        await this.connect.model('Comment').deleteMany({ message: { $in: messageIds } });
        await this.connect.model('Message').deleteMany({ thread: thread.id });

        res.status(200).json(thread);
      } catch (err) {
        console.error(`[ERROR] DELETE /threads/:id -> ${err}`);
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

export default Threads;
