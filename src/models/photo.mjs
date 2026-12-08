import mongoose from 'mongoose';

const Schema = new mongoose.Schema({
  album: { type: mongoose.Schema.Types.ObjectId, ref: 'Album', required: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  url: { type: String, required: true, trim: true, match: [/^https?:\/\/\S+$/, 'must be a valid http(s) URL'] },
  caption: { type: String, trim: true, maxlength: 500 }
}, {
  collection: 'photos',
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
