const { Schema, model, models } = require('mongoose');

const schema = new Schema({
  action: { type: String, enum: ['CREATE', 'DELETE'], required: true },
  scenarioName: String,
  tenantKey: { type: String, index: true },
  by: String
}, { timestamps: true });

module.exports = models.EventLog || model('EventLog', schema);