// store.js — Persistent message store using a local JSON file
// Saves every message by ID so we can look it up when it gets deleted

const fs   = require('fs');
const path = require('path');

const STORE_FILE = path.join(__dirname, 'data', 'messages.json');
const LOG_FILE   = path.join(__dirname, 'data', 'deleted.json');
const MAX_MSG    = 5000; // keep last 5000 messages in memory

// ── Ensure data folder exists ────────────────────────────────
function ensureDataDir() {
  const dir = path.dirname(STORE_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// ── Message store (all received messages) ────────────────────
class MessageStore {
  constructor() {
    ensureDataDir();
    this._map = this._load(STORE_FILE);
  }

  _load(file) {
    try {
      if (fs.existsSync(file)) {
        return new Map(Object.entries(JSON.parse(fs.readFileSync(file, 'utf8'))));
      }
    } catch {}
    return new Map();
  }

  _save() {
    try {
      fs.writeFileSync(STORE_FILE, JSON.stringify(Object.fromEntries(this._map)), 'utf8');
    } catch (e) {
      console.error('[Store] Failed to save:', e.message);
    }
  }

  /** Save a message */
  set(id, data) {
    this._map.set(id, data);
    // Evict oldest if over limit
    if (this._map.size > MAX_MSG) {
      const oldest = [...this._map.entries()]
        .sort((a, b) => (a[1].timestamp || 0) - (b[1].timestamp || 0))
        .slice(0, this._map.size - MAX_MSG);
      oldest.forEach(([k]) => this._map.delete(k));
    }
    this._save();
  }

  /** Get a message by ID */
  get(id) {
    return this._map.get(id) || null;
  }

  /** Total saved */
  size() {
    return this._map.size;
  }
}

// ── Deleted message log ──────────────────────────────────────
class DeletedLog {
  constructor() {
    ensureDataDir();
    this._log = this._load();
  }

  _load() {
    try {
      if (fs.existsSync(LOG_FILE)) return JSON.parse(fs.readFileSync(LOG_FILE, 'utf8'));
    } catch {}
    return [];
  }

  _save() {
    try {
      fs.writeFileSync(LOG_FILE, JSON.stringify(this._log, null, 2), 'utf8');
    } catch (e) {
      console.error('[DeletedLog] Failed to save:', e.message);
    }
  }

  /** Record a deletion event */
  add(entry) {
    this._log.unshift(entry); // newest first
    if (this._log.length > 500) this._log = this._log.slice(0, 500);
    this._save();
  }

  all() {
    return this._log;
  }

  size() {
    return this._log.length;
  }
}

module.exports = { MessageStore, DeletedLog };
