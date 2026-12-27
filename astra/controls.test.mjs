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
import { celebration } from "./victory.mjs";
test("each fighter celebrates differently and ends with both hands raised", () => {
  const seen = new Set();
  for (let id = 0; id < 8; id++) {
    const end = celebration(id, 2.4);
    assert.equal(end.left, 1);
    assert.equal(end.right, 1);
    assert.equal(end.jump, 0);
    assert.equal(end.bow, 0);
    seen.add(JSON.stringify(celebration(id, 1.14)));
  }
  assert.equal(seen.size, 8);
});
