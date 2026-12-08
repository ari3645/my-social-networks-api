import mongoose from 'mongoose';

const Schema = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 150 },
  // Chaque question a un texte et une liste de réponses possibles
  questions: [{
    _id: false,
    text: { type: String, required: true, trim: true, maxlength: 300 },
    answers: [{ type: String, trim: true, maxlength: 200 }]
  }]
}, {
  collection: 'polls',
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
