import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const config = {
  port: Number(process.env.PORT) || 3000,
  mongodbUri: process.env.MONGODB_URI,
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h'
  },
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000,https://localhost:3000')
    .split(',')
    .map((origin) => origin.trim()),
  rateLimit: {
    max: Number(process.env.RATE_LIMIT_MAX) || 100,
    windowMinutes: Number(process.env.RATE_LIMIT_WINDOW_MINUTES) || 60
  },
  https: {
    enabled: process.env.HTTPS === 'true',
    keyPath: process.env.SSL_KEY_PATH || 'certs/key.pem',
    certPath: process.env.SSL_CERT_PATH || 'certs/cert.pem'
  }
};

if (!config.mongodbUri) {
  console.error('[ERROR] MONGODB_URI manquant : copie .env.example en .env et renseigne-le.');
  process.exit(1);
}

if (!config.jwt.secret || config.jwt.secret.length < 32) {
  console.error('[ERROR] JWT_SECRET manquant ou trop court (32 caractères minimum) dans .env.');
  process.exit(1);
}

export default config;
