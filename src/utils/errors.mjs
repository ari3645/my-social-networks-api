// Renvoie une erreur propre au client, sans jamais exposer la stack
// ni les détails internes de la base de données.
const sendError = (res, err) => {
  // Erreur de validation Mongoose : on détaille chaque champ invalide
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((error) => ({
      field: error.path,
      message: error.message
    }));

    res.status(400).json({ code: 400, message: 'Validation failed', errors });
    return;
  }

  // Valeur impossible à convertir (ex : id qui n'est pas un ObjectId)
  if (err.name === 'CastError') {
    res.status(400).json({ code: 400, message: `Invalid value for field '${err.path}'` });
    return;
  }

  // Doublon sur un index unique
  if (err.code === 11000) {
    res.status(409).json({ code: 409, message: 'Duplicate value' });
    return;
  }

  // Tout le reste : message générique (le détail reste dans les logs serveur)
  res.status(500).json({ code: 500, message: 'Internal Server error' });
};

export default sendError;
