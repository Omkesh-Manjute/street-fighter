// Clip, time of contact in seconds, damage, reach, push, height.
export const powers = [
  {
    label: "Dash punch",
    length: 0.78,
    rush: 1.62,
    hits: [["heavy", 0.33, 39, 1.97, 0.72, 1.72]],
  },
  {
    label: "Aerial double kick",
    length: 1.06,
    rush: 1.02,
    hits: [
      ["jump", 0.26, 17, 2.25, 0.08, 1.78],
      ["kick", 0.73, 22, 2.42, 0.55, 1.58],
    ],
  },
  {
    label: "Gravity pull",
    length: 1.02,
    rush: 0,
    hits: [["elbow", 0.5, 41, 1.94, 0.64, 1.76]],
  },
  {
    label: "Flame spin",
    length: 0.94,
    rush: 1.05,
    hits: [["back", 0.56, 38, 2.35, 1.66, 1.55]],
  },
  {
    label: "Triple punch",
    length: 1.03,
    rush: 0.73,
    hits: [
      ["jab", 0.16, 10, 1.84, 0.05, 1.81],
      ["cross", 0.46, 12, 1.99, 0.06, 1.74],
      ["upper", 0.78, 19, 2.1, 0.48, 1.27],
    ],
  },
  {
    label: "Steal 10 HP",
    length: 0.8,
    rush: 0.95,
    hits: [["sweep", 0.39, 32, 2.32, 0.38, 0.54]],
  },
  {
    label: "Ground wave",
    length: 0.96,
    rush: 0,
    hits: [["upper", 0.35, 38, 4.65, 0.9, 0.48]],
  },
  {
    label: "Guard breaker",
    length: 1.1,
    rush: 0.84,
    hits: [["heavy", 0.62, 40, 2.33, 1.1, 1.95]],
  },
];
export const duration = (f, moves) =>
  f.action === "nova" ? powers[f.id].length : moves[f.action]?.[0];
export const airborne = (f) =>
  f.action === "nova" &&
  (f.id === 1 || f.id === 3) &&
  f.age > 0.13 &&
  f.age < 0.85;
export function attackPose(id, age) {
  const { hits, length } = powers[id];
  let i = 0,
    start = 0;
  while (i + 1 < hits.length) {
    const boundary = (hits[i][1] + hits[i + 1][1]) / 2;
    if (age < boundary) break;
    start = boundary;
    i++;
  }
  const [action, t] = hits[i],
    end = hits[i + 1] ? (t + hits[i + 1][1]) / 2 : length;
  const peak = {
    heavy: 0.408,
    jump: 0.476,
    kick: 0.45,
    elbow: 0.447,
    back: 0.604,
    jab: 0.48,
    cross: 0.48,
    upper: 0.405,
    sweep: 0.48,
  }[action];
  const u =
    age < t
      ? (peak * (age - start)) / (t - start)
      : peak + ((1 - peak) * (age - t)) / (end - t);
  return { action, u: Math.max(0, Math.min(1, u)), idx: i };
}
export function advancePower(f, enemy, gap, dt) {
  const spec = powers[f.id],
    wind = spec.hits[0][1];
  if (f.age < wind && gap > 1.35)
    f.x += f.dir * Math.min(gap - 1.35, (dt * spec.rush) / wind);
  if (
    f.id === 2 &&
    f.age < 0.41 &&
    gap < 3.35 &&
    !enemy.block &&
    enemy.action !== "evade" &&
    gap > 1.36
  )
    enemy.x -= f.dir * Math.min(gap - 1.36, dt * 4.25);
}
export function powerContact(f, gap) {
  const hit = powers[f.id].hits[f.part];
  if (!hit) return null;
  const [, t, dmg, range, push, y] = hit;
  // The wave moves out from the cast point. A jump over its leading edge avoids it.
  if (f.age < t + (f.id === 6 ? Math.min(range, gap) / 10 : 0)) return null;
  f.part++;
  f.hit = f.part === powers[f.id].hits.length;
  return {
    dmg,
    range,
    push,
    y,
    low: f.id === 5 || f.id === 6,
    breaks: f.id === 7,
    drain: f.id === 5 ? 10 : 0,
  };
}
