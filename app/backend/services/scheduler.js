const path = require('path');
const fs = require('fs-extra');
const axios = require('axios');
const { getUserKey, getUserKeyWithExtra } = require('./userKeys');

const DATA_PATH = process.env.DATA_PATH || './data';
const postsDir = path.join(DATA_PATH, 'posts');

async function publishPost(post) {
  const platform = post.platform;

  switch (platform) {
    case 'instagram': {
      const igData = getUserKeyWithExtra('instagram');
      if (!igData?.key || !igData?.extra?.accountId) throw new Error('Instagram credentials missing');
      const caption = [post.caption, ...(post.hashtags || []).map(h => `#${h}`)].join('\n');
      const container = await axios.post(
        `https://graph.facebook.com/v18.0/${igData.extra.accountId}/media`,
        { image_url: post.imageUrl, caption, access_token: igData.key }
      );
      await axios.post(
        `https://graph.facebook.com/v18.0/${igData.extra.accountId}/media_publish`,
        { creation_id: container.data.id, access_token: igData.key }
      );
      return { platform: 'instagram', success: true };
    }
    case 'twitter': {
      const key = getUserKey('twitter');
      if (!key) throw new Error('Twitter credentials missing');
      console.log('[Scheduler/Twitter] Stub publish:', post.caption.slice(0, 50));
      return { platform: 'twitter', success: true };
    }
    case 'tiktok': {
      const key = getUserKey('tiktok');
      if (!key) throw new Error('TikTok credentials missing');
      console.log('[Scheduler/TikTok] Stub publish');
      return { platform: 'tiktok', success: true };
    }
    case 'linkedin': {
      const liData = getUserKeyWithExtra('linkedin');
      if (!liData?.key || !liData?.extra?.personUrn) throw new Error('LinkedIn credentials missing');
      const hashtags = (post.hashtags || []).map(h => `#${h}`).join(' ');
      const text = hashtags ? `${post.caption}\n\n${hashtags}` : post.caption;
      await axios.post('https://api.linkedin.com/v2/ugcPosts', {
        author: `urn:li:person:${liData.extra.personUrn}`,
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
      return { platform: 'linkedin', success: true };
    }
    default:
      throw new Error(`Unsupported platform: ${platform}`);
  }
}

async function processScheduledPosts() {
  const now = new Date();

  if (!await fs.pathExists(postsDir)) return;

  const files = await fs.readdir(postsDir);
  const posts = await Promise.all(
    files.filter(f => f.endsWith('.json')).map(f => fs.readJson(path.join(postsDir, f)))
  );

  const due = posts.filter(p =>
    p.status === 'scheduled' && p.scheduledAt && new Date(p.scheduledAt) <= now
  );

  if (!due.length) return;
  console.log(`[Scheduler] ${due.length} post(s) due`);

  for (const post of due) {
    const filePath = path.join(postsDir, `${post.id}.json`);
    try {
      const result = await publishPost(post);
      post.status = 'published';
      post.publishedAt = now.toISOString();
      post.publishResult = result;
      post.updatedAt = now.toISOString();
      await fs.writeJson(filePath, post, { spaces: 2 });
      console.log(`[Scheduler] Published ${post.id} to ${post.platform}`);
    } catch (err) {
      post.status = 'failed';
      post.publishResult = { error: err.message };
      post.updatedAt = now.toISOString();
      await fs.writeJson(filePath, post, { spaces: 2 });
      console.error(`[Scheduler] Failed ${post.id}:`, err.message);
    }
  }
}

module.exports = { processScheduledPosts };
