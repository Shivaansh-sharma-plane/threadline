const path = require('path');
const express = require('express');
const { createProfile, getProfile } = require('./db');
const { compareTimelines } = require('./overlap');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

function validateProfilePayload(name, places) {
  if (!name || typeof name !== 'string' || !name.trim()) {
    return 'Please enter your name before saving.';
  }
  if (!Array.isArray(places) || places.length === 0) {
    return 'Please add at least one place to your timeline.';
  }
  for (const p of places) {
    if (!p.label || !String(p.label).trim()) {
      return 'Every place must have a location name.';
    }
    const lat = Number(p.lat);
    const lon = Number(p.lon);
    if (Number.isNaN(lat) || Number.isNaN(lon)) {
      return `Please select "${p.label}" from the search suggestions so we have its coordinates.`;
    }
    if (!p.start_date || !p.end_date) {
      return `Please enter both a start and end date for "${p.label}".`;
    }
    if (p.end_date < p.start_date) {
      return `End date cannot be before start date for "${p.label}".`;
    }
  }
  return null;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/profiles', (req, res) => {
  const { name, places } = req.body || {};
  const error = validateProfilePayload(name, places);
  if (error) return res.status(400).json({ error });

  try {
    const profile = createProfile(name, places);
    res.status(201).json({
      ...profile,
      inviteUrl: `/?with=${profile.code}`
    });
  } catch (err) {
    console.error('Save error:', err);
    res.status(500).json({ error: 'Could not save your timeline. Please try again.' });
  }
});

app.get('/api/profiles/:code', (req, res) => {
  const profile = getProfile(req.params.code);
  if (!profile) {
    return res
      .status(404)
      .json({ error: 'That code was not found. Check it and try again.' });
  }
  res.json(profile);
});

app.get('/api/compare', (req, res) => {
  const codeA = req.query.codeA || req.query.a;
  const codeB = req.query.codeB || req.query.b;

  const personA = getProfile(codeA);
  if (!personA) {
    return res
      .status(404)
      .json({ error: 'That code was not found. Check it and try again.' });
  }
  const personB = getProfile(codeB);
  if (!personB) {
    return res
      .status(404)
      .json({ error: 'The second code was not found. Check it and try again.' });
  }

  res.json(compareTimelines(personA, personB));
});

app.post('/api/compare', (req, res) => {
  const { withCode, name, places } = req.body || {};
  const personA = getProfile(withCode);
  if (!personA) {
    return res
      .status(404)
      .json({ error: 'That code was not found. Check it and try again.' });
  }

  const error = validateProfilePayload(name, places);
  if (error) return res.status(400).json({ error });

  const personB = {
    name: name.trim(),
    places: places.map((p) => ({
      label: p.label.trim(),
      lat: Number(p.lat),
      lon: Number(p.lon),
      start_date: p.start_date,
      end_date: p.end_date
    }))
  };

  res.json(compareTimelines(personA, personB));
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Threadline running at http://localhost:${PORT}`);
  });
}

module.exports = app;
