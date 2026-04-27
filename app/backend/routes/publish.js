const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs-extra');
const axios = require('axios');
const { getUserKey, getUserKeyWithExtra } = require('../services/userKeys');

const DATA_PATH = process.env.DATA_PATH || './data';
const postsDir = path.join(DATA_PATH, 'posts');

async function publishToInstagram(post) {
  const igData = getUserKeyWithExtra('instagram');
  if (!igData?.key) throw new Error('Instagram access token not configured. Add it in Admin → API Keys.');
  const accountId = igData.extra?.accountId;
  if (!accountId) throw new Error('Instagram Business Account ID not configured. Add it in Admin → API Keys.');

  const caption = [post.caption, ...(post.hashtags || []).map(h => `#${h}`)].join('\n');

  const containerResp = await axios.post(
    `https://graph.facebook.com/v18.0/${accountId}/media`,
    { image_url: post.imageUrl, caption, access_token: igData.key }
  );

  const publishResp = await axios.post(
    `https://graph.facebook.com/v18.0/${accountId}/media_publish`,
    { creation_id: containerResp.data.id, access_token: igData.key }
  );

  return { platform: 'instagram', postId: publishResp.data.id, success: true };
}

async function publishToTwitter(post) {
  const apiKey = getUserKey('twitter');
  if (!apiKey) throw new Error('Twitter credentials not configured. Add them in Admin → API Keys.');
  const text = post.caption.slice(0, 280);
  console.log('[Twitter] Would publish:', text);
  return { platform: 'twitter', success: true, note: 'Twitter publishing stub — integrate twitter-api-v2' };
}

async function publishToTikTok(post) {
  const key = getUserKey('tiktok');
  if (!key) throw new Error('TikTok access token not configured. Add it in Admin → API Keys.');
  console.log('[TikTok] Would publish video post');
  return { platform: 'tiktok', success: true, note: 'TikTok publishing stub — requires video content' };
}

async function publishToLinkedIn(post) {
  const liData = getUserKeyWithExtra('linkedin');
  if (!liData?.key) throw new Error('LinkedIn access token not configured. Add it in Admin → API Keys.');
  const personUrn = liData.extra?.personUrn;
  if (!personUrn) throw new Error('LinkedIn Person URN not configured. Add it in Admin → API Keys.');

  const author = `urn:li:person:${personUrn}`;
  const hashtags = (post.hashtags || []).map(h => `#${h}`).join(' ');
  const text = hashtags ? `${post.caption}\n\n${hashtags}` : post.caption;

  const resp = await axios.post('https://api.linkedin.com/v2/ugcPosts', {
    author,
    lifecycleState: 'PUBLISHED',
    specificContent: {
      'com.linkedin.ugc.ShareContent': {
        shareCommentary: { text },
        shareMediaCategory: 'NONE',
      },
    },
    visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
  }, {
    headers: {
      Authorization: `Bearer ${liData.key}`,
      'X-Restli-Protocol-Version': '2.0.0',
      'Content-Type': 'application/json',
    },
  });

  return { platform: 'linkedin', postId: resp.data.id, success: true };
}

// POST /api/publish/:postId
router.post('/:postId', async (req, res) => {
  try {
    const filePath = path.join(postsDir, `${req.params.postId}.json`);
    if (!await fs.pathExists(filePath)) return res.status(404).json({ error: 'Post not found' });

    const post = await fs.readJson(filePath);
    if (post.status === 'published') return res.status(400).json({ error: 'Post already published' });

    const platform = req.body.platform || post.platform;
    let result;

    switch (platform) {
      case 'instagram': result = await publishToInstagram(post); break;
      case 'twitter':   result = await publishToTwitter(post); break;
      case 'tiktok':    result = await publishToTikTok(post); break;
      case 'linkedin':  result = await publishToLinkedIn(post); break;
      default: return res.status(400).json({ error: `Unsupported platform: ${platform}` });
    }

    post.status = 'published';
    post.publishedAt = new Date().toISOString();
    post.publishResult = result;
    post.updatedAt = new Date().toISOString();
    await fs.writeJson(filePath, post, { spaces: 2 });

    res.json({ success: true, post, result });
  } catch (err) {
    try {
      const filePath = path.join(postsDir, `${req.params.postId}.json`);
      if (await fs.pathExists(filePath)) {
        const post = await fs.readJson(filePath);
        post.status = 'failed';
        post.publishResult = { error: err.message };
        post.updatedAt = new Date().toISOString();
        await fs.writeJson(filePath, post, { spaces: 2 });
      }
    } catch {}
    res.status(500).json({ error: err.message });
  }
});

// POST /api/publish/test/:platform
router.post('/test/:platform', (req, res) => {
  const { platform } = req.params;

  const checks = {
    openai: () => !!getUserKey('openai'),
    instagram: () => {
      const d = getUserKeyWithExtra('instagram');
      return d?.key && d?.extra?.accountId;
    },
    twitter: () => !!getUserKey('twitter'),
    tiktok: () => !!getUserKey('tiktok'),
    linkedin: () => {
      const d = getUserKeyWithExtra('linkedin');
      return d?.key && d?.extra?.personUrn;
    },
  };

  if (!checks[platform]) return res.status(400).json({ error: 'Unknown platform' });

  const connected = !!checks[platform]();
  res.json({ connected, platform, message: connected ? 'Credentials found' : 'Credentials not saved yet' });
});

module.exports = router;
