const User = require('../models/User');
const Scenario = require('../models/Scenario');
const hashPassword = require('./password');

let seeding = null;

async function seed() {
  const password = process.env.DEMO_PASSWORD || 'demo1234'; // public demo login
  const users = [
    { email: 'admin@cloudwise.demo', name: 'Admin', role: 'admin', tenantKey: 'platform' },
    { email: 'tenant@cloudwise.demo', name: 'Incubation Startup', role: 'tenant', tenantKey: 'startup-a' }
  ];
  for (const u of users) {
    await User.updateOne({ email: u.email },
      { $setOnInsert: { ...u, passwordHash: hashPassword(password) } }, { upsert: true });
  }

  const samples = [
    { seedKey: 'erp', name: 'College ERP', input: { users: 2000, template: 'college-erp', storageGb: 200, dataOutGb: 100, needsOsControl: false, dataOnCampus: true } },
    { seedKey: 'food', name: 'Food Delivery', input: { users: 5000, template: 'food-delivery', storageGb: 100, dataOutGb: 500, needsOsControl: false, dataOnCampus: false } }
  ];
  for (const s of samples) {
    await Scenario.updateOne({ seedKey: s.seedKey },
      { $setOnInsert: { ...s, tenantKey: 'startup-a' } }, { upsert: true });
  }
}

module.exports = function seedDefaults() {
  if (!seeding) {
    seeding = seed().catch(err => { seeding = null; throw err; });
  }
  return seeding;
};