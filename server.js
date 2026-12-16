const http = require('http');
const next = require('next');
const { Server } = require('socket.io');

const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOST || '0.0.0.0';
const port = parseInt(process.env.PORT || '3000', 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

// In-memory room registry for active WebSocket matches
const rooms = new Map();

app.prepare().then(() => {
  const server = http.createServer((req, res) => {
    handle(req, res);
  });

  const io = new Server(server, {
    path: '/socket.io',
    cors: { origin: '*' },
  });

  io.on('connection', (socket) => {
    socket.on('join-room', ({ roomId }) => {
      if (!roomId || typeof roomId !== 'string') return;
      const cleanRoom = roomId.trim().toUpperCase().slice(0, 24);
      if (!rooms.has(cleanRoom)) {
        rooms.set(cleanRoom, { hostId: socket.id, guestId: null });
      }
      const room = rooms.get(cleanRoom);
      let role = 'spectator';

      if (!room.hostId || room.hostId === socket.id) {
        room.hostId = socket.id;
        role = 'host';
      } else if (!room.guestId || room.guestId === socket.id) {
        room.guestId = socket.id;
        role = 'guest';
      }

      socket.join(cleanRoom);
      socket.data.roomId = cleanRoom;
      socket.data.role = role;

      socket.emit('room-joined', {
        roomId: cleanRoom,
        role,
        playersCount: (room.hostId ? 1 : 0) + (room.guestId ? 1 : 0),
      });

      io.to(cleanRoom).emit('room-status', {
        roomId: cleanRoom,
        playersCount: (room.hostId ? 1 : 0) + (room.guestId ? 1 : 0),
        ready: Boolean(room.hostId && room.guestId),
      });
    });

    socket.on('game-event', (payload) => {
      const roomId = socket.data.roomId;
      if (!roomId) return;
      socket.to(roomId).emit('game-event', payload);
    });

    socket.on('disconnect', () => {
      const roomId = socket.data.roomId;
      if (!roomId || !rooms.has(roomId)) return;
      const room = rooms.get(roomId);
      if (room.hostId === socket.id) room.hostId = null;
      if (room.guestId === socket.id) room.guestId = null;

      if (!room.hostId && !room.guestId) {
        rooms.delete(roomId);
      } else {
        io.to(roomId).emit('room-status', {
          roomId,
          playersCount: (room.hostId ? 1 : 0) + (room.guestId ? 1 : 0),
          ready: false,
        });
      }
    });
  });

  server.listen(port, hostname, () => {
    console.log(`> Street Fighter Next.js + WebSocket server ready on http://localhost:${port}`);
  });
});
