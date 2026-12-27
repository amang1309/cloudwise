const { Schema, model, models } = require('mongoose');

// Only inputs are stored; results are recalculated from the current config
const schema = new Schema({
  name: { type: String, required: true, maxlength: 80 },
  tenantKey: { type: String, required: true, index: true },
  seedKey: { type: String, unique: true, sparse: true },
  input: { type: Object, required: true }
}, { timestamps: true });

module.exports = models.Scenario || model('Scenario', schema);