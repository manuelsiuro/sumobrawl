import { isOutsidePlatform } from '../../systems/BoundarySystem.js';
import { integrateMovement, resolveCollisions } from '../../systems/PhysicsSystem.js';
import { EVENTS } from '../../../shared/constants.js';

// ============================================================
// Game Manifest — all game-specific DATA lives here
// ============================================================
export const manifest = {
  meta: {
    id: 'coin-rush',
    title: 'Coin Rush',
    description: 'Collect the gold!',
  },

  players: {
    max: 4,
    min: 2,
    slots: [
      { name: 'Ruby', color: 0xff6b6b, emissive: 0x220808, cssClass: 'red' },
      { name: 'Emerald', color: 0x6bff6b, emissive: 0x082208, cssClass: 'green' },
      { name: 'Sapphire', color: 0x6b6bff, emissive: 0x080822, cssClass: 'blue' },
      { name: 'Topaz', color: 0xffff6b, emissive: 0x222208, cssClass: 'yellow' },
    ],
    styles: [
      { id: 'sphere', name: 'Classic', icon: '\u26AA', shape: 'sphere', params: { radius: 1, segments: 32 }, bodyY: 1.5, eyeY: 1.7, eyeZ: 0.85 },
      { id: 'cube', name: 'Cube Bot', icon: '\uD83D\uDFE7', shape: 'box', params: { size: 1.6 }, bodyY: 1.3, eyeY: 1.5, eyeZ: 0.82, edges: true },
      { id: 'capsule', name: 'Capsule', icon: '\uD83D\uDC8A', shape: 'capsule', params: { radius: 0.8, height: 1.2 }, bodyY: 1.1, eyeY: 1.4, eyeZ: 0.75 },
      { id: 'diamond', name: 'Diamond', icon: '\uD83D\uDC8E', shape: 'octahedron', params: { radius: 1.1, scaleY: 1.3 }, bodyY: 1.5, eyeY: 1.6, eyeZ: 0.7 },
      { id: 'mushroom', name: 'Mushroom', icon: '\uD83C\uDF44', shape: 'mushroom', params: { stemRadius: 0.5, stemHeight: 1.2, capRadius: 1.1 }, bodyY: 1.0, eyeY: 1.2, eyeZ: 0.6 },
    ],
    defaultStyle: 'sphere',
    baseAttributes: {
      radius: 1, mass: 1, shielded: false, speedMult: 1, knockbackMult: 1, giant: false,
      coins: 0, frozen: false, frozenTimer: 0,
      activePowerup: null, activePowerupTimer: 0,
    },
  },

  arenas: {
    treasury: {
      id: 'treasury', name: "King's Treasury", icon: '\uD83D\uDC51', desc: 'Navigate the vault walls',
      shape: 'square', size: 50, color: 0xccaa44,
      obstacles: [
        // Green walls — vertical center columns
        { x: 0, z: -12, w: 3, d: 9, color: 0x3d8b37 },
        { x: 0, z: 12, w: 3, d: 9, color: 0x3d8b37 },
        // Green walls — horizontal side barriers
        { x: -14, z: 0, w: 9, d: 3, color: 0x3d8b37 },
        { x: 14, z: 0, w: 9, d: 3, color: 0x3d8b37 },
        // Small green blockers near center
        { x: -6, z: -6, w: 2, d: 4, color: 0x4a9e44 },
        { x: 6, z: 6, w: 2, d: 4, color: 0x4a9e44 },
        // Blue corner platforms
        { x: -18, z: -18, w: 5, d: 5, color: 0x4488cc },
        { x: 18, z: -18, w: 5, d: 5, color: 0x4488cc },
        { x: -18, z: 18, w: 5, d: 5, color: 0x4488cc },
        { x: 18, z: 18, w: 5, d: 5, color: 0x4488cc },
      ],
    },
    dungeon: {
      id: 'dungeon', name: 'Dungeon Maze', icon: '\u2694\uFE0F', desc: 'Tight corridors and dead ends',
      shape: 'square', size: 50, color: 0x8b6914,
      obstacles: [
        // Outer ring of walls creating corridors
        { x: -10, z: -16, w: 2, d: 12, color: 0x6b4e0a },
        { x: 10, z: -16, w: 2, d: 12, color: 0x6b4e0a },
        { x: -10, z: 16, w: 2, d: 12, color: 0x6b4e0a },
        { x: 10, z: 16, w: 2, d: 12, color: 0x6b4e0a },
        // Center cross walls
        { x: 0, z: 0, w: 3, d: 14, color: 0x8b6914 },
        { x: 0, z: 0, w: 14, d: 3, color: 0x8b6914 },
        // Corner pillars
        { x: -20, z: -20, w: 3, d: 3, color: 0x996b1a },
        { x: 20, z: -20, w: 3, d: 3, color: 0x996b1a },
        { x: -20, z: 20, w: 3, d: 3, color: 0x996b1a },
        { x: 20, z: 20, w: 3, d: 3, color: 0x996b1a },
      ],
    },
    cavern: {
      id: 'cavern', name: 'Crystal Cavern', icon: '\uD83D\uDC8E', desc: 'Open cavern with crystal pillars',
      shape: 'circle', radius: 28, color: 0xb8860b,
      obstacles: [
        // Ring of pillars
        { x: -10, z: -10, w: 3, d: 3, color: 0x7b68ee },
        { x: 10, z: -10, w: 3, d: 3, color: 0x7b68ee },
        { x: -10, z: 10, w: 3, d: 3, color: 0x7b68ee },
        { x: 10, z: 10, w: 3, d: 3, color: 0x7b68ee },
        // Inner ring
        { x: 0, z: -6, w: 2, d: 4, color: 0x9370db },
        { x: 0, z: 6, w: 2, d: 4, color: 0x9370db },
        { x: -6, z: 0, w: 4, d: 2, color: 0x9370db },
        { x: 6, z: 0, w: 4, d: 2, color: 0x9370db },
      ],
    },
    hoard: {
      id: 'hoard', name: "Dragon's Hoard", icon: '\uD83D\uDC09', desc: 'Scattered treasure piles to hide behind',
      shape: 'hexagon', radius: 28, color: 0xdaa520,
      obstacles: [
        // Treasure pile walls
        { x: -8, z: -14, w: 6, d: 2, color: 0xcd7f32 },
        { x: 8, z: -14, w: 6, d: 2, color: 0xcd7f32 },
        { x: -14, z: 4, w: 2, d: 8, color: 0xcd7f32 },
        { x: 14, z: 4, w: 2, d: 8, color: 0xcd7f32 },
        // Center hoard
        { x: 0, z: 0, w: 4, d: 4, color: 0xffd700 },
        // Side pillars
        { x: -8, z: 8, w: 3, d: 3, color: 0xb8860b },
        { x: 8, z: 8, w: 3, d: 3, color: 0xb8860b },
      ],
    },
  },

  physics: {
    friction: 0.90,
    restitution: 0.3,
    moveSpeed: 130,
    maxSpeed: 55,
    dashForce: 25,
  },

  powerups: {
    enabled: false, // We manage everything in initPowerups + update
    types: [
      // --- COINS ---
      { id: 'coin', name: '\uD83E\uDE99 Coin', category: 'coin', color: 0xffd700, shape: 'octahedron', shapeSize: 0.45 },

      // --- TRAPS ---
      { id: 'trap_freeze', name: '\uD83E\uDDCA Ice Trap', category: 'trap',
        color: 0x00ccff, shape: 'tetrahedron', shapeSize: 0.55,
        coinsLost: 3, freezeDuration: 2.0, respawnCooldown: 8 },
      { id: 'trap_spill', name: '\uD83E\uDED7 Spill Trap', category: 'trap',
        color: 0xff4444, shape: 'box', shapeSize: 0.5,
        coinsLost: 5, freezeDuration: 0, respawnCooldown: 10 },
      { id: 'trap_scramble', name: '\uD83C\uDF00 Scramble', category: 'trap',
        color: 0xff00ff, shape: 'icosahedron', shapeSize: 0.5,
        coinsLost: 2, freezeDuration: 1.5, respawnCooldown: 6 },

      // --- POWERUPS (activate/deactivate are data-driven field maps) ---
      { id: 'pu_magnet', name: '\uD83E\uDDF2 Magnet', category: 'powerup',
        color: 0xff4466, shape: 'icosahedron', shapeSize: 0.6,
        duration: 6, magnetRadius: 8,
        activate: { magnetRadius: 8 }, deactivate: {} },
      { id: 'pu_speed', name: '\u26A1 Speed', category: 'powerup',
        color: 0x48dbfb, shape: 'octahedron', shapeSize: 0.6,
        duration: 7,
        activate: { speedMult: 1.8 }, deactivate: { speedMult: 1 } },
      { id: 'pu_shield', name: '\uD83D\uDEE1\uFE0F Shield', category: 'powerup',
        color: 0xffffff, shape: 'sphere', shapeSize: 0.6,
        duration: 10,
        activate: { shielded: true }, deactivate: { shielded: false } },
      { id: 'pu_thief', name: '\uD83E\uDD9D Thief', category: 'powerup',
        color: 0x9b59b6, shape: 'tetrahedron', shapeSize: 0.6,
        duration: 5, stealRadius: 3.5, stealRate: 2,
        activate: {}, deactivate: {} },
    ],
  },

  scoring: {
    winningScore: 3,
    roundEndDelayMs: 5000,
    matchEndDelayMs: 10000,
    coinCount: 30,
    trapCount: { trap_freeze: 3, trap_spill: 2, trap_scramble: 3 },
    powerupSpawnInterval: 8000,
    maxActivePowerups: 2,
    coinCollectionRadius: 2.0,
    trapTriggerRadius: 1.8,
  },

  sounds: {
    coinCollect: { tones: [{ freq: 880, dur: 0.08, vol: 0.35 }, { freq: 1320, dur: 0.1, delay: 0.06 }] },
    trapHit: { tones: [{ freq: 200, dur: 0.3, wave: 'sawtooth', vol: 0.3 }, { freq: 150, dur: 0.4, delay: 0.1, wave: 'square', vol: 0.2 }], noise: [{ dur: 0.15, vol: 0.15 }] },
    coinsScatter: { tones: [{ freq: 600, dur: 0.05 }, { freq: 500, dur: 0.05, delay: 0.03 }, { freq: 400, dur: 0.05, delay: 0.06 }], noise: [{ dur: 0.1, vol: 0.15 }] },
    unfreeze: { tones: [{ freq: 400, dur: 0.1 }, { freq: 600, dur: 0.12, delay: 0.08 }] },
    steal: { tones: [{ freq: 300, dur: 0.08, wave: 'square', vol: 0.2 }, { freq: 500, dur: 0.1, delay: 0.06 }] },
    powerup: { tones: [{ freq: 523, dur: 0.1 }, { freq: 659, dur: 0.1, delay: 0.08 }, { freq: 784, dur: 0.15, delay: 0.16 }, { freq: 1047, dur: 0.2, delay: 0.24 }] },
    shieldBlock: { tones: [{ freq: 800, dur: 0.1, vol: 0.3 }, { freq: 1200, dur: 0.15, delay: 0.05, vol: 0.25 }] },
    bump: { tones: [{ freq: 150, dur: 0.1, wave: 'square', vol: 0.4 }, { freq: 80, dur: 0.15 }], noise: [{ dur: 0.08, vol: 0.15 }] },
    countdown: { tones: [{ freq: 440, dur: 0.15, vol: 0.4 }] },
    go: { tones: [{ freq: 880, dur: 0.3, vol: 0.4 }, { freq: 1100, dur: 0.2, vol: 0.3, delay: 0.1 }] },
    roundWin: { tones: [{ freq: 523, dur: 0.2 }, { freq: 659, dur: 0.2, delay: 0.12 }, { freq: 784, dur: 0.2, delay: 0.24 }, { freq: 1047, dur: 0.2, delay: 0.36 }] },
    matchWin: { tones: [{ freq: 523, dur: 0.25 }, { freq: 659, dur: 0.25, delay: 0.15 }, { freq: 784, dur: 0.25, delay: 0.30 }, { freq: 1047, dur: 0.25, delay: 0.45 }, { freq: 784, dur: 0.25, delay: 0.60 }, { freq: 1047, dur: 0.25, delay: 0.75 }, { freq: 1319, dur: 0.25, delay: 0.90 }] },
    dash: { tones: [{ freq: 200, dur: 0.05, wave: 'sawtooth', vol: 0.3 }, { freq: 300, dur: 0.08, wave: 'square', vol: 0.2, delay: 0.05 }], noise: [{ dur: 0.1, vol: 0.2 }] },
  },

  environment: {
    background: { gradient: ['#3a2a0a', '#5a4a1a', '#7a6a2a', '#4a3a0a'] },
    fog: { color: 0x3a2a0a, density: 0.010 },
    orbs: [0xffd700, 0xffaa00, 0xdaa520, 0xb8860b, 0xcd7f32, 0xffc125, 0xeec900, 0xff8c00],
  },
};

// ============================================================
// Helpers
// ============================================================

function getTypeDef(typeId) {
  return manifest.powerups.types.find(t => t.id === typeId);
}

function uid() {
  return Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 5);
}

// Circle vs AABB collision — pushes circle out and bounces velocity
function resolveObstacleCollision(p, obs) {
  const hw = obs.w / 2, hd = obs.d / 2;
  // Closest point on the box to the circle center
  const cx = Math.max(obs.x - hw, Math.min(p.x, obs.x + hw));
  const cz = Math.max(obs.z - hd, Math.min(p.z, obs.z + hd));
  const dx = p.x - cx, dz = p.z - cz;
  const dist = Math.hypot(dx, dz);
  if (dist < p.radius && dist > 0) {
    const nx = dx / dist, nz = dz / dist;
    const overlap = p.radius - dist;
    p.x += nx * overlap;
    p.z += nz * overlap;
    // Reflect velocity off the wall normal
    const dot = p.vx * nx + p.vz * nz;
    if (dot < 0) {
      p.vx -= 1.5 * dot * nx;
      p.vz -= 1.5 * dot * nz;
    }
  } else if (dist === 0) {
    // Player center is inside the box — push out along shortest axis
    const overlapX = hw + p.radius - Math.abs(p.x - obs.x);
    const overlapZ = hd + p.radius - Math.abs(p.z - obs.z);
    if (overlapX < overlapZ) {
      p.x += (p.x < obs.x ? -overlapX : overlapX);
      p.vx = -p.vx * 0.5;
    } else {
      p.z += (p.z < obs.z ? -overlapZ : overlapZ);
      p.vz = -p.vz * 0.5;
    }
  }
}

// Check if a point is inside any obstacle (for spawn placement)
function isInsideObstacle(x, z, obstacles, margin = 2) {
  if (!obstacles) return false;
  return obstacles.some(obs => {
    const hw = obs.w / 2 + margin, hd = obs.d / 2 + margin;
    return Math.abs(x - obs.x) < hw && Math.abs(z - obs.z) < hd;
  });
}

// ============================================================
// Hooks
// ============================================================

export function getSpawnPosition(slot, arena) {
  const angle = (slot / manifest.players.max) * Math.PI * 2 - Math.PI / 2;
  const baseR = arena.shape === 'square' ? (arena.size || 50) * 0.3 : (arena.radius || 28) * 0.4;
  let x = Math.cos(angle) * baseR, z = Math.sin(angle) * baseR;
  // Nudge away from obstacles
  if (arena.obstacles && isInsideObstacle(x, z, arena.obstacles, 3)) {
    x *= 0.5; z *= 0.5;
  }
  return { x, z };
}

export function spawnPowerupPosition(arena) {
  for (let attempt = 0; attempt < 30; attempt++) {
    let x, z;
    if (arena.shape === 'square') {
      const half = (arena.size || 50) * 0.4;
      x = (Math.random() - 0.5) * 2 * half;
      z = (Math.random() - 0.5) * 2 * half;
    } else if (arena.shape === 'circle' || arena.shape === 'hexagon' || arena.shape === 'diamond') {
      const r = (arena.radius || 28) * 0.7;
      const a = Math.random() * Math.PI * 2;
      const maxR = arena.shape === 'diamond' ? r / (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))) : r;
      const dist = Math.random() * maxR;
      x = Math.cos(a) * dist; z = Math.sin(a) * dist;
    } else {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 15;
      x = Math.cos(a) * r; z = Math.sin(a) * r;
    }
    if (!isInsideObstacle(x, z, arena.obstacles)) return { x, z };
  }
  return { x: 0, z: 0 };
}

export function initPowerups(server) {
  const arena = server.selectedArena();
  const { coinCount, trapCount } = manifest.scoring;

  server.gameState = {
    trapCooldowns: {},
    powerupSpawnTimer: manifest.scoring.powerupSpawnInterval / (1000 / server.config.tickRate),
  };

  // Spawn coins
  for (let i = 0; i < coinCount; i++) {
    const pos = spawnPowerupPosition(arena);
    const id = 'coin_' + i;
    server.powerups[id] = { id, type: 'coin', x: pos.x, z: pos.z, active: true };
  }

  // Spawn traps
  for (const [trapType, count] of Object.entries(trapCount)) {
    for (let i = 0; i < count; i++) {
      const pos = spawnPowerupPosition(arena);
      const id = `${trapType}_${i}`;
      server.powerups[id] = { id, type: trapType, x: pos.x, z: pos.z, active: true };
    }
  }
}

export function serializePlayer(p) {
  const slot = manifest.players.slots[p.slot];
  const puDef = p.activePowerup ? getTypeDef(p.activePowerup) : null;
  return {
    id: p.id, slot: p.slot,
    name: slot?.name || `Player ${p.slot}`,
    x: p.x, z: p.z, vx: p.vx, vz: p.vz,
    alive: p.alive, score: p.score,
    radius: p.radius, mass: p.mass, style: p.style,
    coins: p.coins, frozen: p.frozen,
    statusText: p.frozen ? '\uD83E\uDDCA Frozen!' : `\uD83E\uDE99 ${p.coins} coins`,
    powerup: p.activePowerup,
    powerupTimer: p.activePowerupTimer,
    shielded: p.shielded,
    speedMult: p.speedMult,
    knockbackMult: p.knockbackMult,
    giant: false, pushes: 0,
  };
}

export function checkRoundEnd(server) {
  const players = Object.values(server.players);
  if (players.length === 0) return null; // No players — let engine handle disconnect

  const coinsLeft = Object.values(server.powerups).filter(
    pu => pu.active && pu.type === 'coin'
  ).length;

  if (coinsLeft > 0) return null;

  // All coins collected — most coins wins
  const maxCoins = Math.max(...players.map(p => p.coins));
  const winners = players.filter(p => p.coins === maxCoins);
  const winner = winners[0];

  return {
    survivor: winner,
    playerExtra: (p) => ({
      resultText: `\uD83E\uDE99 ${p.coins} coins | Rounds: ${p.score + (p === winner ? 1 : 0)}/${manifest.scoring.winningScore}`,
    }),
  };
}

export function update(server) {
  const dt = 1 / server.config.tickRate;
  const arena = server.selectedArena();
  const { players, powerups } = server;
  const { friction, restitution } = manifest.physics;
  const scoring = manifest.scoring;
  const gs = server.gameState;

  // 1. Decrement powerup timers — data-driven deactivation
  Object.values(players).forEach(p => {
    if (!p.alive) return;
    if (p.activePowerup && p.activePowerupTimer > 0) {
      p.activePowerupTimer -= dt;
      if (p.activePowerupTimer <= 0) {
        const puDef = getTypeDef(p.activePowerup);
        if (puDef?.deactivate) Object.assign(p, puDef.deactivate);
        p.activePowerup = null;
        p.activePowerupTimer = 0;
      }
    }
  });

  // 2. Decrement freeze timers
  Object.values(players).forEach(p => {
    if (!p.alive || !p.frozen) return;
    p.frozenTimer -= dt;
    if (p.frozenTimer <= 0) {
      p.frozen = false;
      p.frozenTimer = 0;
      server.io.emit('playSound', 'unfreeze');
    }
  });

  // 3. Movement (frozen players get zeroed velocity)
  Object.values(players).forEach(p => {
    if (p.frozen) { p.vx = 0; p.vz = 0; }
  });
  integrateMovement(players, dt, friction);

  // 4. Boundary: bounce back instead of eliminate
  Object.values(players).forEach(p => {
    if (!p.alive) return;
    if (isOutsidePlatform(p.x, p.z, arena)) {
      const dist = Math.hypot(p.x, p.z);
      if (dist > 0) {
        p.vx = -(p.x / dist) * 15;
        p.vz = -(p.z / dist) * 15;
        const maxDist = (arena.radius || arena.size / 2 || 18) * 0.92;
        if (dist > maxDist) {
          p.x = (p.x / dist) * maxDist;
          p.z = (p.z / dist) * maxDist;
        }
      }
    }
  });

  // 4.5. Obstacle collisions
  if (arena.obstacles) {
    Object.values(players).forEach(p => {
      if (!p.alive) return;
      arena.obstacles.forEach(obs => resolveObstacleCollision(p, obs));
    });
  }

  // 5. Player-to-player collisions
  resolveCollisions(players, restitution);

  // 6. Coin Thief mechanic
  Object.values(players).forEach(thief => {
    if (!thief.alive || thief.frozen || thief.activePowerup !== 'pu_thief') return;
    const thiefDef = getTypeDef('pu_thief');
    Object.values(players).forEach(victim => {
      if (victim.id === thief.id || !victim.alive || victim.coins <= 0) return;
      const dist = Math.hypot(thief.x - victim.x, thief.z - victim.z);
      if (dist < thiefDef.stealRadius) {
        const amount = Math.min(Math.ceil(thiefDef.stealRate * dt), victim.coins);
        if (amount > 0) {
          victim.coins -= amount;
          thief.coins += amount;
          server.io.emit('playSound', 'steal');
        }
      }
    });
  });

  // 7. Magnet: pull coins toward player
  Object.values(players).forEach(p => {
    if (!p.alive || p.frozen || p.activePowerup !== 'pu_magnet') return;
    const magnetDef = getTypeDef('pu_magnet');
    Object.values(powerups).forEach(pu => {
      if (!pu.active || pu.type !== 'coin') return;
      const dist = Math.hypot(p.x - pu.x, p.z - pu.z);
      if (dist < magnetDef.magnetRadius && dist > 0.5) {
        const pull = 8 * dt;
        pu.x += ((p.x - pu.x) / dist) * pull;
        pu.z += ((p.z - pu.z) / dist) * pull;
      }
    });
  });

  // 8. Coin collection
  Object.values(players).forEach(p => {
    if (!p.alive || p.frozen) return;
    Object.values(powerups).forEach(pu => {
      if (!pu.active || pu.type !== 'coin') return;
      if (Math.hypot(p.x - pu.x, p.z - pu.z) < scoring.coinCollectionRadius) {
        pu.active = false;
        p.coins++;
        server.io.emit(EVENTS.POWERUP_COLLECTED, { playerId: p.id, type: 'coin', powerupId: pu.id });
        server.io.emit('playSound', 'coinCollect');
      }
    });
  });

  // 9. Trap triggering
  Object.values(players).forEach(p => {
    if (!p.alive || p.frozen) return;
    Object.values(powerups).forEach(pu => {
      if (!pu.active) return;
      const typeDef = getTypeDef(pu.type);
      if (!typeDef || typeDef.category !== 'trap') return;
      if (Math.hypot(p.x - pu.x, p.z - pu.z) >= scoring.trapTriggerRadius) return;

      // Shield blocks the trap
      if (p.shielded) {
        if (p.activePowerup === 'pu_shield') {
          const shieldDef = getTypeDef('pu_shield');
          if (shieldDef?.deactivate) Object.assign(p, shieldDef.deactivate);
          p.activePowerup = null;
          p.activePowerupTimer = 0;
        }
        server.io.emit('playSound', 'shieldBlock');
        pu.active = false;
        server.io.emit(EVENTS.POWERUP_COLLECTED, { playerId: p.id, type: pu.type, powerupId: pu.id });
        gs.trapCooldowns[pu.id] = typeDef.respawnCooldown * server.config.tickRate;
        return;
      }

      // Apply trap effects (read from manifest data)
      const coinsToLose = Math.min(typeDef.coinsLost, p.coins);
      p.coins -= coinsToLose;

      if (typeDef.freezeDuration > 0) {
        p.frozen = true;
        p.frozenTimer = typeDef.freezeDuration;
        p.vx = 0; p.vz = 0;
      }

      server.io.emit('playSound', 'trapHit');

      // Scatter lost coins back into arena
      for (let i = 0; i < coinsToLose; i++) {
        const angle = Math.random() * Math.PI * 2;
        const scatterDist = 3 + Math.random() * 5;
        let cx = p.x + Math.cos(angle) * scatterDist;
        let cz = p.z + Math.sin(angle) * scatterDist;
        const coinDist = Math.hypot(cx, cz);
        const maxR = (arena.radius || arena.size / 2 || 18) * 0.85;
        if (coinDist > maxR && coinDist > 0) {
          cx = (cx / coinDist) * maxR;
          cz = (cz / coinDist) * maxR;
        }
        const coinId = 'coin_s_' + uid();
        server.powerups[coinId] = { id: coinId, type: 'coin', x: cx, z: cz, active: true };
        server.io.emit(EVENTS.POWERUP_SPAWNED, server.powerups[coinId]);
      }
      if (coinsToLose > 0) server.io.emit('playSound', 'coinsScatter');

      // Deactivate trap, set respawn cooldown
      pu.active = false;
      server.io.emit(EVENTS.POWERUP_COLLECTED, { playerId: p.id, type: pu.type, powerupId: pu.id });
      gs.trapCooldowns[pu.id] = typeDef.respawnCooldown * server.config.tickRate;
    });
  });

  // 10. Powerup collection — data-driven activation
  Object.values(players).forEach(p => {
    if (!p.alive || p.frozen) return;
    Object.values(powerups).forEach(pu => {
      if (!pu.active) return;
      const typeDef = getTypeDef(pu.type);
      if (!typeDef || typeDef.category !== 'powerup') return;
      if (Math.hypot(p.x - pu.x, p.z - pu.z) >= 2.0) return;

      pu.active = false;
      server.io.emit(EVENTS.POWERUP_COLLECTED, { playerId: p.id, type: pu.type, powerupId: pu.id });
      server.io.emit('playSound', 'powerup');

      // Deactivate previous powerup if any
      if (p.activePowerup) {
        const prevDef = getTypeDef(p.activePowerup);
        if (prevDef?.deactivate) Object.assign(p, prevDef.deactivate);
      }

      // Activate new powerup — data-driven
      p.activePowerup = pu.type;
      p.activePowerupTimer = typeDef.duration;
      if (typeDef.activate) Object.assign(p, typeDef.activate);
    });
  });

  // 11. Trap respawn cooldowns
  for (const [trapId, remaining] of Object.entries(gs.trapCooldowns)) {
    gs.trapCooldowns[trapId] = remaining - 1;
    if (gs.trapCooldowns[trapId] <= 0) {
      delete gs.trapCooldowns[trapId];
      const trap = server.powerups[trapId];
      if (trap) {
        const pos = spawnPowerupPosition(arena);
        trap.x = pos.x; trap.z = pos.z; trap.active = true;
        server.io.emit(EVENTS.POWERUP_SPAWNED, trap);
      }
    }
  }

  // 12. Periodic powerup spawning
  gs.powerupSpawnTimer -= 1;
  if (gs.powerupSpawnTimer <= 0) {
    gs.powerupSpawnTimer = scoring.powerupSpawnInterval / (1000 / server.config.tickRate);
    const activePUs = Object.values(powerups).filter(pu => {
      const def = getTypeDef(pu.type);
      return pu.active && def?.category === 'powerup';
    }).length;
    if (activePUs < scoring.maxActivePowerups) {
      const puTypes = manifest.powerups.types.filter(t => t.category === 'powerup');
      const chosen = puTypes[Math.floor(Math.random() * puTypes.length)];
      const pos = spawnPowerupPosition(arena);
      const id = 'pu_' + uid();
      server.powerups[id] = { id, type: chosen.id, x: pos.x, z: pos.z, active: true };
      server.io.emit(EVENTS.POWERUP_SPAWNED, server.powerups[id]);
    }
  }

  // 13. Check round end
  server.checkRoundEnd();
}

export function processInput(p, data) {
  if (p.frozen) return;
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
  if (p.frozen) return;
  const { moveSpeed, maxSpeed } = manifest.physics;
  const speed = moveSpeed * p.speedMult;
  p.vx += data.x * speed * 0.016;
  p.vz += data.y * speed * 0.016;
  const max = maxSpeed * p.speedMult;
  const cur = Math.hypot(p.vx, p.vz);
  if (cur > max) { p.vx = (p.vx / cur) * max; p.vz = (p.vz / cur) * max; }
}

export function processDash(p) {
  if (p.frozen) return;
  const cur = Math.hypot(p.vx, p.vz);
  if (cur > 1) {
    const f = manifest.physics.dashForce * p.knockbackMult;
    p.vx = (p.vx / cur) * f;
    p.vz = (p.vz / cur) * f;
  }
}
