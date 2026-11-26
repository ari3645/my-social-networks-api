import EventModel from '../models/event.mjs';

const Events = class Events {
  constructor(app, connect) {
    this.app = app;
    this.connect = connect;
    this.EventModel = connect.model('Event', EventModel);

    this.run();
  }

  // Vérifie les règles métier d'un événement, renvoie un message d'erreur ou null
  checkEvent(event) {
    if (event.organizers.length === 0) {
      return 'An event needs at least one organizer';
    }

    if (event.endDate <= event.startDate) {
      return 'endDate must be after startDate';
    }

    if (event.hasTicketing && event.visibility !== 'public') {
      return 'Only public events can have ticketing';
    }

    return null;
  }

  // POST /events -> créer un événement
  create() {
    this.app.post('/events', async (req, res) => {
      try {
        const event = new this.EventModel(req.body);
        const error = this.checkEvent(event);

        if (error) {
          res.status(400).json({ code: 400, message: error });
          return;
        }

        // Événement créé dans un groupe
        if (event.group) {
          const group = await this.connect.model('Group').findById(event.group);

          if (!group) {
            res.status(404).json({ code: 404, message: 'Group not found' });
            return;
          }

          // Le créateur (1er organisateur) doit être admin du groupe,
          // ou membre si le groupe autorise les membres à créer des événements
          const creator = event.organizers[0];
          const isAdmin = group.admins.includes(creator);
          const isMember = group.members.includes(creator);

          if (!isAdmin && !(isMember && group.allowMembersToCreateEvents)) {
            res.status(403).json({ code: 403, message: 'Not allowed to create an event in this group' });
            return;
          }

          // Inviter tous les membres du groupe en un clic
          if (req.body.inviteAllMembers) {
            event.participants = group.members;
          }
        }

        const savedEvent = await event.save();

        res.status(201).json(savedEvent);
      } catch (err) {
        console.error(`[ERROR] POST /events -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // GET /events -> récupérer tous les événements
  showAll() {
    this.app.get('/events', async (req, res) => {
      try {
        const events = await this.EventModel.find()
          .populate('organizers', 'firstname lastname email avatar')
          .populate('participants', 'firstname lastname email avatar');

        res.status(200).json(events);
      } catch (err) {
        console.error(`[ERROR] GET /events -> ${err}`);
        res.status(500).json({ code: 500, message: 'Internal Server error' });
      }
    });
  }

  // GET /events/:id -> récupérer un événement
  showById() {
    this.app.get('/events/:id', async (req, res) => {
      try {
        const event = await this.EventModel.findById(req.params.id)
          .populate('organizers', 'firstname lastname email avatar')
          .populate('participants', 'firstname lastname email avatar');

        if (!event) {
          res.status(404).json({ code: 404, message: 'Event not found' });
          return;
        }

        res.status(200).json(event);
      } catch (err) {
        console.error(`[ERROR] GET /events/:id -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // PUT /events/:id -> modifier un événement
  update() {
    this.app.put('/events/:id', async (req, res) => {
      try {
        const event = await this.EventModel.findById(req.params.id);

        if (!event) {
          res.status(404).json({ code: 404, message: 'Event not found' });
          return;
        }

        // On applique les modifications puis on revérifie les règles
        event.set(req.body);
        const error = this.checkEvent(event);

        if (error) {
          res.status(400).json({ code: 400, message: error });
          return;
        }

        const savedEvent = await event.save();

        res.status(200).json(savedEvent);
      } catch (err) {
        console.error(`[ERROR] PUT /events/:id -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // DELETE /events/:id -> supprimer un événement
  delete() {
    this.app.delete('/events/:id', async (req, res) => {
      try {
        const event = await this.EventModel.findByIdAndDelete(req.params.id);

        if (!event) {
          res.status(404).json({ code: 404, message: 'Event not found' });
          return;
        }

        res.status(200).json(event);
      } catch (err) {
        console.error(`[ERROR] DELETE /events/:id -> ${err}`);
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

export default Events;
