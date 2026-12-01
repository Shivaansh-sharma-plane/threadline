const fs = require('fs');
const path = require('path');

const dbPath =
  process.env.DB_PATH ||
  (process.env.VERCEL
    ? '/tmp/threadline-db.json'
    : path.join(__dirname, 'threadline-db.json'));

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function readStore() {
  try {
    if (!fs.existsSync(dbPath)) return {};
    const raw = fs.readFileSync(dbPath, 'utf8');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeStore(store) {
  fs.writeFileSync(dbPath, JSON.stringify(store, null, 2), 'utf8');
}

function generateCode(length = 6) {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
}

function createProfile(name, places) {
  const store = readStore();
  let code = generateCode();
  while (store[code]) {
    code = generateCode();
  }

  const formattedPlaces = places
    .map((p, index) => ({
      id: index + 1,
      label: p.label.trim(),
      lat: Number(p.lat),
      lon: Number(p.lon),
      start_date: p.start_date,
      end_date: p.end_date
    }))
    .sort((a, b) => a.start_date.localeCompare(b.start_date));

  const profile = {
    code,
    name: name.trim(),
    created_at: new Date().toISOString(),
    places: formattedPlaces
  };

  store[code] = profile;
  writeStore(store);
  return profile;
}

function getProfile(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return null;
  const store = readStore();
  return store[code] || null;
}

module.exports = { createProfile, getProfile };
