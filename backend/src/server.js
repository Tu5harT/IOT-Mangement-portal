require('dotenv').config({ quiet: true }); // load .env before anything reads process.env

// Fail fast with a clear message instead of crashing later on the first login.
const missing = ['MONGO_URI', 'JWT_SECRET'].filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing in backend/.env: ${missing.join(', ')} (copy .env.example to .env and fill it in)`);
  process.exit(1);
}

const http = require('http');
const app = require('./app');
const connectDB = require('./config/db');
const { initSocket } = require('./socket');
const { startMqtt } = require('./services/mqtt.service');
const { startOfflineWatcher } = require('./services/offlineWatcher.service');

const PORT = process.env.PORT || 3000;

// Plain HTTP server wrapped around Express: Socket.IO attaches here.
const server = http.createServer(app);
initSocket(server);

connectDB()
  .then(() => {
    server.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
    startMqtt();
    startOfflineWatcher();
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });
