import { isOutsidePlatform } from '../../systems/BoundarySystem.js';
import { integrateMovement, resolveCollisions, updatePowerups } from '../../systems/PhysicsSystem.js';
import { EVENTS } from '../../../shared/constants.js';

// ============================================================
// Game Manifest — all game-specific DATA lives here
// ============================================================
export const manifest = {
  meta: {
    id: 'sumo-brawl',
    title: 'Sumo Brawl',
    description: 'Push them off!',
  },

  players: {
    max: 4,
    min: 2,
    slots: [
      { name: 'Red', color: 0xff6b6b, emissive: 0x220808, cssClass: 'red' },
      { name: 'Green', color: 0x6bff6b, emissive: 0x082208, cssClass: 'green' },
      { name: 'Blue', color: 0x6b6bff, emissive: 0x080822, cssClass: 'blue' },
      { name: 'Yellow', color: 0xffff6b, emissive: 0x222208, cssClass: 'yellow' },
    ],
    styles: [
      { id: 'sphere', name: 'Classic', icon: '\u26AA', shape: 'sphere', params: { radius: 1, segments: 32 }, bodyY: 1.5, eyeY: 1.7, eyeZ: 0.85 },
      { id: 'cube', name: 'Cube Bot', icon: '\uD83D\uDFE7', shape: 'box', params: { size: 1.6 }, bodyY: 1.3, eyeY: 1.5, eyeZ: 0.82, edges: true },
      { id: 'capsule', name: 'Capsule', icon: '\uD83D\uDC8A', shape: 'capsule', params: { radius: 0.8, height: 1.2 }, bodyY: 1.1, eyeY: 1.4, eyeZ: 0.75 },
      { id: 'diamond', name: 'Diamond', icon: '\uD83D\uDC8E', shape: 'octahedron', params: { radius: 1.1, scaleY: 1.3 }, bodyY: 1.5, eyeY: 1.6, eyeZ: 0.7 },
      { id: 'mushroom', name: 'Mushroom', icon: '\uD83C\uDF44', shape: 'mushroom', params: { stemRadius: 0.5, stemHeight: 1.2, capRadius: 1.1 }, bodyY: 1.0, eyeY: 1.2, eyeZ: 0.6 },
    ],
    defaultStyle: 'sphere',
    baseAttributes: { radius: 1, mass: 1, shielded: false, speedMult: 1, knockbackMult: 1, giant: false },
  },

  arenas: {
    circle: { id: 'circle', name: 'Classic Ring', icon: '\u2B55', desc: 'The original circular arena', radius: 18, shape: 'circle', color: 0x6644cc },
    square: { id: 'square', name: 'Square Arena', icon: '\u2B1C', desc: 'Golden checkerboard battleground', size: 30, shape: 'square', color: 0xccaa44 },
    cross: { id: 'cross', name: 'Neon Cross', icon: '\u271A', desc: 'Cross-shaped cyberpunk platform', armLength: 20, armWidth: 10, shape: 'cross', color: 0x2a4a6a },
    diamond: { id: 'diamond', name: 'Diamond', icon: '\u25C6', desc: 'Four-pointed crystal arena', radius: 18, shape: 'diamond', color: 0x883355 },
    hexagon: { id: 'hexagon', name: 'Crystal Hex', icon: '\u2B21', desc: 'Six-sided icy battleground', radius: 18, shape: 'hexagon', color: 0x44aacc },
  },

  physics: {
    friction: 0.92,
    restitution: 0.7,
    moveSpeed: 120,
    maxSpeed: 55,
    dashForce: 30,
  },

  powerups: {
    enabled: true,
    maxActive: 5,
    spawnIntervalMs: 5000,
    types: [
      { id: 'speed', name: '\u26A1 Speed', color: 0x48dbfb, shape: 'octahedron', shapeSize: 0.6, duration: 8, effects: { speedMult: 1.8 } },
      { id: 'shield', name: '\uD83D\uDEE1\uFE0F Shield', color: 0xffffff, shape: 'icosahedron', shapeSize: 0.6, duration: 8, effects: { shielded: true } },
      { id: 'giant', name: '\uD83D\uDCAA Giant', color: 0xff6b6b, shape: 'box', shapeSize: 0.9, duration: 8, effects: { giant: true, radius: 1.8, mass: 2.5 } },
      { id: 'knockback', name: '\uD83D\uDCA5 Knockback', color: 0xffa500, shape: 'tetrahedron', shapeSize: 0.7, duration: 8, effects: { knockbackMult: 2.5 } },
    ],
  },

  scoring: {
    winningScore: 5,
    roundEndDelayMs: 4000,
    matchEndDelayMs: 10000,
  },

  sounds: {
    bump: { tones: [{ freq: 150, dur: 0.1, wave: 'square', vol: 0.4 }, { freq: 80, dur: 0.15 }], noise: [{ dur: 0.08, vol: 0.15 }] },
    powerup: { tones: [{ freq: 523, dur: 0.1 }, { freq: 659, dur: 0.1, delay: 0.08 }, { freq: 784, dur: 0.15, delay: 0.16 }, { freq: 1047, dur: 0.2, delay: 0.24 }] },
    eliminated: { tones: [{ freq: 400, dur: 0.15, wave: 'sawtooth', vol: 0.3 }, { freq: 300, dur: 0.15, wave: 'sawtooth', vol: 0.25, delay: 0.1 }, { freq: 200, dur: 0.2, wave: 'sawtooth', vol: 0.2, delay: 0.2 }, { freq: 100, dur: 0.4, delay: 0.3 }], noise: [{ dur: 0.3, vol: 0.2, delay: 0.1 }] },
    countdown: { tones: [{ freq: 440, dur: 0.15, vol: 0.4 }] },
    go: { tones: [{ freq: 880, dur: 0.3, vol: 0.4 }, { freq: 1100, dur: 0.2, vol: 0.3, delay: 0.1 }] },
    roundWin: { tones: [{ freq: 523, dur: 0.2 }, { freq: 659, dur: 0.2, delay: 0.12 }, { freq: 784, dur: 0.2, delay: 0.24 }, { freq: 1047, dur: 0.2, delay: 0.36 }] },
    matchWin: { tones: [{ freq: 523, dur: 0.25 }, { freq: 659, dur: 0.25, delay: 0.15 }, { freq: 784, dur: 0.25, delay: 0.30 }, { freq: 1047, dur: 0.25, delay: 0.45 }, { freq: 784, dur: 0.25, delay: 0.60 }, { freq: 1047, dur: 0.25, delay: 0.75 }, { freq: 1319, dur: 0.25, delay: 0.90 }] },
    dash: { tones: [{ freq: 200, dur: 0.05, wave: 'sawtooth', vol: 0.3 }, { freq: 300, dur: 0.08, wave: 'square', vol: 0.2, delay: 0.05 }], noise: [{ dur: 0.1, vol: 0.2 }] },
  },

  environment: {
    background: { gradient: ['#1a3a5c', '#2a5a7c', '#4a7a6c', '#2a4a3c'] },
    fog: { color: 0x1a3a5c, density: 0.012 },
    orbs: [0xff4466, 0x44ff66, 0x4466ff, 0xffdd44, 0xff44ff, 0x44ffff, 0xff8844, 0x88ff44],
  },
};

// ============================================================
// Hooks — game-specific LOGIC
// ============================================================

export function getSpawnPosition(slot, arena) {
  const angle = (slot / manifest.players.max) * Math.PI * 2 - Math.PI / 2;
  const r = arena.shape === 'square' ? 8 : 6;
  return { x: Math.cos(angle) * r, z: Math.sin(angle) * r };
}

export function spawnPowerupPosition(arena) {
  let x, z;
  switch (arena.shape) {
    case 'circle': case 'hexagon': case 'diamond': {
      const r = (arena.radius || 18) * 0.5;
      const a = Math.random() * Math.PI * 2;
      const maxR = arena.shape === 'diamond' ? r / (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))) : r;
      const dist = Math.random() * maxR * 0.8;
      x = Math.cos(a) * dist; z = Math.sin(a) * dist;
      break;
    }
    case 'square': {
      const half = (arena.size || 30) * 0.3;
      x = (Math.random() - 0.5) * 2 * half;
      z = (Math.random() - 0.5) * 2 * half;
      break;
    }
    case 'cross': {
      const arm = Math.random() > 0.5;
      if (arm) {
        x = (Math.random() - 0.5) * (arena.armLength || 20) * 0.7;
        z = (Math.random() - 0.5) * (arena.armWidth || 10) * 0.5;
      } else {
        z = (Math.random() - 0.5) * (arena.armLength || 20) * 0.7;
        x = (Math.random() - 0.5) * (arena.armWidth || 10) * 0.5;
      }
      break;
    }
    default: {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 10;
      x = Math.cos(a) * r; z = Math.sin(a) * r;
    }
  }
  return { x, z };
}

export function update(server) {
  const dt = 1 / server.config.tickRate;
  const arena = server.selectedArena();
  const { players, powerups } = server;
  const { friction, restitution } = server.manifest.physics;

  integrateMovement(players, dt, friction);

  Object.values(players).forEach(p => {
    if (!p.alive) return;
    if (isOutsidePlatform(p.x, p.z, arena)) {
      if (p.shielded) {
        const dist = Math.hypot(p.x, p.z);
        if (dist > 0) { p.vx = -(p.x / dist) * 25; p.vz = -(p.z / dist) * 25; }
        p.shielded = false; p.powerup = null; p.powerupTimer = 0;
      } else {
        p.alive = false; p.vx = 0; p.vz = 0;
        let pusher = null, closest = Infinity;
        Object.values(players).forEach(o => {
          if (o.id !== p.id && o.alive) {
            const d = Math.hypot(o.x - p.x, o.z - p.z);
            if (d < closest) { closest = d; pusher = o; }
          }
        });
        if (pusher) pusher.pushes++;
        server.io.emit(EVENTS.PLAYER_ELIMINATED, { playerId: p.id, pusherId: pusher ? pusher.id : null });
        server.checkRoundEnd();
      }
    }
  });

  resolveCollisions(players, restitution);

  updatePowerups(players, powerups, server.manifest.powerups.types, (playerId, type, powerupId) => {
    server.io.emit(EVENTS.POWERUP_COLLECTED, { playerId, type, powerupId });
  });
}

export function processInput(p, data) {
  const { moveSpeed, maxSpeed } = manifest.physics;
  const speed = moveSpeed * p.speedMult;
  if (data.keys.includes('w') || data.keys.includes('arrowup')) p.vz -= speed * 0.016;
  if (data.keys.includes('s') || data.keys.includes('arrowdown')) p.vz += speed * 0.016;
  if (data.keys.includes('a') || data.keys.includes('arrowleft')) p.vx -= speed * 0.016;
  if (data.keys.includes('d') || data.keys.includes('arrowright')) p.vx += speed * 0.016;
  const max = maxSpeed * p.speedMult;
  const cur = Math.hypot(p.vx, p.vz);
  if (cur > max) { p.vx = (p.vx / cur) * max; p.vz = (p.vz / cur) * max; }
}

export function processJoystick(p, data) {
  const { moveSpeed, maxSpeed } = manifest.physics;
  const speed = moveSpeed * p.speedMult;
  p.vx += data.x * speed * 0.016;
  p.vz += data.y * speed * 0.016;
  const max = maxSpeed * p.speedMult;
  const cur = Math.hypot(p.vx, p.vz);
  if (cur > max) { p.vx = (p.vx / cur) * max; p.vz = (p.vz / cur) * max; }
}

export function processDash(p) {
  const cur = Math.hypot(p.vx, p.vz);
  if (cur > 1) {
    const f = manifest.physics.dashForce * p.knockbackMult;
    p.vx = (p.vx / cur) * f;
    p.vz = (p.vz / cur) * f;
  }
}
