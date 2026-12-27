import test from "node:test";
import assert from "node:assert/strict";
import { roster, fixture, resultOf, plan, pair, decode } from "./circuit.mjs";

test("all distinct fighter pairs survive the wire format", () => {
  const seen = new Set();
  for (const a of roster.keys())
    for (const b of roster.keys()) {
      if (a === b) {
        assert.throws(() => pair(a, b));
        continue;
      }
      const n = pair(a, b);
      assert.deepEqual(decode(n), [a, b]);
      seen.add(n);
    }
  assert.equal(seen.size, 56);
});
test("seven unique opponents and arenas, retry losses, finish at the forge", () => {
  for (const hero of roster.keys()) {
    const fights = [],
      stages = new Set();
    let run = fixture(hero, 0);
    while (run) {
      assert.equal(resultOf(run, false), run);
      assert.equal(run.final, run.step === 6);
      if (run.final) assert.equal(run.stage, 2);
      stages.add(run.stage);
      fights.push(run.opponent);
      run = resultOf(run, true);
    }
    assert.equal(stages.size, 7);
    assert.deepEqual(
      fights.sort(),
      [...roster.keys()].filter((i) => i !== hero),
    );
  }
});
test("reject stale checkpoints", () => {
  for (const i of [null, undefined, "3", -1, 1.5, 8, NaN]) {
    assert.equal(fixture(i, 0), null);
    assert.equal(fixture(0, i), null);
  }
  assert.equal(fixture(7, 7), null);
});
test("boss counters low attacks and uses its finisher when charged", () => {
  const boss = { id: 7, power: 100 };
  const p = { action: "sweep", age: 0.15, hp: 90 };
  const moves = { sweep: [0.4, 0.2, 10, 2] };
  assert.equal(plan(boss, p, 1, moves, 6, () => 0).move, "jump");
  assert.equal(
    plan(boss, { ...p, hit: true }, 1, moves, 6, () => 0).move,
    "nova",
  );
});
