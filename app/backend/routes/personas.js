const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs-extra');
const { v4: uuidv4 } = require('uuid');

const DATA_PATH = process.env.DATA_PATH || './data';
const personasDir = path.join(DATA_PATH, 'personas');

// GET all personas
router.get('/', async (req, res) => {
  try {
    await fs.ensureDir(personasDir);
    const files = await fs.readdir(personasDir);
    const personas = await Promise.all(
      files.filter(f => f.endsWith('.json')).map(f => fs.readJson(path.join(personasDir, f)))
    );
    res.json(personas);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET single persona
router.get('/:id', async (req, res) => {
  try {
    const filePath = path.join(personasDir, `${req.params.id}.json`);
    if (!await fs.pathExists(filePath)) return res.status(404).json({ error: 'Not found' });
    res.json(await fs.readJson(filePath));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create persona
router.post('/', async (req, res) => {
  try {
    await fs.ensureDir(personasDir);
    const persona = {
      id: uuidv4(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      name: req.body.name || 'Unnamed Persona',
      handle: req.body.handle || '',
      avatar: req.body.avatar || null,
      personality: {
        tone: req.body.personality?.tone || 'professional',
        style: req.body.personality?.style || 'informative',
        niche: req.body.personality?.niche || 'general',
        vocabulary: req.body.personality?.vocabulary || 'modern',
        emojiUsage: req.body.personality?.emojiUsage || 'moderate',
        postLength: req.body.personality?.postLength || 'medium',
        hashtagStyle: req.body.personality?.hashtagStyle || 'relevant',
        customInstructions: req.body.personality?.customInstructions || '',
      },
      platforms: req.body.platforms || [],
      imageStyle: {
        aesthetic: req.body.imageStyle?.aesthetic || 'modern',
        colorPalette: req.body.imageStyle?.colorPalette || 'vibrant',
        composition: req.body.imageStyle?.composition || 'clean',
        references: req.body.imageStyle?.references || [],
        negativePrompt: req.body.imageStyle?.negativePrompt || '',
      },
      stats: { postsGenerated: 0, postsPublished: 0, totalImpressions: 0, totalRevenue: 0 },
    };

    await fs.writeJson(path.join(personasDir, `${persona.id}.json`), persona, { spaces: 2 });
    res.status(201).json(persona);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update persona
router.put('/:id', async (req, res) => {
  try {
    const filePath = path.join(personasDir, `${req.params.id}.json`);
    if (!await fs.pathExists(filePath)) return res.status(404).json({ error: 'Not found' });
    const existing = await fs.readJson(filePath);
    const updated = {
      ...existing,
      ...req.body,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
      personality: { ...existing.personality, ...(req.body.personality || {}) },
      imageStyle: { ...existing.imageStyle, ...(req.body.imageStyle || {}) },
      stats: existing.stats,
    };
    await fs.writeJson(filePath, updated, { spaces: 2 });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE persona
router.delete('/:id', async (req, res) => {
  try {
    const filePath = path.join(personasDir, `${req.params.id}.json`);
    if (!await fs.pathExists(filePath)) return res.status(404).json({ error: 'Not found' });
    await fs.remove(filePath);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
