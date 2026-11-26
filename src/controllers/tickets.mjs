import TicketModel from '../models/ticket.mjs';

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

        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // GET /tickets -> récupérer les billets (filtrables avec ?event=... ou ?ticketType=...)
  showAll() {
    this.app.get('/tickets', async (req, res) => {
      try {
        const filter = {};

        if (req.query.event) filter.event = req.query.event;
        if (req.query.ticketType) filter.ticketType = req.query.ticketType;

        const tickets = await this.TicketModel.find(filter)
          .populate('ticketType', 'name price');

        res.status(200).json(tickets);
      } catch (err) {
        console.error(`[ERROR] GET /tickets -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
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

        res.status(200).json(ticket);
      } catch (err) {
        console.error(`[ERROR] GET /tickets/:id -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // PUT /tickets/:id -> modifier les données de l'acheteur
  update() {
    this.app.put('/tickets/:id', async (req, res) => {
      try {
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

        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // DELETE /tickets/:id -> annuler un billet
  delete() {
    this.app.delete('/tickets/:id', async (req, res) => {
      try {
        const ticket = await this.TicketModel.findByIdAndDelete(req.params.id);

        if (!ticket) {
          res.status(404).json({ code: 404, message: 'Ticket not found' });
          return;
        }

        res.status(200).json(ticket);
      } catch (err) {
        console.error(`[ERROR] DELETE /tickets/:id -> ${err}`);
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

export default Tickets;
