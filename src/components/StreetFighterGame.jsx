'use client';

import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const W = 680;
const H = 285;
const FLOOR_Y = 238;
const GRAVITY = 0.68;

const STAGE_NAMES = {
  1: 'Stage 1: Sunset Dojo',
  2: 'Stage 2: Harbor Pier',
  3: 'Stage 3: Storm Temple',
  4: 'Stage 4: Cyber City',
  5: 'Stage 5: Volcano Magma',
};

const FIGHTERS = {
  ryu: {
    key: 'ryu', name: 'RYU', specialty: 'Balanced • Hadouken', specialtyDetail: 'Balanced speed & power',
    giMain: '#f1f5f9', giShadow: '#cbd5e1', skinMain: '#eab676', skinShadow: '#c68642',
    hairColor: '#29201b', hairStyle: 'normal', bandana: '#dc2626', gloves: '#dc2626', beltColor: '#0f172a',
    projColor: '#38bdf8', projOuter: 'rgba(37, 99, 235, 0)',
    moveSpeed: 4.3, jumpPower: -12.2, powerMult: 1.0, kickMult: 1.0, maxHp: 100, blockChip: 2, cooldownBonus: 0, aiSpeed: 2.6,
  },
  ken: {
    key: 'ken', name: 'KEN', specialty: 'Fire Speed • Fast Combo', specialtyDetail: 'Fast combos & flame blast',
    giMain: '#b91c1c', giShadow: '#7f1d1d', skinMain: '#f1c27d', skinShadow: '#cc8f4d',
    hairColor: '#facc15', hairStyle: 'spiky', bandana: null, gloves: '#262626', beltColor: '#0f172a',
    projColor: '#fb923c', projOuter: 'rgba(239, 68, 68, 0)',
    moveSpeed: 4.85, jumpPower: -12.4, powerMult: 1.05, kickMult: 1.05, maxHp: 100, blockChip: 2, cooldownBonus: 3, aiSpeed: 2.8,
  },
  chunli: {
    key: 'chunli', name: 'CHUN-LI', specialty: 'High Speed • Lightning Kick', specialtyDetail: 'Fastest speed & +32% kick damage',
    giMain: '#2563eb', giShadow: '#1e40af', skinMain: '#f5cba7', skinShadow: '#d49a6a',
    hairColor: '#1c1917', hairStyle: 'buns', bandana: null, gloves: '#92400e', beltColor: '#facc15',
    projColor: '#22d3ee', projOuter: 'rgba(6, 182, 212, 0)',
    moveSpeed: 5.4, jumpPower: -13.2, powerMult: 0.95, kickMult: 1.32, maxHp: 95, blockChip: 2, cooldownBonus: 4, aiSpeed: 3.1,
  },
  guile: {
    key: 'guile', name: 'GUILE', specialty: 'Heavy Defense • Sonic Boom', specialtyDetail: '115 HP & 0 block chip damage',
    giMain: '#4d7c0f', giShadow: '#365314', skinMain: '#f1c27d', skinShadow: '#c68642',
    hairColor: '#fde047', hairStyle: 'flattop', bandana: null, gloves: '#3f6212', beltColor: '#1c1917',
    projColor: '#fde047', projOuter: 'rgba(234, 179, 8, 0)',
    moveSpeed: 4.0, jumpPower: -11.8, powerMult: 1.1, kickMult: 1.1, maxHp: 115, blockChip: 0, cooldownBonus: 0, aiSpeed: 2.85,
  },
  akuma: {
    key: 'akuma', name: 'AKUMA', specialty: 'Boss Power • Gohadouken', specialtyDetail: '+30% attack power (90 HP)',
    giMain: '#312e81', giShadow: '#1e1b4b', skinMain: '#d97757', skinShadow: '#9a442c',
    hairColor: '#dc2626', hairStyle: 'spiky', bandana: null, gloves: '#18181b', beltColor: '#dc2626',
    projColor: '#c084fc', projOuter: 'rgba(147, 51, 234, 0)',
    moveSpeed: 4.7, jumpPower: -12.6, powerMult: 1.3, kickMult: 1.25, maxHp: 90, blockChip: 2, cooldownBonus: 2, aiSpeed: 3.35,
  },
};

function createFighter(opts) {
  return {
    ...opts,
    y: FLOOR_Y,
    vx: 0,
    vy: 0,
    state: 'idle',
    stateTimer: 0,
    cooldown: 0,
    hitDealt: false,
    hp: opts.maxHp || 100,
    maxHp: opts.maxHp || 100,
    superMeter: 0,
    comboCount: 0,
    comboTimer: 0,
    flash: 0,
  };
}

function getClientId() {
  if (typeof window === 'undefined') return 'srv';
  try {
    let cid = sessionStorage.getItem('sf_client_id');
    if (!cid) {
      cid = 'C-' + Math.random().toString(36).slice(2, 10).toUpperCase();
      sessionStorage.setItem('sf_client_id', cid);
    }
    return cid;
  } catch {
    return 'C-' + Math.random().toString(36).slice(2, 10).toUpperCase();
  }
}

function loadLeaderboard() {
  const base = { fighters: {}, history: [] };
  Object.values(FIGHTERS).forEach((f) => {
    base.fighters[f.key] = { name: f.name, wins: 0, losses: 0, kos: 0, maxCombo: 0, pts: 0 };
  });
  if (typeof window === 'undefined') return base;
  try {
    const raw = localStorage.getItem('sf_leaderboard_v1');
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    Object.keys(base.fighters).forEach((k) => {
      if (parsed.fighters?.[k]) base.fighters[k] = { ...base.fighters[k], ...parsed.fighters[k] };
    });
    if (Array.isArray(parsed.history)) base.history = parsed.history.slice(0, 12);
  } catch {}
  return base;
}

export default function StreetFighterGame() {
  const canvasRef = useRef(null);
  const socketRef = useRef(null);
  const httpPollRef = useRef(null);
  const httpSeqRef = useRef(0);
  const clientIdRef = useRef('');
  const transportRef = useRef('ws'); // ref avoids stale closures in keyboard & rAF loops
  const readySyncRef = useRef(false);

  const [stage, setStage] = useState(1);
  const [gameMode, setGameMode] = useState('1p');
  const [p1Key, setP1Key] = useState('ryu');
  const [p2Key, setP2Key] = useState('ken');
  const [pickTarget, setPickTarget] = useState('p1');
  const [selectOpen, setSelectOpen] = useState(false);
  const [leaderOpen, setLeaderOpen] = useState(false);
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [gameOverState, setGameOverState] = useState(false);
  const [superReady, setSuperReady] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [roomId, setRoomId] = useState('SF-1024');
  const [joinInput, setJoinInput] = useState('');
  const [myName, setMyName] = useState('');
  const [hostName, setHostName] = useState('PLAYER 1');
  const [guestName, setGuestName] = useState('PLAYER 2');
  const [onlineRole, setOnlineRole] = useState('host');
  const [transportKind, setTransportKind] = useState('ws'); // 'ws' | 'http'
  const [onlineStatus, setOnlineStatus] = useState('Ready. Share Room ID or Invite Link to connect.');
  const [shareUrl, setShareUrl] = useState('');
  const [leaderboard, setLeaderboard] = useState(() => loadLeaderboard());

  const simRef = useRef(null);
  const audioRef = useRef(null);
  const imgsRef = useRef({ ryu: null, ken: null });

  useEffect(() => {
    clientIdRef.current = getClientId();
    const ryu = new Image();
    ryu.src = '/images/ryu.jpg';
    const ken = new Image();
    ken.src = '/images/ken.jpg';
    imgsRef.current = { ryu, ken };

    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get('room');
    const initialRoom = urlRoom ? urlRoom.trim().toUpperCase() : 'SF-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    setRoomId(initialRoom);
    setShareUrl(`${window.location.origin}/?room=${initialRoom}`);

    let audioCtx = null;
    let bgmTimer = null;
    let step = 0;
    const BASS = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
    const LEAD = [440, 0, 523.25, 587.33, 659.25, 0, 587.33, 523.25, 440, 0, 392, 440, 523.25, 587.33, 659.25, 783.99];

    const ensureCtx = () => {
      if (!simRef.current?.soundEnabled) return null;
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    };
    const tone = (freq, dur, type = 'square', vol = 0.055, slideTo = null) => {
      const c = ensureCtx();
      if (!c) return;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + dur);
      g.gain.setValueAtTime(vol, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      osc.connect(g);
      g.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + dur);
    };
    const noise = (dur, vol = 0.08, hp = 400) => {
      const c = ensureCtx();
      if (!c) return;
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const f = c.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = hp;
      const g = c.createGain();
      g.gain.setValueAtTime(vol, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      src.connect(f);
      f.connect(g);
      g.connect(c.destination);
      src.start();
    };

    audioRef.current = {
      startBGM: () => {
        if (!simRef.current?.soundEnabled || bgmTimer) return;
        ensureCtx();
        bgmTimer = setInterval(() => {
          const s = simRef.current;
          if (!s || !s.isPlaying || !s.soundEnabled || s.gameOver) return;
          tone(BASS[step % BASS.length] * (s.stage === 3 ? 1.06 : 1), 0.14, 'sawtooth', 0.025);
          const l = LEAD[step % LEAD.length];
          if (l > 0) tone(l, 0.11, 'square', 0.016);
          if (step % 2 === 0) tone(75, 0.08, 'triangle', 0.04, 32);
          else noise(0.05, 0.02, 2400);
          step++;
        }, 170);
      },
      stopBGM: () => {
        if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
      },
      whoosh: (kind) => { noise(kind === 'kick' ? 0.14 : 0.09, 0.07, kind === 'dodge' ? 1400 : 700); tone(kind === 'kick' ? 240 : 320, 0.09, 'sine', 0.03, 95); },
      hit: (heavy) => { noise(heavy ? 0.16 : 0.1, heavy ? 0.14 : 0.09, 180); tone(heavy ? 150 : 210, heavy ? 0.16 : 0.11, 'triangle', 0.11, 42); },
      block: () => { tone(920, 0.09, 'square', 0.05, 520); noise(0.05, 0.05, 2200); },
      special: () => { tone(220, 0.24, 'sawtooth', 0.06, 660); noise(0.18, 0.06, 900); },
      superMove: () => { tone(180, 0.4, 'sawtooth', 0.08, 880); tone(270, 0.4, 'square', 0.06, 1120); noise(0.32, 0.1, 600); },
      ko: () => {
        noise(0.35, 0.16, 100);
        tone(130, 0.45, 'sawtooth', 0.12, 35);
        setTimeout(() => tone(523.25, 0.14, 'square', 0.05), 220);
        setTimeout(() => tone(659.25, 0.14, 'square', 0.05), 360);
        setTimeout(() => tone(783.99, 0.26, 'square', 0.06), 500);
      },
      select: () => tone(580, 0.07, 'square', 0.05, 860),
    };

    const s = {
      stage: 1, gameMode: '1p', onlineRole: 'host', roomId: initialRoom,
      hostName: 'PLAYER 1', guestName: 'PLAYER 2',
      p1Key: 'ryu', p2Key: 'ken',
      currentRound: 1, p1Wins: 0, p2Wins: 0, timer: 93, lastSecond: performance.now(),
      shake: 0, koWinner: '', isPlaying: false, roundOver: false, gameOver: false,
      koSettleFrames: 0, roundPauseFrames: 0, roundBannerText: '', roundBannerTimer: 0,
      lightningAlpha: 0, boltX: 240, soundEnabled: true,
      p1MaxCombo: 0, p2MaxCombo: 0, p1KOs: 0, p2KOs: 0,
      syncTick: 0, rafId: null,
      keys: { left: false, right: false, block: false },
      p2Keys: { left: false, right: false, block: false },
      prevPad: { p1: {}, p2: {} },
      particles: [], projectiles: [], shockwaves: [], floatingTexts: [], afterImages: [],
      rainDrops: Array.from({ length: 56 }, () => ({ x: Math.random() * W, y: Math.random() * FLOOR_Y, len: 9 + Math.random() * 11, spd: 7 + Math.random() * 4 })),
      petals: Array.from({ length: 18 }, () => ({ x: Math.random() * W, y: Math.random() * FLOOR_Y, vx: -0.6 - Math.random() * 0.7, vy: 0.5 + Math.random() * 0.6, r: 2.5 + Math.random() * 2 })),
      embers: Array.from({ length: 24 }, () => ({ x: Math.random() * W, y: FLOOR_Y - Math.random() * 160, vy: -0.8 - Math.random() * 1.2, size: 2 + Math.random() * 2.5 })),
      p1: createFighter({ ...FIGHTERS.ryu, x: 170, dir: 1 }),
      p2: createFighter({ ...FIGHTERS.ken, x: 510, dir: -1 }),
    };
    simRef.current = s;

    ryu.onload = () => drawScene();
    ken.onload = () => drawScene();
    drawScene();

    if (urlRoom) {
      setGameMode('online');
      s.gameMode = 'online';
      connectRoom(initialRoom, '');
      setOnlineOpen(true);
    }

    return () => {
      audioRef.current?.stopBGM();
      if (s.rafId) cancelAnimationFrame(s.rafId);
      if (httpPollRef.current) clearInterval(httpPollRef.current);
      socketRef.current?.disconnect();
    };
  }, []);

  function getMyOnlineControls() {
    const s = simRef.current;
    if (!s || s.gameMode !== 'online') return { fighter: s?.p1, keys: s?.keys };
    if (s.onlineRole === 'host') return { fighter: s.p1, keys: s.keys };
    if (s.onlineRole === 'guest') return { fighter: s.p2, keys: s.p2Keys };
    return { fighter: null, keys: null }; // spectators cannot control fighters
  }

  function emitStateSync() {
    const s = simRef.current;
    if (!s || s.gameMode !== 'online' || s.onlineRole !== 'host') return;
    emitOnline({
      type: 'state-sync',
      isPlaying: s.isPlaying,
      stage: s.stage,
      p1Key: s.p1Key,
      p2Key: s.p2Key,
      currentRound: s.currentRound,
      p1Wins: s.p1Wins,
      p2Wins: s.p2Wins,
      timer: s.timer,
      roundOver: s.roundOver,
      gameOver: s.gameOver,
      koWinner: s.koWinner,
      roundBannerText: s.roundBannerText,
      roundBannerTimer: s.roundBannerTimer,
      p1: {
        x: Math.round(s.p1.x), y: Math.round(s.p1.y),
        vx: Number(s.p1.vx.toFixed(2)), vy: Number(s.p1.vy.toFixed(2)),
        dir: s.p1.dir, state: s.p1.state, stateTimer: s.p1.stateTimer,
        hp: s.p1.hp, superMeter: s.p1.superMeter,
      },
      p2: {
        x: Math.round(s.p2.x), y: Math.round(s.p2.y),
        vx: Number(s.p2.vx.toFixed(2)), vy: Number(s.p2.vy.toFixed(2)),
        dir: s.p2.dir, state: s.p2.state, stateTimer: s.p2.stateTimer,
        hp: s.p2.hp, superMeter: s.p2.superMeter,
      },
    });
  }

  function applyRemoteEvent(msg) {
    const s = simRef.current;
    if (!s || !msg) return;
    const senderSide = msg.player === 'p2' ? 'p2' : 'p1';
    // Ignore echoed events from our own role
    if (s.onlineRole === 'host' && senderSide === 'p1') return;
    if (s.onlineRole === 'guest' && senderSide === 'p2') return;

    if (msg.type === 'input') {
      const targetKeys = senderSide === 'p2' ? s.p2Keys : s.keys;
      const targetFighter = senderSide === 'p2' ? s.p2 : s.p1;
      if (msg.hold !== undefined) targetKeys[msg.hold] = Boolean(msg.val);
      if (msg.action) triggerAction(targetFighter, msg.action, true);
    } else if (msg.type === 'state-sync' && s.onlineRole !== 'host') {
      if (msg.stage && msg.stage !== s.stage) {
        s.stage = msg.stage;
        setStage(msg.stage);
      }
      if (msg.p1Key && msg.p1Key !== s.p1Key && FIGHTERS[msg.p1Key]) {
        s.p1Key = msg.p1Key;
        setP1Key(msg.p1Key);
        s.p1 = createFighter({ ...FIGHTERS[msg.p1Key], x: msg.p1?.x ?? 170, dir: msg.p1?.dir ?? 1 });
      }
      if (msg.p2Key && msg.p2Key !== s.p2Key && FIGHTERS[msg.p2Key]) {
        s.p2Key = msg.p2Key;
        setP2Key(msg.p2Key);
        s.p2 = createFighter({ ...FIGHTERS[msg.p2Key], x: msg.p2?.x ?? 510, dir: msg.p2?.dir ?? -1 });
      }
      if (msg.p1) {
        s.p1.x = msg.p1.x; s.p1.y = msg.p1.y; s.p1.hp = msg.p1.hp; s.p1.superMeter = msg.p1.superMeter;
        if (typeof msg.p1.vx === 'number') s.p1.vx = msg.p1.vx;
        if (typeof msg.p1.vy === 'number') s.p1.vy = msg.p1.vy;
        if (msg.p1.dir) s.p1.dir = msg.p1.dir;
        if (msg.p1.state) s.p1.state = msg.p1.state;
        if (typeof msg.p1.stateTimer === 'number') s.p1.stateTimer = msg.p1.stateTimer;
      }
      if (msg.p2) {
        s.p2.x = msg.p2.x; s.p2.y = msg.p2.y; s.p2.hp = msg.p2.hp; s.p2.superMeter = msg.p2.superMeter;
        if (typeof msg.p2.vx === 'number') s.p2.vx = msg.p2.vx;
        if (typeof msg.p2.vy === 'number') s.p2.vy = msg.p2.vy;
        if (msg.p2.dir) s.p2.dir = msg.p2.dir;
        if (msg.p2.state) s.p2.state = msg.p2.state;
        if (typeof msg.p2.stateTimer === 'number') s.p2.stateTimer = msg.p2.stateTimer;
      }
      if (typeof msg.timer === 'number') s.timer = msg.timer;
      if (typeof msg.currentRound === 'number') s.currentRound = msg.currentRound;
      if (typeof msg.p1Wins === 'number') s.p1Wins = msg.p1Wins;
      if (typeof msg.p2Wins === 'number') s.p2Wins = msg.p2Wins;
      if (typeof msg.roundOver === 'boolean') s.roundOver = msg.roundOver;
      if (typeof msg.gameOver === 'boolean') {
        s.gameOver = msg.gameOver;
        setGameOverState(msg.gameOver);
      }
      if (typeof msg.koWinner === 'string') s.koWinner = msg.koWinner;
      if (typeof msg.roundBannerText === 'string') s.roundBannerText = msg.roundBannerText;
      if (typeof msg.roundBannerTimer === 'number') s.roundBannerTimer = msg.roundBannerTimer;

      if (msg.isPlaying && !s.isPlaying) {
        setOnlineOpen(false);
        setSelectOpen(false);
        startLoop(true);
      } else if (msg.isPlaying === false && s.isPlaying) {
        stopLoop(true);
      } else if (!s.isPlaying) {
        drawScene();
      }
    } else if (msg.type === 'start') {
      setOnlineOpen(false);
      setSelectOpen(false);
      if (!s.isPlaying) startLoop(true);
    } else if (msg.type === 'pause') {
      if (s.isPlaying) stopLoop(true);
    } else if (msg.type === 'reset') {
      resetGame(true);
    } else if (msg.type === 'sync-pick') {
      if (msg.p1Key && FIGHTERS[msg.p1Key]) { setP1Key(msg.p1Key); s.p1Key = msg.p1Key; }
      if (msg.p2Key && FIGHTERS[msg.p2Key]) { setP2Key(msg.p2Key); s.p2Key = msg.p2Key; }
      if (msg.stage) { setStage(msg.stage); s.stage = msg.stage; }
      resetGame(true);
    }
  }

  function emitOnline(payload) {
    const s = simRef.current;
    if (!s || s.gameMode !== 'online') return;
    if (s.onlineRole !== 'host' && s.onlineRole !== 'guest') return;
    const enriched = { ...payload, player: s.onlineRole === 'guest' ? 'p2' : 'p1' };
    if (socketRef.current?.connected) {
      socketRef.current.emit('game-event', enriched);
    } else if (transportRef.current === 'http') {
      fetch('/api/room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: s.roomId, clientId: clientIdRef.current, action: 'event', event: enriched }),
      }).catch(() => {});
    }
  }

  function startHttpFallback(cleanRoom, cleanName) {
    transportRef.current = 'http';
    setTransportKind('http');
    readySyncRef.current = false;
    if (httpPollRef.current) clearInterval(httpPollRef.current);

    const joinHttp = async () => {
      try {
        const res = await fetch('/api/room', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomId: cleanRoom, clientId: clientIdRef.current, playerName: cleanName, action: 'join' }),
        });
        const data = await res.json();
        if (!data.ok) return;
        setOnlineRole(data.role);
        setHostName(data.hostName || 'PLAYER 1');
        setGuestName(data.guestName || 'PLAYER 2');
        if (simRef.current) {
          simRef.current.onlineRole = data.role;
          simRef.current.hostName = data.hostName || 'PLAYER 1';
          simRef.current.guestName = data.guestName || 'PLAYER 2';
        }
        httpSeqRef.current = data.seq || 0;
        const roleLabel = data.role === 'host' ? 'Player 1 (Left)' : data.role === 'guest' ? 'Player 2 (Right)' : 'Spectator';
        setOnlineStatus(`HTTP Room ${cleanRoom}: You are ${roleLabel} (${data.playersCount}/2 connected).`);
        if (data.ready && data.role === 'host') {
          readySyncRef.current = true;
          emitStateSync();
        }
        drawScene();
      } catch {
        setOnlineStatus(`Room ${cleanRoom} offline — unable to reach /api/room.`);
      }
    };

    joinHttp();
    httpPollRef.current = setInterval(async () => {
      if (simRef.current?.gameMode !== 'online') return;
      try {
        const res = await fetch(`/api/room?room=${encodeURIComponent(cleanRoom)}&since=${httpSeqRef.current}&clientId=${encodeURIComponent(clientIdRef.current)}`);
        const data = await res.json();
        if (data.hostName) {
          setHostName(data.hostName);
          if (simRef.current) simRef.current.hostName = data.hostName;
        }
        if (data.guestName) {
          setGuestName(data.guestName);
          if (simRef.current) simRef.current.guestName = data.guestName;
        }
        if (data.ready && !readySyncRef.current) {
          readySyncRef.current = true;
          setOnlineStatus(`Room ${cleanRoom}: ${data.hostName} vs ${data.guestName} (2/2 Ready)! Click "▶ Continue to Room".`);
          if (simRef.current?.onlineRole === 'host') emitStateSync();
        } else if (!data.ready) {
          readySyncRef.current = false;
        }
        if (Array.isArray(data.events)) {
          data.events.forEach((ev) => {
            if (ev.seq > httpSeqRef.current) httpSeqRef.current = ev.seq;
            applyRemoteEvent(ev);
          });
        }
      } catch {}
    }, 90);
  }

  function connectRoom(targetRoom, customName) {
    const clean = (targetRoom || '').trim().toUpperCase().replace(/\s+/g, '-').slice(0, 24);
    if (!clean) return;
    const cleanName = (typeof customName === 'string' ? customName : myName).trim().slice(0, 18);

    setRoomId(clean);
    if (simRef.current) simRef.current.roomId = clean;
    setShareUrl(`${window.location.origin}/?room=${clean}`);

    if (httpPollRef.current) { clearInterval(httpPollRef.current); httpPollRef.current = null; }
    if (socketRef.current) socketRef.current.disconnect();

    transportRef.current = 'ws';
    setTransportKind('ws');
    setOnlineStatus(`Connecting to Room ${clean}...`);

    const sock = io({ path: '/socket.io', transports: ['websocket', 'polling'], reconnectionAttempts: 2, timeout: 2500 });
    socketRef.current = sock;

    sock.on('connect', () => {
      transportRef.current = 'ws';
      setTransportKind('ws');
      sock.emit('join-room', { roomId: clean, clientId: clientIdRef.current, playerName: cleanName });
    });

    sock.on('room-joined', ({ role, playersCount, hostName: hN, guestName: gN }) => {
      setOnlineRole(role);
      setHostName(hN || 'PLAYER 1');
      setGuestName(gN || 'PLAYER 2');
      if (simRef.current) {
        simRef.current.onlineRole = role;
        simRef.current.hostName = hN || 'PLAYER 1';
        simRef.current.guestName = gN || 'PLAYER 2';
      }
      const label = role === 'host' ? 'Player 1 (Left)' : role === 'guest' ? 'Player 2 (Right)' : 'Spectator';
      setOnlineStatus(`Connected to ${clean} as ${label} (${playersCount}/2 players).`);
      drawScene();
    });

    sock.on('room-status', ({ playersCount, ready, hostName: hN, guestName: gN }) => {
      setHostName(hN || 'PLAYER 1');
      setGuestName(gN || 'PLAYER 2');
      if (simRef.current) {
        simRef.current.hostName = hN || 'PLAYER 1';
        simRef.current.guestName = gN || 'PLAYER 2';
      }
      setOnlineStatus(ready
        ? `Room ${clean}: ${hN} vs ${gN} (2/2 Ready)! Click "▶ Continue to Room".`
        : `Room ${clean}: ${playersCount}/2 joined. Share Room ID "${clean}" or Invite Link.`);
      if (ready && simRef.current?.onlineRole === 'host') emitStateSync();
      drawScene();
    });

    sock.on('game-event', (msg) => applyRemoteEvent(msg));

    sock.on('connect_error', () => {
      sock.disconnect();
      startHttpFallback(clean, cleanName);
    });
  }

  function updateMyPlayerName(newName) {
    setMyName(newName);
    const clean = newName.trim().slice(0, 18);
    if (!clean) return;
    if (simRef.current?.gameMode !== 'online') {
      setHostName(clean);
      if (simRef.current) simRef.current.hostName = clean;
      drawScene();
      return;
    }
    if (socketRef.current?.connected) {
      socketRef.current.emit('update-name', { playerName: clean });
    } else if (transportRef.current === 'http') {
      fetch('/api/room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: simRef.current.roomId, clientId: clientIdRef.current, playerName: clean, action: 'name' }),
      }).catch(() => {});
    }
  }

  function recordMatch(winnerSide) {
    const s = simRef.current;
    if (!s) return;
    setLeaderboard((prev) => {
      const next = { fighters: { ...prev.fighters }, history: [...prev.history] };
      const f1 = { ...next.fighters[s.p1.key] };
      const f2 = { ...next.fighters[s.p2.key] };
      f1.kos += s.p1KOs;
      f1.maxCombo = Math.max(f1.maxCombo, s.p1MaxCombo);
      f2.kos += s.p2KOs;
      f2.maxCombo = Math.max(f2.maxCombo, s.p2MaxCombo);
      if (winnerSide === 'p1') { f1.wins++; f1.pts += 100 + s.p1KOs * 30 + s.p1MaxCombo * 10; f2.losses++; f2.pts += s.p2KOs * 30; }
      else if (winnerSide === 'p2') { f2.wins++; f2.pts += 100 + s.p2KOs * 30 + s.p2MaxCombo * 10; f1.losses++; f1.pts += s.p1KOs * 30; }
      next.fighters[s.p1.key] = f1;
      next.fighters[s.p2.key] = f2;
      const p1Display = s.gameMode === 'online' && s.hostName !== 'PLAYER 1' ? s.hostName : s.p1.name;
      const p2Display = s.gameMode === 'online' && s.guestName !== 'PLAYER 2' ? s.guestName : s.p2.name;
      const resLabel = winnerSide === 'p1' ? `${p1Display} won (${s.p1Wins}-${s.p2Wins})`
        : winnerSide === 'p2' ? `${p2Display} won (${s.p2Wins}-${s.p1Wins})`
        : `Draw (${s.p1Wins}-${s.p2Wins})`;
      next.history = [{ match: `${p1Display} vs ${p2Display}`, result: resLabel, stage: STAGE_NAMES[s.stage].replace(/Stage \d+: /, '') }, ...next.history].slice(0, 10);
      try { localStorage.setItem('sf_leaderboard_v1', JSON.stringify(next)); } catch {}
      return next;
    });
  }

  function initRound(roundNum) {
    const s = simRef.current;
    s.currentRound = roundNum;
    s.p1 = createFighter({ ...FIGHTERS[s.p1Key], x: 170, dir: 1 });
    s.p2 = createFighter({ ...FIGHTERS[s.p2Key], x: 510, dir: -1 });
    s.timer = 93;
    s.lastSecond = performance.now();
    s.shake = 0;
    s.koWinner = '';
    s.roundOver = false;
    s.roundPauseFrames = 0;
    s.particles = [];
    s.projectiles = [];
    s.shockwaves = [];
    s.floatingTexts = [];
    s.afterImages = [];
    s.roundBannerText = roundNum === 3 ? 'FINAL ROUND 3 — FIGHT!' : `ROUND ${roundNum} — FIGHT!`;
    s.roundBannerTimer = 55;
    setSuperReady(false);
  }

  function resetGame(fromRemote = false) {
    const s = simRef.current;
    if (!s) return;
    s.p1Wins = 0; s.p2Wins = 0; s.p1MaxCombo = 0; s.p2MaxCombo = 0; s.p1KOs = 0; s.p2KOs = 0;
    s.gameOver = false; s.koSettleFrames = 0;
    setGameOverState(false);
    initRound(1);
    s.roundBannerText = ''; s.roundBannerTimer = 0;
    stopLoop(true);
    if (!fromRemote && s.gameMode === 'online') emitOnline({ type: 'reset' });
  }

  function stopLoop(fromRemote = false) {
    const s = simRef.current;
    if (!s) return;
    s.isPlaying = false;
    s.keys = { left: false, right: false, block: false };
    s.p2Keys = { left: false, right: false, block: false };
    audioRef.current?.stopBGM();
    if (s.rafId) { cancelAnimationFrame(s.rafId); s.rafId = null; }
    setIsPlaying(false);
    if (!fromRemote && s.gameMode === 'online') emitOnline({ type: 'pause' });
    drawScene();
  }

  function startLoop(fromRemote = false) {
    const s = simRef.current;
    if (!s) return;
    if (!fromRemote && s.gameOver) resetGame(false);
    if (s.currentRound === 1 && s.p1Wins === 0 && s.p2Wins === 0 && s.p1.hp === s.p1.maxHp && s.timer === 93) {
      s.roundBannerText = 'ROUND 1 — FIGHT!';
      s.roundBannerTimer = 50;
    }
    s.isPlaying = true;
    s.lastSecond = performance.now();
    setIsPlaying(true);
    audioRef.current?.startBGM();
    if (!fromRemote && s.gameMode === 'online') emitOnline({ type: 'start' });
    if (!s.rafId) {
      const tick = () => {
        if (!s.isPlaying) { s.rafId = null; return; }
        updateScene();
        drawScene();
        if (s.isPlaying) s.rafId = requestAnimationFrame(tick);
        else s.rafId = null;
      };
      s.rafId = requestAnimationFrame(tick);
    }
  }

  function spawnSparks(x, y, color, count = 12) {
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      s.particles.push({ x, y, vx: (Math.random() - 0.5) * 9, vy: (Math.random() - 0.75) * 7, size: 2 + Math.random() * 3, life: 14 + Math.random() * 12, color });
    }
  }

  function spawnDust(x, dir) {
    const s = simRef.current;
    for (let i = 0; i < 5; i++) {
      s.particles.push({ x: x + (Math.random() - 0.5) * 16, y: FLOOR_Y - 2, vx: -dir * (1 + Math.random() * 2.5), vy: -Math.random() * 1.6, size: 4 + Math.random() * 4, life: 12 + Math.random() * 8, color: 'rgba(226, 232, 240, 0.45)' });
    }
  }

  function triggerAction(f, action, fromRemote = false) {
    const s = simRef.current;
    if (!f || !s || !s.isPlaying || s.roundOver || s.gameOver || f.state === 'hit' || f.state === 'ko') return;
    if (s.gameMode === 'online' && !fromRemote) {
      const isMine = (s.onlineRole === 'host' && f === s.p1) || (s.onlineRole === 'guest' && f === s.p2);
      if (!isMine) return;
      emitOnline({ type: 'input', action });
    }
    if (action === 'jump' && f.y >= FLOOR_Y) {
      f.vy = f.jumpPower; f.state = 'jump'; spawnDust(f.x, f.dir); audioRef.current?.whoosh('dodge'); return;
    }
    if (action === 'dodge' && f.y >= FLOOR_Y && f.cooldown <= 6) {
      f.state = 'dodge'; f.stateTimer = 14; f.cooldown = 18;
      f.vx = -f.dir * (f.key === 'chunli' ? 10 : 8.5);
      spawnDust(f.x, -f.dir);
      s.afterImages.push({ x: f.x, y: f.y, giMain: f.giMain, life: 10 });
      s.floatingTexts.push({ x: f.x, y: f.y - 105, text: 'DODGE!', color: '#38bdf8', life: 24 });
      audioRef.current?.whoosh('dodge');
      return;
    }
    if (action === 'super') {
      if (f.superMeter < 100) return;
      f.superMeter = 0; f.state = 'special'; f.stateTimer = 28; f.cooldown = 34; s.shake = 7;
      if (f.key === 'akuma') f.vx = f.dir * 9;
      s.afterImages.push({ x: f.x, y: f.y, giMain: '#facc15', life: 16 });
      s.floatingTexts.push({ x: f.x, y: f.y - 115, text: '⚡ SUPER!', color: '#fde047', life: 36 });
      audioRef.current?.superMove();
      const myF = getMyOnlineControls().fighter;
      if (f === myF) setSuperReady(false);
      const shots = f.key === 'chunli' ? 3 : 1;
      for (let i = 0; i < shots; i++) {
        s.projectiles.push({
          owner: f, x: f.x + f.dir * (46 + i * 22), y: f.y - (56 + i * 8),
          vx: f.dir * (f.key === 'chunli' ? 11.5 : 10.5),
          color: f.key === 'chunli' ? '#22d3ee' : '#fde047', outer: f.projOuter, r: f.key === 'chunli' ? 16 : 26, isSuper: true,
        });
      }
      return;
    }
    if (f.cooldown > 0) return;
    if (action === 'punch') {
      f.state = 'punch'; f.stateTimer = 15; f.cooldown = Math.max(10, 16 - f.cooldownBonus); f.hitDealt = false; f.vx = f.dir * 2.4; audioRef.current?.whoosh('punch');
    } else if (action === 'kick') {
      f.state = 'kick'; f.stateTimer = 19; f.cooldown = Math.max(14, 22 - f.cooldownBonus); f.hitDealt = false; f.vx = f.dir * 3.0; audioRef.current?.whoosh('kick');
    } else if (action === 'special') {
      f.state = 'special'; f.stateTimer = 22; f.cooldown = Math.max(28, 38 - f.cooldownBonus); f.hitDealt = false; audioRef.current?.special();
      s.projectiles.push({ owner: f, x: f.x + f.dir * 42, y: f.y - 62, vx: f.dir * (f.key === 'guile' ? 8.4 : 7.2), color: f.projColor, outer: f.projOuter, r: f.key === 'guile' ? 20 : 15, isSuper: false });
    }
  }

  function finishRound(winnerSide, winnerName) {
    const s = simRef.current;
    if (s.roundOver || s.gameOver) return;
    s.roundOver = true;
    s.koWinner = winnerName;
    audioRef.current?.ko();
    if (winnerSide === 'p1') s.p1Wins++;
    else if (winnerSide === 'p2') s.p2Wins++;

    if (s.currentRound === 1) {
      s.roundBannerText = winnerSide === 'draw' ? 'ROUND 1 DRAW!' : `ROUND 1 — ${winnerName} WINS!`;
      s.roundBannerTimer = 68;
      s.roundPauseFrames = 68;
    } else if (s.currentRound === 2) {
      if (s.p1Wins === s.p2Wins) {
        s.roundBannerText = '1-1 TIE! FINAL ROUND 3!';
        s.roundBannerTimer = 75;
        s.roundPauseFrames = 75;
      } else {
        const matchSide = s.p1Wins > s.p2Wins ? 'p1' : 'p2';
        s.koWinner = matchSide === 'p1' ? s.p1.name : s.p2.name;
        s.gameOver = true;
        setGameOverState(true);
        s.koSettleFrames = 40;
        recordMatch(matchSide);
      }
    } else {
      let matchSide = winnerSide;
      if (winnerSide === 'draw') {
        matchSide = s.p1Wins === s.p2Wins ? 'draw' : (s.p1Wins > s.p2Wins ? 'p1' : 'p2');
        s.koWinner = matchSide === 'draw' ? 'DRAW' : (matchSide === 'p1' ? s.p1.name : s.p2.name);
      } else {
        matchSide = s.p1Wins > s.p2Wins ? 'p1' : (s.p2Wins > s.p1Wins ? 'p2' : winnerSide);
        s.koWinner = matchSide === 'p1' ? s.p1.name : s.p2.name;
      }
      s.gameOver = true;
      setGameOverState(true);
      s.koSettleFrames = 40;
      recordMatch(matchSide);
    }
  }

  function applyImpact(attacker, defender, heavy, isSuper = false) {
    const s = simRef.current;
    if (s.roundOver || s.gameOver) return;
    const blocking = defender.state === 'block' || (defender === s.p1 && s.keys.block) || (defender === s.p2 && s.p2Keys.block);
    if (defender.state === 'dodge') return;
    if (blocking && !isSuper) {
      defender.hp = Math.max(1, defender.hp - defender.blockChip);
      defender.superMeter = Math.min(100, defender.superMeter + 10);
      attacker.superMeter = Math.min(100, attacker.superMeter + 8);
      const myF = getMyOnlineControls().fighter;
      if (myF && myF.superMeter >= 100) setSuperReady(true);
      defender.vx = attacker.dir * (heavy ? 4.2 : 2.6);
      spawnSparks(defender.x - defender.dir * 12, defender.y - 62, '#38bdf8', 10);
      s.shockwaves.push({ x: defender.x - defender.dir * 10, y: defender.y - 62, r: 6, maxR: 26, color: '#38bdf8', life: 10 });
      s.floatingTexts.push({ x: defender.x, y: defender.y - 108, text: 'BLOCK!', color: '#38bdf8', life: 22 });
      audioRef.current?.block();
      return;
    }
    if (defender.comboTimer > 0) attacker.comboCount++;
    else attacker.comboCount = 1;
    defender.comboTimer = 48;
    if (attacker === s.p1) s.p1MaxCombo = Math.max(s.p1MaxCombo, attacker.comboCount);
    else s.p2MaxCombo = Math.max(s.p2MaxCombo, attacker.comboCount);

    const comboBonus = Math.min(8, (attacker.comboCount - 1) * 2);
    const baseDmg = isSuper ? (attacker.key === 'chunli' ? 12 : 28) : Math.round((heavy ? 14 : 9) * (heavy ? attacker.kickMult : attacker.powerMult));
    const dmg = baseDmg + comboBonus;
    defender.hp = Math.max(0, defender.hp - dmg);
    attacker.superMeter = Math.min(100, attacker.superMeter + (isSuper ? 0 : 20));
    defender.superMeter = Math.min(100, defender.superMeter + 12);
    const myF = getMyOnlineControls().fighter;
    if (myF && myF.superMeter >= 100) setSuperReady(true);
    defender.flash = 6;
    defender.vx = attacker.dir * (isSuper ? 12 : (heavy ? 8.5 : 5.2));
    s.shake = isSuper ? 10 : (heavy ? 6 : 3);
    spawnSparks(defender.x, defender.y - 60, isSuper ? '#c084fc' : (heavy ? '#f97316' : '#fde047'), isSuper ? 26 : (heavy ? 18 : 12));
    s.shockwaves.push({ x: defender.x, y: defender.y - 60, r: 8, maxR: isSuper ? 60 : (heavy ? 42 : 28), color: isSuper ? '#fde047' : (heavy ? '#fb923c' : '#fde047'), life: 14 });
    audioRef.current?.hit(heavy || isSuper);

    s.floatingTexts.push({ x: defender.x, y: defender.y - 94, text: `-${dmg}${isSuper ? '!' : ''}`, color: isSuper ? '#f472b6' : '#fb7185', life: 28 });
    if (attacker.comboCount >= 2) {
      s.floatingTexts.push({ x: attacker.x, y: attacker.y - 118, text: `${attacker.comboCount} HIT COMBO!`, color: '#fde047', life: 32 });
    }

    if (defender.hp <= 0) {
      defender.state = 'ko'; defender.stateTimer = 9999; defender.vy = -6;
      if (attacker === s.p1) s.p1KOs++; else s.p2KOs++;
      finishRound(attacker === s.p1 ? 'p1' : 'p2', attacker.name);
    } else {
      defender.state = 'hit'; defender.stateTimer = 13;
    }
  }

  function updateFighter(f, opp, isPlayer) {
    const s = simRef.current;
    if (f.flash > 0) f.flash--;
    if (f.cooldown > 0) f.cooldown--;
    if (f.comboTimer > 0) f.comboTimer--;
    if (f.stateTimer > 0 && f.state !== 'ko') {
      f.stateTimer--;
      if (f.stateTimer === 0) f.state = f.y < FLOOR_Y ? 'jump' : 'idle';
    }
    if (f.state !== 'ko' && f.state !== 'hit') f.dir = opp.x >= f.x ? 1 : -1;

    if (s.roundOver || s.gameOver) {
      f.vx *= 0.85;
      if (f.state !== 'ko') f.state = 'idle';
    } else if ((isPlayer || s.gameMode !== '1p') && !['punch', 'kick', 'special', 'hit', 'ko', 'dodge'].includes(f.state)) {
      const ctrl = isPlayer ? s.keys : s.p2Keys;
      if (ctrl.block && f.y >= FLOOR_Y) { f.state = 'block'; f.vx *= 0.65; }
      else if (ctrl.left) { f.vx = -f.moveSpeed; if (f.y >= FLOOR_Y) f.state = 'walk'; }
      else if (ctrl.right) { f.vx = f.moveSpeed; if (f.y >= FLOOR_Y) f.state = 'walk'; }
      else { f.vx *= 0.72; if (f.y >= FLOOR_Y) f.state = 'idle'; }
    } else if (!isPlayer && s.gameMode === '1p' && !['punch', 'kick', 'special', 'hit', 'ko', 'dodge'].includes(f.state)) {
      const dist = opp.x - f.x;
      const absD = Math.abs(dist);
      const spd = f.aiSpeed + (s.stage - 1) * 0.2;
      if (opp.state === 'special' && absD < 140 && Math.random() < 0.08) triggerAction(f, 'jump');
      else if (absD > 165) {
        f.vx = Math.sign(dist) * spd; if (f.y >= FLOOR_Y) f.state = 'walk';
        if (Math.random() < 0.018) triggerAction(f, 'special');
      } else if (absD > 78) {
        f.vx = Math.sign(dist) * spd; if (f.y >= FLOOR_Y) f.state = 'walk';
        if (Math.random() < 0.032) triggerAction(f, 'kick');
        else if (Math.random() < 0.015) triggerAction(f, 'dodge');
      } else {
        f.vx *= 0.72;
        if ((opp.state === 'punch' || opp.state === 'kick') && Math.random() < 0.42) { f.state = 'block'; f.stateTimer = 14; }
        else if (Math.random() < 0.05) triggerAction(f, Math.random() < 0.55 ? 'punch' : 'kick');
        else if (Math.random() < 0.015) triggerAction(f, 'dodge');
        else if (f.y >= FLOOR_Y) f.state = 'idle';
      }
    } else {
      f.vx *= 0.86;
    }

    if ((f.state === 'punch' || f.state === 'kick') && !f.hitDealt && f.stateTimer > 5) {
      const reach = f.state === 'kick' ? 84 : 68;
      const dx = (opp.x - f.x) * f.dir;
      const dy = Math.abs(opp.y - f.y);
      if (dx > -6 && dx <= reach && dy < 60 && opp.state !== 'ko') {
        f.hitDealt = true;
        applyImpact(f, opp, f.state === 'kick');
      }
    }

    f.vy += GRAVITY;
    f.x += f.vx;
    f.y += f.vy;
    if (f.y >= FLOOR_Y) { f.y = FLOOR_Y; f.vy = 0; if (f.state === 'jump') f.state = 'idle'; }
    f.x = Math.max(46, Math.min(W - 46, f.x));
  }

  function updateScene() {
    const s = simRef.current;
    const now = performance.now();
    if (!s.roundOver && !s.gameOver && now - s.lastSecond >= 1000) {
      s.lastSecond = now;
      s.timer = Math.max(0, s.timer - 1);
      if (s.timer === 0) {
        const side = s.p1.hp === s.p2.hp ? 'draw' : (s.p1.hp > s.p2.hp ? 'p1' : 'p2');
        finishRound(side, side === 'draw' ? 'DRAW' : (side === 'p1' ? s.p1.name : s.p2.name));
      }
    }
    if (s.shake > 0) s.shake = s.shake * 0.78 < 0.2 ? 0 : s.shake * 0.78;
    if (s.roundBannerTimer > 0) s.roundBannerTimer--;

    updateFighter(s.p1, s.p2, true);
    updateFighter(s.p2, s.p1, false);

    // Host authoritative state sync in Online mode (~66ms WS / ~165ms HTTP)
    if (s.gameMode === 'online' && s.onlineRole === 'host') {
      const interval = transportRef.current === 'http' ? 10 : 4;
      s.syncTick = (s.syncTick + 1) % interval;
      if (s.syncTick === 0) emitStateSync();
    }

    if (s.roundOver && !s.gameOver && s.roundPauseFrames > 0) {
      s.roundPauseFrames--;
      if (s.roundPauseFrames === 0) initRound(s.currentRound + 1);
    }
    if (s.gameOver && s.koSettleFrames > 0) {
      s.koSettleFrames--;
      if (s.koSettleFrames === 0) stopLoop();
    }

    const dx = s.p2.x - s.p1.x;
    if (Math.abs(dx) < 42 && Math.abs(s.p1.y - s.p2.y) < 70 && s.p1.state !== 'ko' && s.p2.state !== 'ko') {
      const push = (42 - Math.abs(dx)) * 0.5;
      const sign = dx >= 0 ? 1 : -1;
      s.p1.x = Math.max(46, s.p1.x - sign * push);
      s.p2.x = Math.min(W - 46, s.p2.x + sign * push);
    }

    for (let i = s.projectiles.length - 1; i >= 0; i--) {
      const pr = s.projectiles[i];
      pr.x += pr.vx;
      const target = pr.owner === s.p1 ? s.p2 : s.p1;
      if (target.state !== 'ko' && Math.abs(pr.x - target.x) < (pr.isSuper ? 38 : 30) && Math.abs(pr.y - (target.y - 55)) < 48) {
        applyImpact(pr.owner, target, true, pr.isSuper);
        s.projectiles.splice(i, 1);
        continue;
      }
      if (pr.x < -30 || pr.x > W + 30) s.projectiles.splice(i, 1);
    }

    for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
      s.floatingTexts[i].y -= 0.7;
      if (--s.floatingTexts[i].life <= 0) s.floatingTexts.splice(i, 1);
    }
    for (let i = s.afterImages.length - 1; i >= 0; i--) {
      if (--s.afterImages[i].life <= 0) s.afterImages.splice(i, 1);
    }
    if (s.stage === 3 && Math.random() < 0.01) { s.lightningAlpha = 0.55; s.boltX = 140 + Math.random() * 400; }
    if (s.lightningAlpha > 0) s.lightningAlpha *= 0.84;

    if (navigator.getGamepads) {
      const pads = navigator.getGamepads();
      [0, 1].forEach((idx) => {
        const pad = pads[idx];
        if (!pad) return;
        let fighter = null;
        let ctrl = null;
        if (s.gameMode === 'online') {
          if (idx !== 0) return;
          const mine = getMyOnlineControls();
          fighter = mine.fighter;
          ctrl = mine.keys;
        } else {
          fighter = idx === 0 ? s.p1 : (s.gameMode === '2p' ? s.p2 : null);
          ctrl = idx === 0 ? s.keys : s.p2Keys;
        }
        if (!fighter || !ctrl) return;
        const ax = pad.axes[0] || 0;
        const nextL = ax < -0.35 || !!pad.buttons[14]?.pressed;
        const nextR = ax > 0.35 || !!pad.buttons[15]?.pressed;
        const nextB = !!(pad.buttons[13]?.pressed || pad.buttons[4]?.pressed);
        if (nextL !== ctrl.left) { ctrl.left = nextL; emitOnline({ type: 'input', hold: 'left', val: nextL }); }
        if (nextR !== ctrl.right) { ctrl.right = nextR; emitOnline({ type: 'input', hold: 'right', val: nextR }); }
        if (nextB !== ctrl.block) { ctrl.block = nextB; emitOnline({ type: 'input', hold: 'block', val: nextB }); }
        const taps = { jump: pad.buttons[12]?.pressed || pad.buttons[1]?.pressed, punch: pad.buttons[2]?.pressed, kick: pad.buttons[0]?.pressed, special: pad.buttons[3]?.pressed, super: pad.buttons[5]?.pressed, dodge: pad.buttons[6]?.pressed };
        const cache = idx === 0 ? s.prevPad.p1 : s.prevPad.p2;
        Object.entries(taps).forEach(([act, pressed]) => {
          if (pressed && !cache[act]) triggerAction(fighter, act);
          cache[act] = !!pressed;
        });
      });
    }

    for (let i = s.particles.length - 1; i >= 0; i--) {
      const pt = s.particles[i]; pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.22;
      if (--pt.life <= 0) s.particles.splice(i, 1);
    }
    for (let i = s.shockwaves.length - 1; i >= 0; i--) {
      const sw = s.shockwaves[i]; sw.r += (sw.maxR - sw.r) * 0.35;
      if (--sw.life <= 0) s.shockwaves.splice(i, 1);
    }
    if (s.stage === 1) {
      for (const p of s.petals) { p.x += p.vx; p.y += p.vy; if (p.y > FLOOR_Y) { p.y = 0; p.x = Math.random() * W; } if (p.x < 0) p.x = W; }
    } else if (s.stage === 3) {
      for (const d of s.rainDrops) { d.y += d.spd; d.x -= 1.4; if (d.y > FLOOR_Y) { d.y = 0; d.x = Math.random() * W; } if (d.x < 0) d.x = W; }
    } else if (s.stage === 5) {
      for (const em of s.embers) { em.y += em.vy; em.x += Math.sin(now * 0.005 + em.y) * 0.4; if (em.y < 30) { em.y = FLOOR_Y - 4; em.x = Math.random() * W; } }
    }
  }

  function drawScene() {
    const canvas = canvasRef.current;
    const s = simRef.current;
    if (!canvas || !s) return;
    const ctx = canvas.getContext('2d');
    const t = performance.now();

    const drawLimb = (x1, y1, x2, y2, w1, w2, c1, c2) => {
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const nx = -Math.sin(ang); const ny = Math.cos(ang);
      const g = ctx.createLinearGradient(x1, y1, x2, y2);
      g.addColorStop(0, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(x1 + nx * w1, y1 + ny * w1); ctx.lineTo(x2 + nx * w2, y2 + ny * w2);
      ctx.lineTo(x2 - nx * w2, y2 - ny * w2); ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
      ctx.closePath(); ctx.fill();
    };

    const drawFighter = (f) => {
      ctx.save(); ctx.translate(f.x, f.y);
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      const sc = Math.max(0.4, 1 - (FLOOR_Y - f.y) / 160);
      ctx.beginPath(); ctx.ellipse(0, 3, 30 * sc, 8 * sc, 0, 0, Math.PI * 2); ctx.fill();
      ctx.scale(f.dir, 1);
      if (f.state === 'ko') { ctx.translate(0, -14); ctx.rotate(-Math.PI / 2); }
      const bob = f.state === 'idle' ? Math.sin(t * 0.008) * 2.5 : f.state === 'walk' ? Math.abs(Math.sin(t * 0.018)) * -3 : 0;
      ctx.rotate(f.state === 'punch' ? 0.14 : f.state === 'kick' ? -0.18 : f.state === 'dodge' ? -0.22 : f.state === 'hit' ? -0.25 : 0.04);
      const stride = f.state === 'walk' ? Math.sin(t * 0.022) * 16 : 0;
      const hipY = -44 + bob; const shoulderY = -84 + bob;

      if (f.state === 'kick') {
        drawLimb(-6, hipY, -10, -22, 10, 8, f.giShadow, f.giShadow);
        drawLimb(-10, -22, -12, -3, 7, 5, f.skinShadow, f.skinShadow);
        ctx.fillStyle = f.skinShadow; ctx.fillRect(-16, -4, 14, 5);
        drawLimb(6, hipY - 2, 32, hipY - 12, 11, 8, f.giMain, f.giShadow);
        drawLimb(32, hipY - 12, 66, hipY - 20, 8, 5, f.skinMain, f.skinShadow);
        ctx.fillStyle = f.skinMain; ctx.beginPath(); ctx.ellipse(68, hipY - 21, 8, 5, -0.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(10, hipY, 58, -0.5, 0.15); ctx.stroke();
      } else {
        const bx = -14 - stride; const fx = 15 + stride;
        drawLimb(-6, hipY, bx, -20, 11, 8, f.giShadow, f.giShadow); drawLimb(bx, -20, bx - 3, -3, 7, 5, f.skinShadow, f.skinShadow);
        ctx.fillStyle = f.skinShadow; ctx.fillRect(bx - 8, -4, 14, 5);
        drawLimb(6, hipY, fx, -20, 11, 9, f.giMain, f.giShadow); drawLimb(fx, -20, fx + 2, -3, 7, 5, f.skinMain, f.skinShadow);
        ctx.fillStyle = f.skinMain; ctx.fillRect(fx - 3, -4, 15, 5);
      }

      if (f.state === 'special') drawLimb(2, shoulderY + 4, 24, shoulderY + 12, 7, 6, f.skinShadow, f.skinShadow);
      else if (f.state === 'block') drawLimb(4, shoulderY + 4, 18, shoulderY - 6, 7, 6, f.skinShadow, f.skinShadow);
      else { drawLimb(-6, shoulderY + 2, 12, shoulderY + 16, 7, 6, f.skinShadow, f.skinShadow); drawLimb(12, shoulderY + 16, 22, shoulderY + 8, 6, 5, f.skinShadow, f.skinShadow); }

      const giGrad = ctx.createLinearGradient(-16, shoulderY, 16, hipY);
      giGrad.addColorStop(0, f.giMain); giGrad.addColorStop(1, f.giShadow);
      ctx.fillStyle = giGrad; ctx.beginPath();
      ctx.moveTo(-17, shoulderY); ctx.lineTo(17, shoulderY); ctx.lineTo(14, hipY + 4); ctx.lineTo(-14, hipY + 4); ctx.closePath(); ctx.fill();

      ctx.fillStyle = f.skinMain; ctx.beginPath(); ctx.moveTo(-6, shoulderY); ctx.lineTo(8, shoulderY); ctx.lineTo(2, shoulderY + 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = f.beltColor; ctx.fillRect(-14, hipY - 4, 28, 6);

      ctx.fillStyle = f.skinMain; ctx.beginPath(); ctx.ellipse(2, shoulderY - 14, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e293b'; ctx.fillRect(4, shoulderY - 16, 6, 2.5);
      ctx.fillStyle = f.hairColor;
      if (f.hairStyle === 'spiky') {
        ctx.beginPath(); ctx.moveTo(-10, shoulderY - 18); ctx.lineTo(-14, shoulderY - 26); ctx.lineTo(-5, shoulderY - 24);
        ctx.lineTo(-2, shoulderY - 31); ctx.lineTo(4, shoulderY - 25); ctx.lineTo(12, shoulderY - 29); ctx.lineTo(10, shoulderY - 18); ctx.closePath(); ctx.fill();
      } else if (f.hairStyle === 'flattop') {
        ctx.beginPath(); ctx.moveTo(-11, shoulderY - 18); ctx.lineTo(-15, shoulderY - 31); ctx.lineTo(14, shoulderY - 33); ctx.lineTo(10, shoulderY - 18); ctx.closePath(); ctx.fill();
      } else if (f.hairStyle === 'buns') {
        ctx.beginPath(); ctx.arc(1, shoulderY - 19, 12, Math.PI * 0.92, Math.PI * 2.05); ctx.fill();
        ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(-9, shoulderY - 25, 7, 0, Math.PI * 2); ctx.arc(9, shoulderY - 25, 6, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(1, shoulderY - 19, 12, Math.PI * 0.92, Math.PI * 2.05); ctx.fill();
      }
      if (f.bandana) {
        ctx.fillStyle = f.bandana; ctx.fillRect(-10, shoulderY - 22, 23, 4.5);
        const tw = Math.sin(t * 0.015) * 4;
        ctx.beginPath(); ctx.moveTo(-10, shoulderY - 20); ctx.lineTo(-28, shoulderY - 16 + tw); ctx.lineTo(-24, shoulderY - 11 + tw); ctx.closePath(); ctx.fill();
      }
      if (f.state === 'punch') {
        drawLimb(4, shoulderY + 4, 30, shoulderY + 4, 8, 7, f.skinMain, f.skinShadow);
        drawLimb(30, shoulderY + 4, 54, shoulderY + 4, 7, 5.5, f.skinMain, f.skinShadow);
        ctx.fillStyle = f.gloves; ctx.beginPath(); ctx.arc(57, shoulderY + 4, 7, 0, Math.PI * 2); ctx.fill();
      } else if (f.state === 'special') {
        drawLimb(2, shoulderY + 5, 28, shoulderY + 14, 8, 6, f.skinMain, f.skinShadow);
        ctx.fillStyle = f.gloves; ctx.beginPath(); ctx.arc(31, shoulderY + 14, 6.5, 0, Math.PI * 2); ctx.fill();
      } else if (f.state === 'block') {
        drawLimb(-2, shoulderY + 8, 14, shoulderY + 14, 8, 7, f.skinMain, f.skinShadow);
        drawLimb(14, shoulderY + 14, 16, shoulderY - 10, 7, 6, f.skinMain, f.skinShadow);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(16, shoulderY + 4, 24, -1.1, 1.1); ctx.stroke();
      } else {
        drawLimb(-4, shoulderY + 5, 8, shoulderY + 20, 8, 6.5, f.skinMain, f.skinShadow);
        drawLimb(8, shoulderY + 20, 22, shoulderY + 10, 6.5, 5.5, f.skinMain, f.skinShadow);
        ctx.fillStyle = f.gloves; ctx.beginPath(); ctx.arc(24, shoulderY + 9, 6, 0, Math.PI * 2); ctx.fill();
      }
      if (f.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(-26, -108, 60, 110); }
      ctx.restore();
    };

    ctx.save();
    if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake * 2, (Math.random() - 0.5) * s.shake * 2);

    if (s.stage === 1) {
      const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
      sky.addColorStop(0, '#31102f'); sky.addColorStop(0.55, '#b45309'); sky.addColorStop(1, '#fdba74');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, FLOOR_Y);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.88)'; ctx.beginPath(); ctx.arc(W / 2, 155, 48, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#290f07'; ctx.fillRect(92, 168, 64, 70);
      ctx.beginPath(); ctx.moveTo(76, 170); ctx.lineTo(124, 146); ctx.lineTo(172, 170); ctx.fill();
      ctx.fillStyle = '#fbcfe8';
      for (const p of s.petals) { ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.6, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#5c2808'; ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, FLOOR_Y); ctx.lineTo(W, FLOOR_Y); ctx.stroke();
    } else if (s.stage === 2) {
      const sky = ctx.createLinearGradient(0, 0, 0, 170);
      sky.addColorStop(0, '#1e1b4b'); sky.addColorStop(0.6, '#7e22ce'); sky.addColorStop(1, '#f97316');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 170);
      const sea = ctx.createLinearGradient(0, 170, 0, FLOOR_Y);
      sea.addColorStop(0, '#ea580c'); sea.addColorStop(0.4, '#1e3a8a'); sea.addColorStop(1, '#0f172a');
      ctx.fillStyle = sea; ctx.fillRect(0, 170, W, FLOOR_Y - 170);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(260, 152, 150, 18); ctx.fillRect(325, 112, 5, 42);
      ctx.fillStyle = '#3f200d'; ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    } else if (s.stage === 3) {
      const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
      sky.addColorStop(0, '#020617'); sky.addColorStop(1, '#1e293b');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, FLOOR_Y);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.9)'; ctx.beginPath(); ctx.arc(540, 88, 26, 0, Math.PI * 2); ctx.fill();
      if (s.lightningAlpha > 0.15) {
        ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 3; ctx.beginPath();
        ctx.moveTo(s.boltX, 0); ctx.lineTo(s.boltX - 18, 65); ctx.lineTo(s.boltX + 12, 120); ctx.lineTo(s.boltX - 14, 195); ctx.stroke();
      }
      ctx.fillStyle = '#1e293b'; ctx.fillRect(68, 96, 36, FLOOR_Y - 96); ctx.fillRect(576, 96, 36, FLOOR_Y - 96);
      [86, 594].forEach((tx) => {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.9)'; ctx.beginPath(); ctx.ellipse(tx, 156, 10, 16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.ellipse(tx, 159, 4.5, 9, 0, 0, Math.PI * 2); ctx.fill();
      });
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.38)'; ctx.lineWidth = 1;
      for (const d of s.rainDrops) { ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 2.5, d.y + d.len); ctx.stroke(); }
      ctx.fillStyle = '#1e293b'; ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
      ctx.strokeStyle = '#64748b'; ctx.beginPath(); ctx.moveTo(0, FLOOR_Y); ctx.lineTo(W, FLOOR_Y); ctx.stroke();
    } else if (s.stage === 4) {
      const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
      sky.addColorStop(0, '#090218'); sky.addColorStop(1, '#3b0764');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, FLOOR_Y);
      ctx.strokeStyle = '#ec4899'; ctx.strokeRect(272, 112, 136, 32);
      ctx.fillStyle = '#f472b6'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center'; ctx.fillText('CYBER ARENA', W / 2, 133);
      ctx.fillStyle = '#020617'; ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
      ctx.strokeStyle = '#22d3ee'; ctx.beginPath(); ctx.moveTo(0, FLOOR_Y); ctx.lineTo(W, FLOOR_Y); ctx.stroke();
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
      sky.addColorStop(0, '#180505'); sky.addColorStop(1, '#ea580c');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, FLOOR_Y);
      ctx.fillStyle = '#fde047';
      for (const em of s.embers) ctx.fillRect(em.x, em.y, em.size, em.size);
      ctx.fillStyle = '#1c0f0a'; ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
      ctx.strokeStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(0, FLOOR_Y); ctx.lineTo(W, FLOOR_Y); ctx.stroke();
    }

    if (s.lightningAlpha > 0.02) { ctx.fillStyle = `rgba(226,232,240,${s.lightningAlpha})`; ctx.fillRect(0, 0, W, FLOOR_Y); }
    for (const ai of s.afterImages) { ctx.save(); ctx.globalAlpha = (ai.life / 16) * 0.4; ctx.fillStyle = ai.giMain; ctx.fillRect(ai.x - 14, ai.y - 86, 28, 60); ctx.restore(); }

    drawFighter(s.p1);
    drawFighter(s.p2);

    for (const pr of s.projectiles) {
      const g = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, pr.r * 1.4);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, pr.color); g.addColorStop(1, pr.outer);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * 1.4, 0, Math.PI * 2); ctx.fill();
    }
    for (const sw of s.shockwaves) { ctx.strokeStyle = sw.color; ctx.globalAlpha = sw.life / 12; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
    for (const pt of s.particles) { ctx.fillStyle = pt.color; ctx.fillRect(pt.x, pt.y, pt.size, pt.size); }
    for (const ft of s.floatingTexts) { ctx.save(); ctx.globalAlpha = Math.min(1, ft.life / 15); ctx.fillStyle = ft.color; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(ft.text, ft.x, ft.y); ctx.restore(); }
    ctx.restore();

    // HUD: STREET FIGHTER GAME above timer + P1 & P2 Portraits + Player Names + Life + Super + Rounds
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)'; ctx.fillRect(W / 2 - 96, 6, 192, 54);
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.5; ctx.strokeRect(W / 2 - 96, 6, 192, 54);
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('STREET FIGHTER GAME', W / 2, 20);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 19px monospace'; ctx.fillText(String(s.timer).padStart(2, '0'), W / 2, 40);
    ctx.fillStyle = s.currentRound === 3 ? '#fb7185' : '#38bdf8'; ctx.font = 'bold 10px sans-serif';
    ctx.fillText(s.currentRound === 3 ? 'FINAL ROUND 3' : `ROUND ${s.currentRound} / 2`, W / 2, 54);

    const drawPortrait = (f, x, y) => {
      const im = f.key === 'ryu' ? imgsRef.current.ryu : f.key === 'ken' ? imgsRef.current.ken : null;
      if (im && im.complete) { ctx.drawImage(im, x, y, 40, 40); return; }
      ctx.fillStyle = f.giShadow; ctx.fillRect(x, y, 40, 40);
      ctx.fillStyle = f.skinMain; ctx.beginPath(); ctx.arc(x + 20, y + 22, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = f.hairColor; ctx.fillRect(x + 10, y + 7, 20, 10);
    };

    const p1Label = s.gameMode === 'online' && s.hostName && s.hostName !== 'PLAYER 1'
      ? `${s.hostName.toUpperCase()} (${s.p1.name})`
      : s.p1.name;
    const p2Label = s.gameMode === 'online' && s.guestName && s.guestName !== 'PLAYER 2'
      ? `${s.guestName.toUpperCase()} (${s.p2.name})`
      : s.p2.name;

    // Left HUD
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'; ctx.fillRect(12, 6, 224, 54);
    ctx.strokeStyle = '#38bdf8'; ctx.strokeRect(12, 6, 224, 54);
    drawPortrait(s.p1, 16, 12);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(p1Label.slice(0, 19), 62, 21);
    for (let r = 0; r < 2; r++) { ctx.fillStyle = r < s.p1Wins ? '#facc15' : '#334155'; ctx.beginPath(); ctx.arc(204 + r * 14, 17, 4.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#0f172a'; ctx.fillRect(62, 26, 164, 12);
    const r1 = Math.max(0, s.p1.hp / s.p1.maxHp);
    ctx.fillStyle = r1 > 0.35 ? '#22c55e' : '#ef4444'; ctx.fillRect(64 + (160 - 160 * r1), 28, 160 * r1, 8);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(62, 42, 164, 8);
    ctx.fillStyle = s.p1.superMeter >= 100 ? '#facc15' : '#a855f7';
    const sw1 = 162 * Math.min(1, s.p1.superMeter / 100); ctx.fillRect(63 + (162 - sw1), 43, sw1, 6);

    // Right HUD
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'; ctx.fillRect(W - 236, 6, 224, 54);
    ctx.strokeStyle = s.p2.giMain; ctx.strokeRect(W - 236, 6, 224, 54);
    drawPortrait(s.p2, W - 56, 12);
    for (let r = 0; r < 2; r++) { ctx.fillStyle = r < s.p2Wins ? '#facc15' : '#334155'; ctx.beginPath(); ctx.arc(W - 220 + r * 14, 17, 4.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'right'; ctx.fillText(p2Label.slice(0, 19), W - 62, 21);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(W - 226, 26, 164, 12);
    const r2 = Math.max(0, s.p2.hp / s.p2.maxHp);
    ctx.fillStyle = r2 > 0.35 ? '#eab308' : '#ef4444'; ctx.fillRect(W - 224, 28, 160 * r2, 8);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(W - 226, 42, 164, 8);
    ctx.fillStyle = s.p2.superMeter >= 100 ? '#facc15' : '#a855f7'; ctx.fillRect(W - 225, 43, 162 * Math.min(1, s.p2.superMeter / 100), 6);

    if (s.gameOver && !s.isPlaying) {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.62)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(s.koWinner === 'DRAW' ? `MATCH DRAW! (${s.p1Wins}-${s.p2Wins})` : `${s.currentRound === 3 ? 'FINAL ROUND! ' : ''}${s.koWinner} WINS! (${s.p1Wins}-${s.p2Wins})`, W / 2, H / 2 - 10);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 13px sans-serif';
      ctx.fillText('Click "▶ Play Again" for a rematch', W / 2, H / 2 + 18);
    } else if (!s.isPlaying) {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.34)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)'; ctx.fillRect(W / 2 - 125, H / 2 - 26, 250, 54);
      ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 2; ctx.strokeRect(W / 2 - 125, H / 2 - 26, 250, 54);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('▶ PLAY MATCH', W / 2, H / 2 - 2);
      ctx.fillStyle = '#cbd5e1'; ctx.font = '11px sans-serif';
      ctx.fillText('2 Rounds (Final Round 3 on 1-1 Tie)', W / 2, H / 2 + 17);
    } else if (s.roundBannerTimer > 0 && s.roundBannerText) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)'; ctx.fillRect(W / 2 - 165, H / 2 - 24, 330, 42);
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.5; ctx.strokeRect(W / 2 - 165, H / 2 - 24, 330, 42);
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(s.roundBannerText, W / 2, H / 2 + 4);
    }
  }

  useEffect(() => {
    const onKeyDown = (e) => {
      const s = simRef.current;
      if (!s) return;
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
      if (k === ' ' || k === 'enter') {
        if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'SELECT') return;
        if (selectOpen) { setSelectOpen(false); startLoop(); }
        else if (s.isPlaying) stopLoop();
        else startLoop();
        return;
      }
      if (!s.isPlaying) return;
      if (s.gameMode === '2p') {
        if (k === 'a') s.keys.left = true;
        if (k === 'd') s.keys.right = true;
        if (k === 's') s.keys.block = true;
        if (k === 'q') triggerAction(s.p1, 'dodge');
        if (k === 'w') triggerAction(s.p1, 'jump');
        if (k === 'f') triggerAction(s.p1, 'punch');
        if (k === 'g') triggerAction(s.p1, 'kick');
        if (k === 'h') triggerAction(s.p1, 'special');
        if (k === 't') triggerAction(s.p1, 'super');
        if (k === 'arrowleft') s.p2Keys.left = true;
        if (k === 'arrowright') s.p2Keys.right = true;
        if (k === 'arrowdown') s.p2Keys.block = true;
        if (k === '.' || k === '/') triggerAction(s.p2, 'dodge');
        if (k === 'arrowup') triggerAction(s.p2, 'jump');
        if (k === 'j') triggerAction(s.p2, 'punch');
        if (k === 'k') triggerAction(s.p2, 'kick');
        if (k === 'l') triggerAction(s.p2, 'special');
        if (k === 'u') triggerAction(s.p2, 'super');
      } else {
        const { fighter: myF, keys: myK } = getMyOnlineControls();
        if (!myF || !myK) return;
        if (k === 'a' || k === 'arrowleft') { if (!myK.left) { myK.left = true; emitOnline({ type: 'input', hold: 'left', val: true }); } }
        if (k === 'd' || k === 'arrowright') { if (!myK.right) { myK.right = true; emitOnline({ type: 'input', hold: 'right', val: true }); } }
        if (k === 's' || k === 'arrowdown') { if (!myK.block) { myK.block = true; emitOnline({ type: 'input', hold: 'block', val: true }); } }
        if (k === 'q') triggerAction(myF, 'dodge');
        if (k === 'w' || k === 'arrowup') triggerAction(myF, 'jump');
        if (k === 'j') triggerAction(myF, 'punch');
        if (k === 'k') triggerAction(myF, 'kick');
        if (k === 'l') triggerAction(myF, 'special');
        if (k === 'u') triggerAction(myF, 'super');
      }
    };
    const onKeyUp = (e) => {
      const s = simRef.current;
      if (!s) return;
      const k = e.key.toLowerCase();
      if (s.gameMode === '2p') {
        if (k === 'a') s.keys.left = false;
        if (k === 'd') s.keys.right = false;
        if (k === 's') s.keys.block = false;
        if (k === 'arrowleft') s.p2Keys.left = false;
        if (k === 'arrowright') s.p2Keys.right = false;
        if (k === 'arrowdown') s.p2Keys.block = false;
      } else {
        const { keys: myK } = getMyOnlineControls();
        if (!myK) return;
        if (k === 'a' || k === 'arrowleft') { myK.left = false; emitOnline({ type: 'input', hold: 'left', val: false }); }
        if (k === 'd' || k === 'arrowright') { myK.right = false; emitOnline({ type: 'input', hold: 'right', val: false }); }
        if (k === 's' || k === 'arrowdown') { myK.block = false; emitOnline({ type: 'input', hold: 'block', val: false }); }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => { window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); };
  }, [selectOpen]);

  const handleStageSwitch = (num) => {
    setStage(num);
    if (simRef.current) {
      simRef.current.stage = num;
      resetGame();
      emitOnline({ type: 'sync-pick', p1Key, p2Key, stage: num });
    }
  };

  const handleModeSwitch = (mode) => {
    audioRef.current?.select();
    setGameMode(mode);
    if (simRef.current) {
      simRef.current.gameMode = mode;
      resetGame();
    }
    if (mode === 'online') {
      connectRoom(roomId, myName);
      setOnlineOpen(true);
    } else {
      if (httpPollRef.current) { clearInterval(httpPollRef.current); httpPollRef.current = null; }
      socketRef.current?.disconnect();
    }
  };

  const sortedLeader = Object.values(leaderboard.fighters).sort((a, b) => b.pts - a.pts || b.wins - a.wins);
  const activeRoleBadge = gameMode === 'online'
    ? (onlineRole === 'host' ? `YOU: P1 (${hostName})` : onlineRole === 'guest' ? `YOU: P2 (${guestName})` : 'SPECTATOR')
    : null;

  return (
    <div className="w-full max-w-[1200px] mx-auto space-y-2 select-none">
      {/* Stage Bar & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-800 text-xs sm:text-sm">
        <div className="flex items-center gap-1 overflow-x-auto max-w-full pb-0.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              onClick={() => handleStageSwitch(n)}
              className={`shrink-0 px-2.5 py-1 rounded font-bold cursor-pointer ${stage === n ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 border border-slate-700 text-slate-200 hover:border-slate-500'}`}
            >
              {n}. {STAGE_NAMES[n].replace(/Stage \d+: /, '')}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (simRef.current) simRef.current.soundEnabled = next;
              if (!next) audioRef.current?.stopBGM();
              else if (simRef.current?.isPlaying) audioRef.current?.startBGM();
            }}
            className="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 font-semibold cursor-pointer"
          >
            {soundEnabled ? '🔊 Sound' : '🔇 Muted'}
          </button>
          <button
            onClick={() => {
              if (selectOpen) { setSelectOpen(false); startLoop(); }
              else if (isPlaying) stopLoop();
              else startLoop();
            }}
            className={`px-3.5 py-1 rounded font-bold text-white cursor-pointer ${isPlaying ? 'bg-rose-600' : 'bg-emerald-600'}`}
          >
            {isPlaying ? '⏸ Pause' : gameOverState ? '▶ Play Again' : '▶ Play'}
          </button>
          <button onClick={() => resetGame(false)} className="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 font-semibold cursor-pointer">
            Reset
          </button>
        </div>
      </div>

      {/* Mode Switcher, Room Badge, Dropdown & Leaderboard */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {[['1p', '1P vs CPU'], ['2p', '2P Local'], ['online', '🌐 Online Link']].map(([m, label]) => (
            <button
              key={m}
              onClick={() => handleModeSwitch(m)}
              className={`px-2.5 py-1 rounded font-bold cursor-pointer ${gameMode === m ? 'bg-sky-600 text-white' : 'bg-slate-900 border border-slate-700 text-slate-300'}`}
            >
              {label}
            </button>
          ))}
          <button
            onClick={() => { stopLoop(); setLeaderOpen(false); setOnlineOpen(false); setSelectOpen((v) => !v); }}
            className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-bold cursor-pointer"
          >
            👤 Fighters ▼
          </button>
          <button
            onClick={() => { stopLoop(); setSelectOpen(false); setOnlineOpen(false); setLeaderOpen((v) => !v); }}
            className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer"
          >
            🏆 Leaderboard
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {gameMode === 'online' && (
            <button
              onClick={() => setOnlineOpen(true)}
              className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500 text-emerald-300 font-mono text-xs font-bold cursor-pointer"
            >
              Room: {roomId} • {activeRoleBadge}
            </button>
          )}
          <button
            onClick={() => { stopLoop(); setSelectOpen(true); }}
            className="font-bold text-amber-300 hover:underline cursor-pointer"
          >
            {gameMode === 'online' ? `${hostName} (${FIGHTERS[p1Key].name}) vs ${guestName} (${FIGHTERS[p2Key].name})` : `${FIGHTERS[p1Key].name} vs ${FIGHTERS[p2Key].name}`}
          </button>
        </div>
      </div>

      {/* Arena Canvas + Responsive Overlays */}
      <div className="relative w-full overflow-hidden rounded-xl border border-slate-700 shadow-2xl bg-slate-950">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const cx = ((e.clientX - rect.left) / rect.width) * W;
            const cy = ((e.clientY - rect.top) / rect.height) * H;
            if (cy <= 62 && cx <= 238) { stopLoop(); setPickTarget('p1'); setSelectOpen(true); return; }
            if (cy <= 62 && cx >= W - 238) { stopLoop(); setPickTarget('p2'); setSelectOpen(true); return; }
            if (!isPlaying && !selectOpen) startLoop();
          }}
          className="block w-full h-auto aspect-[680/285] cursor-pointer"
        />

        {/* Hidden Character Select Dropdown */}
        {selectOpen && (
          <div className="absolute inset-x-2 top-2 max-h-[92%] overflow-y-auto bg-slate-950/95 border border-amber-400/70 rounded-lg p-2.5 z-20 space-y-2 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-1.5 text-xs">
              <span className="font-extrabold text-amber-300">SELECT FIGHTERS &amp; SPECIALTIES</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="text-sky-300 font-bold">
                  P1:{' '}
                  <select
                    value={p1Key}
                    onChange={(e) => {
                      const val = e.target.value;
                      setP1Key(val);
                      if (simRef.current) simRef.current.p1Key = val;
                      resetGame();
                      emitOnline({ type: 'sync-pick', p1Key: val, p2Key, stage });
                    }}
                    className="px-1.5 py-0.5 rounded bg-slate-900 border border-sky-500 text-white"
                  >
                    {Object.values(FIGHTERS).map((f) => <option key={f.key} value={f.key}>{f.name} — {f.specialty}</option>)}
                  </select>
                </label>
                <label className="text-rose-300 font-bold">
                  {gameMode === '1p' ? 'CPU:' : 'P2:'}{' '}
                  <select
                    value={p2Key}
                    onChange={(e) => {
                      const val = e.target.value;
                      setP2Key(val);
                      if (simRef.current) simRef.current.p2Key = val;
                      resetGame();
                      emitOnline({ type: 'sync-pick', p1Key, p2Key: val, stage });
                    }}
                    className="px-1.5 py-0.5 rounded bg-slate-900 border border-rose-500 text-white"
                  >
                    {Object.values(FIGHTERS).map((f) => <option key={f.key} value={f.key}>{f.name} — {f.specialty}</option>)}
                  </select>
                </label>
                <button onClick={() => setSelectOpen(false)} className="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 cursor-pointer">✕</button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {Object.values(FIGHTERS).map((f) => (
                <button
                  key={f.key}
                  onClick={() => {
                    audioRef.current?.select();
                    let nextP1 = p1Key;
                    let nextP2 = p2Key;
                    if (pickTarget === 'p1') {
                      nextP1 = f.key;
                      setP1Key(f.key);
                      if (simRef.current) simRef.current.p1Key = f.key;
                      setPickTarget('p2');
                    } else {
                      nextP2 = f.key;
                      setP2Key(f.key);
                      if (simRef.current) simRef.current.p2Key = f.key;
                    }
                    resetGame();
                    emitOnline({ type: 'sync-pick', p1Key: nextP1, p2Key: nextP2, stage });
                  }}
                  className={`p-1.5 rounded border-2 text-center cursor-pointer ${f.key === p1Key ? 'border-sky-400 bg-sky-950/50' : f.key === p2Key ? 'border-rose-400 bg-rose-950/50' : 'border-slate-700 bg-slate-900'}`}
                >
                  <div className="text-[11px] font-extrabold">{f.name}</div>
                  <div className="text-[9.5px] text-amber-300">{f.specialty}</div>
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800">
              <span className="text-slate-300">P1: {FIGHTERS[p1Key].specialtyDetail}</span>
              <button onClick={() => { setSelectOpen(false); startLoop(); }} className="px-3 py-1 rounded bg-emerald-600 font-bold text-white cursor-pointer">
                ▶ Play Match
              </button>
            </div>
          </div>
        )}

        {/* Leaderboard Modal */}
        {leaderOpen && (
          <div className="absolute inset-0 overflow-y-auto bg-slate-950/95 p-3 z-30 flex flex-col justify-between text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
              <span className="font-extrabold text-amber-300">🏆 FIGHTER LEADERBOARD</span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => {
                    try { localStorage.removeItem('sf_leaderboard_v1'); } catch {}
                    setLeaderboard(loadLeaderboard());
                  }}
                  className="px-2 py-0.5 rounded bg-rose-700 text-white font-semibold cursor-pointer"
                >
                  Clear
                </button>
                <button onClick={() => setLeaderOpen(false)} className="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 cursor-pointer">✕ Close</button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 overflow-auto flex-1 py-2">
              <div className="sm:col-span-3 overflow-auto">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-800">
                      <th className="py-1">#</th><th className="py-1">Fighter</th><th className="text-right">W-L</th><th className="text-right">KOs</th><th className="text-right">Combo</th><th className="text-right">Pts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedLeader.map((row, idx) => (
                      <tr key={row.name} className="border-b border-slate-900">
                        <td className="py-1 font-bold text-amber-300">{idx + 1}</td>
                        <td className="py-1 font-bold">{row.name}</td>
                        <td className="text-right font-mono">{row.wins}-{row.losses}</td>
                        <td className="text-right font-mono text-rose-300">{row.kos}</td>
                        <td className="text-right font-mono text-sky-300">{row.maxCombo}x</td>
                        <td className="text-right font-mono font-bold text-emerald-400">{row.pts}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="sm:col-span-2 sm:border-l border-slate-800 sm:pl-2 overflow-auto space-y-1">
                <div className="font-bold text-sky-300">Recent Matches</div>
                {leaderboard.history.length ? leaderboard.history.map((h, i) => (
                  <div key={i} className="p-1 rounded bg-slate-900 border border-slate-800 text-[10.5px]">
                    <div className="font-bold">{h.match}</div>
                    <div className="text-amber-300">{h.result} • {h.stage}</div>
                  </div>
                )) : <div className="text-slate-500 italic">Play a match to record scores!</div>}
              </div>
            </div>
          </div>
        )}

        {/* Online Multiplayer Room Modal */}
        {onlineOpen && (
          <div className="absolute inset-0 overflow-y-auto bg-slate-950/95 p-3 z-30 flex flex-col justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
              <span className="font-extrabold text-sky-300">🌐 ONLINE MULTIPLAYER ({transportKind.toUpperCase()})</span>
              <button onClick={() => setOnlineOpen(false)} className="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 cursor-pointer">✕ Close</button>
            </div>

            {/* Player Name + Active Room ID */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="p-2 rounded border border-slate-700 bg-slate-900 space-y-1.5">
                <div className="font-bold text-sky-300">Your Player Name (Shown in HUD)</div>
                <div className="flex gap-1">
                  <input
                    value={myName}
                    onChange={(e) => updateMyPlayerName(e.target.value)}
                    placeholder="Enter your name (e.g. Omkesh)"
                    maxLength={18}
                    className="flex-1 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-white"
                  />
                  <span className="px-2 py-1 rounded bg-slate-800 font-bold text-amber-300">
                    {onlineRole === 'host' ? 'P1' : onlineRole === 'guest' ? 'P2' : 'VIEW'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300">
                  Match: <span className="text-sky-300 font-bold">{hostName}</span> vs <span className="text-rose-300 font-bold">{guestName}</span>
                </div>
              </div>

              <div className="p-2 rounded border border-slate-700 bg-slate-900 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-400">Room ID: <span className="font-mono text-amber-300">{roomId}</span></span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => { navigator.clipboard?.writeText(roomId).catch(() => {}); setOnlineStatus(`Copied Room ID: ${roomId}`); }}
                      className="px-2 py-0.5 rounded bg-amber-600 font-bold cursor-pointer"
                    >
                      Copy ID
                    </button>
                    <button
                      onClick={() => {
                        const fresh = 'SF-' + Math.random().toString(36).slice(2, 6).toUpperCase();
                        connectRoom(fresh, myName);
                      }}
                      className="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 font-bold cursor-pointer"
                    >
                      New Room
                    </button>
                  </div>
                </div>
                <div className="flex gap-1">
                  <input readOnly value={shareUrl} className="flex-1 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] font-mono text-amber-300" />
                  <button
                    onClick={() => { navigator.clipboard?.writeText(shareUrl).catch(() => {}); setOnlineStatus(`Copied Invite Link for ${roomId}!`); }}
                    className="px-2.5 py-1 rounded bg-sky-600 font-bold cursor-pointer"
                  >
                    Copy Link
                  </button>
                </div>
              </div>
            </div>

            {/* Join Room by ID */}
            <div className="p-2 rounded border border-slate-700 bg-slate-900 flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-amber-400">Join Room ID:</span>
              <input
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="Paste Room ID (e.g. SF-1024) or Link"
                className="flex-1 min-w-[160px] px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs font-mono"
              />
              <button
                onClick={() => {
                  const raw = joinInput.trim();
                  if (!raw) return;
                  const extracted = raw.includes('room=') ? raw.split('room=')[1].split('&')[0] : raw;
                  setGameMode('online');
                  if (simRef.current) simRef.current.gameMode = 'online';
                  connectRoom(extracted, myName);
                }}
                className="px-3 py-1 rounded bg-amber-600 hover:bg-amber-500 font-bold cursor-pointer"
              >
                Join Room
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-1.5">
              <span className="text-slate-300 text-[11px]">{onlineStatus}</span>
              <button onClick={() => { setOnlineOpen(false); startLoop(); }} className="px-3.5 py-1 rounded bg-emerald-600 font-bold text-white cursor-pointer">
                ▶ Continue to Room
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Touch & Mouse Arcade Controls (Mobile-friendly sizing) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {[['left', '◀ Back'], ['right', 'Forward ▶'], ['block', '🛡 Block']].map(([hold, label]) => (
            <button
              key={hold}
              onPointerDown={() => {
                const s = simRef.current;
                if (!s?.isPlaying) return;
                const { keys: myK } = getMyOnlineControls();
                if (!myK) return;
                myK[hold] = true;
                emitOnline({ type: 'input', hold, val: true });
              }}
              onPointerUp={() => {
                const s = simRef.current;
                if (!s) return;
                const { keys: myK } = getMyOnlineControls();
                if (!myK) return;
                myK[hold] = false;
                emitOnline({ type: 'input', hold, val: false });
              }}
              onPointerCancel={() => {
                const s = simRef.current;
                if (!s) return;
                const { keys: myK } = getMyOnlineControls();
                if (!myK) return;
                myK[hold] = false;
                emitOnline({ type: 'input', hold, val: false });
              }}
              onPointerLeave={() => {
                const s = simRef.current;
                if (!s) return;
                const { keys: myK } = getMyOnlineControls();
                if (!myK) return;
                myK[hold] = false;
                emitOnline({ type: 'input', hold, val: false });
              }}
              className="min-h-[42px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 font-semibold active:scale-95 cursor-pointer"
            >
              {label}
            </button>
          ))}
          <button onPointerDown={() => triggerAction(getMyOnlineControls().fighter, 'dodge')} className="min-h-[42px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 font-semibold active:scale-95 cursor-pointer">↩ Dodge</button>
          <button onPointerDown={() => triggerAction(getMyOnlineControls().fighter, 'jump')} className="min-h-[42px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 font-semibold active:scale-95 cursor-pointer">▲ Jump</button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button onPointerDown={() => triggerAction(getMyOnlineControls().fighter, 'punch')} className="min-h-[42px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-sky-600 text-white font-bold active:scale-95 cursor-pointer">👊 Punch</button>
          <button onPointerDown={() => triggerAction(getMyOnlineControls().fighter, 'kick')} className="min-h-[42px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold active:scale-95 cursor-pointer">🦵 Kick</button>
          <button onPointerDown={() => triggerAction(getMyOnlineControls().fighter, 'special')} className="min-h-[42px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold active:scale-95 cursor-pointer">🔥 Special</button>
          <button onPointerDown={() => triggerAction(getMyOnlineControls().fighter, 'super')} className={`min-h-[42px] sm:min-h-[36px] px-3 py-1.5 rounded-lg font-bold active:scale-95 cursor-pointer ${superReady ? 'bg-gradient-to-r from-purple-600 to-amber-500 text-white ring-2 ring-yellow-300' : 'bg-purple-800/50 text-white/60'}`}>⚡ Super</button>
        </div>
      </div>

      <div className="text-[11px] sm:text-xs text-slate-400">
        {gameMode === '2p'
          ? '2P Local: P1 [A/D Move, W Jump, S Block, Q Dodge, F/G/H/T Attacks] • P2 [◀/▶ Move, ▲ Jump, ▼ Block, . Dodge, J/K/L/U Attacks] • Dual Gamepads ready'
          : gameMode === 'online'
            ? `Online (${onlineRole === 'host' ? 'You control P1 Left' : onlineRole === 'guest' ? 'You control P2 Right' : 'Spectator'}): A/D or ◀/▶ Move • W Jump • S Block • Q Dodge • J/K/L/U Attacks`
            : 'Controls: Space Play/Pause • A/D Move • W Jump • S Block • Q Dodge • J Punch • K Kick • L Special • U Super (100%) • Gamepad ready'}
      </div>
    </div>
  );
}
