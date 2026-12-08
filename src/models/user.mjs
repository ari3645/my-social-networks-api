import mongoose from 'mongoose';

const Schema = new mongoose.Schema({
  firstname: {
    type: String,
    required: [true, 'firstname is required'],
    trim: true,
    minlength: [2, 'firstname must be at least 2 characters'],
    maxlength: [50, 'firstname must be at most 50 characters'],
    match: [/^[\p{L} '-]+$/u, 'firstname can only contain letters, spaces, \' and -']
  },
  lastname: {
    type: String,
    required: [true, 'lastname is required'],
    trim: true,
    minlength: [2, 'lastname must be at least 2 characters'],
    maxlength: [50, 'lastname must be at most 50 characters'],
    match: [/^[\p{L} '-]+$/u, 'lastname can only contain letters, spaces, \' and -']
  },
  email: {
    type: String,
    required: [true, 'email is required'],
    unique: true,
    trim: true,
    lowercase: true,
    maxlength: [100, 'email must be at most 100 characters'],
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'email is not valid']
  },
  // Mot de passe : 8 caractères min, avec une minuscule, une majuscule et un chiffre.
  // Il est vérifié en clair puis stocké hashé (bcrypt). select: false = jamais renvoyé.
  password: {
    type: String,
    required: [true, 'password is required'],
    match: [
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/,
      'password must be 8 to 72 characters with at least one lowercase letter, one uppercase letter and one digit'
    ],
    select: false
  },
  avatar: {
    type: String,
    trim: true,
    match: [/^https?:\/\/\S+$/, 'avatar must be a valid http(s) URL']
  },
  age: {
    type: Number,
    min: [13, 'age must be at least 13'],
    max: [120, 'age must be at most 120']
  },
  city: {
    type: String,
    trim: true,
    maxlength: [100, 'city must be at most 100 characters']
  }
}, {
  collection: 'users',
  minimize: false,
  versionKey: false
}).set('toJSON', {
  transform: (doc, ret) => {
    const retUpdated = ret;
    retUpdated.id = ret._id;

    delete retUpdated._id;
    // Sécurité : le mot de passe (hashé) n'est jamais renvoyé au client
    delete retUpdated.password;

    return retUpdated;
  }
});

export default Schema;
