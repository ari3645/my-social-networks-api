import TicketModel from '../models/ticket.mjs';
import sendError from '../utils/errors.mjs';
import getEventAccess from '../utils/event-access.mjs';

const Tickets = class Tickets {
  constructor(app, connect) {
    this.app = app;
    this.connect = connect;
    this.TicketModel = connect.model('Ticket', TicketModel);

    this.run();
  }

  // POST /tickets -> acheter un billet
  create() {
    this.app.post('/tickets', async (req, res) => {
      try {
        const ticketType = await this.connect.model('TicketType').findById(req.body.ticketType);

        if (!ticketType) {
          res.status(404).json({ code: 404, message: 'Ticket type not found' });
          return;
        }

        // Plus de billets disponibles pour ce type ?
        const sold = await this.TicketModel.countDocuments({ ticketType: ticketType.id });

        if (sold >= ticketType.quantity) {
          res.status(409).json({ code: 409, message: 'No more tickets available for this type' });
          return;
        }

        // L'événement est repris du type de billet (pas envoyé par le client)
        const ticket = new this.TicketModel({ ...req.body, event: ticketType.event });
        const savedTicket = await ticket.save();

        res.status(201).json(savedTicket);
      } catch (err) {
        console.error(`[ERROR] POST /tickets -> ${err}`);

        // Index unique (event + email) : 1 seul billet par personne et par événement
        if (err.code === 11000) {
          res.status(409).json({ code: 409, message: 'This person already has a ticket for this event' });
          return;
        }

        sendError(res, err);
      }
    });
  }

  // GET /tickets?event=... -> billets d'un événement (organisateurs uniquement,
  // car ils contiennent des données personnelles : nom, adresse, email)
  showAll() {
    this.app.get('/tickets', async (req, res) => {
      try {
        if (!req.query.event) {
          res.status(400).json({ code: 400, message: 'Query parameter "event" is required' });
          return;
        }

        const access = await getEventAccess(this.connect, req.query.event, req.user.id);

        if (!access.event) {
          res.status(404).json({ code: 404, message: 'Event not found' });
          return;
        }

        if (access.role !== 'organizer') {
          res.status(403).json({ code: 403, message: 'Only an organizer of the event can see its tickets' });
          return;
        }

        const filter = { event: req.query.event };

        if (req.query.ticketType) filter.ticketType = req.query.ticketType;

        const tickets = await this.TicketModel.find(filter)
          .populate('ticketType', 'name price');

        res.status(200).json(tickets);
      } catch (err) {
        console.error(`[ERROR] GET /tickets -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /tickets/:id -> récupérer un billet
  showById() {
    this.app.get('/tickets/:id', async (req, res) => {
      try {
        const ticket = await this.TicketModel.findById(req.params.id)
          .populate('ticketType', 'name price');

        if (!ticket) {
          res.status(404).json({ code: 404, message: 'Ticket not found' });
          return;
        }

        const access = await getEventAccess(this.connect, ticket.event, req.user.id);

        if (access.role !== 'organizer') {
          res.status(403).json({ code: 403, message: 'Only an organizer of the event can see this ticket' });
          return;
        }

        res.status(200).json(ticket);
      } catch (err) {
        console.error(`[ERROR] GET /tickets/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // PUT /tickets/:id -> modifier les données de l'acheteur
  update() {
    this.app.put('/tickets/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.TicketModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Ticket not found' });
          return;
        }

        if ((await getEventAccess(this.connect, existing.event, req.user.id)).role !== 'organizer') {
          res.status(403).json({ code: 403, message: 'Only an organizer of the event can do this' });
          return;
        }

        // On ne change pas le type de billet ni l'événement
        const ticket = await this.TicketModel.findByIdAndUpdate(
          req.params.id,
          {
            firstname: req.body.firstname,
            lastname: req.body.lastname,
            email: req.body.email,
            address: req.body.address
          },
          { new: true, runValidators: true }
        );

        if (!ticket) {
          res.status(404).json({ code: 404, message: 'Ticket not found' });
          return;
        }

        res.status(200).json(ticket);
      } catch (err) {
        console.error(`[ERROR] PUT /tickets/:id -> ${err}`);

        if (err.code === 11000) {
          res.status(409).json({ code: 409, message: 'This person already has a ticket for this event' });
          return;
        }

        sendError(res, err);
      }
    });
  }

  // DELETE /tickets/:id -> annuler un billet
  delete() {
    this.app.delete('/tickets/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.TicketModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Ticket not found' });
          return;
        }

        if ((await getEventAccess(this.connect, existing.event, req.user.id)).role !== 'organizer') {
          res.status(403).json({ code: 403, message: 'Only an organizer of the event can do this' });
          return;
        }

        const ticket = await this.TicketModel.findByIdAndDelete(req.params.id);

        if (!ticket) {
          res.status(404).json({ code: 404, message: 'Ticket not found' });
          return;
        }

        res.status(200).json(ticket);
      } catch (err) {
        console.error(`[ERROR] DELETE /tickets/:id -> ${err}`);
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

export default Tickets;
