const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

let io = null;

// Attaches Socket.IO to the Node HTTP server and requires a valid JWT in the handshake.
function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: 'http://localhost:4200' },
  });

  io.use(async (socket, next) => {
    try {
      const header = socket.handshake.headers?.authorization || '';
      const rawToken = socket.handshake.auth?.token || header.replace('Bearer ', '');
      if (!rawToken) return next(new Error('Unauthorized'));

      const { id } = jwt.verify(rawToken, process.env.JWT_SECRET);
      const user = await User.findById(id);
      if (!user) return next(new Error('Unauthorized'));

      socket.user = user;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  return io;
}

// Broadcasts an event to every authenticated browser tab (safe no-op if Socket.IO is not initialized).
function emitDeviceEvent(event, payload) {
  if (io) io.emit(event, payload);
}

module.exports = { initSocket, emitDeviceEvent };
