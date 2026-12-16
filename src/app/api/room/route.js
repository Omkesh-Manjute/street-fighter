import { NextResponse } from 'next/server';

// Room status & HTTP fallback relay endpoint (works on both Node.js and Vercel serverless).
const httpRooms = globalThis.__sfHttpRooms || new Map();
globalThis.__sfHttpRooms = httpRooms;

const STALE_MS = 120000;

function getOrCreateRoom(roomId) {
  const existing = httpRooms.get(roomId) || {
    hostClientId: null,
    hostName: 'PLAYER 1',
    hostSeen: 0,
    guestClientId: null,
    guestName: 'PLAYER 2',
    guestSeen: 0,
    seq: 0,
    events: [],
    updatedAt: Date.now(),
  };
  const now = Date.now();
  if (existing.hostClientId && now - existing.hostSeen > STALE_MS) {
    existing.hostClientId = null;
    existing.hostName = 'PLAYER 1';
  }
  if (existing.guestClientId && now - existing.guestSeen > STALE_MS) {
    existing.guestClientId = null;
    existing.guestName = 'PLAYER 2';
  }
  httpRooms.set(roomId, existing);
  return existing;
}

function summarizeRoom(roomId, room) {
  const playersCount = (room.hostClientId ? 1 : 0) + (room.guestClientId ? 1 : 0);
  return {
    roomId,
    playersCount,
    ready: Boolean(room.hostClientId && room.guestClientId),
    hostName: room.hostName || 'PLAYER 1',
    guestName: room.guestName || 'PLAYER 2',
    seq: room.seq,
    updatedAt: room.updatedAt,
  };
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const roomId = (searchParams.get('room') || '').trim().toUpperCase().slice(0, 24);
  if (!roomId) {
    return NextResponse.json({ ok: true, activeRooms: httpRooms.size });
  }
  const since = Number(searchParams.get('since') || '0');
  const clientId = (searchParams.get('clientId') || '').trim().slice(0, 48);
  const room = getOrCreateRoom(roomId);
  const now = Date.now();
  if (clientId) {
    if (room.hostClientId === clientId) room.hostSeen = now;
    else if (room.guestClientId === clientId) room.guestSeen = now;
  }
  const events = room.events.filter((ev) => ev.seq > since && (!clientId || ev.clientId !== clientId));
  return NextResponse.json({
    ...summarizeRoom(roomId, room),
    events,
  });
}

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const roomId = (body.roomId || '').trim().toUpperCase().slice(0, 24);
  if (!roomId) {
    return NextResponse.json({ error: 'Missing roomId' }, { status: 400 });
  }

  const clientId = (typeof body.clientId === 'string' ? body.clientId.trim().slice(0, 48) : '') || 'anon';
  const cleanName = typeof body.playerName === 'string' ? body.playerName.trim().slice(0, 18) : '';
  const action = body.action || (body.event ? 'event' : 'join');
  const room = getOrCreateRoom(roomId);
  const now = Date.now();

  let role = 'spectator';
  if (room.hostClientId === clientId) {
    role = 'host';
    room.hostSeen = now;
    if (cleanName) room.hostName = cleanName;
  } else if (room.guestClientId === clientId) {
    role = 'guest';
    room.guestSeen = now;
    if (cleanName) room.guestName = cleanName;
  } else if (action === 'join') {
    if (!room.hostClientId) {
      room.hostClientId = clientId;
      room.hostSeen = now;
      room.hostName = cleanName || 'PLAYER 1';
      role = 'host';
    } else if (!room.guestClientId) {
      room.guestClientId = clientId;
      room.guestSeen = now;
      room.guestName = cleanName || 'PLAYER 2';
      role = 'guest';
    }
  }

  if (action === 'leave') {
    if (room.hostClientId === clientId) {
      room.hostClientId = null;
      room.hostName = 'PLAYER 1';
    } else if (room.guestClientId === clientId) {
      room.guestClientId = null;
      room.guestName = 'PLAYER 2';
    }
  }

  if (body.event && (role === 'host' || role === 'guest')) {
    room.seq += 1;
    room.events.push({
      ...body.event,
      seq: room.seq,
      clientId,
      senderRole: role,
      player: role === 'guest' ? 'p2' : 'p1',
      ts: now,
    });
    if (room.events.length > 80) room.events = room.events.slice(-80);
  }

  room.updatedAt = now;
  return NextResponse.json({
    ok: true,
    role,
    ...summarizeRoom(roomId, room),
  });
}
