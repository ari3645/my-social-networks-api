import bcrypt from 'bcryptjs';

import UserModel from '../models/user.mjs';
import sendError from '../utils/errors.mjs';

// La création d'un utilisateur se fait avec POST /auth/register
const Users = class Users {
  constructor(app, connect) {
    this.app = app;
    this.UserModel = connect.model('User', UserModel);

    this.run();
  }

  // GET /users -> récupérer tous les utilisateurs
  showAll() {
    this.app.get('/users', async (req, res) => {
      try {
        const users = await this.UserModel.find();

        res.status(200).json(users);
      } catch (err) {
        console.error(`[ERROR] GET /users -> ${err}`);
        sendError(res, err);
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
        sendError(res, err);
      }
    });
  }

  // PUT /users/:id -> modifier son propre compte
  update() {
    this.app.put('/users/:id', async (req, res) => {
      try {
        if (req.params.id !== req.user.id) {
          res.status(403).json({ code: 403, message: 'You can only modify your own account' });
          return;
        }

        const user = await this.UserModel.findById(req.params.id);

        if (!user) {
          res.status(404).json({ code: 404, message: 'User not found' });
          return;
        }

        user.set(req.body);
        await user.validate();

        // Nouveau mot de passe : on le hashe avant de l'enregistrer
        if (req.body.password !== undefined) {
          user.password = await bcrypt.hash(user.password, 10);
        }

        const savedUser = await user.save({ validateBeforeSave: false });

        res.status(200).json(savedUser);
      } catch (err) {
        console.error(`[ERROR] PUT /users/:id -> ${err}`);

        if (err.code === 11000) {
          res.status(409).json({ code: 409, message: 'Email already exists' });
          return;
        }

        sendError(res, err);
      }
    });
  }

  // DELETE /users/:id -> supprimer son propre compte
  delete() {
    this.app.delete('/users/:id', async (req, res) => {
      try {
        if (req.params.id !== req.user.id) {
          res.status(403).json({ code: 403, message: 'You can only delete your own account' });
          return;
        }

        const user = await this.UserModel.findByIdAndDelete(req.params.id);

        if (!user) {
          res.status(404).json({ code: 404, message: 'User not found' });
          return;
        }

        res.status(200).json(user);
      } catch (err) {
        console.error(`[ERROR] DELETE /users/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  run() {
    this.showAll();
    this.showById();
    this.update();
    this.delete();
  }
};

export default Users;
