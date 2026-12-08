import mongoose from 'mongoose';

const Schema = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // trim + lowercase : "Chips" et " chips " sont considérés comme le même article
  name: { type: String, required: true, trim: true, lowercase: true, maxlength: 100 },
  quantity: { type: Number, required: true, min: 1, max: 1000 },
  arrivalTime: { type: Date, required: true }
}, {
  collection: 'shopping_items',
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

// Chaque article doit être unique par événement
Schema.index({ event: 1, name: 1 }, { unique: true });

export default Schema;
