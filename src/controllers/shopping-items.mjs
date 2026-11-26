import ShoppingItemModel from '../models/shopping-item.mjs';
import getEventAccess from '../utils/event-access.mjs';

const ShoppingItems = class ShoppingItems {
  constructor(app, connect) {
    this.app = app;
    this.connect = connect;
    this.ShoppingItemModel = connect.model('ShoppingItem', ShoppingItemModel);

    this.run();
  }

  // POST /shopping-items -> indiquer ce qu'on apporte à l'événement
  create() {
    this.app.post('/shopping-items', async (req, res) => {
      try {
        const item = new this.ShoppingItemModel(req.body);

        await item.validate();

        const access = await getEventAccess(this.connect, item.event, item.user);

        if (!access.event) {
          res.status(404).json({ code: 404, message: 'Event not found' });
          return;
        }

        if (!access.event.hasShoppingList) {
          res.status(400).json({ code: 400, message: 'Shopping list is not enabled for this event' });
          return;
        }

        if (!access.role) {
          res.status(403).json({ code: 403, message: 'Only event participants can add items' });
          return;
        }

        const savedItem = await item.save();

        res.status(201).json(savedItem);
      } catch (err) {
        console.error(`[ERROR] POST /shopping-items -> ${err}`);

        // Index unique (event + name) : chaque article est unique par événement
        if (err.code === 11000) {
          res.status(409).json({ code: 409, message: 'This item is already on the shopping list' });
          return;
        }

        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // GET /shopping-items -> récupérer la shopping list (filtrable avec ?event=...)
  showAll() {
    this.app.get('/shopping-items', async (req, res) => {
      try {
        const filter = {};

        if (req.query.event) filter.event = req.query.event;

        const items = await this.ShoppingItemModel.find(filter)
          .sort({ arrivalTime: 1 })
          .populate('user', 'firstname lastname');

        res.status(200).json(items);
      } catch (err) {
        console.error(`[ERROR] GET /shopping-items -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // GET /shopping-items/:id -> récupérer un article
  showById() {
    this.app.get('/shopping-items/:id', async (req, res) => {
      try {
        const item = await this.ShoppingItemModel.findById(req.params.id)
          .populate('user', 'firstname lastname');

        if (!item) {
          res.status(404).json({ code: 404, message: 'Item not found' });
          return;
        }

        res.status(200).json(item);
      } catch (err) {
        console.error(`[ERROR] GET /shopping-items/:id -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // PUT /shopping-items/:id -> modifier le nom / la quantité / l'heure d'arrivée
  update() {
    this.app.put('/shopping-items/:id', async (req, res) => {
      try {
        const item = await this.ShoppingItemModel.findByIdAndUpdate(
          req.params.id,
          { name: req.body.name, quantity: req.body.quantity, arrivalTime: req.body.arrivalTime },
          { new: true, runValidators: true }
        );

        if (!item) {
          res.status(404).json({ code: 404, message: 'Item not found' });
          return;
        }

        res.status(200).json(item);
      } catch (err) {
        console.error(`[ERROR] PUT /shopping-items/:id -> ${err}`);

        if (err.code === 11000) {
          res.status(409).json({ code: 409, message: 'This item is already on the shopping list' });
          return;
        }

        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // DELETE /shopping-items/:id -> retirer un article
  delete() {
    this.app.delete('/shopping-items/:id', async (req, res) => {
      try {
        const item = await this.ShoppingItemModel.findByIdAndDelete(req.params.id);

        if (!item) {
          res.status(404).json({ code: 404, message: 'Item not found' });
          return;
        }

        res.status(200).json(item);
      } catch (err) {
        console.error(`[ERROR] DELETE /shopping-items/:id -> ${err}`);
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

export default ShoppingItems;
