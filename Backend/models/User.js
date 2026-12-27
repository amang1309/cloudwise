const { Schema, model, models } = require('mongoose');

const schema = new Schema({
  email: { type: String, required: true, unique: true },
  name: String,
  role: { type: String, enum: ['admin', 'tenant'], default: 'tenant' },
  tenantKey: { type: String, required: true },
  passwordHash: { type: String, required: true }
});

module.exports = models.User || model('User', schema);