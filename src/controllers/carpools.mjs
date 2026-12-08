import CarpoolModel from '../models/carpool.mjs';
import getEventAccess from '../utils/event-access.mjs';
import sendError from '../utils/errors.mjs';

const Carpools = class Carpools {
  constructor(app, connect) {
    this.app = app;
    this.connect = connect;
    this.CarpoolModel = connect.model('Carpool', CarpoolModel);

    this.run();
  }

  // POST /carpools -> proposer un covoiturage pour un événement
  create() {
    this.app.post('/carpools', async (req, res) => {
      try {
        const carpool = new this.CarpoolModel({ ...req.body, driver: req.user.id });

        await carpool.validate();

        const access = await getEventAccess(this.connect, carpool.event, carpool.driver);

        if (!access.event) {
          res.status(404).json({ code: 404, message: 'Event not found' });
          return;
        }

        if (!access.event.hasCarpooling) {
          res.status(400).json({ code: 400, message: 'Carpooling is not enabled for this event' });
          return;
        }

        if (!access.role) {
          res.status(403).json({ code: 403, message: 'Only event participants can offer a carpool' });
          return;
        }

        const savedCarpool = await carpool.save();

        res.status(201).json(savedCarpool);
      } catch (err) {
        console.error(`[ERROR] POST /carpools -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /carpools -> récupérer les covoiturages (filtrables avec ?event=...)
  showAll() {
    this.app.get('/carpools', async (req, res) => {
      try {
        const filter = {};

        if (req.query.event) filter.event = req.query.event;

        const carpools = await this.CarpoolModel.find(filter)
          .sort({ departureTime: 1 })
          .populate('driver', 'firstname lastname avatar');

        res.status(200).json(carpools);
      } catch (err) {
        console.error(`[ERROR] GET /carpools -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /carpools/:id -> récupérer un covoiturage
  showById() {
    this.app.get('/carpools/:id', async (req, res) => {
      try {
        const carpool = await this.CarpoolModel.findById(req.params.id)
          .populate('driver', 'firstname lastname avatar');

        if (!carpool) {
          res.status(404).json({ code: 404, message: 'Carpool not found' });
          return;
        }

        res.status(200).json(carpool);
      } catch (err) {
        console.error(`[ERROR] GET /carpools/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // PUT /carpools/:id -> modifier un covoiturage
  update() {
    this.app.put('/carpools/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.CarpoolModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Carpool not found' });
          return;
        }

        if (String(existing.driver) !== req.user.id) {
          res.status(403).json({ code: 403, message: 'Only the driver can do this' });
          return;
        }

        // On ne change ni l'événement ni le conducteur
        const carpool = await this.CarpoolModel.findByIdAndUpdate(
          req.params.id,
          {
            departurePlace: req.body.departurePlace,
            departureTime: req.body.departureTime,
            price: req.body.price,
            seats: req.body.seats,
            maxDetour: req.body.maxDetour
          },
          { new: true, runValidators: true }
        );

        if (!carpool) {
          res.status(404).json({ code: 404, message: 'Carpool not found' });
          return;
        }

        res.status(200).json(carpool);
      } catch (err) {
        console.error(`[ERROR] PUT /carpools/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // DELETE /carpools/:id -> supprimer un covoiturage
  delete() {
    this.app.delete('/carpools/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.CarpoolModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Carpool not found' });
          return;
        }

        if (String(existing.driver) !== req.user.id) {
          res.status(403).json({ code: 403, message: 'Only the driver can do this' });
          return;
        }

        const carpool = await this.CarpoolModel.findByIdAndDelete(req.params.id);

        if (!carpool) {
          res.status(404).json({ code: 404, message: 'Carpool not found' });
          return;
        }

        res.status(200).json(carpool);
      } catch (err) {
        console.error(`[ERROR] DELETE /carpools/:id -> ${err}`);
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

export default Carpools;
