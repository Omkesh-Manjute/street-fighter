import { Peer } from "peerjs";

// Try direct WebRTC and the same-origin relay independently. Only one path
// carries snapshots at a time. Heartbeats keep the other route available.
export function duel({
  code,
  host,
  relayOnly,
  waitForCup = false,
  ready,
  onConnect,
  onData,
  onExit,
  onPing,
}) {
  const id = crypto.randomUUID(),
    seatKey = crypto.randomUUID(),
    prefix = "astra-live6-",
    started = performance.now();
  let peer,
    dc,
    ws,
    closed = false,
    other = "",
    serial = 0,
    received = 0,
    paired = false,
    announced = false,
    attempt = 0,
    retry,
    otherSeen = 0,
    lastDial = 0;
  const direct = { name: "Direct", rtt: 0, last: 0 },
    relay = { name: "Relay", rtt: 0, last: 0 };
  function announce() {
    if (closed || announced) return;
    announced = true;
    ready();
  }
  function route(now = performance.now()) {
    const ok = (d) => d.open && d.last && now - d.last < 2500;
    if (
      ok(direct) &&
      (!ok(relay) || !relay.rtt || !direct.rtt || direct.rtt <= relay.rtt + 35)
    )
      return direct;
    if (ok(relay)) return relay;
    return direct.open ? direct : relay;
  }
  function transmit(path, payload) {
    if (!path.open || closed) return;
    const obj = { ...payload, id };
    try {
      if (path === direct) {
        if (dc?.open && (payload.bye || dc.dataChannel.bufferedAmount < 12000))
          dc.send(obj);
      } else if (
        ws?.readyState === 1 &&
        (payload.bye || ws.bufferedAmount < 12000)
      )
        ws.send(JSON.stringify(obj));
    } catch {
      path.open = false;
    }
  }
  function handle(path, d) {
    if (
      closed ||
      typeof d?.id !== "string" ||
      d.id.length !== 36 ||
      d.id === id
    )
      return;
    if (other && other !== d.id) {
      if (!d.busy) transmit(path, { busy: true });
      return;
    }
    if (d.busy && paired) return;
    if (d.busy) return onExit("This room is full.");
    if (d.bye) return onExit("Friend left the duel.");
    if (d.ping === undefined && d.pong === undefined && !d.frame) return;
    other = d.id;
    path.last = otherSeen = performance.now();
    if (d.ping !== undefined) transmit(path, { pong: d.ping });
    if (Number.isFinite(d.pong)) {
      const ms = path.last - d.pong;
      if (ms > 0 && ms < 5000)
        path.rtt = path.rtt ? path.rtt * 0.68 + ms * 0.32 : ms;
    }
    if (!paired) {
      paired = true;
      onConnect();
    }
    if (d.frame && Number.isSafeInteger(d.n) && d.n > received) {
      received = d.n;
      onData(d.frame);
    }
  }
  function ping(path) {
    transmit(path, { ping: performance.now() });
  }
  function bind(channel) {
    if (closed || dc) {
      channel.close();
      return;
    }
    dc = channel;
    channel.on("open", () => {
      if (dc === channel) {
        direct.open = true;
        ping(direct);
      }
    });
    channel.on("data", (msg) => {
      if (dc === channel) handle(direct, msg);
    });
    const drop = () => {
      if (dc === channel) {
        direct.open = false;
        dc = null;
      }
    };
    channel.on("close", drop);
    channel.on("error", drop);
  }
  function startDirect() {
    try {
      peer = new Peer(host ? prefix + code : undefined, {
        secure: true,
        config: {
          iceServers: [
            {
              urls: [
                "stun:stun.l.google.com:19302",
                "stun:stun.cloudflare.com:3478",
              ],
            },
          ],
        },
      });
      peer.on("connection", (ch) => (host ? bind(ch) : ch.close()));
      peer.on("open", () => {
        if (closed) return;
        if (host) announce();
        else
          bind(
            peer.connect(prefix + code, {
              serialization: "json",
              reliable: false,
            }),
          );
      });
      peer.on("error", (e) => {
        if (!closed && e.type === "unavailable-id" && host)
          onExit("Code busy. Create a new room.");
      });
    } catch {}
  }
  // A broken connection can stay in CLOSING until TCP times out. Retire
  // it immediately and ignore all its late events, including onclose.
  function redial() {
    if (closed) return;
    const old = ws;
    ws = null;
    relay.open = false;
    if (old && old.readyState < 2) old.close();
    connect();
  }
  function connect() {
    if (closed || !/^https?:$/.test(location.protocol)) return;
    if (ws && ws.readyState < 2) return;
    clearTimeout(retry);
    lastDial = performance.now();
    relay.last = 0;
    relay.open = false;
    const socket = (ws = new WebSocket(
      location.origin.replace(/^http/, "ws") + "/api/duel",
    ));
    socket.onopen = () => {
      if (closed || ws !== socket) return socket.close();
      socket.send(JSON.stringify({ seat: host ? 0 : 1, code, seatKey }));
    };
    socket.onmessage = (e) => {
      if (closed || socket !== ws) return;
      let d;
      try {
        d = JSON.parse(e.data);
      } catch {
        return;
      }
      if (d.event === "ready") {
        if (host) announce();
        attempt = 0;
      }
      if (d.event === "pair") {
        relay.open = true;
        relay.last = performance.now();
        ping(relay);
      }
      if (d.event === "away") {
        relay.open = false;
        // Guest needs to find the host again if its function instance changed.
        lastDial = performance.now();
        if (!host && paired) redial();
      }
      if (d.packet) handle(relay, d.packet);
    };
    socket.onclose = () => {
      if (closed || ws !== socket) return;
      ws = null;
      relay.open = false;
      attempt++;
      if (paired || announced || waitForCup || attempt <= 7)
        retry = setTimeout(
          connect,
          Math.min(paired ? 2100 : 3600, attempt * 420) + Math.random() * 300,
        );
    };
  }
  function restore() {
    if (closed || document.hidden) return;
    if (
      !ws ||
      ws.readyState >= 2 ||
      (paired && performance.now() - otherSeen > 2400)
    )
      redial();
    ping(direct);
    ping(relay);
  }
  addEventListener("online", restore);
  document.addEventListener("visibilitychange", restore);
  const heartbeat = setInterval(() => {
    const now = performance.now();
    if (
      !paired &&
      now - started > (waitForCup || (host && announced) ? 240000 : 24000)
    )
      return onExit(
        host && announced
          ? "Invite expired. Make a new room."
          : "Cannot connect. Check your invite or create a fresh room.",
      );
    // A short outage or OS backgrounding is not an explicit leave. Recycle
    // half-open sockets, keeping the same player ID and sequence numbers.
    if (paired && ws) {
      const expired = relay.open
        ? now - relay.last > 4200
        : now - lastDial > (host ? 9200 : 5200);
      if (expired && navigator.onLine !== false) redial();
    }
    ping(direct);
    ping(relay);
    if (paired) {
      const path = route(now);
      onPing(
        now - otherSeen > 2400
          ? "Reconnecting…"
          : path.name + " · " + (path.rtt ? Math.round(path.rtt) + " ms" : "…"),
      );
    }
  }, 800);
  connect();
  if (!relayOnly) startDirect();
  return {
    reconnect: redial,
    send(frame) {
      if (paired) transmit(route(), { frame, n: ++serial });
    },
    stop() {
      if (closed) return;
      for (const p of [direct, relay]) transmit(p, { bye: true });
      closed = true;
      removeEventListener("online", restore);
      document.removeEventListener("visibilitychange", restore);
      clearInterval(heartbeat);
      clearTimeout(retry);
      // Allow a reliable leave packet to flush before tearing down either path.
      setTimeout(() => {
        ws?.close();
        peer?.destroy();
      }, 350);
    },
  };
}
