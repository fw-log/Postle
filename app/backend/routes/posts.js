const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs-extra');
const { v4: uuidv4 } = require('uuid');

const DATA_PATH = process.env.DATA_PATH || './data';
const postsDir = path.join(DATA_PATH, 'posts');

// GET all posts
router.get('/', async (req, res) => {
  try {
    await fs.ensureDir(postsDir);
    const files = await fs.readdir(postsDir);
    let posts = await Promise.all(
      files.filter(f => f.endsWith('.json')).map(f => fs.readJson(path.join(postsDir, f)))
    );

    if (req.query.personaId) posts = posts.filter(p => p.personaId === req.query.personaId);
    if (req.query.status) posts = posts.filter(p => p.status === req.query.status);
    if (req.query.from) posts = posts.filter(p => new Date(p.scheduledAt) >= new Date(req.query.from));
    if (req.query.to) posts = posts.filter(p => new Date(p.scheduledAt) <= new Date(req.query.to));

    posts.sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET single post
router.get('/:id', async (req, res) => {
  try {
    const filePath = path.join(postsDir, `${req.params.id}.json`);
    if (!await fs.pathExists(filePath)) return res.status(404).json({ error: 'Not found' });
    res.json(await fs.readJson(filePath));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create post
router.post('/', async (req, res) => {
  try {
    await fs.ensureDir(postsDir);
    const post = {
      id: uuidv4(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      personaId: req.body.personaId,
      platform: req.body.platform || 'instagram',
      scheduledAt: req.body.scheduledAt || new Date().toISOString(),
      status: req.body.status || 'draft',
      caption: req.body.caption || '',
      hashtags: req.body.hashtags || [],
      imageUrl: req.body.imageUrl || null,
      imagePrompt: req.body.imagePrompt || null,
      contentPrompt: req.body.contentPrompt || null,
      publishResult: null,
      metrics: { impressions: 0, likes: 0, comments: 0, shares: 0, saves: 0, clicks: 0, revenue: 0 },
    };
    await fs.writeJson(path.join(postsDir, `${post.id}.json`), post, { spaces: 2 });
    res.status(201).json(post);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update post
router.put('/:id', async (req, res) => {
  try {
    const filePath = path.join(postsDir, `${req.params.id}.json`);
    if (!await fs.pathExists(filePath)) return res.status(404).json({ error: 'Not found' });
    const existing = await fs.readJson(filePath);
    const updated = {
      ...existing,
      ...req.body,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
      metrics: existing.metrics,
    };
    await fs.writeJson(filePath, updated, { spaces: 2 });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE post
router.delete('/:id', async (req, res) => {
  try {
    const filePath = path.join(postsDir, `${req.params.id}.json`);
    if (!await fs.pathExists(filePath)) return res.status(404).json({ error: 'Not found' });
    await fs.remove(filePath);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
