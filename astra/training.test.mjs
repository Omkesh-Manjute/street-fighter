import test from "node:test";
import assert from "node:assert/strict";
import { freshStats, recordHit, validStats, drills } from "./training.mjs";
import { command } from "./controls.mjs";
test("clean hits, defended hits and peak chains count separately", () => {
  const a = freshStats(),
    b = freshStats();
  for (const n of [1, 2, 3, 1]) recordHit(a, b, false, n);
  recordHit(a, b, true, 0);
  assert.deepEqual(a, { hits: 4, best: 3, blocks: 0 });
  assert.deepEqual(b, { hits: 0, best: 0, blocks: 1 });
  assert.ok(validStats([a, b]));
  for (const bad of [
    null,
    [],
    [null, b],
    [{ ...a, best: 8 }, b],
    [a, { ...b, hits: -1 }],
  ])
    assert.ok(!validStats(bad));
});
test("coach shortcuts agree with the controller", () => {
  for (const [move, , , shortcut] of drills) {
    if (move === "elbow") continue;
    const keys = shortcut.toLowerCase().split(" + ");
    assert.equal(command(keys.pop(), new Set(keys), false), move);
  }
});
