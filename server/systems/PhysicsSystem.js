export function resolveCollisions(players, restitution = 0.7) {
  const list = Object.values(players);
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (!a.alive || !b.alive) continue;

      const dx = b.x - a.x, dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      const minD = a.radius + b.radius;
      if (dist >= minD || dist === 0) continue;

      const nx = dx / dist, nz = dz / dist;
      const overlap = minD - dist;
      const tm = a.mass + b.mass;

      a.x -= nx * overlap * (b.mass / tm);
      a.z -= nz * overlap * (b.mass / tm);
      b.x += nx * overlap * (a.mass / tm);
      b.z += nz * overlap * (a.mass / tm);

      const rvn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (rvn <= 0) continue;

      const imp = (1 + restitution) * rvn / tm;
      a.vx -= imp * b.mass * nx * b.knockbackMult;
      a.vz -= imp * b.mass * nz * b.knockbackMult;
      b.vx += imp * a.mass * nx * a.knockbackMult;
      b.vz += imp * a.mass * nz * a.knockbackMult;
    }
  }
}

export function integrateMovement(players, dt, friction = 0.92) {
  Object.values(players).forEach(p => {
    if (!p.alive) return;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.vx *= friction;
    p.vz *= friction;
  });
}

export function updatePowerups(players, powerups, powerupTypes, onCollect) {
  Object.values(players).forEach(p => {
    if (!p.alive) return;
    if (p.powerupTimer > 0) {
      p.powerupTimer -= 1 / 60;
      if (p.powerupTimer <= 0) deactivatePowerup(p);
    }

    Object.values(powerups).forEach(pu => {
      if (!pu.active) return;
      if (Math.hypot(p.x - pu.x, p.z - pu.z) < p.radius + 1.2) {
        activatePowerup(p, pu.type, powerupTypes);
        pu.active = false;
        if (onCollect) onCollect(p.id, pu.type, pu.id);
      }
    });
  });
}

export function activatePowerup(p, type, powerupTypes) {
  const typeDef = powerupTypes?.find(t => t.id === type);
  p.powerup = type;
  p.powerupTimer = typeDef?.duration ?? 8;
  if (typeDef?.effects) {
    Object.assign(p, typeDef.effects);
  }
}

export function deactivatePowerup(p) {
  p.powerup = null; p.speedMult = 1; p.shielded = false;
  p.giant = false; p.radius = 1; p.mass = 1; p.knockbackMult = 1;
}
