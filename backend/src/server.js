const http = require('http');
const app = require('./app');
const { port, isProduction } = require('./config/env');
const pool = require('./config/db');
const { initSockets } = require('./sockets');

const server = http.createServer(app);
initSockets(server);

server.listen(port, () => {
  console.log(`API server listening on port ${port}`);
});

// The demo password is public (it is in the source code).
if (isProduction) {
  pool
    .query("SELECT COUNT(*) AS count FROM users WHERE is_active = TRUE AND email LIKE '%@demo.com'")
    .then(([[{ count }]]) => {
      if (count) console.warn(`WARNING: ${count} demo account(s) are active. Anyone can log in with the demo password.`);
    })
    .catch(() => {});
}

module.exports = server;
