const router = require('express').Router();
const User = require('../models/User');
const { verify } = require('../services/password');

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string')
      return res.status(400).json({ error: 'Email and password are required' });
    const user = await User.findOne({ email: email.trim().toLowerCase() }).lean();
    if (!user || !verify(password, user.passwordHash))
      return res.status(401).json({ error: 'Wrong email or password' });
    res.json({ userId: user._id, name: user.name, role: user.role, tenantKey: user.tenantKey });
  } catch (e) { next(e); }
});

module.exports = router;