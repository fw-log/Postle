const db = require('../db');
const { decrypt } = require('./encryption');

function getUserKey(service) {
  const row = db.prepare(
    'SELECT encrypted_key, iv, auth_tag FROM api_keys WHERE service = ?'
  ).get(service);
  if (!row) return null;
  try {
    return decrypt(row.encrypted_key, row.iv, row.auth_tag);
  } catch {
    return null;
  }
}

function getUserKeyWithExtra(service) {
  const row = db.prepare(
    'SELECT encrypted_key, iv, auth_tag, extra FROM api_keys WHERE service = ?'
  ).get(service);
  if (!row) return null;
  try {
    return {
      key: decrypt(row.encrypted_key, row.iv, row.auth_tag),
      extra: row.extra ? JSON.parse(row.extra) : {},
    };
  } catch {
    return null;
  }
}

module.exports = { getUserKey, getUserKeyWithExtra };
