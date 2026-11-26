import mongoose from 'mongoose';

const Schema = new mongoose.Schema({
  ticketType: { type: mongoose.Schema.Types.ObjectId, ref: 'TicketType', required: true },
  // Rempli automatiquement à partir du type de billet
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  firstname: { type: String, required: true },
  lastname: { type: String, required: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  address: {
    street: { type: String, required: true },
    zipCode: { type: String, required: true },
    city: { type: String, required: true },
    country: { type: String, required: true }
  },
  purchaseDate: { type: Date, default: Date.now }
}, {
  collection: 'tickets',
  minimize: false,
  versionKey: false
}).set('toJSON', {
  transform: (doc, ret) => {
    const retUpdated = ret;
    retUpdated.id = ret._id;

    delete retUpdated._id;

    return retUpdated;
  }
});

// Une personne (email) ne peut avoir qu'un seul billet par événement
Schema.index({ event: 1, email: 1 }, { unique: true });

export default Schema;
