import VoteModel from '../models/vote.mjs';
import getEventAccess from '../utils/event-access.mjs';

const Votes = class Votes {
  constructor(app, connect) {
    this.app = app;
    this.connect = connect;
    this.VoteModel = connect.model('Vote', VoteModel);

    this.run();
  }

  // Vérifie qu'il y a exactement 1 réponse valide par question
  checkAnswers(poll, answers) {
    if (answers.length !== poll.questions.length) {
      return `You must answer the ${poll.questions.length} question(s), one answer each`;
    }

    const badAnswer = answers.find((answer, index) => (
      !Number.isInteger(answer) || answer < 0 || answer >= poll.questions[index].answers.length
    ));

    if (badAnswer !== undefined) {
      return 'Each answer must be the index of one of the possible answers';
    }

    return null;
  }

  // POST /votes -> répondre à un sondage
  create() {
    this.app.post('/votes', async (req, res) => {
      try {
        const vote = new this.VoteModel(req.body);

        await vote.validate();

        const poll = await this.connect.model('Poll').findById(vote.poll);

        if (!poll) {
          res.status(404).json({ code: 404, message: 'Poll not found' });
          return;
        }

        // Seuls les participants (ou organisateurs) de l'événement votent
        const access = await getEventAccess(this.connect, poll.event, vote.user);

        if (!access.role) {
          res.status(403).json({ code: 403, message: 'Only event participants can answer this poll' });
          return;
        }

        const error = this.checkAnswers(poll, vote.answers);

        if (error) {
          res.status(400).json({ code: 400, message: error });
          return;
        }

        const savedVote = await vote.save();

        res.status(201).json(savedVote);
      } catch (err) {
        console.error(`[ERROR] POST /votes -> ${err}`);

        if (err.code === 11000) {
          res.status(409).json({ code: 409, message: 'User has already answered this poll' });
          return;
        }

        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // GET /votes -> récupérer les réponses (filtrables avec ?poll=...)
  showAll() {
    this.app.get('/votes', async (req, res) => {
      try {
        const filter = {};

        if (req.query.poll) filter.poll = req.query.poll;

        const votes = await this.VoteModel.find(filter)
          .populate('user', 'firstname lastname');

        res.status(200).json(votes);
      } catch (err) {
        console.error(`[ERROR] GET /votes -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // GET /votes/:id -> récupérer une réponse
  showById() {
    this.app.get('/votes/:id', async (req, res) => {
      try {
        const vote = await this.VoteModel.findById(req.params.id)
          .populate('user', 'firstname lastname');

        if (!vote) {
          res.status(404).json({ code: 404, message: 'Vote not found' });
          return;
        }

        res.status(200).json(vote);
      } catch (err) {
        console.error(`[ERROR] GET /votes/:id -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // PUT /votes/:id -> changer ses réponses
  update() {
    this.app.put('/votes/:id', async (req, res) => {
      try {
        const vote = await this.VoteModel.findById(req.params.id);

        if (!vote) {
          res.status(404).json({ code: 404, message: 'Vote not found' });
          return;
        }

        const poll = await this.connect.model('Poll').findById(vote.poll);

        if (!poll) {
          res.status(404).json({ code: 404, message: 'Poll not found' });
          return;
        }

        vote.answers = req.body.answers || [];
        const error = this.checkAnswers(poll, vote.answers);

        if (error) {
          res.status(400).json({ code: 400, message: error });
          return;
        }

        const savedVote = await vote.save();

        res.status(200).json(savedVote);
      } catch (err) {
        console.error(`[ERROR] PUT /votes/:id -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // DELETE /votes/:id -> supprimer une réponse
  delete() {
    this.app.delete('/votes/:id', async (req, res) => {
      try {
        const vote = await this.VoteModel.findByIdAndDelete(req.params.id);

        if (!vote) {
          res.status(404).json({ code: 404, message: 'Vote not found' });
          return;
        }

        res.status(200).json(vote);
      } catch (err) {
        console.error(`[ERROR] DELETE /votes/:id -> ${err}`);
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

export default Votes;
