// Two seats per private invite. No game history, accounts or chat stored.
const rooms = new Map();
// A reconnecting tab can supersede its own half-open socket. This value
// is never included in a forwarded game frame or the invitation URL.
const seats = new WeakMap();
export function attach(ws) {
  let room,
    seat,
    code,
    windowStart = Date.now(),
    count = 0;
  const timeout = setTimeout(() => ws.close(4000), 8000);
  const send = (socket, data) => {
    if (
      socket?.readyState === 1 &&
      (socket.bufferedAmount < 16384 ||
        (data.packet?.bye === true && socket.bufferedAmount < 32768))
    )
      socket.send(JSON.stringify(data));
  };
  const detach = () => {
    clearTimeout(timeout);
    if (!room || room[seat] !== ws) return;
    room[seat] = null;
    const other = room[1 - seat];
    if (other) send(other, { event: "away" });
    else rooms.delete(code);
  };
  ws.on("close", detach);
  ws.on("error", detach);
  ws.on("message", (msg, binary) => {
    if (binary || msg.length > 2048) return ws.close(4001);
    if (Date.now() - windowStart > 1000) {
      windowStart = Date.now();
      count = 0;
    }
    if (++count > 100) return ws.close(4002);
    let d;
    try {
      d = JSON.parse(msg.toString());
    } catch {
      return ws.close(4001);
    }
    if (!room) {
      if (
        typeof d?.code !== "string" ||
        !/^[A-Z2-9]{8}$/.test(d.code) ||
        ![0, 1].includes(d.seat)
      )
        return ws.close(4001);
      code = d.code;
      seat = d.seat;
      const found = rooms.get(code);
      const key =
        typeof d.seatKey === "string" && /^[a-f0-9-]{36}$/.test(d.seatKey)
          ? d.seatKey
          : null;
      const old = found?.[seat];
      if (old && (!key || seats.get(old) !== key)) return ws.close(4003);
      if (!found && seat === 1) return ws.close(4004);
      if (!found && rooms.size >= 512) return ws.close(4005);
      room = found || [null, null];
      room[seat] = ws;
      if (key) seats.set(ws, key);
      if (old) old.close(4006);
      rooms.set(code, room);
      clearTimeout(timeout);
      send(ws, { event: "ready", region: process.env.VERCEL_REGION });
      if (room[1 - seat])
        for (const player of room) send(player, { event: "pair" });
      return;
    }
    if (room[seat] !== ws || !d || typeof d !== "object") return;
    send(room[1 - seat], { packet: d });
  });
}
