const { scryptSync, randomBytes, timingSafeEqual } = require('crypto');

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return `${salt}:${scryptSync(password, salt, 32).toString('hex')}`;
}

hashPassword.verify = (password, stored) =>
  timingSafeEqual(Buffer.from(hashPassword(password, stored.split(':')[0])), Buffer.from(stored));

module.exports = hashPassword;