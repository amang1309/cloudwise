const { isValidObjectId } = require('mongoose');
const User = require('../models/User');

module.exports = async function auth(req, res, next) {
  try {
    const id = req.get('x-user-id');
    const user = id && isValidObjectId(id) ? await User.findById(id).lean() : null;
    if (!user) return res.status(401).json({ error: 'Please log in' });
    req.user = user;
    next();
  } catch (e) { next(e); }
};