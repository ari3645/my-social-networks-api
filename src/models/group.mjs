import mongoose from 'mongoose';

const Schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 2000 },
  icon: { type: String, trim: true, match: [/^https?:\/\/\S+$/, 'must be a valid http(s) URL'] },
  coverPhoto: { type: String, trim: true, match: [/^https?:\/\/\S+$/, 'must be a valid http(s) URL'] },
  type: { type: String, enum: ['public', 'private', 'secret'], default: 'public' },
  allowMembersToPost: { type: Boolean, default: true },
  allowMembersToCreateEvents: { type: Boolean, default: false },
  admins: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]
}, {
  collection: 'groups',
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
