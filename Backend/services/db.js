const mongoose = require('mongoose');

const cached = global._mongo || (global._mongo = { promise: null });

module.exports = async function connectDB() {
  if (mongoose.connection.readyState === 1) return;
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set');
  if (!cached.promise) {
    cached.promise = mongoose
      .connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 })
      .catch(err => { cached.promise = null; throw err; });
  }
  await cached.promise;
};