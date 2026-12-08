import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import config from '../config.mjs';
import sendError from '../utils/errors.mjs';

const Auth = class Auth {
  constructor(app, connect) {
    this.app = app;
    this.connect = connect;

    this.run();
  }

  // Génère un token JWT signé avec la clé secrète
  createToken(user) {
    return jwt.sign(
      { id: user.id, email: user.email },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn, algorithm: 'HS256' }
    );
  }

  // POST /auth/register -> créer un compte (et recevoir un token)
  register() {
    this.app.post('/auth/register', async (req, res) => {
      try {
        const UserModel = this.connect.model('User');
        const user = new UserModel(req.body);

        // On valide d'abord (le mot de passe est vérifié en clair)...
        await user.validate();

        // ...puis on le hashe avant de l'enregistrer
        user.password = await bcrypt.hash(user.password, 10);
        const savedUser = await user.save({ validateBeforeSave: false });

        res.status(201).json({ token: this.createToken(savedUser), user: savedUser });
      } catch (err) {
        console.error(`[ERROR] POST /auth/register -> ${err}`);

        if (err.code === 11000) {
          res.status(409).json({ code: 409, message: 'Email already exists' });
          return;
        }

        sendError(res, err);
      }
    });
  }

  // POST /auth/login -> se connecter avec email + mot de passe
  login() {
    this.app.post('/auth/login', async (req, res) => {
      try {
        const { email, password } = req.body;

        // On refuse tout ce qui n'est pas une chaîne (ex : { "$gt": "" })
        if (typeof email !== 'string' || typeof password !== 'string') {
          res.status(400).json({ code: 400, message: 'email and password are required' });
          return;
        }

        const user = await this.connect.model('User')
          .findOne({ email: email.trim().toLowerCase() })
          .select('+password');

        const isValid = user && await bcrypt.compare(password, user.password);

        // Même message dans les deux cas : on ne révèle pas si l'email existe
        if (!isValid) {
          res.status(401).json({ code: 401, message: 'Invalid email or password' });
          return;
        }

        res.status(200).json({ token: this.createToken(user), user });
      } catch (err) {
        console.error(`[ERROR] POST /auth/login -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /auth/me -> l'utilisateur connecté (route protégée)
  me() {
    this.app.get('/auth/me', async (req, res) => {
      try {
        const user = await this.connect.model('User').findById(req.user.id);

        if (!user) {
          res.status(404).json({ code: 404, message: 'User not found' });
          return;
        }

        res.status(200).json(user);
      } catch (err) {
        console.error(`[ERROR] GET /auth/me -> ${err}`);
        sendError(res, err);
      }
    });
  }

  run() {
    this.register();
    this.login();
    this.me();
  }
};

export default Auth;
