export const drills = [
  ["slash", "Punch", "×", "J"],
  ["kick", "Kick", "○", "K"],
  ["back", "Spin kick", "← + ○", "A + K"],
  ["jump", "Flying kick", "↑ + ○", "W + K"],
  ["sweep", "Sweep", "↓ + ○", "S + K"],
  ["lunge", "Lunge", "→ + ×", "D + J"],
  ["upper", "Body shot", "← + ×", "A + J"],
  ["elbow", "Close elbow", "× then ×", "J then J"],
  ["nova", "Astra", "△", "I"],
];
export const targetModes = ["Still", "Guard", "Spar"];
export function freshStats() {
  return { hits: 0, best: 0, blocks: 0 };
}
export function recordHit(attacker, defender, blocked, combo) {
  if (blocked) defender.blocks++;
  else {
    attacker.hits++;
    attacker.best = Math.max(attacker.best, combo);
  }
}
export function validStats(data) {
  return (
    Array.isArray(data) &&
    data.length === 2 &&
    data.every(
      (s) =>
        ["hits", "best", "blocks"].every(
          (k) => Number.isSafeInteger(s?.[k]) && s[k] >= 0 && s[k] <= 99999,
        ) && s.best <= s.hits,
    )
  );
}
