import mongoose from 'mongoose';

const Schema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 150 },
  // Un fil est lié à 1 groupe OU à 1 événement (jamais les deux)
  group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', default: null },
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', default: null }
}, {
  collection: 'threads',
  minimize: false,
  versionKey: false,
  timestamps: true
}).set('toJSON', {
  transform: (doc, ret) => {
    const retUpdated = ret;
    retUpdated.id = ret._id;

    delete retUpdated._id;

    return retUpdated;
  }
});

export default Schema;
