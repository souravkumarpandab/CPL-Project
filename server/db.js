import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const STORAGE_ROOT = process.env.STORAGE_DIR
  ? path.resolve(process.env.STORAGE_DIR)
  : __dirname;
export const DATA_DIR = path.join(STORAGE_ROOT, 'data');
export const UPLOADS_DIR = path.join(STORAGE_ROOT, 'uploads');
export const LOGOS_DIR = path.join(UPLOADS_DIR, 'logos');
export const PLAYER_PHOTOS_DIR = path.join(UPLOADS_DIR, 'players');
export const LOCAL_PHOTOS_DIR = path.join(ROOT_DIR, 'player data', 'photos');
export const IMAGE_CACHE_DIR = path.join(STORAGE_ROOT, 'cache', 'images');

for (const dir of [DATA_DIR, UPLOADS_DIR, LOGOS_DIR, PLAYER_PHOTOS_DIR, IMAGE_CACHE_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

export const DB_PATH = path.join(DATA_DIR, 'cpl_auction.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export const CATEGORIES = [
  'Batsman',
  'Bowler',
  'All-Rounder',
  'Wicket Keeper Batsman',
];

const DEFAULT_TEAMS = [
  {
    slot: 1,
    name: '11 EAGLES',
    short_name: '11E',
    color: '#f97316',
    logo_url: '/images/11%20EAGLES.jpeg',
  },
  {
    slot: 2,
    name: 'HORSE RIDER CRICKET TEAM',
    short_name: 'HRC',
    color: '#3b82f6',
    logo_url: '/images/HORSE%20RIDER%20CRICKET%20TEAM.jpeg',
  },
  {
    slot: 3,
    name: 'KALINGA CYCLONES',
    short_name: 'KLC',
    color: '#0ea5e9',
    logo_url: '/images/KALINGA%20CYCLONES.jpeg',
  },
  {
    slot: 4,
    name: 'RISING STAR',
    short_name: 'RST',
    color: '#facc15',
    logo_url: '/images/RISING%20STAR.jpeg',
  },
  {
    slot: 5,
    name: 'ROYAL STRIKERS',
    short_name: 'RYS',
    color: '#eab308',
    logo_url: '/images/ROYAL%20STRICKERS.jpeg',
  },
  {
    slot: 6,
    name: 'THE NIGHTMARES',
    short_name: 'TNM',
    color: '#ef4444',
    logo_url: '/images/THE%20NIGHTMARES.jpeg',
  },
];

const DEFAULT_SETTINGS = {
  admin_passcode: '2026',
  base_price: '50',
  bid_increment: '10',
  default_team_budget: '5000',
  league_title: 'CHANDAN PREMIER LEAGUE (CPL) – DEULATARA',
  season_label: 'SEASON 8',
};

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slot INTEGER UNIQUE NOT NULL,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      color TEXT NOT NULL,
      logo_url TEXT,
      initial_budget INTEGER NOT NULL DEFAULT 5000,
      remaining_purse INTEGER NOT NULL DEFAULT 5000
    );

    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      serial_no TEXT NOT NULL,
      full_name TEXT NOT NULL,
      mobile_number TEXT,
      age INTEGER,
      category TEXT NOT NULL,
      raw_category TEXT,
      photo_url TEXT,
      dedup_key TEXT UNIQUE NOT NULL,
      status TEXT NOT NULL DEFAULT 'AVAILABLE',
      base_price INTEGER NOT NULL DEFAULT 50,
      sold_price INTEGER,
      sold_team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
      auction_round INTEGER NOT NULL DEFAULT 1,
      auctioned_at TEXT,
      face_cx REAL,
      face_cy REAL,
      face_zoom REAL DEFAULT 1,
      face_fit_mode TEXT DEFAULT 'contain',
      face_box_json TEXT,
      availability TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS auction_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      status TEXT NOT NULL DEFAULT 'IDLE',
      selected_category TEXT NOT NULL DEFAULT 'Batsman',
      round_mode TEXT NOT NULL DEFAULT 'MAIN',
      current_batch_json TEXT NOT NULL DEFAULT '[]',
      batch_number INTEGER NOT NULL DEFAULT 0,
      current_player_id INTEGER,
      current_bid INTEGER NOT NULL DEFAULT 50,
      leading_team_id INTEGER,
      bidding_active INTEGER NOT NULL DEFAULT 0,
      last_outcome_json TEXT
    );

    CREATE TABLE IF NOT EXISTS bid_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL,
      player_name TEXT NOT NULL,
      category TEXT NOT NULL,
      team_id INTEGER,
      team_name TEXT,
      action_type TEXT NOT NULL,
      amount INTEGER,
      round_mode TEXT NOT NULL DEFAULT 'MAIN',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS undo_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      description TEXT NOT NULL,
      snapshot_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Safe migration for face detection columns on existing databases
  const cols = db.prepare('PRAGMA table_info(players)').all().map((c) => c.name);
  if (!cols.includes('face_cx')) db.exec('ALTER TABLE players ADD COLUMN face_cx REAL;');
  if (!cols.includes('face_cy')) db.exec('ALTER TABLE players ADD COLUMN face_cy REAL;');
  if (!cols.includes('face_zoom')) db.exec('ALTER TABLE players ADD COLUMN face_zoom REAL DEFAULT 1;');
  if (!cols.includes('face_fit_mode')) db.exec("ALTER TABLE players ADD COLUMN face_fit_mode TEXT DEFAULT 'contain';");
  if (!cols.includes('face_box_json')) db.exec('ALTER TABLE players ADD COLUMN face_box_json TEXT;');
  if (!cols.includes('availability')) db.exec('ALTER TABLE players ADD COLUMN availability TEXT;');

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  );
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    insertSetting.run(k, v);
  }

  const defaultBudget = Number(getSetting('default_team_budget', '5000'));
  const insertTeam = db.prepare(`
    INSERT OR IGNORE INTO teams (slot, name, short_name, color, logo_url, initial_budget, remaining_purse)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const t of DEFAULT_TEAMS) {
    insertTeam.run(
      t.slot,
      t.name,
      t.short_name,
      t.color,
      t.logo_url || null,
      defaultBudget,
      defaultBudget
    );
  }

  db.prepare(`
    INSERT OR IGNORE INTO auction_state (
      id, status, selected_category, round_mode, current_batch_json, batch_number,
      current_player_id, current_bid, leading_team_id, bidding_active, last_outcome_json
    ) VALUES (1, 'IDLE', 'Batsman', 'MAIN', '[]', 0, NULL, 50, NULL, 0, NULL)
  `).run();
}

export function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

export function setSetting(key, value) {
  db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(
    key,
    String(value)
  );
}

export function getAllSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const out = {};
  for (const r of rows) {
    if (r.key !== 'admin_passcode' && r.key !== 'auth_secret') {
      out[r.key] = r.value;
    }
  }
  return out;
}

export function pushUndoSnapshot(description) {
  const state = db.prepare('SELECT * FROM auction_state WHERE id = 1').get();
  const teams = db.prepare('SELECT id, remaining_purse FROM teams').all();
  const players = db
    .prepare(
      'SELECT id, status, sold_price, sold_team_id, auction_round, auctioned_at FROM players'
    )
    .all();
  const maxTx = db.prepare('SELECT COALESCE(MAX(id), 0) AS maxId FROM bid_transactions').get();

  const snapshot = {
    state,
    teams,
    players,
    maxTxId: maxTx.maxId,
  };

  db.prepare('INSERT INTO undo_snapshots (description, snapshot_json) VALUES (?, ?)').run(
    description,
    JSON.stringify(snapshot)
  );

  // Keep only last 60 snapshots
  db.prepare(`
    DELETE FROM undo_snapshots
    WHERE id NOT IN (SELECT id FROM undo_snapshots ORDER BY id DESC LIMIT 60)
  `).run();
}

export function popUndoSnapshot() {
  const latest = db
    .prepare('SELECT * FROM undo_snapshots ORDER BY id DESC LIMIT 1')
    .get();
  if (!latest) return null;

  const snap = JSON.parse(latest.snapshot_json);

  db.exec('BEGIN');
  try {
    const s = snap.state;
    db.prepare(`
      UPDATE auction_state
      SET status = ?, selected_category = ?, round_mode = ?, current_batch_json = ?,
          batch_number = ?, current_player_id = ?, current_bid = ?, leading_team_id = ?,
          bidding_active = ?, last_outcome_json = ?
      WHERE id = 1
    `).run(
      s.status,
      s.selected_category,
      s.round_mode,
      s.current_batch_json,
      s.batch_number,
      s.current_player_id,
      s.current_bid,
      s.leading_team_id,
      s.bidding_active,
      s.last_outcome_json
    );

    const updateTeam = db.prepare('UPDATE teams SET remaining_purse = ? WHERE id = ?');
    for (const t of snap.teams) {
      updateTeam.run(t.remaining_purse, t.id);
    }

    const updatePlayer = db.prepare(`
      UPDATE players
      SET status = ?, sold_price = ?, sold_team_id = ?, auction_round = ?, auctioned_at = ?
      WHERE id = ?
    `);
    for (const p of snap.players) {
      updatePlayer.run(
        p.status,
        p.sold_price,
        p.sold_team_id,
        p.auction_round,
        p.auctioned_at,
        p.id
      );
    }

    db.prepare('DELETE FROM bid_transactions WHERE id > ?').run(snap.maxTxId);
    db.prepare('DELETE FROM undo_snapshots WHERE id = ?').run(latest.id);
    db.exec('COMMIT');
    return latest.description;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

initDatabase();
