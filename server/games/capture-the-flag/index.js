import { isOutsidePlatform } from '../../systems/BoundarySystem.js';
import { integrateMovement, resolveCollisions, updatePowerups } from '../../systems/PhysicsSystem.js';
import { EVENTS } from '../../../shared/constants.js';

// ============================================================
// Game Manifest — all game-specific DATA lives here
// ============================================================
export const manifest = {
  meta: {
    id: 'capture-the-flag',
    title: 'Capture the Flag',
    description: 'Grab the flag, bring it home!',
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
    fortress: {
      id: 'fortress', name: 'Fortress', icon: '\uD83C\uDFF0', desc: 'Walled fortress with four bases',
      shape: 'square', size: 50, color: 0x446688,
      bases: [
        { slot: 0, x: 0, z: -20, radius: 4 },
        { slot: 1, x: 20, z: 0, radius: 4 },
        { slot: 2, x: 0, z: 20, radius: 4 },
        { slot: 3, x: -20, z: 0, radius: 4 },
      ],
      obstacles: [
        // Cover walls along diagonal paths (between bases, away from center)
        { x: -10, z: -10, w: 4, d: 2, color: 0x667788 },
        { x: 10, z: -10, w: 4, d: 2, color: 0x667788 },
        { x: -10, z: 10, w: 4, d: 2, color: 0x667788 },
        { x: 10, z: 10, w: 4, d: 2, color: 0x667788 },
        // Cover walls along cardinal paths (halfway between center and bases)
        { x: -10, z: 0, w: 2, d: 4, color: 0x556677 },
        { x: 10, z: 0, w: 2, d: 4, color: 0x556677 },
        { x: 0, z: -10, w: 4, d: 2, color: 0x556677 },
        { x: 0, z: 10, w: 4, d: 2, color: 0x556677 },
      ],
    },
    ruins: {
      id: 'ruins', name: 'Ancient Ruins', icon: '\uD83C\uDFDB\uFE0F', desc: 'Circular arena with scattered pillars',
      shape: 'circle', radius: 28, color: 0x8B7355,
      bases: [
        { slot: 0, x: 0, z: -22, radius: 4 },
        { slot: 1, x: 22, z: 0, radius: 4 },
        { slot: 2, x: 0, z: 22, radius: 4 },
        { slot: 3, x: -22, z: 0, radius: 4 },
      ],
      obstacles: [
        // Pillars along diagonal paths
        { x: -11, z: -11, w: 3, d: 3, color: 0x9B8B6B },
        { x: 11, z: -11, w: 3, d: 3, color: 0x9B8B6B },
        { x: -11, z: 11, w: 3, d: 3, color: 0x9B8B6B },
        { x: 11, z: 11, w: 3, d: 3, color: 0x9B8B6B },
        // Cover walls halfway along cardinal paths
        { x: -12, z: 0, w: 2, d: 5, color: 0x7B6B4B },
        { x: 12, z: 0, w: 2, d: 5, color: 0x7B6B4B },
        { x: 0, z: -12, w: 5, d: 2, color: 0x7B6B4B },
        { x: 0, z: 12, w: 5, d: 2, color: 0x7B6B4B },
      ],
    },
  },

  physics: {
    friction: 0.92,
    restitution: 0.5,
    moveSpeed: 100,
    maxSpeed: 45,
    dashForce: 0,
    bulletSpeed: 40,
    bulletLifetime: 1.5,
    shootCooldownTicks: 20,
    rapidFireCooldownTicks: 10,
    respawnTicks: 120,
    flagReturnTime: 10,
  },

  // Data-driven entity visuals — renderer reads these from manifest
  entities: {
    bullet: { shape: 'sphere', params: { radius: 0.3, segments: 8 }, y: 1, emissiveIntensity: 1.0, useSlotColor: true },
    flag: { shape: 'octahedron', params: { radius: 0.8 }, y: 2.5, color: 0xFFD700, emissiveIntensity: 0.8, animate: 'bob+rotate', light: { color: 0xFFD700, intensity: 1, distance: 10 } },
  },

  powerups: {
    enabled: true,
    maxActive: 3,
    spawnIntervalMs: 8000,
    types: [
      { id: 'speed', name: 'Speed Boost', color: 0x00ff88, shape: 'icosahedron', shapeSize: 0.5, duration: 6, effects: { speedMult: 1.6 } },
      { id: 'rapid', name: 'Rapid Fire', color: 0xff4444, shape: 'tetrahedron', shapeSize: 0.5, duration: 5, effects: { knockbackMult: 0.5 } },
      { id: 'shield', name: 'Shield', color: 0x4488ff, shape: 'octahedron', shapeSize: 0.5, duration: 10, effects: { shielded: true } },
    ],
  },

  scoring: {
    winningScore: 5,
    roundEndDelayMs: 4000,
    matchEndDelayMs: 10000,
  },

  input: {
    actionType: 'shoot',
    actionLabel: 'SHOOT',
  },

  sounds: {
    shoot: { tones: [{ freq: 800, dur: 0.06, wave: 'sawtooth', vol: 0.3 }, { freq: 400, dur: 0.08, wave: 'square', vol: 0.2, delay: 0.03 }], noise: [{ dur: 0.06, vol: 0.15 }] },
    bulletHit: { tones: [{ freq: 200, dur: 0.1, wave: 'square', vol: 0.3 }, { freq: 100, dur: 0.15, delay: 0.05 }], noise: [{ dur: 0.1, vol: 0.2 }] },
    flagPickup: { tones: [{ freq: 660, dur: 0.1 }, { freq: 880, dur: 0.12, delay: 0.08 }, { freq: 1100, dur: 0.15, delay: 0.16 }] },
    flagDrop: { tones: [{ freq: 400, dur: 0.15, wave: 'sawtooth', vol: 0.3 }, { freq: 250, dur: 0.2, wave: 'sawtooth', vol: 0.2, delay: 0.1 }] },
    flagCapture: { tones: [{ freq: 523, dur: 0.15 }, { freq: 659, dur: 0.15, delay: 0.1 }, { freq: 784, dur: 0.15, delay: 0.2 }, { freq: 1047, dur: 0.25, delay: 0.3 }] },
    flagReturn: { tones: [{ freq: 300, dur: 0.2, wave: 'triangle', vol: 0.3 }, { freq: 500, dur: 0.15, delay: 0.15 }] },
    respawn: { tones: [{ freq: 400, dur: 0.1 }, { freq: 600, dur: 0.1, delay: 0.08 }, { freq: 800, dur: 0.15, delay: 0.16 }] },
    shieldBlock: { tones: [{ freq: 1000, dur: 0.08, wave: 'square', vol: 0.3 }, { freq: 600, dur: 0.15, wave: 'triangle', vol: 0.2, delay: 0.05 }] },
    bump: { tones: [{ freq: 150, dur: 0.1, wave: 'square', vol: 0.4 }, { freq: 80, dur: 0.15 }], noise: [{ dur: 0.08, vol: 0.15 }] },
    powerup: { tones: [{ freq: 523, dur: 0.1 }, { freq: 659, dur: 0.1, delay: 0.08 }, { freq: 784, dur: 0.15, delay: 0.16 }, { freq: 1047, dur: 0.2, delay: 0.24 }] },
    countdown: { tones: [{ freq: 440, dur: 0.15, vol: 0.4 }] },
    go: { tones: [{ freq: 880, dur: 0.3, vol: 0.4 }, { freq: 1100, dur: 0.2, vol: 0.3, delay: 0.1 }] },
    roundWin: { tones: [{ freq: 523, dur: 0.2 }, { freq: 659, dur: 0.2, delay: 0.12 }, { freq: 784, dur: 0.2, delay: 0.24 }, { freq: 1047, dur: 0.2, delay: 0.36 }] },
    matchWin: { tones: [{ freq: 523, dur: 0.25 }, { freq: 659, dur: 0.25, delay: 0.15 }, { freq: 784, dur: 0.25, delay: 0.30 }, { freq: 1047, dur: 0.25, delay: 0.45 }, { freq: 784, dur: 0.25, delay: 0.60 }, { freq: 1047, dur: 0.25, delay: 0.75 }, { freq: 1319, dur: 0.25, delay: 0.90 }] },
  },

  environment: {
    background: { gradient: ['#1a1a2e', '#16213e', '#0f3460', '#1a1a2e'] },
    fog: { color: 0x1a1a2e, density: 0.012 },
    orbs: [0xff4466, 0x44ff66, 0x4466ff, 0xffdd44, 0xffd700, 0x44ffff],
  },
};

// ============================================================
// Helpers
// ============================================================

// Circle vs AABB collision — pushes circle out and bounces velocity
function resolveObstacleCollision(p, obs) {
  const hw = obs.w / 2, hd = obs.d / 2;
  const cx = Math.max(obs.x - hw, Math.min(p.x, obs.x + hw));
  const cz = Math.max(obs.z - hd, Math.min(p.z, obs.z + hd));
  const dx = p.x - cx, dz = p.z - cz;
  const dist = Math.hypot(dx, dz);
  if (dist < p.radius && dist > 0) {
    const nx = dx / dist, nz = dz / dist;
    const overlap = p.radius - dist;
    p.x += nx * overlap;
    p.z += nz * overlap;
    const dot = p.vx * nx + p.vz * nz;
    if (dot < 0) {
      p.vx -= 1.5 * dot * nx;
      p.vz -= 1.5 * dot * nz;
    }
  } else if (dist === 0) {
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

function isInsideObstacle(x, z, obstacles, margin = 2) {
  if (!obstacles) return false;
  return obstacles.some(obs => {
    const hw = obs.w / 2 + margin, hd = obs.d / 2 + margin;
    return Math.abs(x - obs.x) < hw && Math.abs(z - obs.z) < hd;
  });
}

function bulletHitsObstacle(b, obs) {
  const hw = obs.w / 2 + 0.3, hd = obs.d / 2 + 0.3;
  return Math.abs(b.x - obs.x) < hw && Math.abs(b.z - obs.z) < hd;
}

// Module-level reference to server.gameState for processDash access
let _server = null;

// ============================================================
// Hooks — game-specific LOGIC
// ============================================================

export function init(server) {
  _server = server;
}

export function initPowerups(server) {
  const arena = server.selectedArena();
  const bases = (arena.bases || []).map(b => ({ ...b }));

  server.gameState = {
    bullets: [],
    flag: {
      state: 'center',
      x: 0, z: 0,
      carrierId: null,
      carrierSlot: null,
      dropTimer: 0,
    },
    bases,
    bulletIdCounter: 0,
    shootCooldowns: {},
    respawnTimers: {},
    facingDirections: {},
  };
}

export function getSpawnPosition(slot, arena) {
  const base = arena.bases?.find(b => b.slot === slot);
  if (base) return { x: base.x, z: base.z };
  const angle = (slot / manifest.players.max) * Math.PI * 2 - Math.PI / 2;
  const r = (arena.radius || arena.size / 2 || 18) * 0.7;
  return { x: Math.cos(angle) * r, z: Math.sin(angle) * r };
}

export function spawnPowerupPosition(arena) {
  for (let attempts = 0; attempts < 20; attempts++) {
    let x, z;
    if (arena.shape === 'circle') {
      const a = Math.random() * Math.PI * 2, r = Math.random() * (arena.radius || 28) * 0.6;
      x = Math.cos(a) * r; z = Math.sin(a) * r;
    } else {
      const half = (arena.size || 50) * 0.35;
      x = (Math.random() - 0.5) * 2 * half;
      z = (Math.random() - 0.5) * 2 * half;
    }
    // Don't spawn inside obstacles or too close to bases
    if (!isInsideObstacle(x, z, arena.obstacles)) {
      const tooCloseToBase = (arena.bases || []).some(b => Math.hypot(x - b.x, z - b.z) < b.radius + 2);
      if (!tooCloseToBase) return { x, z };
    }
  }
  return { x: 0, z: 0 };
}

export function serializePlayer(p) {
  const slot = manifest.players.slots[p.slot];
  const gs = _server?.gameState;
  const hasFlag = gs?.flag?.carrierId === p.id;
  const winScore = manifest.scoring.winningScore;

  let statusText;
  if (hasFlag) statusText = '\uD83D\uDEA9 Has Flag!';
  else if (!p.alive) statusText = '\uD83D\uDC80 Respawning...';
  else statusText = `\u26A1 ${p.score}/${winScore} captures`;

  return {
    id: p.id, slot: p.slot,
    name: slot?.name || `Player ${p.slot}`,
    x: p.x, z: p.z, vx: p.vx, vz: p.vz,
    alive: p.alive, score: p.score,
    radius: p.radius, mass: p.mass, style: p.style,
    hasFlag,
    statusText,
    powerup: p.powerup,
    powerupTimer: p.powerupTimer,
    shielded: p.shielded,
    speedMult: p.speedMult,
    knockbackMult: p.knockbackMult,
    giant: false, pushes: 0,
  };
}

export function checkRoundEnd(server) {
  const players = Object.values(server.players);
  if (players.length === 0) return null;

  const winScore = manifest.scoring.winningScore;
  const winner = players.find(p => p.score >= winScore);
  if (!winner) return null;

  return {
    survivor: winner,
    playerExtra: (p) => ({
      resultText: `\uD83D\uDEA9 ${p.score} captures | ${p === winner ? '\uD83C\uDFC6 Winner!' : ''}`,
    }),
  };
}

// ============================================================
// Input handlers
// ============================================================

export function processInput(p, data) {
  if (!p.alive) return;
  const { moveSpeed, maxSpeed } = manifest.physics;
  const speed = moveSpeed * p.speedMult;
  const gs = _server?.gameState;

  if (data.keys.includes('w') || data.keys.includes('arrowup')) p.vz -= speed * 0.016;
  if (data.keys.includes('s') || data.keys.includes('arrowdown')) p.vz += speed * 0.016;
  if (data.keys.includes('a') || data.keys.includes('arrowleft')) p.vx -= speed * 0.016;
  if (data.keys.includes('d') || data.keys.includes('arrowright')) p.vx += speed * 0.016;

  const max = maxSpeed * p.speedMult;
  const cur = Math.hypot(p.vx, p.vz);
  if (cur > max) { p.vx = (p.vx / cur) * max; p.vz = (p.vz / cur) * max; }

  // Track facing direction for shooting
  if (cur > 0.5 && gs) {
    gs.facingDirections[p.id] = { x: p.vx / cur, z: p.vz / cur };
  }
}

export function processJoystick(p, data) {
  if (!p.alive) return;
  const { moveSpeed, maxSpeed } = manifest.physics;
  const speed = moveSpeed * p.speedMult;
  const gs = _server?.gameState;

  p.vx += data.x * speed * 0.016;
  p.vz += data.y * speed * 0.016;

  const max = maxSpeed * p.speedMult;
  const cur = Math.hypot(p.vx, p.vz);
  if (cur > max) { p.vx = (p.vx / cur) * max; p.vz = (p.vz / cur) * max; }

  // Track facing direction
  if (Math.hypot(data.x, data.y) > 0.3 && gs) {
    gs.facingDirections[p.id] = { x: data.x, z: data.y };
  }
}

export function processDash(p) {
  if (!p.alive) return;
  const gs = _server?.gameState;
  if (!gs) return;

  const { bulletSpeed, bulletLifetime, shootCooldownTicks, rapidFireCooldownTicks } = manifest.physics;

  // Check cooldown
  if (gs.shootCooldowns[p.id] > 0) return;

  // Determine facing direction
  let dx, dz;
  const facing = gs.facingDirections[p.id];
  const speed = Math.hypot(p.vx, p.vz);
  if (speed > 0.5) {
    dx = p.vx / speed;
    dz = p.vz / speed;
  } else if (facing) {
    dx = facing.x;
    dz = facing.z;
  } else {
    dx = 0; dz = -1; // Default: shoot forward (up)
  }

  gs.bullets.push({
    id: gs.bulletIdCounter++,
    ownerId: p.id,
    ownerSlot: p.slot,
    x: p.x + dx * 1.5,
    z: p.z + dz * 1.5,
    vx: dx * bulletSpeed,
    vz: dz * bulletSpeed,
    lifetime: bulletLifetime,
  });

  // Cooldown: use rapid fire if knockbackMult < 1 (rapid fire powerup uses knockbackMult as marker)
  const cooldown = p.knockbackMult < 1 ? rapidFireCooldownTicks : shootCooldownTicks;
  gs.shootCooldowns[p.id] = cooldown;
}

// ============================================================
// Handle player shot
// ============================================================

function handlePlayerShot(server, player, shooterId) {
  const gs = server.gameState;

  // Drop flag if carrying
  if (gs.flag.carrierId === player.id) {
    gs.flag.state = 'dropped';
    gs.flag.x = player.x;
    gs.flag.z = player.z;
    gs.flag.carrierId = null;
    gs.flag.carrierSlot = null;
    gs.flag.dropTimer = manifest.physics.flagReturnTime;
    server.io.emit('playSound', 'flagDrop');
  }

  // Kill player and start respawn timer
  player.alive = false;
  player.vx = 0;
  player.vz = 0;
  gs.respawnTimers[player.id] = manifest.physics.respawnTicks;

  // Visual effect at shot position
  const shooterSlot = server.players[shooterId]?.slot ?? 0;
  server.io.emit(EVENTS.GAME_EFFECT, {
    type: 'burst', x: player.x, z: player.z, y: 1,
    color: manifest.players.slots[player.slot]?.color ?? 0xff4444,
    count: 30, speed: 5, decay: 0.03,
    sound: 'bulletHit',
  });
}

// ============================================================
// Main update loop — called every tick (60fps)
// ============================================================

export function update(server) {
  const dt = 1 / server.config.tickRate;
  const arena = server.selectedArena();
  const { players, powerups } = server;
  const { friction, restitution } = manifest.physics;
  const gs = server.gameState;
  if (!gs) return;

  // 1. Respawn timers
  for (const playerId in gs.respawnTimers) {
    gs.respawnTimers[playerId]--;
    if (gs.respawnTimers[playerId] <= 0) {
      delete gs.respawnTimers[playerId];
      const p = players[playerId];
      if (p) {
        const base = gs.bases.find(b => b.slot === p.slot);
        if (base) { p.x = base.x; p.z = base.z; }
        p.vx = 0; p.vz = 0;
        p.alive = true;
        server.io.emit(EVENTS.GAME_EFFECT, {
          type: 'burst', x: p.x, z: p.z, y: 1,
          color: manifest.players.slots[p.slot]?.color ?? 0xffffff,
          count: 15, speed: 3, decay: 0.025,
          sound: 'respawn',
        });
      }
    }
  }

  // 2. Movement
  integrateMovement(players, dt, friction);

  // 3. Boundary: bounce back (don't eliminate)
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

  // 4. Obstacle collisions
  if (arena.obstacles) {
    Object.values(players).forEach(p => {
      if (!p.alive) return;
      arena.obstacles.forEach(obs => resolveObstacleCollision(p, obs));
    });
  }

  // 5. Player-to-player collisions
  resolveCollisions(players, restitution);

  // 6. Move bullets
  gs.bullets.forEach(b => {
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.lifetime -= dt;
  });

  // 7. Bullet-obstacle collision
  if (arena.obstacles) {
    gs.bullets.forEach(b => {
      if (b.lifetime <= 0) return;
      for (const obs of arena.obstacles) {
        if (bulletHitsObstacle(b, obs)) { b.lifetime = 0; break; }
      }
    });
  }

  // 8. Bullet-player collision
  gs.bullets.forEach(b => {
    if (b.lifetime <= 0) return;
    Object.values(players).forEach(p => {
      if (p.id === b.ownerId || !p.alive) return;
      if (Math.hypot(p.x - b.x, p.z - b.z) < p.radius + 0.3) {
        if (p.shielded) {
          // Shield absorbs the bullet
          p.shielded = false;
          p.powerup = null;
          p.powerupTimer = 0;
          server.io.emit('playSound', 'shieldBlock');
          server.io.emit(EVENTS.GAME_EFFECT, {
            type: 'burst', x: p.x, z: p.z, y: 1,
            color: 0x4488ff, count: 15, speed: 3, decay: 0.03,
          });
        } else {
          handlePlayerShot(server, p, b.ownerId);
        }
        b.lifetime = 0;
      }
    });
  });

  // 9. Cleanup expired bullets
  gs.bullets = gs.bullets.filter(b => b.lifetime > 0);

  // 10. Decrement shoot cooldowns
  for (const id in gs.shootCooldowns) {
    gs.shootCooldowns[id]--;
    if (gs.shootCooldowns[id] <= 0) delete gs.shootCooldowns[id];
  }

  // 11. Flag logic
  const flag = gs.flag;

  if (flag.state === 'center' || flag.state === 'dropped') {
    // Check if any alive player picks it up
    Object.values(players).forEach(p => {
      if (!p.alive || flag.state === 'carried') return;
      const dist = Math.hypot(p.x - flag.x, p.z - flag.z);
      if (dist < p.radius + 1.0) {
        flag.state = 'carried';
        flag.carrierId = p.id;
        flag.carrierSlot = p.slot;
        server.io.emit('playSound', 'flagPickup');
      }
    });

    // Drop timer countdown
    if (flag.state === 'dropped') {
      flag.dropTimer -= dt;
      if (flag.dropTimer <= 0) {
        flag.state = 'center';
        flag.x = 0; flag.z = 0;
        flag.carrierId = null;
        flag.carrierSlot = null;
        server.io.emit('playSound', 'flagReturn');
        server.io.emit(EVENTS.GAME_EFFECT, {
          type: 'burst', x: 0, z: 0, y: 2,
          color: 0xFFD700, count: 25, speed: 4, decay: 0.02,
        });
      }
    }
  }

  if (flag.state === 'carried') {
    const carrier = players[flag.carrierId];
    if (!carrier || !carrier.alive) {
      // Carrier disconnected or died
      flag.state = 'dropped';
      flag.x = carrier ? carrier.x : 0;
      flag.z = carrier ? carrier.z : 0;
      flag.carrierId = null;
      flag.carrierSlot = null;
      flag.dropTimer = manifest.physics.flagReturnTime;
    } else {
      // Update flag position to carrier
      flag.x = carrier.x;
      flag.z = carrier.z;

      // Check if carrier reached their base
      const base = gs.bases.find(b => b.slot === carrier.slot);
      if (base && Math.hypot(carrier.x - base.x, carrier.z - base.z) < base.radius) {
        // SCORE!
        carrier.score++;
        server.io.emit('playSound', 'flagCapture');
        server.io.emit(EVENTS.GAME_EFFECT, {
          type: 'burst', x: base.x, z: base.z, y: 1,
          color: manifest.players.slots[carrier.slot]?.color ?? 0xffd700,
          count: 50, speed: 6, decay: 0.015,
        });

        // Reset flag to center
        flag.state = 'center';
        flag.x = 0; flag.z = 0;
        flag.carrierId = null;
        flag.carrierSlot = null;

        // Check if this wins the match
        server.checkRoundEnd();
      }
    }
  }

  // 12. Powerups
  updatePowerups(players, powerups, manifest.powerups.types, (p, pu) => {
    server.io.emit(EVENTS.POWERUP_COLLECTED, { playerId: p.id, powerupId: pu.id, type: pu.type });
    server.io.emit('playSound', 'powerup');
  });

  // 13. Emit game entities — data-driven rendering
  const entities = [];

  // Bullets
  gs.bullets.forEach(b => {
    entities.push({
      id: `bullet_${b.id}`,
      type: 'bullet',
      x: b.x, z: b.z,
      slot: b.ownerSlot,
    });
  });

  // Flag (only when not carried — carried flag is shown via player's hasFlag)
  if (flag.state !== 'carried') {
    entities.push({
      id: 'flag',
      type: 'flag',
      x: flag.x, z: flag.z,
    });
  }

  server.io.emit(EVENTS.GAME_ENTITIES, entities);

  // 14. Emit game status — flag state text
  let statusText, statusStyle;
  if (flag.state === 'center') {
    statusText = '\uD83D\uDEA9 Flag at center';
    statusStyle = 'center';
  } else if (flag.state === 'carried') {
    const carrierName = manifest.players.slots[flag.carrierSlot]?.name || 'Unknown';
    statusText = `\uD83D\uDEA9 ${carrierName} has the flag!`;
    statusStyle = 'carried';
  } else if (flag.state === 'dropped') {
    statusText = `\uD83D\uDEA9 Flag dropped! Returns in ${Math.ceil(flag.dropTimer)}s`;
    statusStyle = 'dropped';
  }
  server.io.emit(EVENTS.GAME_STATUS, { text: statusText, style: statusStyle });
}
