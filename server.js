const { startServer, app, state } = require('./src/server/server');

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer, state };
