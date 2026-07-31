const express = require('express');
const path = require('path');
const { defaultState, applyAction } = require('../game/farmLogic');
const animals = require('../content/animals');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', '..', 'public')));

const state = {
  ...defaultState,
  animals: defaultState.animals.map((animal) => ({ ...animal }))
};

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, game: 'poodle-farm' });
});

app.get('/api/farm/state', (_req, res) => {
  res.json({ state, animals });
});

app.post('/api/farm/actions', (req, res) => {
  const { action } = req.body;
  const nextState = applyAction(state, action);
  Object.assign(state, nextState);
  res.json({ state, animals });
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', '..', 'public', 'index.html'));
});

function startServer(port = process.env.PORT || 3000) {
  return app.listen(port, () => {
    console.log(`Poodle farm server running on http://localhost:${port}`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer, state };
