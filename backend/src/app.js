const express = require('express');
const cors = require('cors');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Angular runs on port 4200, the API on 3000. Without CORS the browser blocks the calls.
app.use(cors({ origin: 'http://localhost:4200' }));
// Reads the JSON that Angular sends and puts it in req.body.
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/users', require('./routes/user.routes'));
app.use('/api/devices', require('./routes/device.routes'));
app.use('/api/dashboard', require('./routes/dashboard.routes'));

// These two must stay last: unknown URLs first, then every error.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
