const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const config = require('../config/cloudConfig');
const connectDB = require('../services/db');
const seedDefaults = require('../services/seedDefaults');

const app = express();
app.use(cors());
app.use(express.json({ limit: '50kb' }));

app.get('/', (req, res) =>
  res.json({ service: 'CloudWise Backend', status: 'ok', health: '/health' }));

app.get('/health', async (req, res) => {
  try { await connectDB(); } catch (e) { console.error(e.message); }
  const commit = process.env.VERCEL_GIT_COMMIT_SHA || process.env.COMMIT_SHA || 'unknown';
  res.json({
    roll_no: process.env.ROLL_NO || 'unset',
    problem: config.problemNumber,
    commit: commit.slice(0, 7),
    dbState: ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState]
  });
});

app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    await seedDefaults();
    next();
  } catch (e) { next(e); }
});

app.use('/api/auth', require('../routes/auth'));
app.use('/api/scenarios', require('../routes/resources'));
app.use('/api', require('../routes/analytics'));

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Server error' : err.message });
});

module.exports = app;