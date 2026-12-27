import assert from "node:assert/strict";
import test from "node:test";
import { EventEmitter } from "node:events";
import { attach } from "../src/app/api/duel/room.mjs";
class Seat extends EventEmitter {
  readyState = 1;
  bufferedAmount = 0;
  events = [];
  send(payload) {
    this.events.push(JSON.parse(payload));
  }
  close(code) {
    this.code = code;
    this.readyState = 3;
    this.emit("close");
  }
  post(data) {
    this.emit("message", Buffer.from(JSON.stringify(data)), false);
  }
  constructor(seat, seatKey) {
    super();
    attach(this);
    this.post({ code: "ABCD2345", seat, seatKey });
  }
}
test("reclaim a half-open connection without losing a seat or disclosing its key", () => {
  const key = crypto.randomUUID(),
    host = new Seat(0, key),
    guest = new Seat(1, crypto.randomUUID());
  assert.equal(guest.events.at(-1).event, "pair");
  for (const unknown of [undefined, crypto.randomUUID()]) {
    const stranger = new Seat(0, unknown);
    assert.equal(stranger.code, 4003);
  }
  const replacement = new Seat(0, key);
  assert.equal(host.code, 4006);
  assert.equal(replacement.events.at(-1).event, "pair");
  assert(!guest.events.some((e) => e.event === "away"));
  host.post({ stale: true });
  assert.equal(guest.events.at(-1).event, "pair");
  replacement.post({ frame: "next round" });
  assert.deepEqual(guest.events.at(-1), { packet: { frame: "next round" } });
  assert(!JSON.stringify(guest.events).includes(key));
  guest.post({ frame: "accepted" });
  assert.deepEqual(replacement.events.at(-1), {
    packet: { frame: "accepted" },
  });
  replacement.close();
  guest.close();
  assert.equal(new Seat(1).code, 4004);
});
test("a leave signal has priority over stale game frames", () => {
  const host = new Seat(0, crypto.randomUUID()),
    guest = new Seat(1, crypto.randomUUID());
  host.bufferedAmount = 18000;
  guest.post({ frame: "old" });
  assert.equal(host.events.at(-1).event, "pair");
  guest.post({ bye: true });
  assert.deepEqual(host.events.at(-1), { packet: { bye: true } });
  host.close();
  guest.close();
});
