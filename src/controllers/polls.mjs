import PollModel from '../models/poll.mjs';
import getEventAccess from '../utils/event-access.mjs';
import sendError from '../utils/errors.mjs';

const Polls = class Polls {
  constructor(app, connect) {
    this.app = app;
    this.connect = connect;
    this.PollModel = connect.model('Poll', PollModel);

    this.run();
  }

  // Vérifie les règles d'un sondage, renvoie un message d'erreur ou null
  checkPoll(poll) {
    if (poll.questions.length === 0) {
      return 'A poll needs at least one question';
    }

    const badQuestion = poll.questions.find((question) => question.answers.length < 2);

    if (badQuestion) {
      return 'Each question needs at least two possible answers';
    }

    return null;
  }

  // POST /polls -> créer un sondage (par un organisateur de l'événement)
  create() {
    this.app.post('/polls', async (req, res) => {
      try {
        const poll = new this.PollModel({ ...req.body, createdBy: req.user.id });

        await poll.validate();

        const error = this.checkPoll(poll);

        if (error) {
          res.status(400).json({ code: 400, message: error });
          return;
        }

        const access = await getEventAccess(this.connect, poll.event, poll.createdBy);

        if (!access.event) {
          res.status(404).json({ code: 404, message: 'Event not found' });
          return;
        }

        if (access.role !== 'organizer') {
          res.status(403).json({ code: 403, message: 'Only an organizer can create a poll' });
          return;
        }

        const savedPoll = await poll.save();

        res.status(201).json(savedPoll);
      } catch (err) {
        console.error(`[ERROR] POST /polls -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /polls -> récupérer les sondages (filtrables avec ?event=...)
  showAll() {
    this.app.get('/polls', async (req, res) => {
      try {
        const filter = {};

        if (req.query.event) filter.event = req.query.event;

        const polls = await this.PollModel.find(filter);

        res.status(200).json(polls);
      } catch (err) {
        console.error(`[ERROR] GET /polls -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /polls/:id -> récupérer un sondage
  showById() {
    this.app.get('/polls/:id', async (req, res) => {
      try {
        const poll = await this.PollModel.findById(req.params.id);

        if (!poll) {
          res.status(404).json({ code: 404, message: 'Poll not found' });
          return;
        }

        res.status(200).json(poll);
      } catch (err) {
        console.error(`[ERROR] GET /polls/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /polls/:id/results -> nombre de votes pour chaque réponse de chaque question
  showResults() {
    this.app.get('/polls/:id/results', async (req, res) => {
      try {
        const poll = await this.PollModel.findById(req.params.id);

        if (!poll) {
          res.status(404).json({ code: 404, message: 'Poll not found' });
          return;
        }

        const votes = await this.connect.model('Vote').find({ poll: poll.id });

        const results = poll.questions.map((question, questionIndex) => ({
          question: question.text,
          answers: question.answers.map((answer, answerIndex) => ({
            answer,
            votes: votes.filter((vote) => vote.answers[questionIndex] === answerIndex).length
          }))
        }));

        res.status(200).json({
          poll: poll.title,
          totalVotes: votes.length,
          results
        });
      } catch (err) {
        console.error(`[ERROR] GET /polls/:id/results -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // PUT /polls/:id -> modifier le titre / les questions d'un sondage
  update() {
    this.app.put('/polls/:id', async (req, res) => {
      try {
        const poll = await this.PollModel.findById(req.params.id);

        if (!poll) {
          res.status(404).json({ code: 404, message: 'Poll not found' });
          return;
        }

        if (String(poll.createdBy) !== req.user.id) {
          res.status(403).json({ code: 403, message: 'Only the creator of this poll can do this' });
          return;
        }

        // On ne change ni l'événement ni le créateur d'un sondage
        if (req.body.title !== undefined) poll.title = req.body.title;
        if (req.body.questions !== undefined) poll.questions = req.body.questions;

        const error = this.checkPoll(poll);

        if (error) {
          res.status(400).json({ code: 400, message: error });
          return;
        }

        const savedPoll = await poll.save();

        res.status(200).json(savedPoll);
      } catch (err) {
        console.error(`[ERROR] PUT /polls/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // DELETE /polls/:id -> supprimer un sondage et ses votes
  delete() {
    this.app.delete('/polls/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.PollModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Poll not found' });
          return;
        }

        if (String(existing.createdBy) !== req.user.id) {
          res.status(403).json({ code: 403, message: 'Only the creator of this poll can do this' });
          return;
        }

        const poll = await this.PollModel.findByIdAndDelete(req.params.id);

        if (!poll) {
          res.status(404).json({ code: 404, message: 'Poll not found' });
          return;
        }

        await this.connect.model('Vote').deleteMany({ poll: poll.id });

        res.status(200).json(poll);
      } catch (err) {
        console.error(`[ERROR] DELETE /polls/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  run() {
    this.create();
    this.showAll();
    this.showById();
    this.showResults();
    this.update();
    this.delete();
  }
};

export default Polls;
