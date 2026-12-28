import assert from "node:assert/strict";
import test from "node:test";
import {
  powers,
  advancePower,
  powerContact,
  attackPose,
  airborne,
} from "./powers.mjs";
import {
  trials,
  cleared,
  advanceCareer,
  readCareer,
  dailyIndex,
  nextSeries,
} from "./season.mjs";
test("All 8 signatures have independent contacts, damage and clip timing", () => {
  assert.equal(powers.length, 8);
  for (const [id, spec] of powers.entries()) {
    const fighter = { id, age: 0, part: 0 },
      contacts = [];
    while (fighter.age < spec.length) {
      const pose = attackPose(id, fighter.age);
      assert(pose.u >= 0 && pose.u <= 1);
      const hit = powerContact(fighter, 1.4);
      if (hit) contacts.push(hit.dmg);
      fighter.age += 1 / 120;
    }
    assert.deepEqual(
      contacts,
      [[39], [17, 22], [41], [38], [10, 12, 19], [32], [38], [40]][id],
    );
    assert.equal(fighter.hit, true);
  }
});
test("Block, pull, rush, air and wave travel", () => {
  for (const dir of [-1, 1]) {
    const target = { x: dir * 2, block: true },
      f = { id: 2, x: 0, dir, age: 0.2, part: 0 };
    advancePower(f, target, 2, 0.05);
    assert.equal(target.x, dir * 2);
    target.block = false;
    advancePower(f, target, 2, 0.05);
    assert(Math.abs(target.x) < 2);
    f.id = 0;
    advancePower(f, target, 2, 0.05);
    assert(f.x * dir > 0);
    f.id = 6;
    f.age = 0.6;
    assert.equal(powerContact(f, 4), null);
    f.age = 0.8;
    assert(powerContact(f, 4).low);
    assert(airborne({ action: "nova", id: 1, age: 0.4 }));
    assert(powerContact({ part: 0, id: 7, age: 0.7 }, 1).breaks);
    assert.equal(powerContact({ part: 0, id: 5, age: 0.7 }, 1).drain, 10);
  }
});
test("Trials, wins, crown, daily achievement and repeat rewards", () => {
  const c = readCareer(),
    stats = { hits: 9, best: 4, blocks: 2 },
    day = "2026-12-28";
  assert.equal(trials.length, 7);
  for (const i of trials.keys()) {
    assert(!cleared(i, {}));
    const bonus = cleared(i, {
      first: true,
      best: 3,
      fast: true,
      counter: true,
      win: true,
    });
    assert(bonus);
    advanceCareer(c, 3, true, stats, i, bonus, day);
  }
  assert.equal(c.crowns, 1);
  assert.equal(c.stars.length, 7);
  assert.deepEqual(c.medals, [3]);
  assert.equal(c.days, 1);
  assert.notEqual(dailyIndex(day), dailyIndex("2026-12-29"));
  advanceCareer(c, 2, true, stats, 1, true, "2026-12-29");
  assert.equal(c.days, 2);
  assert.equal(c.stars.length, 7);
});
test("First to 3, then a clean rematch", () => {
  const score = [0, 1, 1, 0, 1].reduce(nextSeries, [0, 0]);
  assert.deepEqual(score, [2, 3]);
  assert.deepEqual(nextSeries(score, 0), [1, 0]);
});
