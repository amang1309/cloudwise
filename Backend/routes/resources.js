const router = require('express').Router();
const { isValidObjectId } = require('mongoose');
const Scenario = require('../models/Scenario');
const EventLog = require('../models/EventLog');
const auth = require('../middleware/auth');
const { validate, estimate } = require('../services/analyzer');

const scope = user => (user.role === 'admin' ? {} : { tenantKey: user.tenantKey });
const notFound = res => res.status(404).json({ error: 'Scenario not found' });

router.get('/', auth, async (req, res, next) => {
  try {
    res.json(await Scenario.find(scope(req.user)).sort({ createdAt: -1 }).limit(100).lean());
  } catch (e) { next(e); }
});

router.post('/', auth, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name || name.length > 80)
      return res.status(400).json({ error: 'Name must be 1 to 80 characters' });
    const scenario = await Scenario.create({
      name, input: validate(req.body.input), tenantKey: req.user.tenantKey
    });
    await EventLog.create({ action: 'CREATE', scenarioName: name, tenantKey: scenario.tenantKey, by: req.user.email });
    res.status(201).json({ id: scenario._id, sharePath: `/scenario/${scenario._id}` });
  } catch (e) { next(e); }
});

// Public: this is the shareable link
router.get('/:id', async (req, res, next) => {
  try {
    const s = isValidObjectId(req.params.id) ? await Scenario.findById(req.params.id).lean() : null;
    if (!s) return notFound(res);
    res.json({ id: s._id, name: s.name, result: estimate(s.input) });
  } catch (e) { next(e); }
});

router.delete('/:id', auth, async (req, res, next) => {
  try {
    const s = isValidObjectId(req.params.id)
      ? await Scenario.findOneAndDelete({ _id: req.params.id, ...scope(req.user) })
      : null;
    if (!s) return notFound(res);
    await EventLog.create({ action: 'DELETE', scenarioName: s.name, tenantKey: s.tenantKey, by: req.user.email });
    res.json({ deleted: true });
  } catch (e) { next(e); }
});

module.exports = router;