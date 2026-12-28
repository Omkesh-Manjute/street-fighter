// A single music loop and a sprite of one-shot samples, decoded once per page.
export function mixer() {
  let ctx,
    music,
    effects,
    bank,
    mode = "menu";
  const pref = (k, fallback) => {
    try {
      const n = Number(localStorage.getItem("astra." + k) ?? fallback);
      if (n >= 0 && n <= 100) return n;
    } catch {}
    return fallback;
  };
  const levels = { music: pref("music", 28), effects: pref("effects", 80) };
  function mix() {
    if (!ctx) return;
    music.gain.setTargetAtTime(
      (levels.music / 100) *
        (mode === "pause" ? 0.22 : mode === "fight" ? 1 : 0.7),
      ctx.currentTime,
      0.09,
    );
    effects.gain.setTargetAtTime(levels.effects / 100, ctx.currentTime, 0.025);
  }
  async function load(id) {
    const bytes = Uint8Array.from(
      atob(document.getElementById(id).content.textContent),
      (v) => v.charCodeAt(0),
    );
    return ctx.decodeAudioData(bytes.buffer);
  }
  function resume() {
    if (!ctx) {
      if (!window.AudioContext) return;
      ctx = new AudioContext({ latencyHint: "interactive" });
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.ratio.value = 5;
      limiter.attack.value = 0.003;
      limiter.connect(ctx.destination);
      music = ctx.createGain();
      effects = ctx.createGain();
      music.gain.value = 0;
      music.connect(limiter);
      effects.connect(limiter);
      mix();
      load("sounds")
        .then((buf) => {
          bank = buf;
          if (mode === "fight") play("round");
        })
        .catch(console.warn);
      load("track")
        .then((buf) => {
          const loop = ctx.createBufferSource();
          loop.buffer = buf;
          loop.loop = true;
          loop.connect(music);
          loop.start();
        })
        .catch(console.warn);
    }
    if (ctx.state !== "running") ctx.resume().catch(() => {});
  }
  for (const event of ["pointerdown", "keydown", "click"])
    addEventListener(event, resume, { capture: true });
  document.addEventListener("visibilitychange", () => {
    if (ctx) document.hidden ? ctx.suspend() : resume();
  });
  // Trim to the actual transients in the recording.
  const clips = {
    slash: [0, 0.59],
    kick: [1.48, 0.61],
    block: [2.98, 0.46],
    air: [4.48, 0.67],
    nova: [7.49, 1.43],
    ko: [8.99, 1.4],
    round: [10.48, 1.04],
    click: [11.66, 0.19],
    step: [13.48, 0.34],
  };
  function play(name, vol = 1, rate = 1, x = 0) {
    if (!bank || !levels.effects || ctx.state !== "running") return;
    const src = ctx.createBufferSource(),
      g = ctx.createGain(),
      pan = ctx.createStereoPanner();
    const [offset, len] = clips[name];
    src.buffer = bank;
    src.playbackRate.value = rate;
    const now = ctx.currentTime,
      end = now + len / rate;
    g.gain.setValueAtTime(vol, now);
    g.gain.setValueAtTime(vol, end - 0.035);
    g.gain.linearRampToValueAtTime(0, end);
    pan.pan.value = Math.max(-0.65, Math.min(0.65, x * 0.18));
    src.connect(g).connect(pan).connect(effects);
    src.start(now, offset, len);
  }
  for (const k of Object.keys(levels)) {
    const slider = document.getElementById(k);
    slider.value = levels[k];
    slider.oninput = () => {
      levels[k] = +slider.value;
      mix();
      try {
        localStorage.setItem("astra." + k, slider.value);
      } catch {}
    };
    if (k === "effects") slider.onchange = () => play("slash", 0.85);
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("button:not([data-k])")) play("click", 0.42);
  });
  return {
    state(next) {
      if (mode !== next) {
        mode = next;
        mix();
      }
    },
    play,
    swing(a, x, id = 0) {
      play(
        a === "nova" ? "nova" : "air",
        a === "slash" ? 0.33 : 0.54,
        {
          slash: 1.82,
          kick: 1.46,
          back: 0.91,
          jump: 1.08,
          nova: [1.52, 1.85, 0.86, 1.36, 1.68, 1.18, 0.95, 0.75][id],
          evade: 1.26,
          sweep: 1.17,
          lunge: 1.5,
          upper: 1.32,
          elbow: 1.69,
        }[a] || 1,
        x,
      );
    },
    hit(a, block, final, x) {
      const heavy = ["nova", "jump", "back", "elbow", "upper"].includes(a);
      play(
        block ? "block" : ["slash", "lunge"].includes(a) ? "slash" : "kick",
        block ? 0.72 : 1.1,
        (heavy ? 0.78 : 0.95) + Math.random() * 0.15,
        x,
      );
      if (!block) play("step", 0.65, 1.15 + Math.random() * 0.5, x);
      if (final || a === "nova") play("ko", 1.24, final ? 0.82 : 1.2, x);
    },
  };
}
