import { NextResponse } from 'next/server';

// Lightweight Next.js App Router room status endpoint (for Vercel/HTTP health checks).
// Note: Persistent low-latency WebSockets run via server.js (Socket.IO) on Node.js hosts.
const httpRooms = globalThis.__sfHttpRooms || new Map();
globalThis.__sfHttpRooms = httpRooms;

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const roomId = (searchParams.get('room') || '').trim().toUpperCase();
  if (!roomId) {
    return NextResponse.json({ ok: true, activeRooms: httpRooms.size });
  }
  const room = httpRooms.get(roomId) || { events: [], updatedAt: Date.now() };
  return NextResponse.json({ roomId, events: room.events.slice(-20), updatedAt: room.updatedAt });
}

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const roomId = (body.roomId || '').trim().toUpperCase();
  if (!roomId) {
    return NextResponse.json({ error: 'Missing roomId' }, { status: 400 });
  }
  const existing = httpRooms.get(roomId) || { events: [], updatedAt: Date.now() };
  if (body.event) {
    existing.events.push({ ...body.event, ts: Date.now() });
    if (existing.events.length > 40) existing.events = existing.events.slice(-40);
  }
  existing.updatedAt = Date.now();
  httpRooms.set(roomId, existing);
  return NextResponse.json({ ok: true, roomId });
}
