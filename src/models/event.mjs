import mongoose from 'mongoose';

const Schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 2000 },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  location: { type: String, required: true, trim: true, maxlength: 200 },
  coverPhoto: { type: String, trim: true, match: [/^https?:\/\/\S+$/, 'must be a valid http(s) URL'] },
  visibility: { type: String, enum: ['public', 'private'], default: 'public' },
  organizers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  // Groupe dans lequel l'événement est créé (facultatif)
  group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', default: null },
  // Options utilisées plus tard (billetterie, shopping list, covoiturage)
  hasTicketing: { type: Boolean, default: false },
  hasShoppingList: { type: Boolean, default: false },
  hasCarpooling: { type: Boolean, default: false }
}, {
  collection: 'events',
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

export default Schema;
