import mongoose from 'mongoose';

const Schema = new mongoose.Schema({
  ticketType: { type: mongoose.Schema.Types.ObjectId, ref: 'TicketType', required: true },
  // Rempli automatiquement à partir du type de billet
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  firstname: { type: String, required: true, trim: true, maxlength: 100 },
  lastname: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'email is not valid'] },
  address: {
    street: { type: String, required: true, trim: true, maxlength: 200 },
    zipCode: { type: String, required: true, trim: true, match: [/^[A-Za-z0-9 -]{3,10}$/, 'zipCode is not valid'] },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    country: { type: String, required: true, trim: true, maxlength: 100 }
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
