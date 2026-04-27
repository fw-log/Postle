require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const cron = require('node-cron');
const fs = require('fs-extra');

require('./backend/db');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_PATH = process.env.DATA_PATH || './data';

fs.ensureDirSync(DATA_PATH);

app.use(cors({ origin: true }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve generated images from data/generated_images/
app.use('/generated', express.static(path.join(DATA_PATH, 'generated_images')));

// Serve frontend
app.use(express.static(path.join(__dirname, 'frontend')));

// API Routes
app.use('/api/keys',     require('./backend/routes/keys'));
app.use('/api/personas', require('./backend/routes/personas'));
app.use('/api/posts',    require('./backend/routes/posts'));
app.use('/api/generate', require('./backend/routes/generate'));
app.use('/api/metrics',  require('./backend/routes/metrics'));
app.use('/api/publish',  require('./backend/routes/publish'));

// SPA fallback
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, 'frontend', 'index.html'));
  }
});

// Scheduled post processor
const { processScheduledPosts } = require('./backend/services/scheduler');
cron.schedule('* * * * *', async () => {
  try {
    await processScheduledPosts();
  } catch (err) {
    console.error('[Scheduler] Error:', err.message);
  }
});

app.listen(PORT, () => {
  console.log('');
  console.log('  SocialMind — AI Content Studio');
  console.log(`  Running at http://localhost:${PORT}`);
  console.log(`  Data: ${path.resolve(DATA_PATH)}`);
  console.log('');
});

module.exports = app;
