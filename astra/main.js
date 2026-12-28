import {
  powers,
  duration,
  airborne as powerAirborne,
  attackPose,
  advancePower,
  powerContact,
} from "./powers.mjs";
import {
  trials,
  missions,
  dailyIndex,
  cleared,
  readCareer,
  saveCareer,
  advanceCareer,
  nextSeries,
  getDate,
  shareResult,
} from "./season.mjs";
import {
  drills,
  targetModes,
  freshStats,
  recordHit,
  validStats,
} from "./training.mjs";
import { celebration } from "./victory.mjs";
import { command, airCombo } from "./controls.mjs";
import { roster, fixture, resultOf, plan, pair, decode } from "./circuit.mjs";
import { mixer } from "./audio";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gunzipSync } from "three/addons/libs/fflate.module.js";
import mocap from "./moves.json";
import { duel } from "./duel";
const $ = (s) => document.getElementById(s),
  R = new T.WebGLRenderer({ alpha: true, antialias: true }),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(27, 1, 0.1, 90),
  pi = Math.PI,
  s = Math.sin,
  c = Math.cos;
const career = readCareer();
document.body.prepend(R.domElement);
function resize() {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  R.setPixelRatio(
    Math.min(
      devicePixelRatio,
      Math.sqrt(2100000 / (innerWidth * innerHeight)),
      career.low ? 0.85 : 1.55,
    ),
  );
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
  return l;
}
scene.add(new T.HemisphereLight(0xffeeff, 0xaaaaff, 1.04));
light(0xffedd8, 1.85, 4, 6, 4);
const rim = light(0x99dfff, 5.4, -2, 4, -4);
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
  let stageNo = -1,
    swap = 0;
  const combat = JSON.parse(
    new TextDecoder().decode(
      gunzipSync(
        Uint8Array.from(atob($("combat").content.textContent), (c) =>
          c.charCodeAt(0),
        ),
      ),
    ),
  );
  const names = roster.map((r) => r[0]),
    colors = roster.map((r) => r[1]),
    stages = [
      "MOONFALL TEMPLE",
      "AURORA FJORD",
      "ECLIPSE FORGE",
      "BLOSSOM PASS",
      "STORM HARBOR",
      "AMBER FORT",
      "JADE FALLS",
      "SUNSET COURT",
      "NEON DISTRICT",
    ],
    backdrops = ["", ...$("scenery").content.textContent.split("|")];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
    moves = {
      slash: [0.43, 0.207, 14, 1.85],
      kick: [0.565, 0.258, 17, 1.96],
      upper: [0.53, 0.215, 17, 1.59],
      elbow: [0.52, 0.229, 18, 1.52],
      back: [0.84, 0.504, 24, 2.02],
      jump: [0.82, 0.39, 21, 2.44],
      nova: [0.85, 0.347, 38, 2.85],
      lunge: [0.555, 0.24, 16, 1.86],
      sweep: [0.645, 0.306, 19, 2.14],
      hop: [0.66],
      evade: [0.48],
      hurt: [0.282],
      down: [1.12],
    };
  const attacks = [
    "slash",
    "kick",
    "back",
    "jump",
    "elbow",
    "upper",
    "nova",
    "evade",
    "hop",
    "lunge",
    "sweep",
  ];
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
        const mat = o.material;
        if (index >= 4) {
          mat.roughness = index === 7 ? 0.44 : 0.63;
          mat.metalness = index === 7 ? 0.38 : index === 6 ? 0.27 : 0.04;
          if (mat.normalMap) mat.normalScale.setScalar(0.78);
          if (index === 7) {
            mat.color.multiplyScalar(2.28);
            mat.metalness = 0.22;
            mat.roughness = 0.36;
          }
          if (index === 6) mat.color.multiplyScalar(1.14);
          if (/Visor/.test(mat.name)) {
            mat.emissive.setHex(0x007bb5);
            mat.emissiveIntensity = 0.56;
          }
        }
        // Keep silhouettes readable against both dark and sunlit backdrops.
        const edge = new T.Color(colors[index]).multiplyScalar(
          index === 7 ? 0.5 : 0.21,
        );
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.edgeLight = { value: edge };
          shader.fragmentShader =
            "uniform vec3 edgeLight;\n" +
            shader.fragmentShader.replace(
              "#include <opaque_fragment>",
              "outgoingLight += edgeLight * pow(1.0 - clamp(dot(normalize(vViewPosition),normal),0.0,1.0),3.5);\n#include <opaque_fragment>",
            );
        };
        if (mat.map)
          mat.map.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy());
        if (/Skin|Hair|Beard/.test(mat.name)) {
          mat.roughness = 0.72;
          mat.metalness = 0;
        }
        if (
          /Arm guards|Buckle|Silver|Gold|Pauldron|Charms|Amulets/.test(mat.name)
        ) {
          mat.roughness = 0.33;
          mat.metalness = 0.52;
          if (/Arm guards/.test(mat.name))
            mat.color.setHex(index === 0 ? 0xb98140 : 0xc04b30);
        }
        if (/Visor|Neon|Goggle lens|Gold|Charms/.test(mat.name)) {
          mat.emissive.set(colors[index]);
          mat.emissiveIntensity = 0.34;
        }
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
    for (const l of links)
      l.parentLink = links.find((x) => x.name === l.parent);
    for (const link of links) {
      if (!/Arm$|Hand$/.test(link.name)) continue;
      const left = link.name.startsWith("Left");
      const end =
        bones[
          (left ? "Left" : "Right") +
            (link.name.endsWith("ForeArm") ? "Hand" : "ForeArm")
        ];
      const from = link.name.endsWith("Hand") ? end : link.b;
      const to = link.name.endsWith("Hand") ? link.b : end;
      link.axis = to
        .getWorldPosition(new V())
        .sub(from.getWorldPosition(new V()))
        .normalize();
      link.sign = left ? 1 : -1;
    }
    // Each palm has a different rest orientation. Derive flexion axes before posing.
    for (const side of ["LeftHand", "RightHand"]) {
      if (!["Index1", "Pinky1", "Thumb3"].every((k) => bones[side + k]))
        continue;
      const point = (k) => bones[side + k].getWorldPosition(new V());
      const wrist = point(""),
        palm = point("Index1")
          .sub(wrist)
          .cross(point("Pinky1").sub(wrist))
          .normalize();
      if (palm.dot(point("Thumb3").sub(wrist)) < 0) palm.negate();
      for (const digit of ["Index", "Middle", "Ring", "Pinky", "Thumb"]) {
        for (let i = 3; i > 0; i--) {
          const joint = bones[side + digit + i];
          if (!joint) continue;
          const localNormal = palm
            .clone()
            .applyQuaternion(joint.getWorldQuaternion(new Q()).invert());
          const axis = Y.clone().cross(localNormal).normalize();
          const bend = (digit === "Thumb" ? [0, 28, 26, 30] : [0, 78, 94, 62])[
            i
          ];
          joint.rotateOnAxis(axis, (bend * pi) / 180);
        }
      }
    }
    const size = roster[index][3] / height;
    obj.scale.setScalar(size);
    obj.visible = false;
    scene.add(obj);
    skins.push({ obj, bones, links, size });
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
      n >= stages.length ||
      !Number.isInteger(v) ||
      v < 0 ||
      v >= roster.length * (roster.length - 1)
    )
      return;
    if (n !== stageNo) {
      stageNo = n;
      const world = $("world");
      world.hidden = n === 0 || n > 6;
      if (!world.hidden) {
        if (!world.style.backgroundImage)
          world.style.backgroundImage =
            "url(data:image/webp;base64," +
            $("atlas").content.textContent +
            ")";
        world.style.backgroundPosition =
          (n % 2 ? 0.22 : 99.78) +
          "% " +
          [0.26, 50, 99.74][Math.floor((n - 1) / 2)] +
          "%";
      }
      document.body.style.backgroundImage =
        n > 6 ? "url(data:image/webp;base64," + backdrops[n - 6] + ")" : "";
      $("arena").textContent = stages[n] + " ›";
      const tint = [
        0x99dfff, 0x71f6ff, 0xff6e23, 0xffb4dd, 0x62adff, 0xffbb61, 0x67ffd7,
        0xff913f, 0xa389ff,
      ][n];
      mats[0x10131f].color.setHex(
        [
          0x10131f, 0x172c3e, 0x30100e, 0x2f1d2c, 0x101b28, 0x2e201a, 0x0e2524,
          0x301818, 0x18102f,
        ][n],
      );
      rim.color.setHex(tint);
      mats[0x956744].color.setHex(tint).multiplyScalar(0.52);
      flameMaterial.uniforms.tint.value.setHex(
        [1, 4, 6, 8].includes(n) ? tint : 0xff5408,
      );
      dust.material.color.setHex(n === 1 ? 0xf1faff : tint);
      dust.material.size = [1, 3].includes(n) ? 0.031 : 0.018;
      dust.material.opacity = n === 4 ? 0.38 : 0.88;
      document.body.dataset.arena = n;
      if (!world.hidden)
        world.animate(
          [{ filter: "brightness(1.38)" }, { filter: "brightness(1)" }],
          { duration: 440 },
        );
    }
    if (swap === v && players[0].skin) return;
    swap = v;
    let [a, b] = decode(v);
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
      const button = $(i ? "p2" : "swap");
      button.textContent = names[f.id] + "  ›";
      button.dataset.style = powers[f.id].label;
      button.title = roster[f.id][2] + " · " + powers[f.id].label;
      f.rings.forEach((r) => r.material.color.set(f.glow));
      button.style.setProperty("--hero", f.glow);
    });
    styleFighters();
  }
  $("arena").onclick = () => select((stageNo + 1) % stages.length, swap);
  function cycle(i) {
    let [a, b] = players.map((f) => f.id);
    if (i) {
      b = (b + 1) % roster.length;
      if (a === b) b = (b + 1) % roster.length;
    } else {
      a = (a + 1) % roster.length;
      if (a === b) a = (a + 1) % roster.length;
    }
    select(stageNo, pair(a, b));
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
  const captured = {
    kick: "roundhouse",
    back: "spin",
    upper: "uppercut",
    elbow: "elbow",
    hurt: "hurt",
    down: "down",
  };
  function offset(name, u) {
    const values = combat[name + "Offset"];
    if (!values) return 0;
    const t = u * (values.length - 1),
      i = Math.floor(t);
    return values[i] + ((values[i + 1] ?? values[i]) - values[i]) * (t - i);
  }
  function pose(f, time, action, u, walk, guard, dt) {
    let { obj, bones, links, size } = f.skin;
    const win =
      state === "end" && f.wins === 2
        ? celebration(f.id, time - victoryAt)
        : null;
    const superMove = action === "nova";
    const castTime = superMove ? u * powers[f.id].length : 0;
    if (superMove) {
      const frame = attackPose(f.id, castTime);
      action = frame.action;
      u = frame.u;
    }
    let clip =
      action === "jump"
        ? mocap.kick
        : action === "slash" || action === "lunge"
          ? f.alt
            ? mocap.jab
            : mocap.cross
          : action === "heavy"
            ? mocap.heavy
            : action === "jab"
              ? mocap.jab
              : action === "cross"
                ? mocap.cross
                : null;
    const key = captured[action];
    if (key) clip = combat[key];
    const idlePhase = (time * (0.41 + 0.013 * f.id) + 0.137 * f.id) % 1;
    let hit = action === "hurt" ? s(u * pi) : 0,
      ko = action === "down" ? smooth(u) : 0,
      travel = f.x - (f.prevX ?? f.x);
    f.prevX = f.x;
    f.stride =
      ((f.stride ?? 0) +
        (clamp(travel, -0.23, 0.23) * f.dir * walk) / 2.1 +
        1) %
      1;
    const stride = f.stride,
      running = walk * (1 - guard) * (1 - ko);

    let blend = clip ? smooth(u / 0.23) * smooth((1 - u) / 0.25) : 0;
    if (action === "down") blend = smooth(u / 0.1);
    if (action === "hurt") blend = smooth(u / 0.14) * smooth((1 - u) / 0.27);
    const air = action === "hop" ? clamp((u - 0.1) / 0.78) : 0;
    const jumpArc = 4 * air * (1 - air);
    const dodge = action === "evade" ? s(pi * u) : 0,
      sweep = action === "sweep",
      strike = sweep;
    const lift = smooth(u / 0.34) * smooth((1 - u) / 0.36);
    const extension = smooth((u - 0.24) / 0.225) * smooth((0.8 - u) / 0.24);

    let lean = clip || strike ? s(u * pi) : 0;
    f.root.rotation.y = f.dir * (pi / 2 - (state === "menu" ? 0.37 : 0.14));
    if (win) f.root.rotation.y += f.dir * (win.twist - win.turn * 1.3);
    obj.rotation.set(-dodge * 0.24, dodge * 0.42, 0, "YXZ");
    obj.position.set(
      0,
      0,
      (key
        ? offset(key, u) *
          blend *
          (action === "back" ? 0.135 : action === "down" ? 0.46 : 0.8)
        : lean * (action === "jump" ? 0.14 : 0.29)) +
        offset("guard", idlePhase) * 0.34 * (1 - blend) * (1 - running) -
        hit * 0.08,
    );
    for (let l of links) {
      let { name, b, bind, parent, world, local } = l;
      sample(combat.guard, name, idlePhase, base);
      if (running > 0.005) {
        const lower = /Leg|Foot|ToeBase|Hips/.test(name);
        base.slerp(
          sample(mocap.run, name, stride, raw),
          running * (lower ? 0.89 : 0.13),
        );
      }
      if (clip) base.slerp(sample(clip, name, u, raw), blend);
      if (name.endsWith("Foot") || name.endsWith("ToeBase")) {
        const planted = new Q().setFromAxisAngle(
          Y,
          name.startsWith("Left") ? 0.22 : -0.3,
        );
        base.slerp(planted, (1 - blend) * (1 - running * 0.76) * 0.94);
      }
      // Body-local +Z points toward the opponent before the pivot.
      if (action === "hop") {
        const tuck = Math.sin(pi * u);
        if (name.endsWith("UpLeg"))
          base.slerp(
            raw.setFromAxisAngle(X, name.startsWith("Right") ? -0.94 : -0.61),
            tuck,
          );
        if (name.endsWith("Leg") && !name.endsWith("UpLeg"))
          base.slerp(raw.setFromAxisAngle(X, 0.84), tuck);
        if (name.endsWith("Foot"))
          base.slerp(raw.setFromAxisAngle(X, 0.35), tuck);
      }
      if (dodge || sweep) {
        const bend = dodge || lift;
        if (name === "LeftUpLeg" || (dodge && name === "RightUpLeg"))
          base.slerp(raw.setFromAxisAngle(X, -0.83), bend);
        if (name === "LeftLeg" || (dodge && name === "RightLeg"))
          base.slerp(raw.setFromAxisAngle(X, 0.88), bend);
      }
      if (sweep) {
        if (name === "Hips") base.slerp(raw.identity(), lift * 0.83);
        if (name === "RightUpLeg")
          base.slerp(raw.setFromAxisAngle(X, -0.85 - 0.32 * extension), lift);
        if (name === "RightLeg")
          base.slerp(raw.setFromAxisAngle(X, 0.61 - 1.7 * extension), lift);
        if (name === "RightFoot" || name === "RightToeBase")
          base.slerp(raw.setFromAxisAngle(X, 0.14 + extension * 0.18), lift);
      }
      if (win) {
        if (l.axis) {
          const high = l.sign > 0 ? win.left : win.right;
          const arm = name === "LeftArm" || name === "RightArm";
          const goal = W.set(
            l.sign * (arm ? win.spread : 0.13),
            1,
            arm ? 0.12 : 0.34,
          ).normalize();
          base.slerp(raw.setFromUnitVectors(l.axis, goal), high);
        } else if (
          name.startsWith("Spine") ||
          name === "Head" ||
          name === "Neck"
        )
          base.slerp(
            raw.setFromAxisAngle(X, win.bow - (name === "Head" ? 0.18 : 0.04)),
            win.turn,
          );
        else if (name.endsWith("UpLeg"))
          base.slerp(
            raw.setFromAxisAngle(X, -0.88),
            Math.max(win.jump, 0.64 * win.bow),
          );
        else if (name.endsWith("Leg"))
          base.slerp(
            raw.setFromAxisAngle(X, 0.92),
            Math.max(win.jump, 0.64 * win.bow),
          );
        else if (name === "Hips" || name.endsWith("Shoulder"))
          base.slerp(raw.identity(), win.turn * 0.92);
      }
      world.copy(base).multiply(bind);
      let par = l.parentLink;
      local.copy(world);
      if (par) local.premultiply(tmp.copy(par.world).invert());
      if (name === "Spine2")
        local.multiply(
          tmp.setFromAxisAngle(
            X,
            (sweep ? -0.29 : 0) * lift +
              guard * 0.32 +
              dodge * 0.22 +
              (action === "lunge" ? 0.19 * blend : 0) -
              hit * 0.03 +
              0.03 * s(time * 3),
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
      0.075 +
      (win?.jump || 0) +
      0.76 * jumpArc -
      low +
      (superMove && f.id === 1
        ? 0.67 * s(pi * clamp(castTime / 0.99))
        : action === "jump"
          ? 0.54 * blend * s(pi * u)
          : 0) +
      (action === "back"
        ? 0.42 * Math.pow(Math.sin(Math.PI * clamp((u - 0.37) / 0.32)), 2)
        : 0) +
      ko * 0.105 +
      running * 0.043 * (1 + Math.sin(stride * 4 * pi));
  }
  let victoryAt = 0,
    fired = false;
  let state = "menu",
    clock = 0,
    round = 0,
    seconds,
    freeze = 0,
    shake = 0,
    keys = new Set(),
    audio = mixer(),
    buffer = "",
    ttl = 0,
    wait = 0,
    ai = 0;
  // Thin camera-facing flame sheets, with independent noise for each brazier.
  const heatClock = { value: 0 };
  const flameMaterial = new T.ShaderMaterial({
    uniforms: { t: heatClock, tint: { value: new T.Color(0xff5408) } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 q;varying float seed;
 void main(){q=uv;seed=modelMatrix[3].x*11.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 q;varying float seed;uniform float t; uniform vec3 tint;
 float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.54);}
 float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
 void main(){
 float y=q.y,x=q.x-.5;
 float wind=noise(vec2(2.*y-t*2.,seed));
 x+=y*(wind-.5)*.42;
 float k=noise(vec2(10.*x+seed,y*5.-t*4.));
 float d=abs(x)*3.35+y*1.22+.53*(k-.48)+.11*sin(t*8.+seed);
 float a=(1.-smoothstep(.41,1.,d))*smoothstep(0.,.08,y)*(1.-smoothstep(.66,1.,y));
 vec3 hot=mix(tint,vec3(1.,.94,.68),1.-smoothstep(.15,.65,d));
 gl_FragColor=vec4(hot,a)+vec4(tint,.12)*.48*max(0.,1.-length(vec2(x*2.,y*1.3)));
 }`,
  });
  for (let x of [-6, -4, -2, 2, 4, 6]) {
    const flame = new T.Mesh(new T.PlaneGeometry(0.79, 1.13), flameMaterial);
    flame.position.set(x, 1.45, -3.8);
    scene.add(flame);
    cyl(scene, 0x824d24, x, 0.926, -3.8, 0.21, 0.11, 0.115, 12);
  }
  const signature = roster.map((r) => r[2]);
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
  let stats = [freshStats(), freshStats()];
  let practice = false,
    mode = 0,
    drill = 0,
    tipUntil = 0;
  function lesson() {
    const [, label, pad, keys] = drills[drill];
    $("targetMode").textContent = targetModes[mode] + " ›";
    $("lesson").textContent =
      (label === "Astra" ? signature[players[0].id] : label) +
      "   " +
      pad +
      "   /   " +
      keys;
    $("lesson").classList.remove("landed");
    tipUntil = 0;
  }
  function trainingReset() {
    round = 1;
    players.forEach((f) => (f.wins = 0));
    reset();
    lesson();
  }
  $("practice").onclick = () => {
    if (state !== "menu" || side) return;
    practice = true;
    mode = drill = 0;
    start();
    lesson();
  };
  $("targetMode").onclick = () => {
    mode = (mode + 1) % targetModes.length;
    trainingReset();
  };
  $("recenter").onclick = trainingReset;
  $("lesson").onclick = () => {
    if (!tipUntil) drill = (drill + 1) % drills.length;
    lesson();
  };
  function impact(f, e) {
    const striker = players[f.slot],
      defender = players[e.slot];
    defender.combo = 0;
    striker.combo = e.block
      ? 0
      : clock - striker.contact < 1.14
        ? striker.combo + 1
        : 1;
    striker.contact = clock;
    if (side !== "guest")
      recordHit(stats[f.slot], stats[e.slot], e.block, striker.combo);
    if (practice && f.slot === 0) {
      const trained = !e.block && drills[drill][0] === f.action;
      if (trained) drill = (drill + 1) % drills.length;
      const move = drills.find((row) => row[0] === f.action)?.[1] || "Strike";
      $("lesson").textContent =
        (trained ? "✓ " : "") +
        move +
        " · " +
        (e.block
          ? "Blocked"
          : striker.combo + " hit" + (striker.combo === 1 ? "" : "s"));
      $("lesson").classList.toggle("landed", trained);
      tipUntil = clock + 0.86;
    }
    if (striker.combo >= 2) {
      const el = $("combo" + f.slot);
      el.textContent = striker.combo + " HITS";
      el.getAnimations().forEach((a) => a.cancel());
      el.animate(
        [
          { opacity: 0, transform: "scale(1.45)" },
          { opacity: 1, transform: "scale(1)", offset: 0.12 },
          { opacity: 1, offset: 0.7 },
          { opacity: 0 },
        ],
        { duration: 940 },
      );
    }
    let final = e.hp === 0,
      superhit = final || f.action === "nova";
    let x = e.x + e.dir * 0.22,
      y =
        f.action === "upper"
          ? 1.22
          : f.action === "elbow"
            ? 1.88
            : f.action === "sweep"
              ? 0.54
              : f.action === "kick"
                ? 1.55
                : f.action === "back"
                  ? 1.44
                  : f.action === "jump"
                    ? 1.73
                    : 1.96;
    if (f.action === "nova")
      y = powers[f.id].hits[attackPose(f.id, f.age).idx][5];
    pulse = superhit ? 1 : 0.55;
    flare.color.set(e.block ? "#e4eeff" : f.glow);
    flare.position.set(x, y, 0.61);
    wave.position.set(x, y, 0.42);
    wave.material.color.copy(flare.color);
    burst(x, y, e.block ? "#ffffff" : f.glow, superhit ? 58 : e.block ? 7 : 20);
    audio.hit(f.action, e.block, final, x);
    if (superhit) {
      cut = final ? 1 : 0.49;

      $("special").textContent = f.action === "nova" ? signature[f.id] : "K.O.";
      $("special").style.color = f.glow;
    }
  }
  function effects(dt) {
    if (clock > introUntil) $("intro").hidden = true;
    pulse = Math.max(0, pulse - dt * 2.8);
    cut = Math.max(0, cut - dt * 0.78);
    flare.intensity = pulse ** 2 * 12;
    wave.visible = pulse > 0.02;
    wave.scale.setScalar((cut ? 1.9 : 0.68) * (1 - pulse));
    wave.material.opacity = pulse * 0.86;
    const weather = [1, 2, 3, 4].includes(stageNo);
    if (weather) {
      const pos = motes.attributes.position;
      const speed = stageNo === 4 ? -6 : stageNo === 2 ? 1.25 : -0.62;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i) + speed * dt * (0.7 + (i % 8) * 0.08);
        pos.setY(i, y < -2 ? 5 : y > 5 ? -2 : y);
      }
      pos.needsUpdate = true;
    }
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
    f.rings = Array.from({ length: 3 }, (_, n) => {
      const band = new T.Mesh(
        new T.RingGeometry(0.93 + n * 0.014, 1, 48),
        new T.MeshBasicMaterial({
          color: f.glow,
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          blending: T.AdditiveBlending,
        }),
      );
      band.visible = false;
      scene.add(band);
      return band;
    });
  }
  function castEffects(f, enemy) {
    const t = f.age,
      dir = f.dir;
    f.rings.forEach((r, n) => {
      r.visible = false;
      if (f.action !== "nova" || (career.low && n > 0)) return;
      const power = powers[f.id];
      const { idx } = attackPose(f.id, t);
      const [, at, , , , height] = power.hits[idx];
      const phase = t - at - 0.044 * n;
      const wave = f.id === 6,
        gravity = f.id === 2;
      let u = wave
        ? phase / 0.465
        : gravity
          ? (t - 0.045 * n) / 0.49
          : (phase + 0.23) / 0.46;
      if (u < 0 || u >= 1) return;
      const radius = wave
        ? 0.3 + 0.64 * u
        : gravity
          ? 1.14 - 0.94 * u
          : 0.2 + 1.05 * u;
      const dx = wave
        ? 4.65 * u
        : gravity
          ? Math.min(3.35, Math.abs(f.x - enemy.x)) * (1 - u)
          : 0.52 + 0.76 * u;
      r.visible = true;
      r.position.set(
        f.x + dir * dx,
        wave ? 0.34 : gravity ? 0.75 : height,
        0.4,
      );
      r.material.opacity = Math.sin(u * pi) * (0.92 - 0.18 * n);
      r.scale.set(
        radius * (wave ? 0.46 : 1),
        radius * (f.id === 3 ? 0.48 : 1),
        1,
      );
      r.rotation.set(gravity || f.id === 5 ? 1.22 : 0, 0, dir * (u - 0.5));
    });
  }
  let session,
    side = "",
    remote = new Set(),
    pending = "",
    sendAt = 0,
    seen = 0,
    sequence = 0,
    remoteSeq = 0,
    previous = 0;
  const attrs = "x hp power action age walk guard wins alt block".split(" ");
  function say(v) {
    $("status").textContent = v;
  }
  let gameId = 1,
    myVote = false,
    theirVote = false;
  function resetVotes() {
    counted = false;
    myVote = theirVote = false;
    $("result").hidden = true;
    document.body.classList.remove("finished");
  }
  let fair = false,
    boss = false,
    counted = false,
    introUntil = 0;
  let trial = {},
    series = [0, 0],
    card = null,
    matchRewards = "",
    lastSeries = null;
  let run = null,
    saved = null;
  const saveKey = "astra.tournament.v1";
  try {
    const cache = JSON.parse(localStorage.getItem(saveKey));
    if (cache) saved = fixture(cache.hero, cache.step);
  } catch {}
  function persist(value) {
    saved = value;
    try {
      if (value)
        localStorage.setItem(
          saveKey,
          JSON.stringify({ hero: value.hero, step: value.step }),
        );
      else localStorage.removeItem(saveKey);
    } catch {}
  }
  function preview(match) {
    if (!match) return;
    const { hero, step, opponent, stage, final, total } = match;
    $("tourTitle").textContent = final
      ? "GRAND FINAL"
      : "FIGHT " + (step + 1) + " / " + total;
    $("meet").textContent = names[hero] + "  VS  " + names[opponent];
    $("meet").style.color = roster[opponent][1];
    $("tourArena").textContent =
      stages[stage] + "  ·  " + roster[opponent][4].toUpperCase();
    $("tip").textContent = trials[step] + " · " + roster[opponent][6];
    $("path").replaceChildren();
    for (let i = 0; i < total; i++) {
      const node = document.createElement("span");
      node.textContent = i < step ? "✓" : i === total - 1 ? "★" : i + 1;
      node.className = i < step ? "cleared" : i === step ? "current" : "";
      node.title = names[fixture(hero, i).opponent];
      $("path").append(node);
    }
    $("begin").textContent =
      saved && saved.hero === hero && saved.step === step && step > 0
        ? "CONTINUE"
        : "FIGHT";
    $("newRun").hidden =
      !saved || (saved.step === 0 && saved.hero === players[0].id);
    $("newRun").textContent = "Start over as " + names[players[0].id];
    $("newRun").onclick = () => {
      preview(fixture(players[0].id, 0));
      $("newRun").hidden = true;
      $("begin").textContent = "START NEW RUN";
    };
    $("begin").onclick = () => {
      $("ladder").close();
      run = match;
      persist(run);
      select(stage, pair(hero, opponent));
      start();
    };
  }
  $("tournament").onclick = () => {
    preview(saved || fixture(players[0].id, 0));
    $("ladder").showModal();
  };
  $("dismiss").onclick = () => $("ladder").close();
  function restart() {
    gameId++;
    if (run) {
      run = resultOf(run, players[0].wins === 2);
      if (!run) return leave();
      select(run.stage, pair(run.hero, run.opponent));
    } else if (!boss) select((stageNo + 1) % stages.length, swap);
    resetVotes();
    remote.clear();
    players.forEach((f) => {
      f.wins = 0;
      f.initialized = false;
    });
    round = 1;
    reset();

    if (side === "host") snap();
  }
  function showResult() {
    const firstResult = !counted;
    counted = true;
    $("replay").hidden = tape.length < 2;
    if ($("result").hidden)
      audio.play(
        "round",
        1,
        players[side === "guest" ? 1 : 0].wins === 2 ? 1.28 : 0.74,
      );
    $("match").textContent = "MATCH " + gameId + " COMPLETE";
    keys.clear();
    $("result").hidden = false;
    document.body.classList.add("finished");
    $("msg").hidden = true;
    const mine = side === "guest" ? 1 : 0;
    for (const name of ["hits", "best", "blocks"])
      $("stat-" + name).textContent = stats[mine][name];
    $("winner").textContent = players[mine].wins === 2 ? "VICTORY" : "DEFEAT";
    $("score").textContent = players
      .map(
        (f, i) =>
          (i === mine
            ? me || names[f.id]
            : side
              ? rival || names[f.id]
              : run
                ? names[f.id]
                : boss
                  ? "ECLIPSE"
                  : "CPU") +
          "  " +
          f.wins,
      )
      .join("    —    ");
    $("vote").textContent = myVote
      ? "Waiting for your friend…"
      : theirVote
        ? "Your friend wants a rematch"
        : "Play again with the same fighters?";
    $("again").textContent = myVote
      ? "Requested"
      : theirVote
        ? "Accept rematch"
        : "Rematch";
    $("again").disabled = myVote;
    if (run) {
      const won = players[0].wins === 2,
        next = resultOf(run, won);
      persist(next);
      $("match").textContent =
        "TOURNAMENT   •   " + (run.step + 1) + " / " + run.total;
      $("winner").textContent = next
        ? won
          ? "VICTORY"
          : "DEFEAT"
        : "CHAMPION";
      $("vote").textContent = next
        ? (won ? "Next up · " + names[next.opponent] + "   —   " : "") +
          roster[next.opponent][6]
        : "All seven challengers defeated";
      $("again").textContent = next ? (won ? "Next fight" : "Retry") : "Finish";
      $("exit").hidden = !next;
    }
    if (cup) {
      const win = players[mine].wins === 2;
      $("match").textContent = cup.isFinal
        ? "ASTRA CUP · FINAL"
        : "ASTRA CUP · SEMI " + (cup.seat < 2 ? "A" : "B");
      if (cup.isFinal && win) $("winner").textContent = "CHAMPION";
      $("vote").textContent =
        win && !cup.isFinal
          ? "Meet the other winner in the final"
          : "Cup match complete";
      $("again").textContent = win && !cup.isFinal ? "Join final" : "Finish";
      $("exit").hidden = true;
    }
    if (firstResult) {
      const win = players[mine].wins === 2;
      if (!cup && side === "host") series = nextSeries(series, win ? 0 : 1);
      if (side && !cup) {
        lastSeries = {
          names: [
            me || names[players[mine].id],
            rival || names[players[1 - mine].id],
          ],
          score: [series[mine], series[1 - mine]],
        };
        try {
          localStorage.setItem("astra.lastSeries", JSON.stringify(lastSeries));
        } catch {}
      }
      const star =
        run && cleared(run.step, { ...trial, best: stats[0].best, win });
      const gains = advanceCareer(
        career,
        players[mine].id,
        win,
        stats[mine],
        run?.step,
        star,
        getDate(),
      );
      saveCareer(career);
      matchRewards = gains.join(" · ");
      const score =
        side && !cup
          ? "Series " + series[mine] + " – " + series[1 - mine]
          : players[mine].wins + " – " + players[1 - mine].wins;
      card = null;
      $("shareWin").disabled = true;
      const ticket = ++shareTicket;
      shareResult({
        name: me || names[players[mine].id],
        hero: names[players[mine].id],
        score,
        title: $("winner").textContent,
        arena: stages[stageNo],
        ...stats[mine],
      })
        .then((file) => {
          if (ticket === shareTicket) {
            card = file;
            $("shareWin").disabled = false;
          }
        })
        .catch(() => {
          $("shareWin").disabled = false;
        });
      $("shareWin").textContent = "Share";
    }
    if (side && !cup && series.some((n) => n === 3) && !myVote && !theirVote) {
      $("vote").textContent =
        (series[mine] === 3 ? "Series won" : "Series lost") +
        " · Play another series?";
      $("again").textContent = "Rematch";
    }
    const tally =
      side && !cup
        ? (series.some((n) => n === 3) ? "Series final" : "Best of 5") +
          " · " +
          series[mine] +
          " – " +
          series[1 - mine]
        : "";
    $("rewards").textContent = [tally, matchRewards]
      .filter(Boolean)
      .join("  /  ");
  }
  function vote() {
    if (stalled || state !== "result" || myVote) return;
    if (cup) {
      if (cup.isFinal || players[side === "guest" ? 1 : 0].wins !== 2)
        return leave();
      const next = { ...cup, isFinal: true };
      leave();
      cup = next;
      showLobby();
      openRoom(cupHost());
      return;
    }
    if (!side) return restart();
    myVote = true;
    if (side === "host" && theirVote) return restart();
    showResult();
    if (side === "host") snap();
    else input();
  }
  let shareTicket = 0;
  $("shareWin").onclick = async () => {
    const url =
      location.protocol === "file:"
        ? "https://street-fighter-gamma.vercel.app/astra.html"
        : location.origin + location.pathname;
    const text = "Challenge me in Astra Arena! " + url;
    try {
      if (card && navigator.share && navigator.canShare?.({ files: [card] })) {
        try {
          await navigator.share({ text, files: [card] });
          return;
        } catch (err) {
          if (err.name === "AbortError") return;
        }
      }
      if (card) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(card);
        a.download = card.name;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        $("shareWin").textContent = "WhatsApp";
        card = null;
      } else
        window.open(
          "https://wa.me/?text=" + encodeURIComponent(text),
          "_blank",
          "noopener",
        );
    } catch (err) {
      if (err.name !== "AbortError") $("shareWin").textContent = "Retry share";
    }
  };
  $("again").onclick = vote;
  function askExit() {
    if (!side || (cup && state === "result")) return leave();
    keys.clear();
    if (!$("leaveBox").open) $("leaveBox").showModal();
  }
  $("exit").onclick = askExit;
  $("stay").onclick = () => $("leaveBox").close();
  $("confirmLeave").onclick = () => leave();
  $("quit").onclick = askExit;
  $("retry").onclick = () => {
    if (!stalled) return;
    session?.reconnect();
    $("retry").disabled = true;
    setTimeout(() => {
      $("retry").disabled = false;
    }, 2200);
  };
  function send(data) {
    session?.send({ ...data, build: 7, name: me, gameId, vote: myVote });
  }
  function leave(reason = "") {
    cup = null;
    practice = false;
    run = null;
    $("exit").hidden = false;
    $("leaveBox").close();
    $("recover").hidden = true;
    stalled = false;
    keys.clear();
    gameId = 1;
    resetVotes();
    const old = session;
    session = null;
    side = "";
    rival = "";
    $("ping").hidden = true;
    remote.clear();
    pending = "";
    sequence = remoteSeq = 0;

    old?.stop();
    $("pause").hidden = false;
    $("role").hidden = true;
    $("code").textContent = "";
    reset(true);
    if (reason) {
      showLobby();
      say(reason);
    }
  }
  function input() {
    send({
      keys: [...keys].filter((k) => ["a", "d", "l"].includes(k)),
      sequence,
      round,
      buffer,
    });
  }
  function snap() {
    send({
      stageNo,
      swap,
      p: players.map((f) => attrs.map((k) => f[k])),
      stats: state === "result" ? stats : undefined,
      series,
      fair,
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
    if (d.build !== 7)
      return leave(
        "Version mismatch. Both players should refresh the game and use a new invite.",
      );
    seen = performance.now();
    rival = cleanName(d.name);
    if (side === "host") {
      if (!Array.isArray(d.keys) || !Number.isSafeInteger(d.sequence)) return;
      if (d.gameId !== gameId) return;
      if (state === "result") {
        if (!cup && d.vote === true && !theirVote) {
          theirVote = true;
          if (myVote) return restart();
          showResult();
        }
        return;
      }
      if (d.round !== round || state !== "fight") return;
      remote = new Set(d.keys.slice(0, 3));
      if (d.sequence > remoteSeq && attacks.includes(d.buffer)) {
        pending = d.buffer;
        remoteSeq = d.sequence;
        previous = clock;
      }
    } else if (Array.isArray(d.p) && d.p.length === 2) {
      if (
        ![d.seconds, d.clock, d.round, d.shake].every(Number.isFinite) ||
        typeof d.msg !== "string" ||
        d.msg.length > 60
      )
        return;
      if (
        !["fight", "end", "result"].includes(d.state) ||
        !Number.isSafeInteger(d.gameId) ||
        d.gameId < gameId ||
        !d.p.every(
          (v) =>
            Array.isArray(v) &&
            v.length === attrs.length &&
            typeof v[3] === "string" &&
            (!v[3] || Object.hasOwn(moves, v[3])) &&
            [0, 1, 2, 4, 5, 6, 7].every((i) => Number.isFinite(v[i])) &&
            v[7] >= 0 &&
            v[7] <= 2 &&
            Number.isInteger(v[7]),
        )
      )
        return;
      if (d.gameId === gameId && d.round > round) {
        tape = [];
        keys.clear();
        steer(0);
        buffer = "";
        ttl = 0;
        players.forEach((f) => {
          f.combo = 0;
          f.contact = -12;
        });
        audio.play("round");
      }
      if (d.gameId > gameId) {
        gameId = d.gameId;
        resetVotes();
        reset();
        players.forEach((f) => {
          f.initialized = false;
          f.target = f.x;
        });
      }
      fair = d.fair === true;
      select(d.stageNo, d.swap);
      $("role").textContent =
        (fair ? "EQUAL · " : "YOU · ") + names[players[1].id];
      for (let i = 0; i < 2; i++) {
        let f = players[i],
          v = d.p[i];
        if (
          !Array.isArray(v) ||
          v.length !== attrs.length ||
          (v[3] && !Object.hasOwn(moves, v[3]))
        )
          return;
        if (f.hp > v[1] && d.round === round) {
          impact(
            { ...players[1 - i], action: d.p[1 - i][3] },
            { ...f, hp: v[1], block: v[9] === true },
          );
        }
        if (
          (f.action !== v[3] || f.age - v[4] > 0.18) &&
          attacks.includes(v[3])
        )
          audio.swing(v[3], f.x, f.id);
        attrs.forEach((k, j) => {
          if (k === "x") f.target = v[j];
          else f[k] = v[j];
        });
      }
      clock = d.clock;
      seconds = d.seconds;
      round = d.round;
      const show =
        d.state === "result" && (state !== "result" || theirVote !== d.vote);
      if (d.state === "end" && state !== "end") victoryAt = clock;
      state = d.state;
      if (state === "result") {
        theirVote = d.vote === true;
        if (validStats(d.stats)) stats = d.stats;
        if (
          Array.isArray(d.series) &&
          d.series.length === 2 &&
          d.series.every((v) => Number.isInteger(v) && v >= 0 && v <= 3)
        )
          series = d.series;
        if (show) showResult();
      }
      shake = d.shake;
      $("msg").hidden = state !== "end";
      $("msg").textContent =
        { VICTORY: "DEFEAT", DEFEAT: "VICTORY" }[d.msg] || d.msg;
    }
  }
  const cleanName = (name) =>
    typeof name === "string"
      ? name
          .replace(/[^\p{L}\p{M}\p{N} ._-]/gu, "")
          .trim()
          .slice(0, 16)
      : "";
  let me = "",
    rival = "",
    invite = new URLSearchParams(location.hash.slice(1)).get("duel");
  if (!/^[A-Z2-9]{8}$/.test(invite || "")) invite = "";
  try {
    me = cleanName(localStorage.getItem("astra.player"));
  } catch {}
  function setName(v) {
    me = cleanName(v);
    $("profile").textContent = me || "Your name";
    try {
      localStorage.setItem("astra.player", me);
    } catch {}
  }
  setName(me);
  $("profile").onclick = () => {
    $("nickname").value = me;
    $("profileBox").showModal();
    $("nickname").focus();
  };
  $("save").onclick = () => setName($("nickname").value);
  function clearInvite() {
    invite = "";
    if (location.hash.startsWith("#duel="))
      history.replaceState(null, "", location.pathname + location.search);
  }
  const query = new URLSearchParams(location.hash.slice(1));
  let cup =
    invite &&
    /^[123]$/.test(query.get("seat")) &&
    /^[A-Z2-9]{8}$/.test(query.get("final") || "")
      ? {
          seat: Number(query.get("seat")),
          semi: invite,
          final: query.get("final"),
          isFinal: false,
        }
      : null;
  const roomCode = () =>
    Array.from(
      crypto.getRandomValues(new Uint8Array(8)),
      (n) => "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"[n % 32],
    ).join("");
  const cupHost = () => (cup.isFinal ? cup.seat < 2 : cup.seat % 2 === 0);
  function cupLobby() {
    $("routeChoice").hidden =
      $("host").hidden =
      $("ruleLine").hidden =
      $("room").hidden =
        true;
    $("invitation").hidden = false;
    $("invitation").textContent =
      (cup.isFinal ? "Cup final" : "Semi " + (cup.seat < 2 ? "A" : "B")) +
      " · " +
      (cupHost() ? "Left" : "Right") +
      " · Equal stats";
    $("join").textContent = cup.isFinal ? "Join final" : "Join semi";
    say("Both players must join. Winners advance to the final.");
  }
  $("cupStart").onclick = () => {
    const semiB = roomCode();
    cup = { semi: roomCode(), seat: 0, final: roomCode(), isFinal: false };
    cupLobby();
    const links = $("cupLinks");
    links.replaceChildren();
    links.hidden = false;
    for (let seat = 1; seat <= 3; seat++) {
      const url =
        location.origin +
        location.pathname +
        "#duel=" +
        (seat === 1 ? cup.semi : semiB) +
        "&seat=" +
        seat +
        "&final=" +
        cup.final +
        "&relay=1";
      const link = document.createElement("a"),
        copy = document.createElement("button"),
        row = document.createElement("p");
      const label = ["", "A · Right", "B · Left", "B · Right"][seat];
      link.textContent = label + " ↗";
      link.href =
        "https://wa.me/?text=" +
        encodeURIComponent("Astra Cup — " + label + "  " + url);
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      copy.textContent = "Copy";
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(url);
          copy.textContent = "Copied";
        } catch {
          const input = document.createElement("input");
          input.readOnly = true;
          input.value = url;
          row.append(input);
          input.select();
        }
      };
      row.append(link, copy);
      links.append(row);
    }
    say(
      "Send one private link per friend. Tap a seat for WhatsApp. Then join semi A.",
    );
  };
  function showLobby() {
    $("cupLinks").hidden = true;
    $("cupStart").hidden = location.protocol === "file:";
    $("invitation").textContent = "Invitation received";
    $("player").value = me;
    $("routeChoice").hidden = location.protocol === "file:";
    $("onlyRelay").checked = new URLSearchParams(location.hash.slice(1)).has(
      "relay",
    );
    $("onlyRelay").disabled = false;
    $("ruleLine").hidden = !!invite;
    $("room").value = invite;
    $("host").hidden = $("room").hidden = $("invitation").hidden = false;
    $("host").hidden = $("room").hidden = !!invite;
    $("invitation").hidden = !invite;
    $("join").textContent = invite ? "Join duel" : "Join";
    $("actions").hidden = false;
    $("share").hidden = true;
    $("player").disabled = false;
    say(
      invite
        ? "Confirm your name and join your friend."
        : "Start a room to invite a friend or enter their code.",
    );
    if (cup) cupLobby();
    $("lobby").showModal();
  }
  function openRoom(host) {
    if (session) return;
    const code = cup
      ? cup.isFinal
        ? cup.final
        : cup.semi
      : host
        ? roomCode()
        : $("room").value.trim().toUpperCase();
    if (!/^[A-Z2-9]{8}$/.test(code))
      return say("Enter the eight-character code.");
    setName($("player").value);

    $("player").disabled = true;
    $("actions").hidden = true;
    say("Connecting…");
    const relayOnly = !!cup || $("onlyRelay").checked;
    $("ruleLine").hidden = true;
    $("cupLinks").hidden = true;
    if (cup)
      say(
        "Waiting for the other " + (cup.isFinal ? "finalist" : "player") + "…",
      );
    $("onlyRelay").disabled = true;
    series = [0, 0];
    fair = !!cup || (host && $("fair").checked);
    session = duel({
      code,
      host,
      relayOnly,
      ready() {
        if (!host || side || cup) return;
        const link =
          (location.protocol === "file:"
            ? "https://street-fighter-gamma.vercel.app/astra.html"
            : location.origin + location.pathname) +
          "#duel=" +
          code +
          (relayOnly ? "&relay=1" : "");
        $("share").hidden = false;
        $("linkText").value = link;
        $("whats").href =
          "https://wa.me/?text=" +
          encodeURIComponent("Join my Astra Arena duel! " + link);
        $("code").textContent = code;
        $("copy").textContent = "Copy link";
        $("copy").onclick = async () => {
          try {
            await navigator.clipboard.writeText(link);
            $("copy").textContent = "Copied!";
          } catch {
            $("linkText").focus();
            $("linkText").select();
            say("Select and copy the invite link.");
          }
        };
        say(
          "Share privately. Return here after sharing. Invite expires in 4 minutes.",
        );
      },
      onConnect() {
        clearInvite();
        side = host ? "host" : "guest";
        seen = performance.now();
        $("lobby").close();
        $("pause").hidden = true;
        $("role").hidden = $("ping").hidden = false;
        $("ping").textContent = "Connecting…";
        $("role").textContent = "YOU · " + names[players[host ? 0 : 1].id];
        start();
        players.forEach((f) => (f.target = f.x));
        if (host) snap();
        else input();
      },
      onPing(text) {
        $("ping").textContent = text;
      },
      waitForCup: !!cup,
      onExit(reason) {
        if (cup && state === "result") return;
        const retry = cup && !side ? cup : null;
        leave();
        cup = retry;
        showLobby();
        say(reason);
      },
      onData: data,
    });
  }
  $("friend").onclick = showLobby;
  $("host").onclick = () => openRoom(true);
  $("join").onclick = () => openRoom(cup ? cupHost() : false);
  $("close").onclick = () => {
    clearInvite();
    leave();
    $("lobby").close();
  };
  $("lobby").oncancel = () => {
    clearInvite();
    leave();
  };
  let stalled = false;
  function network(now) {
    if (!side) return;
    const disconnected = !(cup && state === "result") && now - seen > 2100;
    if (disconnected !== stalled) {
      stalled = disconnected;
      $("recover").hidden = !stalled;
      keys.clear();
      remote.clear();
      ttl = 0;
      buffer = pending = "";
      steer(0);
    }
    if (now - sendAt > (state === "result" ? 220 : side === "host" ? 24 : 55)) {
      sendAt = now;
      if (side === "host") snap();
      else input();
    }
  }
  function reset(menu = false) {
    if (round === 1 || menu) {
      stats = [freshStats(), freshStats()];
      trial = { first: null, counter: false, fast: false };
    }
    trial.rage = false;
    trial.pulseAt = 50;
    stopReplay();
    tape = [];
    if (menu) {
      boss = false;
      fair = false;
    }
    styleFighters();
    $("intro").hidden = menu || practice || !!side || round !== 1;
    $("intro").firstElementChild.textContent = run
      ? trials[run.step]
      : boss
        ? "ECLIPSE  ·  Jump the pulse every 10s"
        : players
            .map((f) => names[f.id] + " · " + signature[f.id])
            .join("    vs    ");
    introUntil = clock + 2.3;
    $("training").hidden = !practice;
    fired = false;
    $("msg").classList.remove("salute", "crowned");
    cut = pulse = 0;
    $("stageTag").classList.remove("warning");
    $("stageTag").hidden = (!run && !boss) || menu;
    if (run)
      $("stageTag").textContent = run.final
        ? "FINAL"
        : run.step +
          1 +
          " / " +
          run.total +
          " · " +
          trials[run.step].split(" · ")[0];
    $("tournament").textContent =
      saved && saved.step
        ? "RESUME   •   " + (saved.step + 1) + "/" + saved.total
        : "TOURNAMENT";
    pending = "";
    if (!menu) audio.play("round", 0.92, 1);
    remote.clear();
    $("pause").textContent = "Ⅱ";
    for (let f of players)
      Object.assign(f, {
        repeatMove: "",
        repeatCount: 0,
        part: 0,
        combo: 0,
        contact: -12,
        lastMove: "",
        lastStrike: -12,
        dodgeAt: -12,
        nextFoot: 0,
        prevX: null,
        stride: 0,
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
    if (practice) {
      players[0].x = -0.68;
      players[1].x = 0.68;
      players[0].power = 100;
      lesson();
    }
    if (run?.step === 4) players[0].hp = 50;
    seconds = 60;
    freeze = shake = ai = ttl = 0;
    buffer = "";
    wait = 0;
    keys.clear();
    steer(0);
    state = menu ? "menu" : "fight";
    document.body.className = state;
    if (!menu) controlsLayout();
    $("msg").hidden = true;
    for (let n = 0; n < 2; n++)
      $("combo" + n)
        .getAnimations()
        .forEach((a) => a.cancel());
    hud();
  }
  function start() {
    if (state !== "menu") return;
    gameId = 1;
    resetVotes();

    round = 1;
    players.forEach((f) => (f.wins = 0));
    reset();
  }
  function attack(f, a) {
    if (airCombo(f, a)) {
      f.action = f.lastMove = "jump";
      f.age = Math.max(0.075, f.age);
      audio.swing("jump", f.x);
      return;
    }
    if (f.action || f.block || (a === "evade" && clock - f.dodgeAt < 1.1))
      return;
    // Resolve on the host so touch, pad, keyboard and remote presses agree.
    const opponent = players[1 - f.slot];
    if (a === "nova" && f.power < 100 && opponent.hp > 25)
      a = Math.abs(opponent.x - f.x) <= moves.upper[3] ? "upper" : "lunge";
    if (a === "nova") {
      f.power = practice && f.slot === 0 ? 100 : 0;
      f.part = 0;
    }
    if (
      a === "slash" &&
      f.lastMove === "slash" &&
      clock - f.lastStrike < 0.85 &&
      Math.abs(f.x - players[1 - f.slot].x) < 1.55
    )
      a = "elbow";
    f.repeatCount = f.repeatMove === a ? f.repeatCount + 1 : 1;
    f.repeatMove = a;
    f.lastMove = a;
    if (a === "evade") f.dodgeAt = clock;
    f.alt = a === "slash" && clock - (f.lastStrike ?? -10) < 0.89 && !f.alt;
    f.lastStrike = clock;
    f.action = a;
    f.age = 0;
    f.hit = false;
    audio.swing(a, f.x, f.id);
  }
  let decision = { dir: 0, guard: false, move: "" };
  function step(dt) {
    if (!practice) seconds = Math.max(0, seconds - dt);
    else if (tipUntil && clock >= tipUntil) lesson();
    let [p, q] = players,
      dist = q.x - p.x;
    ai -= dt;
    const enraged = (boss || run?.final) && q.hp <= 50;
    const difficulty = boss ? 6 : run ? run.step : career.level;
    if (boss) {
      const phase = seconds - trial.pulseAt;
      $("stageTag").textContent =
        phase < 1.6 ? "JUMP · PULSE" : "ECLIPSE" + (enraged ? " · RAGE" : "");
      $("stageTag").classList.toggle("warning", phase < 1.6);
      if (seconds <= trial.pulseAt && seconds > 0) {
        trial.pulseAt -= 10;
        for (const f of players) {
          burst(f.x, 0.15, "#ff6038", 18);
          if (
            !powerAirborne(f) &&
            !(["jump", "hop"].includes(f.action) && f.age > 0.1 && f.age < 0.6)
          )
            f.hp = Math.max(0, f.hp - 9);
        }
        shake = 0.15;
      }
    }
    if (!side && ai <= 0) {
      decision =
        practice && mode !== 2
          ? { dir: 0, move: "", guard: mode === 1, delay: 0.2 }
          : plan(q, p, dist, moves, difficulty);
      if (
        run?.step === 5 &&
        p.action &&
        p.action === p.repeatMove &&
        p.repeatCount >= 2 &&
        !p.hit &&
        Math.random() < 0.8
      )
        decision = { dir: 0, guard: true, move: "", delay: 0.35 };
      if (enraged) {
        decision.delay *= 0.68;
        if (!trial.rage) {
          q.power = 100;
          trial.rage = true;
          $("stageTag").textContent = "FINAL · RAGE";
          burst(q.x, 1.2, q.glow, 30);
        }
      }
      ai = decision.delay;
    }
    for (let f of players) {
      let bot = f === q && !side,
        controls = f === q ? remote : keys,
        d = bot
          ? decision.dir
          : (Number(controls.has("d")) - Number(controls.has("a"))) * f.dir;
      if (f.action && (f.age += dt) >= duration(f, moves)) f.action = "";
      f.block =
        !f.action &&
        (bot
          ? decision.guard
          : controls.has("l") &&
            (f === q ? pending : ttl > 0 ? buffer : "") !== "evade");
      if (bot && !f.action && !f.block && decision.move) {
        attack(f, decision.move);
        decision.move = "";
        ai = Math.max(
          ai,
          duration(f, moves) + 0.23 - 0.035 * difficulty || 0.16,
        );
      }
      if (
        f === q &&
        side &&
        pending &&
        clock - previous < 0.2 &&
        (!q.action || airCombo(q, pending)) &&
        !q.block
      ) {
        attack(q, pending);
        pending = "";
      }
      if (
        f === p &&
        ttl > 0 &&
        (!p.action || airCombo(p, buffer)) &&
        !f.block
      ) {
        attack(f, buffer);
        ttl = 0;
      }
      if (f.action === "hop")
        f.x = clamp(f.x + d * f.dir * dt * 1.8, -3.48, 3.48);
      if (f.action || f.block) d = 0;
      f.guard += clamp(+f.block - f.guard, -dt * 10, dt * 10);
      f.walk += clamp(Math.abs(d) - f.walk, -dt * 10, dt * 10);
      f.x = clamp(
        f.x +
          dt *
            d *
            f.dir *
            (bot ? 1.38 + difficulty * 0.18 : !fair && f.id === 1 ? 3.18 : 2.8),
        -3.48,
        3.48,
      );
      if (f.action === "evade" && f.age < 0.34)
        f.x = clamp(
          f.x - f.dir * dt * 4.1 * s((pi * f.age) / 0.34),
          -3.48,
          3.48,
        );
      if (f.action === "lunge" && f.age < 0.24 && dist > 1.38)
        f.x += f.dir * dt * 2.65;
      if (f.action === "back" && f.age > 0.1 && f.age < 0.48 && dist > 1.44)
        f.x += f.dir * dt * 1.53;
      if (f.action === "jump" && f.age > 0.13 && f.age < 0.39 && dist > 1.42)
        f.x += f.dir * dt * 2.5;
      if (f.action === "nova") advancePower(f, f === p ? q : p, dist, dt);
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
      if (!m || f.hit) continue;
      const special = f.action === "nova";
      const contact = special ? powerContact(f, q.x - p.x) : null;
      if (special ? !contact : !(f.age >= m[1])) continue;
      if (!special) f.hit = true;
      if (
        q.x - p.x > (contact?.range ?? m[3]) ||
        (e.action === "evade" && e.age > 0.045 && e.age < 0.285) ||
        ((contact?.low || f.action === "sweep") &&
          (powerAirborne(e) ||
            ((e.action === "jump" || e.action === "hop") &&
              e.age > 0.12 &&
              e.age < 0.62)))
      )
        continue;
      if (contact?.breaks) e.block = false;
      let dmg = e.block
        ? 2
        : (contact?.dmg ??
          m[2] +
            (!fair && f.action === "slash" && f.id === 2
              ? 2
              : ["kick", "jump", "back", "sweep"].includes(f.action) &&
                  !fair &&
                  f.id === 3
                ? 3
                : 0));
      if (!e.block && contact?.drain)
        f.hp = Math.min(100, f.hp + Math.min(e.hp, contact.drain));
      e.hp = Math.max(0, e.hp - dmg);
      e.power = Math.min(100, e.power + dmg);
      f.power = Math.min(100, f.power + (!fair && f.id === 0 ? 21 : 16));
      if (!e.block) {
        e.action = "hurt";
        e.age = 0;
      }
      if (!e.block && trial.first === null) trial.first = f === p;
      if (f === p && !e.block && stats[0].blocks >= 3) trial.counter = true;
      impact(f, e);
      if (!practice || mode === 2)
        e.x = clamp(
          e.x + f.dir * (e.block ? 0.12 : (contact?.push ?? 0.38)),
          -3.48,
          3.48,
        );
      if (practice) p.power = 100;
      freeze = !e.hp
        ? 0.145
        : e.block
          ? 0.025
          : ["back", "elbow", "upper", "nova"].includes(f.action)
            ? 0.084
            : 0.05;
      shake = !e.hp ? 0.25 : e.block ? 0.027 : 0.11;
    }
    if (seconds <= 0 || !p.hp || !q.hp) {
      let winner = p.hp === q.hp ? null : p.hp > q.hp ? p : q;
      if (winner === p && seconds >= 30) trial.fast = true;
      if (winner && !practice) winner.wins++;
      players.forEach((f) => {
        if (!f.hp) {
          f.action = "down";
          f.age = 0;
        }
        f.guard = f.walk = 0;
      });
      state = "end";
      victoryAt = clock;
      wait =
        winner?.wins === 2 ? (run?.final && winner === p ? 4.35 : 3.65) : 2.8;
      $("msg").hidden = false;
      if (practice) {
        wait = 1.5;
        $("msg").textContent = "RESET";
        return;
      }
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
      const mine = i === (side === "guest" ? 1 : 0);
      const player = mine
        ? me
        : side
          ? rival
          : run
            ? ""
            : boss
              ? "ECLIPSE"
              : "CPU";
      const tag = $(i ? "rightName" : "leftName");
      const display = player || names[f.id];
      if (tag.textContent !== display) tag.textContent = display;
      const sub = $(i ? "rightHero" : "leftHero");
      const caption = player ? names[f.id] : "";
      if (sub.textContent !== caption) sub.textContent = caption;
      $("h" + i).style.width = f.hp + "%";
      $("e" + i).style.width = f.power + "%";
      $("w" + i).textContent = "◆".repeat(f.wins || 0);
    }
    $("time").textContent = practice ? "∞" : Math.ceil(seconds);
    $("time").classList.toggle("urgent", seconds <= 10);
    $("round").textContent = practice ? "TRAIN" : "ROUND " + round;
    $("nova").classList.toggle(
      "ready",
      players[side === "guest" ? 1 : 0].power === 100 ||
        players[side === "guest" ? 0 : 1].hp <= 25,
    );
  }
  function press(k) {
    if (document.querySelector("dialog[open]") || $("loader") || stalled)
      return;
    if (practice && k === "r") return trainingReset();
    if (side && k === "p") return;
    if (k === "escape") {
      askExit();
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
    if (
      state !== "fight" ||
      !["a", "d", "w", "s", "l", "i", "j", "k", "u", "o", "h"].includes(k)
    )
      return;
    keys.add(k);
    const next = command(k, keys, side === "guest");
    if (next) {
      buffer = next;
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
    if (side === "guest" && ["a", "d", "l"].includes(e.key.toLowerCase()))
      input();
  };
  onblur = () => {
    keys.clear();
    drag = null;
    steer(0);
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
  const stick = $("stick"),
    knob = $("knob");
  let drag = null,
    axis = 0,
    lastPad = new Set();
  let vertical = 0;
  function steer(x, y = 0) {
    const radius = Math.max(1, Math.hypot(x, y));
    x /= radius;
    y /= radius;
    knob.style.transform = "translate(" + x * 51 + "%," + y * 51 + "%)";
    const dir = Math.abs(x) > 0.29 ? Math.sign(x) : 0;
    const v = Math.abs(y) > (vertical ? 0.32 : 0.48) ? Math.sign(y) : 0;
    if (axis !== dir) {
      if (axis) keys.delete(axis < 0 ? "a" : "d");
      axis = dir;
      if (dir) press(dir < 0 ? "a" : "d");
      else if (side === "guest") input();
    }
    if (vertical !== v) {
      if (vertical) keys.delete(vertical < 0 ? "w" : "s");
      vertical = v;
      if (v) press(v < 0 ? "w" : "s");
    }
  }
  stick.onpointermove = (e) => {
    if (e.pointerId !== drag) return;
    const r = stick.getBoundingClientRect();
    steer(
      (e.clientX - r.left - r.width / 2) / (r.width * 0.32),
      (e.clientY - r.top - r.height / 2) / (r.height * 0.32),
    );
  };
  stick.onpointerdown = (e) => {
    if (drag !== null) return;
    drag = e.pointerId;
    stick.setPointerCapture(drag);
    stick.onpointermove(e);
  };
  stick.onlostpointercapture = () => {
    drag = null;
    steer(0);
  };
  function gamepad() {
    if (!navigator.getGamepads || state === "menu") return;
    let pad;
    try {
      pad = Array.from(navigator.getGamepads()).find(
        (x) => x?.mapping === "standard",
      );
    } catch {
      return;
    }
    const held = new Set();
    if (pad) {
      const map = {
        0: "j",
        1: "k",
        2: "l",
        3: "i",
        4: "u",
        5: "o",
        6: "h",
        9: "p",
        12: "w",
        13: "s",
        14: "a",
        15: "d",
      };
      for (const [idx, k] of Object.entries(map))
        if (pad.buttons[idx]?.pressed) held.add(k);
      if (Math.abs(pad.axes[1]) > 0.5) held.add(pad.axes[1] < 0 ? "w" : "s");
      if (Math.abs(pad.axes[0]) > 0.29) held.add(pad.axes[0] < 0 ? "a" : "d");
    }
    for (const k of lastPad) if (!held.has(k)) keys.delete(k);
    for (const k of [...held].sort(
      (a, b) => Number("wasd".includes(b)) - Number("wasd".includes(a)),
    ))
      if (!lastPad.has(k)) {
        if (state === "result" && k === "j" && !stalled && !$("leaveBox").open)
          vote();
        else press(k);
      }
    lastPad = held;
  }
  $("help").onclick = () => $("guide").showModal();
  $("volume").onclick = () => {
    const pause = !side && state === "fight";
    if (pause) press("p");
    $("settings").onclose = () => {
      if (pause && state === "pause") press("p");
    };
    $("settings").showModal();
  };
  const legend = $("legend");
  legend.innerHTML = "<div>Stick <kbd>W A S D</kbd></div>";
  for (const btn of document.querySelectorAll("[data-k]")) {
    const item = document.createElement("div");
    item.style.setProperty(
      "--key",
      getComputedStyle(btn).getPropertyValue("--key"),
    );
    item.append(
      btn.firstElementChild.cloneNode(true),
      btn.getAttribute("aria-label"),
    );
    const shortcut = document.createElement("kbd");
    shortcut.textContent = btn.dataset.k.toUpperCase();
    item.append(shortcut);
    legend.append(item);
  }
  const palette = [0xffffff, 0x85dbff, 0xff986e, 0xe9acff];
  const originals = new WeakMap();
  function styleFighters() {
    for (const f of players) {
      if (!f.skin) continue;
      const local = f.slot === (side === "guest" ? 1 : 0);
      const tint = new T.Color(
        local ? palette[career.skin] : boss ? 0xff4141 : 0xffffff,
      );
      f.skin.obj.traverse((node) => {
        if (!node.isMesh) return;
        for (const m of [node.material].flat()) {
          if (!m?.color) continue;
          if (!originals.has(m)) originals.set(m, m.color.clone());
          m.color.copy(originals.get(m)).multiply(tint);
        }
      });
    }
  }
  function controlsLayout() {
    const nav = document.querySelector("nav"),
      stick = $("stick"),
      pad = nav.querySelector(".pad");
    const inset = Math.min(4 + career.reach, 12);
    nav.style.paddingInline =
      "max(" +
      inset +
      "vw, env(safe-area-inset-left), env(safe-area-inset-right))";
    nav.style.flexDirection = career.flip ? "row-reverse" : "row";
    const limit =
      (innerWidth - 2 * parseFloat(getComputedStyle(nav).paddingLeft) - 8) /
      (stick.offsetWidth + pad.offsetWidth);
    const scale = Math.min(career.scale / 100, limit || 1);
    for (const el of [stick, pad]) {
      el.style.transformOrigin =
        ((el === stick) !== career.flip ? "left" : "right") + " bottom";
      el.style.transform = "scale(" + scale + ")";
    }
  }
  addEventListener("resize", controlsLayout);
  for (const key of ["level", "skin", "scale", "reach", "flip", "low"]) {
    const el = $(key),
      flag = el.type === "checkbox";
    el[flag ? "checked" : "value"] = career[key];
    el.oninput = () => {
      career[key] = flag ? el.checked : +el.value;
      saveCareer(career);
      if (key === "low") resize();
      if (key === "skin") styleFighters();
      controlsLayout();
    };
  }
  $("hubOpen").onclick = () => {
    $("careerInfo").textContent =
      career.wins +
      " wins  ·  " +
      career.crowns +
      " crowns  ·  " +
      career.stars.length +
      "/7 trial stars";
    const today = getDate();
    $("daily").textContent =
      (career.lastDay === today ? "✓ " : "Daily · ") +
      missions[dailyIndex(today)] +
      "  ·  " +
      career.days +
      " completed";
    $("medals").textContent =
      "Medals · " +
      (career.medals.map((id) => names[id]).join(", ") ||
        "Win with each fighter to collect a medal");
    try {
      lastSeries =
        JSON.parse(localStorage.getItem("astra.lastSeries")) || lastSeries;
    } catch {}
    $("lastSet").textContent =
      lastSeries &&
      Array.isArray(lastSeries.names) &&
      Array.isArray(lastSeries.score)
        ? "Last series · " +
          lastSeries.names
            .map((name, i) => name + " " + lastSeries.score[i])
            .join("  –  ")
        : "";
    $("boss").disabled = !career.crowns;
    $("boss").textContent = career.crowns
      ? "Fight Eclipse"
      : "Secret rival · 1 crown";
    [true, career.wins >= 1, career.wins >= 3, career.crowns >= 1].forEach(
      (ok, i) => ($("skin").options[i].disabled = !ok),
    );
    $("hub").showModal();
    $("hub").scrollTop = 0;
  };
  const tips = [
    "Guard the rush",
    "Block both kicks",
    "Guard to resist the pull",
    "Dodge the spin",
    "Hold guard through all three",
    "Jump to prevent the drain",
    "Jump over the wave",
    "Dodge before impact",
  ];
  powers.forEach((spec, i) => {
    const item = document.createElement("p");
    item.textContent = names[i] + " · " + spec.label + " — " + tips[i];
    $("powerList").append(item);
  });
  $("doneHub").onclick = () => $("hub").close();
  $("randomPair").onclick = () => {
    select(stageNo, (swap + 1 + Math.floor(Math.random() * 55)) % 56);
    $("hub").close();
  };
  $("boss").onclick = () => {
    if (!career.crowns) return;
    $("hub").close();
    boss = true;
    const hero = players[0].id;
    select(2, pair(hero, hero === 5 ? 2 : 5));
    start();
  };
  let tape = [],
    replayAt = null;
  function stopReplay() {
    if (replayAt === null) return;
    replayAt = null;
    document.body.classList.remove("replaying");
    $("skipReplay").hidden = true;
    players.forEach((f) => (f.initialized = false));
  }
  $("skipReplay").onclick = stopReplay;
  $("replay").onclick = () => {
    if (state !== "result" || tape.length < 2) return;
    replayAt = performance.now();
    document.body.classList.add("replaying");
    $("skipReplay").hidden = false;
  };
  function replayFrame(now, dt) {
    const t = tape[0].at + (now - replayAt) * 0.55;
    const sample = tape.find((frame) => frame.at >= t);
    if (!sample) {
      stopReplay();
      return false;
    }
    const [a, b] = sample.p,
      mid = (a.x + b.x) / 2,
      z = Math.max(4.7, (b.x - a.x + 3.1) / cam.aspect) / 0.48;
    for (const saved of sample.p) {
      const f = { ...saved };
      f.root.position.x = f.shadow.position.x = f.x;
      f.trail.visible = false;
      pose(
        f,
        sample.time,
        f.action,
        f.action ? clamp(f.age / duration(f, moves)) : 0,
        f.walk,
        f.guard,
        dt,
      );
      castEffects(f, sample.p[1 - f.slot]);
    }
    cam.position.set(mid, 1.28 + z * 0.132, z);
    cam.lookAt(mid, 1.42, 0);
    R.render(scene, cam);
    return true;
  }
  $("play").onclick = start;
  $("pause").onclick = () => press("p");
  $("back").onclick = askExit;
  for (let i = 0; i < roster.length; i++) {
    await loadFighter(i);
    $("progress").textContent =
      names[i] + "  /  " + (i + 1) + " OF " + roster.length;
  }
  select(1, pair(6, 7));
  $("loader").remove();
  let slow = 0,
    last = performance.now(),
    acc = 0,
    viewX = 0,
    airCam = 0,
    viewZ = Math.max(4.85, 6.32 / cam.aspect) / 0.48;
  reset(true);
  if (invite) showLobby();
  const padButtons = [...document.querySelectorAll("[data-k]")];
  function frame(now) {
    let dt = clamp((now - last) / 1000, 0, 0.08);
    if (
      ((state === "menu" || state === "result") && dt < 0.029) ||
      (state === "pause" && dt < 0.06)
    ) {
      requestAnimationFrame(frame);
      return;
    }
    last = now;
    if (state === "fight" && document.visibilityState === "visible") {
      slow = clamp(slow + (dt > 0.032 ? 1 : -0.45), 0, 40);
      if (slow === 40 && R.getPixelRatio() > 0.86) {
        R.setPixelRatio(Math.max(0.85, R.getPixelRatio() * 0.82));
        slow = 0;
      }
    }
    gamepad();
    network(now);
    if (state === "result" && replayAt !== null && replayFrame(now, dt)) {
      requestAnimationFrame(frame);
      return;
    }
    for (let button of padButtons)
      button.classList.toggle("active", keys.has(button.dataset.k));
    heatClock.value = clock;
    audio.state(stalled ? "pause" : state);
    if (state !== "pause" && !stalled) {
      if (side === "guest") {
        clock += dt;
        for (let f of players) {
          const dir =
            f.slot === 1 && !f.action && !keys.has("l")
              ? Number(keys.has("d")) - Number(keys.has("a"))
              : 0;
          const goal = clamp(f.target + dir * 0.092, -3.48, 3.48);
          f.x += (goal - f.x) * (1 - Math.exp(-dt * (dir ? 45 : 31)));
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
            players.forEach(
              (f) => (f.age += (clock - victoryAt < 0.58 ? 0.24 : 1) / 120),
            );
            if ((wait -= 1 / 120) <= 0) {
              if (practice) trainingReset();
              else if (players.some((f) => f.wins === 2)) {
                state = "result";
                showResult();
                if (side === "host") snap();
              } else {
                round++;
                reset();
              }
            }
          }
        }
      }
      if (state === "end" && clock - victoryAt > 0.55) {
        const winner = players.find((f) => f.wins === 2);
        if (winner) {
          const crown = !!run?.final && winner.slot === 0;
          $("msg").classList.add("salute");
          if (crown) {
            $("msg").textContent = "CHAMPION";
            $("msg").classList.add("crowned");
          }
          if (!fired && clock - victoryAt > 1.6) {
            fired = true;
            for (const dir of [-1, 1])
              burst(
                winner.x + dir * 1.05,
                1.42,
                crown ? "#ffca38" : winner.glow,
                crown ? 36 : 16,
              );
            audio.play("round", 0.64, 1.17);
          }
        }
      }
      if (
        !practice &&
        !stalled &&
        (state === "fight" || (state === "end" && clock - victoryAt < 0.38))
      ) {
        if (!tape.length || now - tape[tape.length - 1].at >= 30) {
          tape.push({
            at: now,
            time: clock,
            p: players.map((f) => ({ ...f })),
          });
          while (tape.length > 1 && now - tape[0].at > 1650) tape.shift();
        }
      }
      effects(dt);
      shake *= Math.exp(-dt * 18);
      for (let f of players) {
        let u = f.action ? clamp(f.age / duration(f, moves)) : 0;
        f.root.position.x = f.shadow.position.x = f.x;
        if (f.walk > 0.64 && clock >= f.nextFoot && state === "fight") {
          audio.play("step", 0.27, 0.74 + Math.random() * 0.15, f.x);
          f.nextFoot = clock + 0.235;
        }
        pose(f, clock, f.action, u, f.walk, f.guard, dt);
        castEffects(f, players[1 - f.slot]);
        let t = f.trail;
        t.visible =
          (f.action === "nova"
            ? f.id !== 6
            : ["back", "jump", "sweep"].includes(f.action)) &&
          u > 0.24 &&
          u < 0.65;
        t.position.set(f.x, f.action === "sweep" ? 0.55 : 1.27, 0.65);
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
    const winner = state === "end" && players.find((f) => f.wins === 2);
    const celebrate = winner ? smooth((clock - victoryAt - 0.46) / 0.86) : 0;
    if (winner) mid += (winner.x - mid) * celebrate;
    let h = Math.max(menu ? 4.78 : 4.6, (span + 3.2) / cam.aspect),
      z = h / 0.48;
    const airborne = players.some(
      (f) =>
        powerAirborne(f) ||
        (["jump", "back", "hop"].includes(f.action) && f.age < 0.63),
    );
    airCam +=
      ((airborne ? 1 : 0) - airCam) * (1 - Math.exp(-dt * (airborne ? 13 : 8)));
    z += (5.52 / 0.48 - z) * celebrate;
    z *= 1 - 0.155 * cut + 0.14 * airCam;
    viewX += (mid - viewX) * (1 - Math.exp(-dt * 13));
    viewZ += (z - viewZ) * (1 - Math.exp(-dt * 11));
    z = viewZ;
    mid = viewX;
    cam.position.set(
      mid + cut * 0.79 + (Math.random() - 0.5) * shake,
      1.26 + z * 0.132,
      z,
    );
    cam.lookAt(
      mid,
      menu ? 1.37 : 1.17 + 0.71 * celebrate + 0.21 * cut + 0.56 * airCam,
      0,
    );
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
