const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs-extra');
const OpenAI = require('openai');
const { getUserKey } = require('../services/userKeys');

const DATA_PATH = process.env.DATA_PATH || './data';
const imagesDir = path.join(DATA_PATH, 'generated_images');

function getOpenAI() {
  const key = getUserKey('openai');
  if (!key) return null;
  return new OpenAI({ apiKey: key });
}

function buildSystemPrompt(persona) {
  return `You are ${persona.name}, a social media content creator with the following traits:
- Tone: ${persona.personality.tone}
- Style: ${persona.personality.style}
- Niche/Topic: ${persona.personality.niche}
- Vocabulary: ${persona.personality.vocabulary}
- Emoji usage: ${persona.personality.emojiUsage}
- Post length: ${persona.personality.postLength}
- Hashtag style: ${persona.personality.hashtagStyle}
${persona.personality.customInstructions ? `\nAdditional instructions: ${persona.personality.customInstructions}` : ''}

Generate social media posts that fully embody this persona. Return ONLY valid JSON with keys:
- "caption": the post text
- "hashtags": array of hashtag strings (without #)
- "imagePrompt": a detailed image generation prompt matching this persona's visual aesthetic (${persona.imageStyle?.aesthetic}, ${persona.imageStyle?.colorPalette} colors, ${persona.imageStyle?.composition} composition)`;
}

// POST /api/generate/content
router.post('/content', async (req, res) => {
  const openai = getOpenAI();
  if (!openai) return res.status(400).json({ error: 'OpenAI API key not configured. Add it in Admin → API Keys.' });

  try {
    const { persona, topic, platform, extraInstructions } = req.body;
    if (!persona) return res.status(400).json({ error: 'persona is required' });

    const userPrompt = `Create a ${platform || 'instagram'} post about: "${topic || 'trending topic in my niche'}"${extraInstructions ? `. Additional context: ${extraInstructions}` : ''}`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        { role: 'system', content: buildSystemPrompt(persona) },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.85,
    });

    const result = JSON.parse(completion.choices[0].message.content);
    res.json({
      caption: result.caption || '',
      hashtags: result.hashtags || [],
      imagePrompt: result.imagePrompt || '',
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/generate/image
router.post('/image', async (req, res) => {
  const openai = getOpenAI();
  if (!openai) return res.status(400).json({ error: 'OpenAI API key not configured. Add it in Admin → API Keys.' });

  try {
    const { prompt, persona, size = '1024x1024', model: modelPreset = 'gpt-image-1|medium' } = req.body;
    if (!prompt) return res.status(400).json({ error: 'prompt is required' });

    const [imageModel, imageQuality = 'medium'] = modelPreset.split('|');

    let enrichedPrompt = prompt;
    if (persona?.imageStyle) {
      const { aesthetic, colorPalette, composition, negativePrompt } = persona.imageStyle;
      enrichedPrompt = `${prompt}. Style: ${aesthetic || 'modern'}, ${colorPalette || 'vibrant'} color palette, ${composition || 'centered'} composition.`;
      if (negativePrompt) enrichedPrompt += ` Avoid: ${negativePrompt}.`;
    }

    const imageResponse = await openai.images.generate({
      model: imageModel,
      prompt: enrichedPrompt,
      n: 1,
      size,
      quality: imageQuality,
    });

    await fs.ensureDir(imagesDir);
    const filename = `${Date.now()}.png`;
    await fs.writeFile(path.join(imagesDir, filename), Buffer.from(imageResponse.data[0].b64_json, 'base64'));

    res.json({ imageUrl: `/generated/${filename}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/generate/batch
router.post('/batch', async (req, res) => {
  const openai = getOpenAI();
  if (!openai) return res.status(400).json({ error: 'OpenAI API key not configured. Add it in Admin → API Keys.' });

  try {
    const { persona, topics, platform, startDate, intervalHours = 24, generateImages = false, imageModel: batchImageModel = 'gpt-image-1|medium' } = req.body;
    if (!persona || !topics?.length) return res.status(400).json({ error: 'persona and topics are required' });

    const posts = [];
    let scheduleTime = new Date(startDate || Date.now());

    for (const topic of topics) {
      const userPrompt = `Create a ${platform || 'instagram'} post about: "${topic}"`;

      const completion = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: buildSystemPrompt(persona) },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.9,
      });

      const result = JSON.parse(completion.choices[0].message.content);
      let imageUrl = null;

      if (generateImages && result.imagePrompt) {
        try {
          const [bModel, bQuality = 'medium'] = batchImageModel.split('|');
          const bImgResp = await openai.images.generate({
            model: bModel, prompt: result.imagePrompt, n: 1, size: '1024x1024', quality: bQuality,
          });
          await fs.ensureDir(imagesDir);
          const filename = `${Date.now()}.png`;
          await fs.writeFile(path.join(imagesDir, filename), Buffer.from(bImgResp.data[0].b64_json, 'base64'));
          imageUrl = `/generated/${filename}`;
        } catch {}
      }

      posts.push({
        personaId: persona.id,
        platform: platform || 'instagram',
        scheduledAt: scheduleTime.toISOString(),
        caption: result.caption || '',
        hashtags: result.hashtags || [],
        imageUrl,
        imagePrompt: result.imagePrompt || '',
        contentPrompt: topic,
      });

      scheduleTime = new Date(scheduleTime.getTime() + intervalHours * 3600000);
    }

    res.json({ posts, count: posts.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/generate/variations
router.post('/variations', async (req, res) => {
  const openai = getOpenAI();
  if (!openai) return res.status(400).json({ error: 'OpenAI API key not configured. Add it in Admin → API Keys.' });

  try {
    const { persona, caption, platform } = req.body;
    if (!caption) return res.status(400).json({ error: 'caption is required' });

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        { role: 'system', content: persona ? buildSystemPrompt(persona) : 'You are a social media copywriter.' },
        { role: 'user', content: `Rewrite this ${platform || 'instagram'} caption 3 different ways, each with different angle/hook. Return JSON: {"variations": ["var1","var2","var3"]}.\n\nOriginal: ${caption}` },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.95,
    });

    const result = JSON.parse(completion.choices[0].message.content);
    res.json({ variations: result.variations || [] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
