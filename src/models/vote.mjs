import mongoose from 'mongoose';

const Schema = new mongoose.Schema({
  poll: { type: mongoose.Schema.Types.ObjectId, ref: 'Poll', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // answers[i] = index de la réponse choisie pour la question i
  answers: [Number]
}, {
  collection: 'votes',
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

// Un utilisateur ne vote qu'une seule fois par sondage
Schema.index({ poll: 1, user: 1 }, { unique: true });

export default Schema;
