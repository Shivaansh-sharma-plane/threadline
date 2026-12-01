const path = require('path');
const Database = require('better-sqlite3');

const dbPath =
  process.env.DB_PATH ||
  (process.env.VERCEL ? '/tmp/threadline.db' : path.join(__dirname, 'threadline.db'));

const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS profiles (
    code TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS places (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_code TEXT NOT NULL,
    label TEXT NOT NULL,
    lat REAL NOT NULL,
    lon REAL NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    FOREIGN KEY (profile_code) REFERENCES profiles(code) ON DELETE CASCADE
  );
`);

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateCode(length = 6) {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
}

const insertProfileStmt = db.prepare(
  'INSERT INTO profiles (code, name) VALUES (?, ?)'
);
const insertPlaceStmt = db.prepare(
  'INSERT INTO places (profile_code, label, lat, lon, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?)'
);
const getProfileStmt = db.prepare(
  'SELECT code, name, created_at FROM profiles WHERE code = ?'
);
const getPlacesStmt = db.prepare(
  'SELECT id, label, lat, lon, start_date, end_date FROM places WHERE profile_code = ? ORDER BY start_date ASC'
);

const createProfileTx = db.transaction((name, places) => {
  let code = generateCode();
  while (getProfileStmt.get(code)) {
    code = generateCode();
  }

  insertProfileStmt.run(code, name.trim());
  for (const p of places) {
    insertPlaceStmt.run(
      code,
      p.label.trim(),
      Number(p.lat),
      Number(p.lon),
      p.start_date,
      p.end_date
    );
  }
  return code;
});

function createProfile(name, places) {
  const code = createProfileTx(name, places);
  return getProfile(code);
}

function getProfile(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  const profile = getProfileStmt.get(code);
  if (!profile) return null;
  const places = getPlacesStmt.all(code);
  return { ...profile, places };
}

module.exports = { createProfile, getProfile };
