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

function buildStatus(roomId, room) {
  const playersCount = (room.hostClientId ? 1 : 0) + (room.guestClientId ? 1 : 0);
  return {
    roomId,
    playersCount,
    ready: Boolean(room.hostClientId && room.guestClientId),
    hostName: room.hostName || 'PLAYER 1',
    guestName: room.guestName || 'PLAYER 2',
  };
}

app.prepare().then(() => {
  const server = http.createServer((req, res) => {
    handle(req, res);
  });

  const io = new Server(server, {
    path: '/socket.io',
    cors: { origin: '*' },
  });

  io.on('connection', (socket) => {
    socket.on('join-room', ({ roomId, clientId, playerName }) => {
      if (!roomId || typeof roomId !== 'string') return;
      const cleanRoom = roomId.trim().toUpperCase().slice(0, 24);
      const cid = (typeof clientId === 'string' && clientId.trim()) ? clientId.trim().slice(0, 48) : socket.id;
      const cleanName = (typeof playerName === 'string' && playerName.trim()) ? playerName.trim().slice(0, 18) : '';

      if (socket.data.roomId && socket.data.roomId !== cleanRoom) {
        const prevRoomId = socket.data.roomId;
        const prevRoom = rooms.get(prevRoomId);
        socket.leave(prevRoomId);
        if (prevRoom) {
          if (prevRoom.hostSocketId === socket.id) {
            prevRoom.hostClientId = null;
            prevRoom.hostSocketId = null;
            prevRoom.hostName = '';
          } else if (prevRoom.guestSocketId === socket.id) {
            prevRoom.guestClientId = null;
            prevRoom.guestSocketId = null;
            prevRoom.guestName = '';
          }
          if (!prevRoom.hostClientId && !prevRoom.guestClientId) {
            rooms.delete(prevRoomId);
          } else {
            io.to(prevRoomId).emit('room-status', buildStatus(prevRoomId, prevRoom));
          }
        }
      }

      if (!rooms.has(cleanRoom)) {
        rooms.set(cleanRoom, {
          hostClientId: cid,
          hostSocketId: socket.id,
          hostName: cleanName || 'PLAYER 1',
          guestClientId: null,
          guestSocketId: null,
          guestName: '',
        });
      }

      const room = rooms.get(cleanRoom);
      let role = 'spectator';

      if (!room.hostClientId || room.hostClientId === cid) {
        room.hostClientId = cid;
        room.hostSocketId = socket.id;
        if (cleanName) room.hostName = cleanName;
        else if (!room.hostName) room.hostName = 'PLAYER 1';
        role = 'host';
      } else if (!room.guestClientId || room.guestClientId === cid) {
        room.guestClientId = cid;
        room.guestSocketId = socket.id;
        if (cleanName) room.guestName = cleanName;
        else if (!room.guestName) room.guestName = 'PLAYER 2';
        role = 'guest';
      }

      socket.join(cleanRoom);
      socket.data.roomId = cleanRoom;
      socket.data.clientId = cid;
      socket.data.role = role;

      const status = buildStatus(cleanRoom, room);
      socket.emit('room-joined', { ...status, role });
      io.to(cleanRoom).emit('room-status', status);
    });

    socket.on('update-name', ({ playerName }) => {
      const roomId = socket.data.roomId;
      if (!roomId || !rooms.has(roomId)) return;
      const room = rooms.get(roomId);
      const cleanName = (typeof playerName === 'string' && playerName.trim()) ? playerName.trim().slice(0, 18) : '';
      if (!cleanName) return;
      if (socket.data.role === 'host') room.hostName = cleanName;
      else if (socket.data.role === 'guest') room.guestName = cleanName;
      io.to(roomId).emit('room-status', buildStatus(roomId, room));
    });

    socket.on('game-event', (payload) => {
      const roomId = socket.data.roomId;
      if (!roomId || !payload) return;
      if (socket.data.role !== 'host' && socket.data.role !== 'guest') return;
      socket.to(roomId).emit('game-event', {
        ...payload,
        senderRole: socket.data.role,
        player: socket.data.role === 'guest' ? 'p2' : 'p1',
      });
    });

    socket.on('disconnect', () => {
      const roomId = socket.data.roomId;
      if (!roomId || !rooms.has(roomId)) return;
      const room = rooms.get(roomId);
      if (room.hostSocketId === socket.id) {
        room.hostClientId = null;
        room.hostSocketId = null;
        room.hostName = '';
      }
      if (room.guestSocketId === socket.id) {
        room.guestClientId = null;
        room.guestSocketId = null;
        room.guestName = '';
      }

      if (!room.hostClientId && !room.guestClientId) {
        rooms.delete(roomId);
      } else {
        io.to(roomId).emit('room-status', buildStatus(roomId, room));
      }
    });
  });

  server.listen(port, hostname, () => {
    console.log(`> Street Fighter Next.js + WebSocket server ready on http://localhost:${port}`);
  });
});
