import UserModel from '../models/user.mjs';

const Users = class Users {
  constructor(app, connect) {
    this.app = app;
    this.UserModel = connect.model('User', UserModel);

    this.run();
  }

  // POST /users -> créer un utilisateur
  create() {
    this.app.post('/users', async (req, res) => {
      try {
        const user = new this.UserModel(req.body);
        const savedUser = await user.save();

        res.status(201).json(savedUser);
      } catch (err) {
        console.error(`[ERROR] POST /users -> ${err}`);

        // 11000 = doublon sur un champ unique (ici l'email)
        if (err.code === 11000) {
          res.status(409).json({ code: 409, message: 'Email already exists' });
          return;
        }

        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // GET /users -> récupérer tous les utilisateurs
  showAll() {
    this.app.get('/users', async (req, res) => {
      try {
        const users = await this.UserModel.find();

        res.status(200).json(users);
      } catch (err) {
        console.error(`[ERROR] GET /users -> ${err}`);
        res.status(500).json({ code: 500, message: 'Internal Server error' });
      }
    });
  }

  // GET /users/:id -> récupérer un utilisateur
  showById() {
    this.app.get('/users/:id', async (req, res) => {
      try {
        const user = await this.UserModel.findById(req.params.id);

        if (!user) {
          res.status(404).json({ code: 404, message: 'User not found' });
          return;
        }

        res.status(200).json(user);
      } catch (err) {
        console.error(`[ERROR] GET /users/:id -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // PUT /users/:id -> modifier un utilisateur
  update() {
    this.app.put('/users/:id', async (req, res) => {
      try {
        const user = await this.UserModel.findByIdAndUpdate(
          req.params.id,
          req.body,
          { new: true, runValidators: true }
        );

        if (!user) {
          res.status(404).json({ code: 404, message: 'User not found' });
          return;
        }

        res.status(200).json(user);
      } catch (err) {
        console.error(`[ERROR] PUT /users/:id -> ${err}`);

        if (err.code === 11000) {
          res.status(409).json({ code: 409, message: 'Email already exists' });
          return;
        }

        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // DELETE /users/:id -> supprimer un utilisateur
  delete() {
    this.app.delete('/users/:id', async (req, res) => {
      try {
        const user = await this.UserModel.findByIdAndDelete(req.params.id);

        if (!user) {
          res.status(404).json({ code: 404, message: 'User not found' });
          return;
        }

        res.status(200).json(user);
      } catch (err) {
        console.error(`[ERROR] DELETE /users/:id -> ${err}`);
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

export default Users;
