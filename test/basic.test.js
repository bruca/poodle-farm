const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../server');

test('health endpoint returns ok', async () => {
  const server = startServer(0);
  await new Promise((resolve) => {
    if (server.listening) {
      resolve();
    } else {
      server.once('listening', resolve);
    }
  });

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/health`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.ok, true);

  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('plant action increases crops and returns updated state', async () => {
  const server = startServer(0);
  await new Promise((resolve) => {
    if (server.listening) {
      resolve();
    } else {
      server.once('listening', resolve);
    }
  });

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/farm/actions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'plant' })
  });

  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.ok(payload.state.crops >= 4);

  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});
