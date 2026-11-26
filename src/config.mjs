import 'dotenv/config';

const config = {
  port: Number(process.env.PORT) || 3000,
  mongodbUri: process.env.MONGODB_URI
};

if (!config.mongodbUri) {
  console.error('[ERROR] MONGODB_URI manquant : copie .env.example en .env et renseigne-le.');
  process.exit(1);
}

export default config;
