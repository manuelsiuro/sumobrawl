// ============================================================
// Shared Constants & Types for 4-Player Game Engine
// ============================================================

export const STATES = {
  LOBBY: 'LOBBY',
  COUNTDOWN: 'COUNTDOWN',
  PLAYING: 'PLAYING',
  ROUND_END: 'ROUND_END',
  MATCH_END: 'MATCH_END'
};

export const EVENTS = {
  // Server -> Client
  GAME_CONFIG: 'gameConfig',
  SERVER_INFO: 'serverInfo',
  PLATFORM_LIST: 'platformList',
  SELECTED_PLATFORM: 'selectedPlatform',
  PLAYER_LIST: 'playerList',
  JOINED: 'joined',
  CAN_START: 'canStart',
  ERROR: 'error',
  COUNTDOWN: 'countdown',
  GAME_START: 'gameStart',
  STATE_UPDATE: 'stateUpdate',
  POWERUP_SPAWNED: 'powerupSpawned',
  POWERUP_COLLECTED: 'powerupCollected',
  PLAYER_ELIMINATED: 'playerEliminated',
  ROUND_END: 'roundEnd',
  MATCH_END: 'matchEnd',
  BACK_TO_LOBBY: 'backToLobby',
  PLAY_SOUND: 'playSound',

  GAME_LIST: 'gameList',

  // Generic game plugin events (Server -> Client)
  GAME_ENTITIES: 'gameEntities',
  GAME_EFFECT: 'gameEffect',
  GAME_STATUS: 'gameStatus',

  // Client -> Server
  SELECT_GAME: 'selectGame',
  JOIN: 'join',
  SELECT_PLATFORM: 'selectPlatform',
  SELECT_STYLE: 'selectStyle',
  START_GAME: 'startGame',
  INPUT: 'input',
  JOYSTICK: 'joystick',
  DASH: 'dash',
  DISCONNECT: 'disconnect'
};

export const DEFAULT_CONFIG = {
  maxPlayers: 4,
  minPlayers: 2,
  winningScore: 5,
  countdownSeconds: 3,
  tickRate: 60,
  inputThrottleMs: 50,
  roundEndDelayMs: 4000,
  matchEndDelayMs: 10000,
  powerupMaxActive: 5,
  powerupSpawnIntervalMs: 5000,
  powerupDurationSec: 8
};

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function distance(x1, z1, x2, z2) {
  return Math.sqrt((x2 - x1) ** 2 + (z2 - z1) ** 2);
}
