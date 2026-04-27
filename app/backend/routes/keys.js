const express = require('express');
const router = express.Router();
const db = require('../db');
const { encrypt } = require('../services/encryption');

const VALID_SERVICES = ['openai', 'instagram', 'twitter', 'tiktok', 'linkedin'];

// GET /api/keys — return which services have keys saved (no values)
router.get('/', (req, res) => {
  const rows = db.prepare('SELECT service, extra, updated_at FROM api_keys').all();
  const result = {};
  rows.forEach(r => {
    result[r.service] = {
      saved: true,
      extra: r.extra ? JSON.parse(r.extra) : {},
      updatedAt: r.updated_at,
    };
  });
  res.json(result);
});

// POST /api/keys/:service — save or update a key
router.post('/:service', (req, res) => {
  const { service } = req.params;
  const { key, extra } = req.body;

  if (!VALID_SERVICES.includes(service)) return res.status(400).json({ error: 'Invalid service' });
  if (!key || typeof key !== 'string' || !key.trim()) return res.status(400).json({ error: 'key is required' });

  const { encrypted, iv, authTag } = encrypt(key.trim());
  const extraJson = extra ? JSON.stringify(extra) : null;

  db.prepare(`
    INSERT INTO api_keys (service, encrypted_key, iv, auth_tag, extra, updated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT (service) DO UPDATE SET
      encrypted_key = excluded.encrypted_key,
      iv = excluded.iv,
      auth_tag = excluded.auth_tag,
      extra = excluded.extra,
      updated_at = excluded.updated_at
  `).run(service, encrypted, iv, authTag, extraJson);

  res.json({ ok: true, service });
});

// DELETE /api/keys/:service
router.delete('/:service', (req, res) => {
  db.prepare('DELETE FROM api_keys WHERE service = ?').run(req.params.service);
  res.json({ ok: true });
});

module.exports = router;
