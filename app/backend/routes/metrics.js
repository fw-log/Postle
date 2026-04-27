const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs-extra');

const DATA_PATH = process.env.DATA_PATH || './data';
const postsDir = path.join(DATA_PATH, 'posts');
const personasDir = path.join(DATA_PATH, 'personas');

// GET /api/metrics/dashboard
router.get('/dashboard', async (req, res) => {
  try {
    await fs.ensureDir(postsDir);
    await fs.ensureDir(personasDir);

    const postFiles = await fs.readdir(postsDir);
    const posts = await Promise.all(
      postFiles.filter(f => f.endsWith('.json')).map(f => fs.readJson(path.join(postsDir, f)))
    );

    const personaFiles = await fs.readdir(personasDir);
    const personas = await Promise.all(
      personaFiles.filter(f => f.endsWith('.json')).map(f => fs.readJson(path.join(personasDir, f)))
    );

    const publishedPosts = posts.filter(p => p.status === 'published');

    const totals = publishedPosts.reduce((acc, p) => ({
      impressions: acc.impressions + (p.metrics?.impressions || 0),
      likes: acc.likes + (p.metrics?.likes || 0),
      comments: acc.comments + (p.metrics?.comments || 0),
      shares: acc.shares + (p.metrics?.shares || 0),
      saves: acc.saves + (p.metrics?.saves || 0),
      clicks: acc.clicks + (p.metrics?.clicks || 0),
      revenue: acc.revenue + (p.metrics?.revenue || 0),
    }), { impressions: 0, likes: 0, comments: 0, shares: 0, saves: 0, clicks: 0, revenue: 0 });

    const byPersona = personas.map(persona => {
      const pp = publishedPosts.filter(p => p.personaId === persona.id);
      const pt = pp.reduce((acc, p) => ({
        impressions: acc.impressions + (p.metrics?.impressions || 0),
        revenue: acc.revenue + (p.metrics?.revenue || 0),
        likes: acc.likes + (p.metrics?.likes || 0),
        postsPublished: acc.postsPublished + 1,
      }), { impressions: 0, revenue: 0, likes: 0, postsPublished: 0 });
      return {
        personaId: persona.id,
        personaName: persona.name,
        avatar: persona.avatar,
        ...pt,
        engagementRate: pt.impressions > 0 ? ((pt.likes / pt.impressions) * 100).toFixed(2) : '0.00',
      };
    });

    const byPlatform = {};
    publishedPosts.forEach(p => {
      if (!byPlatform[p.platform]) byPlatform[p.platform] = { impressions: 0, revenue: 0, posts: 0 };
      byPlatform[p.platform].impressions += p.metrics?.impressions || 0;
      byPlatform[p.platform].revenue += p.metrics?.revenue || 0;
      byPlatform[p.platform].posts += 1;
    });

    const dailyData = {};
    const now = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      dailyData[d.toISOString().split('T')[0]] = { impressions: 0, revenue: 0, posts: 0 };
    }
    publishedPosts.forEach(p => {
      const day = p.scheduledAt?.split('T')[0];
      if (day && dailyData[day] !== undefined) {
        dailyData[day].impressions += p.metrics?.impressions || 0;
        dailyData[day].revenue += p.metrics?.revenue || 0;
        dailyData[day].posts += 1;
      }
    });

    res.json({
      summary: {
        totalPosts: posts.length,
        publishedPosts: publishedPosts.length,
        scheduledPosts: posts.filter(p => p.status === 'scheduled').length,
        draftPosts: posts.filter(p => p.status === 'draft').length,
        totalPersonas: personas.length,
        ...totals,
        engagementRate: totals.impressions > 0 ? ((totals.likes / totals.impressions) * 100).toFixed(2) : '0.00',
      },
      byPersona,
      byPlatform,
      dailyData: Object.entries(dailyData).map(([date, data]) => ({ date, ...data })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/metrics/:postId
router.put('/:postId', async (req, res) => {
  try {
    const filePath = path.join(postsDir, `${req.params.postId}.json`);
    if (!await fs.pathExists(filePath)) return res.status(404).json({ error: 'Post not found' });
    const post = await fs.readJson(filePath);
    post.metrics = { ...post.metrics, ...req.body };
    post.updatedAt = new Date().toISOString();
    await fs.writeJson(filePath, post, { spaces: 2 });
    res.json(post);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
