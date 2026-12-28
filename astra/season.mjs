export const trials = [
  "First strike · Land the first clean hit",
  "Combo trial · Chain three hits",
  "Beat the clock · Win a round in 30s",
  "Perfect guard · Block three, then hit back",
  "Survival · Start with 50 HP",
  "Rival · Vary your attacks",
  "Final boss · Rage below half HP",
];
export const missions = [
  "Land 8 clean hits",
  "Chain 3 hits",
  "Block 2 strikes",
  "Win a match",
];
export function dailyIndex(date) {
  return (
    Math.floor(Date.parse(date + "T00:00:00Z") / 86400000) % missions.length
  );
}
export function cleared(step, { first, best, fast, counter, win }) {
  return [first, best >= 3, fast, counter, win, win, win][step] === true;
}
export function readCareer() {
  let value = {};
  try {
    value = JSON.parse(localStorage.getItem("astra.career.1")) || {};
  } catch {}
  return {
    wins: 0,
    medals: [],
    stars: [],
    days: 0,
    lastDay: "",
    crowns: 0,
    skin: 0,
    low: false,
    scale: 100,
    reach: 0,
    level: 2,
    flip: false,
    ...value,
  };
}
export function saveCareer(career) {
  try {
    localStorage.setItem("astra.career.1", JSON.stringify(career));
  } catch {}
}
export function advanceCareer(career, id, win, stats, stage, bonus, date) {
  const gained = [];
  if (win) {
    career.wins++;
    if (!career.medals.includes(id)) {
      career.medals.push(id);
      gained.push("Fighter medal");
    }
    if (stage === 6) {
      career.crowns++;
      gained.push("Crown");
    }
    if (bonus && !career.stars.includes(stage)) {
      career.stars.push(stage);
      gained.push("Trial star");
    }
  }
  if (
    career.lastDay !== date &&
    [stats.hits >= 8, stats.best >= 3, stats.blocks >= 2, win][dailyIndex(date)]
  ) {
    career.days++;
    career.lastDay = date;
    gained.push("Daily complete");
  }
  return gained;
}
export function nextSeries(score, seat) {
  const next = score.some((n) => n >= 3) ? [0, 0] : [...score];
  next[seat]++;
  return next;
}
export function getDate() {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export function shareResult({ name, hero, score, best, hits, title, arena }) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const c = canvas.getContext("2d"),
    bg = c.createLinearGradient(0, 0, 1080, 1080);
  bg.addColorStop(0, "#183550");
  bg.addColorStop(0.6, "#0a101f");
  bg.addColorStop(1, "#492451");
  c.fillStyle = bg;
  c.fillRect(0, 0, 1080, 1080);
  c.lineWidth = 3;
  c.strokeStyle = "#ffcf7870";
  c.strokeRect(42, 42, 996, 996);
  for (let i = 0; i < 8; i++) {
    c.beginPath();
    c.arc(895, 190, 107 + i * 38, 0, Math.PI * 2);
    c.strokeStyle = "#ffd7841c";
    c.stroke();
  }
  const write = (str, y, font, color = "#fff5df") => {
    c.font = font;
    c.fillStyle = color;
    c.fillText(str, 98, y, 884);
  };
  write("ASTRA ARENA   /   " + arena, 144, "bold 34px S", "#81e7fb");
  write(title, 355, "184px B", "#ffcd6d");
  write(name, 460, "bold 68px S");
  write(hero + "    •    " + score, 586, "88px B");
  write(
    hits + " HITS     /     " + best + " BEST COMBO",
    710,
    "60px B",
    "#81e7fb",
  );
  write("Can you beat me?", 918, "bold 45px S");
  write("ASTRA ARENA    ✦    VII", 985, "32px B", "#ffcd6d");
  return new Promise((resolve) =>
    canvas.toBlob((blob) =>
      resolve(
        blob
          ? new File([blob], "Astra-Arena.png", { type: "image/png" })
          : null,
      ),
    ),
  );
}
