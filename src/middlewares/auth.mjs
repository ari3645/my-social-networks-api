import jwt from 'jsonwebtoken';

import config from '../config.mjs';

// Routes accessibles sans être connecté
const publicRoutes = [
  { method: 'GET', path: '/' },
  { method: 'POST', path: '/auth/register' },
  { method: 'POST', path: '/auth/login' },
  // Une personne extérieure (sans compte) peut acheter un billet
  { method: 'POST', path: '/tickets' }
];

// Vérifie le token JWT envoyé dans l'en-tête : Authorization: Bearer <token>
const authenticate = (req, res, next) => {
  const isPublic = publicRoutes.some((route) => (
    route.method === req.method && route.path === req.path
  ));

  if (isPublic) {
    next();
    return;
  }

  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ code: 401, message: 'Missing token: send "Authorization: Bearer <token>"' });
    return;
  }

  const token = header.split(' ')[1];

  try {
    // On impose l'algorithme pour refuser les tokens signés autrement
    const payload = jwt.verify(token, config.jwt.secret, { algorithms: ['HS256'] });

    // L'utilisateur connecté est disponible dans toutes les routes
    req.user = { id: payload.id, email: payload.email };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      res.status(401).json({ code: 401, message: 'Token expired, please log in again' });
      return;
    }

    res.status(401).json({ code: 401, message: 'Invalid token' });
  }
};

export default authenticate;
