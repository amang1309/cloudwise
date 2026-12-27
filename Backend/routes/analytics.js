const router = require('express').Router();
const { isValidObjectId } = require('mongoose');
const cfg = require('../config/cloudConfig');
const Scenario = require('../models/Scenario');
const EventLog = require('../models/EventLog');
const auth = require('../middleware/auth');
const { estimate, rules } = require('../services/analyzer');

router.post('/estimate', (req, res, next) => {
  try { res.json(estimate(req.body)); } catch (e) { next(e); }
});

router.get('/rules', (req, res) => res.json(rules()));
router.get('/templates', (req, res) => res.json(cfg.templates));

router.get('/compare', async (req, res, next) => {
  try {
    const ids = [req.query.a, req.query.b];
    if (!ids.every(id => typeof id === 'string' && isValidObjectId(id)))
      return res.status(400).json({ error: 'Provide two scenario ids: ?a=&b=' });
    const found = await Promise.all(ids.map(id => Scenario.findById(id).lean()));
    if (found.some(s => !s)) return res.status(404).json({ error: 'Scenario not found' });
    res.json(found.map(s => ({ id: s._id, name: s.name, result: estimate(s.input) })));
  } catch (e) { next(e); }
});

router.get('/events', auth, async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { tenantKey: req.user.tenantKey };
    res.json(await EventLog.find(filter).sort({ createdAt: -1 }).limit(50).lean());
  } catch (e) { next(e); }
});

module.exports = router;