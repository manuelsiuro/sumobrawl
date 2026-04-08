export function isOutsideCircle(x, z, arena) {
  return Math.hypot(x, z) > (arena.radius || 18) + 2;
}

export function isOutsideSquare(x, z, arena) {
  const half = (arena.size || 30) / 2 + 2;
  return Math.abs(x) > half || Math.abs(z) > half;
}

export function isOutsideCross(x, z, arena) {
  const halfArm = (arena.armLength || 20) / 2 + 2;
  const halfW = (arena.armWidth || 10) / 2 + 2;
  return !(Math.abs(x) < halfArm && Math.abs(z) < halfW) &&
         !(Math.abs(z) < halfArm && Math.abs(x) < halfW);
}

export function isOutsideDiamond(x, z, arena) {
  const r = (arena.radius || 18) + 2;
  return Math.abs(x) + Math.abs(z) > r;
}

export function isOutsideHexagon(x, z, arena) {
  const r = (arena.radius || 18) + 2;
  const ax = Math.abs(x), az = Math.abs(z);
  return ax > r || az > r * 0.866 || ax * 0.5 + az * 0.866 > r * 0.866;
}

const boundaryChecks = {
  circle: isOutsideCircle,
  square: isOutsideSquare,
  cross: isOutsideCross,
  diamond: isOutsideDiamond,
  hexagon: isOutsideHexagon
};

export function isOutsidePlatform(x, z, arena) {
  const check = boundaryChecks[arena.shape];
  if (check) return check(x, z, arena);
  return Math.hypot(x, z) > 20;
}
