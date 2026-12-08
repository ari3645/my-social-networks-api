import TicketTypeModel from '../models/ticket-type.mjs';
import getEventAccess from '../utils/event-access.mjs';
import sendError from '../utils/errors.mjs';

const TicketTypes = class TicketTypes {
  constructor(app, connect) {
    this.app = app;
    this.connect = connect;
    this.TicketTypeModel = connect.model('TicketType', TicketTypeModel);

    this.run();
  }

  // POST /ticket-types -> créer un type de billet (par un organisateur)
  create() {
    this.app.post('/ticket-types', async (req, res) => {
      try {
        const ticketType = new this.TicketTypeModel({ ...req.body, createdBy: req.user.id });

        await ticketType.validate();

        const access = await getEventAccess(this.connect, ticketType.event, ticketType.createdBy);

        if (!access.event) {
          res.status(404).json({ code: 404, message: 'Event not found' });
          return;
        }

        // Billetterie seulement sur un événement public avec la billetterie activée
        if (!access.event.hasTicketing || access.event.visibility !== 'public') {
          res.status(400).json({ code: 400, message: 'Ticketing is not enabled for this event' });
          return;
        }

        if (access.role !== 'organizer') {
          res.status(403).json({ code: 403, message: 'Only an organizer can create ticket types' });
          return;
        }

        const savedTicketType = await ticketType.save();

        res.status(201).json(savedTicketType);
      } catch (err) {
        console.error(`[ERROR] POST /ticket-types -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /ticket-types -> récupérer les types de billets (filtrables avec ?event=...)
  showAll() {
    this.app.get('/ticket-types', async (req, res) => {
      try {
        const filter = {};

        if (req.query.event) filter.event = req.query.event;

        const ticketTypes = await this.TicketTypeModel.find(filter);

        res.status(200).json(ticketTypes);
      } catch (err) {
        console.error(`[ERROR] GET /ticket-types -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /ticket-types/:id -> récupérer un type de billet avec le nombre de billets restants
  showById() {
    this.app.get('/ticket-types/:id', async (req, res) => {
      try {
        const ticketType = await this.TicketTypeModel.findById(req.params.id);

        if (!ticketType) {
          res.status(404).json({ code: 404, message: 'Ticket type not found' });
          return;
        }

        const sold = await this.connect.model('Ticket').countDocuments({ ticketType: ticketType.id });

        res.status(200).json({
          ...ticketType.toJSON(),
          sold,
          remaining: ticketType.quantity - sold
        });
      } catch (err) {
        console.error(`[ERROR] GET /ticket-types/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // PUT /ticket-types/:id -> modifier le nom / le prix / la quantité
  update() {
    this.app.put('/ticket-types/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.TicketTypeModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Ticket type not found' });
          return;
        }

        if (String(existing.createdBy) !== req.user.id) {
          res.status(403).json({ code: 403, message: 'Only the creator of this ticket type can do this' });
          return;
        }

        const ticketType = await this.TicketTypeModel.findByIdAndUpdate(
          req.params.id,
          { name: req.body.name, price: req.body.price, quantity: req.body.quantity },
          { new: true, runValidators: true }
        );

        if (!ticketType) {
          res.status(404).json({ code: 404, message: 'Ticket type not found' });
          return;
        }

        res.status(200).json(ticketType);
      } catch (err) {
        console.error(`[ERROR] PUT /ticket-types/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // DELETE /ticket-types/:id -> supprimer un type de billet (si aucun billet vendu)
  delete() {
    this.app.delete('/ticket-types/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.TicketTypeModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Ticket type not found' });
          return;
        }

        if (String(existing.createdBy) !== req.user.id) {
          res.status(403).json({ code: 403, message: 'Only the creator of this ticket type can do this' });
          return;
        }

        const sold = await this.connect.model('Ticket').countDocuments({ ticketType: req.params.id });

        if (sold > 0) {
          res.status(409).json({ code: 409, message: 'Tickets have already been sold for this type' });
          return;
        }

        const ticketType = await this.TicketTypeModel.findByIdAndDelete(req.params.id);

        if (!ticketType) {
          res.status(404).json({ code: 404, message: 'Ticket type not found' });
          return;
        }

        res.status(200).json(ticketType);
      } catch (err) {
        console.error(`[ERROR] DELETE /ticket-types/:id -> ${err}`);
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

export default TicketTypes;
