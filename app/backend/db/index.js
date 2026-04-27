const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs-extra');

const DATA_PATH = process.env.DATA_PATH || './data';
fs.ensureDirSync(DATA_PATH);

const db = new Database(path.join(DATA_PATH, 'postle.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Migrate old multi-user schema if present
const tableInfo = db.pragma("table_info(api_keys)");
if (tableInfo.some(col => col.name === 'user_id')) {
  db.exec('DROP TABLE IF EXISTS api_keys;');
}

db.exec(`
  CREATE TABLE IF NOT EXISTS api_keys (
    service TEXT PRIMARY KEY,
    encrypted_key TEXT NOT NULL,
    iv TEXT NOT NULL,
    auth_tag TEXT NOT NULL,
    extra TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

module.exports = db;
