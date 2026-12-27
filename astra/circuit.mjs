// IDs also travel over the friend-duel protocol. Keep roster order stable.
export const roster = [
  [
    "VEER",
    "#ff9636",
    "SOLAR BREAK",
    2.39,
    "Brawler",
    "slash",
    "Guard his jab, then counter.",
  ],
  [
    "NIRA",
    "#43faff",
    "ION STORM",
    2.29,
    "Acrobat",
    "jump",
    "Evade her flying kick. Strike on landing.",
  ],
  [
    "KAAL",
    "#e353ff",
    "VOID CRUSH",
    2.475,
    "Heavyweight",
    "elbow",
    "Keep your distance from his elbow.",
  ],
  [
    "ZARA",
    "#ff4653",
    "PHOENIX RISE",
    2.35,
    "Kicker",
    "kick",
    "Step back and punish the roundhouse.",
  ],
  [
    "REMY",
    "#ffb764",
    "IRON TEMPEST",
    2.37,
    "Boxer",
    "upper",
    "Block the uppercut. Answer with a low sweep.",
  ],
  [
    "VESPER",
    "#fc527f",
    "NIGHTFALL",
    2.36,
    "Counter fighter",
    "sweep",
    "Jump over the sweep.",
  ],
  [
    "VANGUARD",
    "#79ceff",
    "SHOCKWAVE",
    2.45,
    "Striker",
    "lunge",
    "Bait the lunge, then hit back.",
  ],
  [
    "PALADIN",
    "#ffca72",
    "SUNDER",
    2.51,
    "Sentinel",
    "back",
    "Dodge the spin. Save Astra for the finish.",
  ],
];
export const opponents = (hero) =>
  [4, 0, 3, 1, 2, 6, 5, 7].filter((id) => id !== hero);
export const arenas = [5, 3, 7, 8, 4, 1, 6, 2];
export function fixture(hero, step) {
  const list = opponents(hero);
  if (
    !Number.isInteger(hero) ||
    !roster[hero] ||
    !Number.isInteger(step) ||
    step < 0 ||
    step >= list.length
  )
    return null;
  const final = step === list.length - 1;
  return {
    hero,
    step,
    opponent: list[step],
    stage: final ? 2 : arenas[step],
    final,
    total: list.length,
  };
}
export function resultOf(run, won) {
  return won ? fixture(run.hero, run.step + 1) : run;
}
export function pair(a, b) {
  if (a === b || !roster[a] || !roster[b])
    throw Error("Invalid roster pairing");
  return (
    a * (roster.length - 1) + ((b - a - 1 + roster.length) % roster.length)
  );
}
export function decode(v) {
  const n = roster.length - 1;
  return [Math.floor(v / n), (Math.floor(v / n) + 1 + (v % n)) % roster.length];
}
// Decide at intervals instead of reacting instantly to controller input.
export function plan(f, player, dist, moves, level, roll = Math.random) {
  const rank = level / 6;
  const delay = 0.44 - 0.23 * rank + roll() * 0.19;
  const choose = (dir = 0, move = "", guard = false) => ({
    dir,
    move,
    guard,
    delay,
  });
  const trait = roster[f.id][5];
  const attack = moves[player.action];
  if (
    attack?.[1] &&
    !player.hit &&
    player.age > 0.06 &&
    dist < attack[3] + 0.25 &&
    roll() < 0.1 + 0.44 * rank
  ) {
    if (player.action === "sweep" && rank > 0.5) return choose(0, "jump");
    if (roll() < 0.21 + rank * 0.2) return choose(0, "evade");
    return choose(0, "", true);
  }
  if (dist > 2.28) {
    if (dist < 2.87 && roll() < 0.13 + 0.22 * rank)
      return choose(0, f.id === 1 ? "jump" : "lunge");
    return choose(1);
  }
  if ((f.power === 100 || player.hp <= 25) && roll() < 0.24 + 0.46 * rank)
    return choose(0, "nova");
  if (roll() < 0.36 - 0.23 * rank)
    return choose(roll() < 0.5 ? -1 : 0, "", roll() < 0.32);
  if (dist > 1.7 && moves[trait][3] < dist) return choose(1);
  if (roll() < 0.47 && dist <= moves[trait][3]) return choose(0, trait);
  if (dist > 1.8) return choose(0, roll() < 0.4 ? "back" : "kick");
  const picks =
    dist < 1.53
      ? ["upper", "slash", "elbow", "kick", "sweep"]
      : ["kick", "slash", "back", "jump", "lunge"];
  return choose(0, picks[Math.floor(roll() * picks.length)]);
}
