import { command, airCombo } from "./controls.mjs";
import test from "node:test";
import assert from "node:assert/strict";
for (const guest of [false, true])
  test("direction combos for " + (guest ? "guest" : "host"), () => {
    const back = guest ? "d" : "a",
      front = guest ? "a" : "d";
    for (const [key, held, move] of [
      ["w", "", "hop"],
      ["k", "w", "jump"],
      ["k", "s", "sweep"],
      ["k", back, "back"],
      ["l", back, "evade"],
      ["l", "", ""],
      ["k", "", "kick"],
      ["j", front, "lunge"],
      ["j", back, "upper"],
      ["i", "", "nova"],
    ]) {
      assert.equal(command(key, new Set(held), guest), move);
    }
  });
test("allow only an early jump conversion", () => {
  assert(airCombo({ action: "hop", age: 0.2 }, "kick"));
  assert(!airCombo({ action: "hop", age: 0.4 }, "jump"));
  assert(!airCombo({ action: "kick", age: 0.2 }, "jump"));
});
