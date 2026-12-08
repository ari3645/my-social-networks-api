import mongoose from 'mongoose';

const Schema = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  driver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  departurePlace: { type: String, required: true, trim: true, maxlength: 200 },
  departureTime: { type: Date, required: true },
  price: { type: Number, required: true, min: 0 },
  seats: { type: Number, required: true, min: 1, max: 8 },
  // Temps de détour maximum accepté, en minutes
  maxDetour: { type: Number, required: true, min: 0, max: 240 }
}, {
  collection: 'carpools',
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
