import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gunzipSync } from "three/addons/libs/fflate.module.js";
import mocap from "./moves.json";
import { Peer } from "peerjs";
const $ = (s) => document.getElementById(s),
  R = new T.WebGLRenderer({ alpha: true, antialias: true }),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(27, 1, 0.1, 90),
  pi = Math.PI,
  s = Math.sin,
  c = Math.cos;
document.body.prepend(R.domElement);
function resize() {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  R.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  R.setSize(innerWidth, innerHeight);
}
onresize = resize;
resize();
function g(p, x = 0, y = 0, z = 0) {
  let o = new T.Group();
  p.add(o);
  o.position.set(x, y, z);
  return o;
}
const mats = {},
  dark = 0x141528,
  steel = 0x39425b,
  gold = 0xf5b34a,
  ivory = 0xffefc8;
function mesh(p, geo, col, x, y, z, r = 0) {
  let mat = (mats[col] ??=
    typeof col === "string"
      ? new T.MeshBasicMaterial({ color: col })
      : new T.MeshStandardMaterial({
          color: col,
          roughness: 0.4,
          metalness: 0.32,
        }));
  let m = new T.Mesh(geo, mat);
  p.add(m);
  m.position.set(x, y, z);
  m.rotation.z = r;
  return m;
}
const ball = new T.SphereGeometry(1, 14, 10),
  cube = new T.BoxGeometry();
function b(p, col, x, y, z, a, h, d, r = 0, geo = ball) {
  let m = mesh(p, geo, col, x, y, z, r);
  m.scale.set(a, h, d);
  return m;
}
function box(...args) {
  if (args.length === 8) args.push(0);
  return b(...args, cube);
}
function cyl(p, col, x, y, z, a, h, d = a, n = 12, r = 0) {
  return mesh(p, new T.CylinderGeometry(a, d, h, n), col, x, y, z, r);
}
function light(col, k, x, y, z) {
  let l = new T.DirectionalLight(col, k);
  l.position.set(x, y, z);
  scene.add(l);
}
scene.add(new T.HemisphereLight(0xffeeff, 0xaaaaff, 1.04));
light(0xffedd8, 1.85, 4, 6, 4);
light(0x99dfff, 4.7, -2, 4, -4);
light(0xffc99b, 1.5, -5, 2, 1);
const stage = g(scene);
cyl(stage, 0x10131f, 0, -0.17, 0, 8, 0.34, 8, 80);
for (let j of [0.55, 0.61, 1.6, 1.68, 3.6, 3.66, 4.6, 5, 6.3, 7.9]) {
  let m = mesh(
    stage,
    new T.RingGeometry(j - 0.026, j, 96),
    j === 3.66 ? gold : 0x956744,
    0,
    0.006,
    0,
  );
  m.rotation.x = -pi / 2;
}
for (let i = 0; i < 32; i++) {
  let q = g(stage);
  q.rotation.y = (i * pi) / 16;
  box(q, 0x956744, 0, 0.006, 4.15, 0.09, 0.01, 0.48).rotation.y = pi / 4;
  box(q, 0x141728, 0, 0.002, 5.85, 0.018, 0.005, 4.25);
  if (i % 2 === 0)
    for (let a of [-1, 1])
      box(q, 0xa4794c, a * 0.14, 0.003, 1.07, 0.028, 0.009, 0.96).rotation.y =
        a * 0.28;
}
for (let x of [-6, -4, -2, 2, 4, 6]) {
  for (let [y, a, h] of [
    [0.3, 0.135, 0.6],
    [0.62, 0.19, 0.09],
    [0.73, 0.12, 0.14],
    [0.84, 0.12, 0.05],
    [0.88, 0.072, 0.046],
    [0.926, 0.028, 0.08],
  ])
    cyl(
      stage,
      y === 0.73 ? "#fff0aa" : y === 0.62 ? gold : dark,
      x,
      y,
      -3.8,
      a,
      h,
    );
}
for (let y of [0.22, 0.55]) box(stage, 0x493438, 0, y, -3.8, 12, 0.04, 0.06);
function batch(o) {
  let parts = {};
  for (let child of [...o.children]) {
    if (!child.isMesh) {
      batch(child);
      continue;
    }
    child.updateMatrix();
    let geo = child.geometry.index
      ? child.geometry.toNonIndexed()
      : child.geometry.clone();
    geo.applyMatrix4(child.matrix);
    let a = (parts[child.material.id] ??= { mat: child.material, list: [] });
    a.list.push(geo);
    o.remove(child);
  }
  for (let a of Object.values(parts))
    o.add(new T.Mesh(mergeGeometries(a.list), a.mat));
}
batch(stage);
async function boot() {
  let stageNo = 0,
    swap = 0;
  const names = ["VEER", "NIRA", "KAAL", "ZARA"],
    colors = ["#ff9636", "#43faff", "#e353ff", "#ff4653"],
    stages = ["MOONFALL TEMPLE", "SUNSET COURT", "NEON DISTRICT"],
    backdrops = ["", ...$("scenery").content.textContent.split("|")];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
    moves = {
      slash: [0.43, 0.207, 14, 1.85],
      kick: [0.69, 0.329, 21, 2.35],
      nova: [0.85, 0.347, 38, 2.85],
      hurt: [0.282],
      down: [1.12],
    };
  const V = T.Vector3,
    Q = T.Quaternion,
    Y = new V(0, 1, 0),
    X = new V(1, 0, 0),
    Z = new V(0, 0, 1);
  const skins = [];
  async function loadFighter(index) {
    const bytes = gunzipSync(
      Uint8Array.from(atob($("data" + index).content.textContent), (c) =>
        c.charCodeAt(0),
      ),
    );
    let obj = (await new GLTFLoader().parseAsync(bytes.buffer, "")).scene;
    obj.updateMatrixWorld();
    let bones = {},
      links = [],
      height = obj.getObjectByName("Head").getWorldPosition(new V()).y;
    obj.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false;
        o.material.side = T.DoubleSide;
        if (o.material.transparent) {
          o.material.depthWrite = false;
          o.material.alphaTest = 0.32;
        }
      }
      if (o.isBone) bones[o.name] = o;
    });
    for (let name of Object.keys(mocap.idle[0])) {
      let b = bones[name];
      if (!b) continue;
      let parent = b.parent.isBone ? b.parent.name : "";
      links.push({
        name,
        b,
        bind: b.getWorldQuaternion(new Q()),
        parent,
        world: new Q(),
        local: new Q(),
        ready: false,
      });
    }
    for (let k in bones)
      if (/Hand(Index|Middle|Pinky|Ring)[123]/.test(k)) bones[k].rotateX(-1.06);
    const size = [2.39, 2.29, 2.475, 2.35][index] / height;
    obj.scale.setScalar(size);
    obj.visible = false;
    scene.add(obj);
    let limb = {};
    for (let k of ["LeftHand", "RightHand"]) {
      let bone = bones[k],
        guard = g(bone, 0, 0.068, 0);
      limb[k] = guard;
      let base = b(guard, 0x161422, 0, 0, 0, 0.062, 0.085, 0.064);
      for (let i of [-0.098, -0.068, -0.052, 0.02])
        cyl(
          guard,
          i === -0.068 ? colors[index] : 0xb89759,
          0,
          i,
          0,
          0.061,
          0.012,
          0.061,
          12,
        );
    }
    skins.push({ obj, bones, links, size, limb });
  }
  function fighter(i) {
    let root = g(scene);
    return { id: i, dir: i ? -1 : 1, root, slot: i, glow: colors[i] };
  }
  let players = [fighter(0), fighter(1)];
  function select(n, v) {
    if (
      !Number.isInteger(n) ||
      n < 0 ||
      n > 2 ||
      !Number.isInteger(v) ||
      v < 0 ||
      v >= 12
    )
      return;
    if (n !== stageNo) {
      stageNo = n;
      document.body.style.backgroundImage = n
        ? "url(data:image/webp;base64," + backdrops[n] + ")"
        : "";
      $("arena").textContent = stages[n] + " ›";
      mats[0x10131f].color.setHex([0x10131f, 0x301818, 0x18102f][n]);
    }
    if (swap === v && players[0].skin) return;
    swap = v;
    let a = Math.floor(v / 3),
      b = (a + 1 + (v % 3)) % 4;
    for (let s of skins) s.obj.visible = false;
    players.forEach((f, i) => {
      f.id = i ? b : a;
      f.skin = skins[f.id];
      f.skin.obj.visible = true;
      f.root.add(f.skin.obj);
      f.glow = colors[f.id];
      f.trail.material.color.set(f.glow);
      f.initialized = false;
      $(i ? "rightName" : "leftName").textContent = names[f.id];
      $(i ? "p2" : "swap").textContent = names[f.id] + "  ›";
    });
  }
  $("arena").onclick = () => select((stageNo + 1) % 3, swap);
  function cycle(i) {
    let [a, b] = players.map((f) => f.id);
    if (i) {
      b = (b + 1) % 4;
      if (a === b) b = (b + 1) % 4;
    } else {
      a = (a + 1) % 4;
      if (a === b) a = (a + 1) % 4;
    }
    select(stageNo, a * 3 + ((b - a + 3) % 4));
  }
  $("swap").onclick = () => cycle(0);
  $("p2").onclick = () => cycle(1);
  const tmp = new Q(),
    raw = new Q(),
    base = new Q(),
    W = new V();
  function sample(clip, name, u, q) {
    let t = clamp(u) * (clip.length - 1),
      i = Math.floor(t);
    return q
      .fromArray(clip[i][name])
      .slerp(
        tmp.fromArray(clip[Math.min(i + 1, clip.length - 1)][name]),
        t - i,
      );
  }
  function pose(f, time, action, u, walk, guard, dt) {
    let { obj, bones, links, size } = f.skin;
    let clip =
      action === "kick"
        ? mocap.kick
        : action === "slash"
          ? f.alt
            ? mocap.jab
            : mocap.cross
          : action === "nova"
            ? mocap.heavy
            : null;
    let hit = action === "hurt" ? s(u * pi) : 0,
      ko = action === "down" ? smooth(u) : 0,
      phase = time * 11,
      step = s(phase) * walk;
    let blend = clip ? smooth(u / 0.23) * smooth((1 - u) / 0.25) : 0;
    let lean = clip ? s(u * pi) : 0;
    f.root.rotation.y = f.dir * (pi / 2 - (state === "menu" ? 0.37 : 0.14));
    obj.rotation.set(-hit * 0.41 - ko * 1.51, 0, 0);
    obj.position.set(
      0,
      0,
      -ko * 0.33 + lean * (action === "kick" ? 0.28 : 0.39) - hit * 0.16,
    );
    for (let l of links) {
      let { name, b, bind, parent, world, local } = l;
      sample(mocap.idle, name, 0.5 + 0.48 * s(time * 2.1 + f.id), base);
      if (clip) base.slerp(sample(clip, name, u, raw), blend);
      if (name.endsWith("Foot") || name.endsWith("ToeBase")) {
        const planted = new Q().setFromAxisAngle(
          Y,
          name.startsWith("Left") ? 0.22 : -0.3,
        );
        base.slerp(planted, (1 - blend) * 0.94);
      }
      world.copy(base).multiply(bind);
      let par = links.find((k) => k.name === parent);
      local.copy(world);
      if (par) local.premultiply(tmp.copy(par.world).invert());
      if (/UpLeg$/.test(name))
        local.multiply(
          tmp.setFromAxisAngle(
            X,
            (name.startsWith("Left") ? 1 : -1) * step * 0.34,
          ),
        );
      if (/^(Left|Right)Leg$/.test(name))
        local.multiply(tmp.setFromAxisAngle(X, -Math.abs(step) * 0.24));
      if (ko && name.endsWith("UpLeg"))
        local.slerp(
          bind.clone().premultiply(links[0].bind.clone().invert()),
          ko * 0.8,
        );
      if (name === "Spine2")
        local.multiply(
          tmp.setFromAxisAngle(
            X,
            guard * 0.32 - hit * 0.4 + 0.03 * s(time * 3),
          ),
        );
      if (name.endsWith("ForeArm"))
        local.multiply(tmp.setFromAxisAngle(X, -guard * 0.54));
      if (!f.initialized) b.quaternion.copy(local);
      else b.quaternion.slerp(local, 1 - Math.exp(-dt * (clip ? 58 : 28)));
    }
    f.initialized = true;
    f.root.updateMatrixWorld(true);
    let low = Math.min(
      ...[
        "RightFoot",
        "LeftFoot",
        "LeftToeBase",
        "RightToeBase",
        "Hips",
        "Head",
      ].map((k) => bones[k]?.getWorldPosition(W).y ?? 5),
    );
    obj.position.y =
      0.075 -
      low +
      (action === "kick" ? 0.54 * blend * s(pi * u) : 0) +
      ko * 0.16;
  }
  let state = "menu",
    clock = 0,
    round = 0,
    seconds,
    freeze = 0,
    shake = 0,
    mode = 0,
    keys = new Set(),
    audio,
    buffer = "",
    ttl = 0,
    wait = 0,
    ai = 0,
    intent = 0;
  function sound(hz, d) {
    if (!audio) return;
    let o = audio.createOscillator(),
      v = audio.createGain(),
      t = audio.currentTime;
    o.type = "triangle";
    o.frequency.value = hz;
    o.frequency.exponentialRampToValueAtTime(36, t + d);
    v.gain.value = 0.36;
    v.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(v).connect(audio.destination);
    o.start();
    o.stop(t + d);
  }
  const signature = ["SOLAR BREAK", "ION STORM", "VOID CRUSH", "PHOENIX RISE"];
  let pulse = 0,
    cut = 0;
  let flare = new T.PointLight(0xffbb44, 0, 4);
  scene.add(flare);
  const wave = mesh(
    scene,
    new T.RingGeometry(0.965, 1, 64),
    "#fffefc",
    0,
    0,
    0,
  );
  wave.material = wave.material.clone();
  wave.material.transparent = true;
  wave.material.blending = T.AdditiveBlending;
  wave.visible = false;
  const motes = new T.BufferGeometry(),
    pts = [];
  for (let i = 0; i < 280; i++)
    pts.push(
      Math.random() * 16 - 8,
      Math.random() * 7 - 2,
      Math.random() * 4 - 4,
    );
  motes.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  let dust = new T.Points(
    motes,
    new T.PointsMaterial({
      size: 0.017,
      color: 0xffcc7a,
      transparent: true,
      opacity: 0.8,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(dust);
  function impact(f, e) {
    let final = e.hp === 0,
      superhit = final || f.action === "nova";
    let x = e.x + e.dir * 0.22,
      y = f.action === "kick" ? 1.66 : 1.96;
    pulse = superhit ? 1 : 0.55;
    flare.color.set(e.block ? "#e4eeff" : f.glow);
    flare.position.set(x, y, 0.61);
    wave.position.set(x, y, 0.42);
    wave.material.color.copy(flare.color);
    burst(x, y, e.block ? "#ffffff" : f.glow, superhit ? 58 : e.block ? 7 : 20);
    sound(superhit ? 122 : e.block ? 600 : 188, superhit ? 0.57 : 0.22);
    if (superhit) {
      cut = final ? 1 : 0.49;
      sound(78, 0.48);
      $("special").textContent = signature[f.id];
      $("special").style.color = f.glow;
    }
  }
  function effects(dt) {
    pulse = Math.max(0, pulse - dt * 2.8);
    cut = Math.max(0, cut - dt * 0.78);
    flare.intensity = pulse ** 2 * 12;
    wave.visible = pulse > 0.02;
    wave.scale.setScalar((cut ? 1.9 : 0.68) * (1 - pulse));
    wave.material.opacity = pulse * 0.86;
    dust.position.y = 0.32 * s(clock * 0.78);
    dust.position.x = 0.66 * s(clock * 0.47);
    $("special").style.opacity = clamp(cut * 5);
    $("cinema").style.opacity = clamp(cut * 3);
  }

  let sparks = [];
  function burst(x, y, col, n) {
    for (let i = 0; i < n; i++) {
      let m = box(
        scene,
        i % 2 ? col : "#fff8cb",
        x,
        y,
        0.42,
        0.105,
        0.025,
        0.025,
        Math.random() * 6,
      );
      sparks.push([
        m,
        Math.random() * 9 - 4.5,
        Math.random() * 8 - 2,
        0.15 + Math.random() * 0.26,
      ]);
    }
  }
  for (let f of players) {
    let sh = mesh(scene, new T.CircleGeometry(1, 32), "#090615", 0, 0.018, 0);
    sh.material = sh.material.clone();
    sh.material.transparent = true;
    sh.material.opacity = 0.5;
    sh.rotation.x = -pi / 2;
    sh.scale.set(0.97, 0.45, 1);
    f.shadow = sh;
    let trail = mesh(
      scene,
      new T.RingGeometry(1.44, 1.54, 40, 1, -0.54, 1.73),
      f.glow,
      0,
      0,
      0.64,
    );
    trail.material = trail.material.clone();
    trail.material.side = T.DoubleSide;
    trail.material.transparent = true;
    f.trail = trail;
  }
  let peer,
    conn,
    side = "",
    remote = new Set(),
    pending = "",
    sendAt = 0,
    deadline,
    seen = 0,
    draws = [],
    sequence = 0,
    remoteSeq = 0,
    previous = 0;
  const attrs = "x hp power action age walk guard wins alt".split(" ");
  function say(v) {
    $("status").textContent = v;
  }
  function send(data) {
    if (conn?.open) conn.send(data);
  }
  function leave(reason = "") {
    keys.clear();
    let old = peer;
    peer = conn = null;
    clearTimeout(deadline);
    side = "";
    remote.clear();
    pending = "";
    sequence = remoteSeq = 0;
    draws = [];
    old?.destroy();
    $("pause").hidden = false;
    $("role").hidden = true;
    $("code").textContent = "";
    reset(true);
    if (reason) {
      $("lobby").showModal();
      say(reason);
    }
  }
  function input() {
    send({
      keys: [...keys].filter((k) => ["a", "d", "l"].includes(k)),
      sequence,
      buffer,
    });
  }
  function snap() {
    send({
      stageNo,
      swap,
      p: players.map((f) => attrs.map((k) => f[k])),
      seconds,
      round,
      state,
      msg: $("msg").textContent,
      clock,
      shake,
    });
  }
  function data(d) {
    if (!d || typeof d !== "object") return;
    seen = performance.now();
    if (side === "host") {
      if (!Array.isArray(d.keys)) return;
      remote = new Set(d.keys.slice(0, 3));
      if (
        d.sequence > remoteSeq &&
        ["slash", "kick", "nova"].includes(d.buffer)
      ) {
        pending = d.buffer;
        remoteSeq = d.sequence;
        previous = clock;
      }
    } else if (d.p?.length === 2) {
      if (
        !["fight", "end"].includes(d.state) ||
        !d.p.every(
          (v) =>
            Array.isArray(v) &&
            v.length === 9 &&
            typeof v[3] === "string" &&
            (!v[3] || Object.hasOwn(moves, v[3])) &&
            [0, 1, 2, 4, 5, 6, 7].every((i) => Number.isFinite(v[i])) &&
            v[7] >= 0 &&
            v[7] <= 2 &&
            Number.isInteger(v[7]),
        )
      )
        return;
      select(d.stageNo, d.swap);
      $("role").textContent = "YOU · " + names[players[1].id];
      for (let i = 0; i < 2; i++) {
        let f = players[i],
          v = d.p[i];
        if (
          !Array.isArray(v) ||
          v.length !== 9 ||
          (v[3] && !Object.hasOwn(moves, v[3]))
        )
          return;
        if (f.hp > v[1]) {
          impact(
            { ...players[1 - i], action: d.p[1 - i][3] },
            { ...f, hp: v[1] },
          );
        }
        if (f.action !== v[3] && ["kick", "slash", "nova"].includes(v[3]))
          sound(150, 0.12);
        attrs.forEach((k, j) => {
          if (k === "x") f.target = v[j];
          else f[k] = v[j];
        });
      }
      clock = d.clock;
      seconds = d.seconds;
      round = d.round;
      state = d.state;
      shake = d.shake;
      $("msg").hidden = state !== "end";
      $("msg").textContent =
        { VICTORY: "DEFEAT", DEFEAT: "VICTORY" }[d.msg] || d.msg;
    }
  }
  function openRoom(host) {
    let code = host
      ? Array.from(
          crypto.getRandomValues(new Uint8Array(8)),
          (n) => "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"[n % 32],
        ).join("")
      : $("room").value.trim().toUpperCase();
    if (!/^[A-Z2-9]{8}$/.test(code))
      return say("Enter the eight-character code.");
    leave();
    audio ??= new AudioContext();
    audio.resume();
    say("Connecting…");
    let prefix = "astra-duel-v3-",
      server = new Peer(host ? prefix + code : undefined, {
        secure: true,
        config: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] },
      });
    peer = server;
    function fail(msg) {
      if (server === peer) leave(msg);
    }
    deadline = setTimeout(
      () => fail("Could not connect. Check internet or try another network."),
      22000,
    );
    function bind(ch) {
      if (conn || server !== peer) {
        ch.close();
        return;
      }
      conn = ch;
      ch.on("data", (d) => {
        if (ch === conn && side) data(d);
      });
      ch.on("open", () => {
        if (server !== peer) return;
        clearTimeout(deadline);
        side = host ? "host" : "guest";
        seen = performance.now();
        $("lobby").close();
        $("pause").hidden = true;
        $("role").hidden = false;
        $("role").textContent = "YOU · " + names[players[host ? 0 : 1].id];
        start();
        players.forEach((f) => (f.target = f.x));
        if (host) snap();
        else input();
      });
      ch.on("close", () => fail("Friend left the room. Create a new match."));
      ch.on("error", () => fail("Match disconnected. Please reconnect."));
    }
    server.on("disconnected", () => {
      if (!side) fail("Room unavailable. Try creating another room.");
    });
    server.on("error", (e) =>
      fail(
        e.type === "peer-unavailable"
          ? "Room not found. Check the code."
          : "Connection failed. Retry on a different network.",
      ),
    );
    server.on("connection", (ch) => {
      if (host && !conn && server === peer) bind(ch);
      else ch.close();
    });
    server.on("open", () => {
      if (server !== peer) return;
      if (host) {
        clearTimeout(deadline);
        $("code").textContent = code;
        say("Waiting for your friend. Keep this tab open.");
      } else
        bind(
          server.connect(prefix + code, {
            reliable: true,
            serialization: "json",
          }),
        );
    });
  }
  $("friend").onclick = () => {
    say("Share the code privately. Both players need this game and internet.");
    $("lobby").showModal();
  };
  $("host").onclick = () => openRoom(true);
  $("join").onclick = () => openRoom(false);
  $("close").onclick = () => {
    leave();
    $("lobby").close();
  };
  $("lobby").oncancel = () => leave();
  function network(now) {
    if (!side) return;
    if (now - seen > 15000) return leave("Connection lost. Reopen the match.");
    if (now - sendAt > (side === "host" ? 30 : 90)) {
      sendAt = now;
      if (side === "host") snap();
      else input();
    }
  }

  function reset(menu = false) {
    cut = pulse = 0;
    pending = "";
    $("pause").textContent = "Ⅱ";
    for (let f of players)
      Object.assign(f, {
        lastStrike: -12,
        alt: false,
        x: -f.dir * (menu ? 1.38 : 1.54),
        hp: 100,
        power: 0,
        action: "",
        age: 0,
        walk: 0,
        guard: 0,
        block: false,
        hit: false,
      });
    seconds = 60;
    freeze = shake = ai = ttl = 0;
    buffer = "";
    wait = 0;
    keys.clear();
    state = menu ? "menu" : "fight";
    document.body.className = state;
    $("msg").hidden = true;
    hud();
  }
  function start() {
    if (state !== "menu") return;
    audio ??= new AudioContext();
    audio.resume();
    round = 1;
    players.forEach((f) => (f.wins = 0));
    reset();
    sound(480, 0.4);
  }
  function attack(f, a) {
    if (
      f.action ||
      f.block ||
      (a === "nova" && f.power < 100 && players[1 - f.slot].hp > 25)
    )
      return;
    if (a === "nova") f.power = 0;
    f.alt = a === "slash" && clock - (f.lastStrike ?? -10) < 0.89 && !f.alt;
    f.lastStrike = clock;
    f.action = a;
    f.age = 0;
    f.hit = false;
    sound(a === "nova" ? 290 : 130, 0.13);
  }
  function step(dt) {
    seconds = Math.max(0, seconds - dt);
    let [p, q] = players,
      dist = q.x - p.x;
    ai -= dt;
    if (ai <= 0) {
      ai = 0.18 + Math.random() * 0.3;
      intent = Math.random();
    }
    for (let f of players) {
      let enemy = f === q ? p : q,
        bot = f === q && !side,
        controls = f === q ? remote : keys,
        d = bot
          ? dist > 1.52
            ? 1
            : intent < 0.15
              ? -1
              : 0
          : (Number(controls.has("d")) - Number(controls.has("a"))) * f.dir;
      if (f.action && (f.age += dt) >= moves[f.action][0]) f.action = "";
      f.block =
        !f.action && (bot ? dist < 2.6 && intent > 0.74 : controls.has("l"));
      if (bot && dist < 1.85 && intent > 0.28 && intent < 0.74)
        attack(
          f,
          f.power === 100
            ? "nova"
            : dist < 1.8 && intent < 0.45
              ? "kick"
              : "slash",
        );
      if (
        f === q &&
        side &&
        pending &&
        clock - previous < 0.2 &&
        !q.action &&
        !q.block
      ) {
        attack(q, pending);
        pending = "";
      }
      if (f === p && ttl > 0 && !p.action && !f.block) {
        attack(f, buffer);
        ttl = 0;
      }
      if (f.action || f.block) d = 0;
      f.guard += clamp(+f.block - f.guard, -dt * 10, dt * 10);
      f.walk += clamp(Math.abs(d) - f.walk, -dt * 10, dt * 10);
      f.x = clamp(
        f.x + dt * d * f.dir * (bot ? 1.63 : f.id === 1 ? 3.18 : 2.8),
        -3.48,
        3.48,
      );
      if (f.action === "nova" && f.age < 0.29 && dist > 1.35)
        f.x += f.dir * dt * 3;
    }
    ttl -= dt;
    let gap = 1.09 - (q.x - p.x);
    if (gap > 0) {
      p.x = Math.max(-3.48, p.x - gap / 2);
      q.x = Math.min(3.48, p.x + 1.09);
      p.x = q.x - 1.09;
    }
    for (let f of players) {
      let e = f === p ? q : p,
        m = moves[f.action];
      if (!m || f.hit || !(f.age >= m[1])) continue;
      f.hit = true;
      if (q.x - p.x > m[3]) continue;
      let dmg = e.block
        ? 2
        : m[2] +
          (f.action === "slash" && f.id === 2
            ? 2
            : f.action === "kick" && f.id === 3
              ? 3
              : 0);
      e.hp = Math.max(0, e.hp - dmg);
      e.power = Math.min(100, e.power + dmg);
      f.power = Math.min(100, f.power + (f.id === 0 ? 21 : 16));
      if (!e.block) {
        e.action = "hurt";
        e.age = 0;
      }
      impact(f, e);
      e.x = clamp(e.x + f.dir * (e.block ? 0.12 : 0.38), -3.48, 3.48);
      freeze = !e.hp ? 0.145 : e.block ? 0.025 : 0.058;
      shake = !e.hp ? 0.25 : e.block ? 0.027 : 0.11;
    }
    if (seconds <= 0 || !p.hp || !q.hp) {
      let winner = p.hp === q.hp ? null : p.hp > q.hp ? p : q;
      if (winner) winner.wins++;
      players.forEach((f) => {
        if (!f.hp) {
          f.action = "down";
          f.age = 0;
        }
        f.guard = f.walk = 0;
      });
      state = "end";
      wait = 2.8;
      $("msg").hidden = false;
      $("msg").textContent = !winner
        ? "DRAW"
        : winner.wins === 2
          ? winner === p
            ? "VICTORY"
            : "DEFEAT"
          : names[winner.id] + " WINS";
    }
  }
  function hud() {
    for (let f of players) {
      let i = f.slot ?? f.id;
      $("h" + i).style.width = f.hp + "%";
      $("e" + i).style.width = f.power + "%";
      $("w" + i).textContent = "◆".repeat(f.wins || 0);
    }
    $("time").textContent = Math.ceil(seconds);
    $("round").textContent = "ROUND " + round;
    $("nova").classList.toggle(
      "ready",
      players[side === "guest" ? 1 : 0].power === 100 ||
        players[side === "guest" ? 0 : 1].hp <= 25,
    );
  }
  function press(k) {
    if ($("lobby").open) return;
    if (side && k === "p") return;
    if (k === "escape") {
      leave();
      return;
    }
    if (
      k === "enter" &&
      state === "menu" &&
      document.activeElement?.tagName !== "BUTTON"
    ) {
      start();
      return;
    }
    if (k === "p" && (state === "fight" || state === "pause")) {
      state = state === "fight" ? "pause" : "fight";
      $("msg").hidden = state === "fight";
      $("msg").textContent = "PAUSED";
      keys.clear();
      $("pause").textContent = state === "pause" ? "▶" : "Ⅱ";
      return;
    }
    if (state !== "fight") return;
    keys.add(k);
    if ("jki".includes(k)) {
      buffer = { j: "slash", k: "kick", i: "nova" }[k];
      ttl = 0.21;
      sequence++;
    }
    if (side === "guest") input();
  }
  onkeydown = (e) => {
    if (!e.repeat) press(e.key.toLowerCase());
  };
  onkeyup = (e) => {
    keys.delete(e.key.toLowerCase());
    if (side === "guest") input();
  };
  onblur = () => {
    keys.clear();
    if (side === "guest") input();
    if (state === "fight") press("p");
  };
  for (let btn of document.querySelectorAll("[data-k]")) {
    btn.onpointerdown = (e) => {
      btn.setPointerCapture(e.pointerId);
      press(btn.dataset.k);
    };
    btn.onlostpointercapture = () => {
      keys.delete(btn.dataset.k);
      if (side === "guest") input();
    };
  }
  $("play").onclick = start;
  $("pause").onclick = () => press("p");
  $("back").onclick = () => leave();
  for (let i = 0; i < 4; i++) {
    await loadFighter(i);
    $("progress").textContent = names[i] + "  /  " + (i + 1) + " OF 4";
  }
  select(0, 0);
  $("loader").remove();
  let last = performance.now(),
    acc = 0,
    viewX = 0,
    viewZ = Math.max(4.85, 6.32 / cam.aspect) / 0.48;
  reset(true);
  function frame(now) {
    let dt = clamp((now - last) / 1000, 0, 0.08);
    last = now;
    network(now);
    if (state !== "pause") {
      if (side === "guest") {
        clock += dt;
        for (let f of players) {
          f.x += (f.target - f.x) * (1 - Math.exp(-dt * 30));
          if (f.action) f.age += dt * (state === "end" ? 0.45 : 1);
        }
      } else {
        acc += dt;
        while (acc >= 1 / 120) {
          acc -= 1 / 120;
          if (freeze > 0) {
            freeze -= 1 / 120;
            continue;
          }
          clock += 1 / 120;
          if (state === "fight") step(1 / 120);
          else if (state === "end") {
            players.forEach((f) => (f.age += (wait > 2.22 ? 0.24 : 1) / 120));
            if ((wait -= 1 / 120) <= 0) {
              if (players.some((f) => f.wins === 2)) {
                $("play").textContent = "REMATCH  ›";
                leave();
              } else {
                round++;
                reset();
              }
            }
          }
        }
      }
      effects(dt);
      shake *= Math.exp(-dt * 18);
      for (let f of players) {
        let u = f.action ? clamp(f.age / moves[f.action][0]) : 0;
        f.root.position.x = f.shadow.position.x = f.x;
        pose(f, clock, f.action, u, f.walk, f.guard, dt);
        let t = f.trail;
        t.visible = ["nova", "kick"].includes(f.action) && u > 0.24 && u < 0.65;
        t.position.set(f.x, 1.27, 0.65);
        t.scale.set(f.dir * (f.action === "nova" ? 1.7 : 1.23), 1, 1);
        t.rotation.z = f.dir * (0.88 - u * 2.3) * (f.alt ? -1 : 1);
        t.material.opacity = 0.78 * s(((u - 0.24) / 0.41) * pi);
      }
      sparks = sparks.filter((a) => {
        let [m, v, w] = a;
        m.position.x += v * dt;
        m.position.y += w * dt;
        a[2] -= 14 * dt;
        m.scale.multiplyScalar(Math.exp(-dt * 3));
        if ((a[3] -= dt) > 0) return true;
        scene.remove(m);
        return false;
      });
      hud();
    }
    let menu = state === "menu",
      mid = (players[0].x + players[1].x) * 0.5,
      span = players[1].x - players[0].x;
    let h = Math.max(menu ? 4.47 : 4.62, (span + 3.2) / cam.aspect),
      z = h / 0.48;
    z *= 1 - 0.19 * cut;
    viewX += (mid - viewX) * (1 - Math.exp(-dt * 13));
    viewZ += (z - viewZ) * (1 - Math.exp(-dt * 11));
    z = viewZ;
    mid = viewX;
    cam.position.set(
      mid + cut * 0.79 + (Math.random() - 0.5) * shake,
      1.26 + z * 0.132,
      z,
    );
    cam.lookAt(mid, menu ? 1.21 : 1.17 + 0.21 * cut, 0);
    R.render(scene, cam);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
boot().catch((e) => {
  console.error(e);
  $("progress").textContent =
    "Loading failed. Open the complete file in Chrome.";
});
