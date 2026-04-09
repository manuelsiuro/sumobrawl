import { STATES, EVENTS, DEFAULT_CONFIG } from '../../shared/constants.js';

export class GameServer {
  constructor(io, config = {}, gamePlugin = {}) {
    this.io = io;
    this.runtimeConfig = config;
    this.games = {};
    this.defaultSpawn = this.defaultSpawn.bind(this);
    this._loadPlugin(gamePlugin);
    this.state = STATES.LOBBY;
    this.players = {};
    this.powerups = {};
    this.selectedPlatform = null;
    this.timers = {};
  }

  _loadPlugin(gamePlugin) {
    this.game = gamePlugin;
    this.manifest = gamePlugin.manifest || {};
    const m = this.manifest;
    this.config = {
      ...DEFAULT_CONFIG,
      maxPlayers: m.players?.max ?? DEFAULT_CONFIG.maxPlayers,
      minPlayers: m.players?.min ?? DEFAULT_CONFIG.minPlayers,
      winningScore: m.scoring?.winningScore ?? DEFAULT_CONFIG.winningScore,
      roundEndDelayMs: m.scoring?.roundEndDelayMs ?? DEFAULT_CONFIG.roundEndDelayMs,
      matchEndDelayMs: m.scoring?.matchEndDelayMs ?? DEFAULT_CONFIG.matchEndDelayMs,
      powerupMaxActive: m.powerups?.maxActive ?? DEFAULT_CONFIG.powerupMaxActive,
      powerupSpawnIntervalMs: m.powerups?.spawnIntervalMs ?? DEFAULT_CONFIG.powerupSpawnIntervalMs,
      ...this.runtimeConfig,
    };
  }

  registerGame(id, gamePlugin) {
    this.games[id] = gamePlugin;
  }

  switchGame(gameId) {
    const plugin = this.games[gameId];
    if (!plugin || this.state !== STATES.LOBBY) return;
    this._loadPlugin({ ...plugin, localIP: this.game.localIP, port: this.game.port });
    if (this.game.init) this.game.init(this);
    this.selectedPlatform = Object.keys(this.manifest.arenas || {})[0];
    this.powerups = {};
    // Notify all clients
    this.io.emit(EVENTS.GAME_CONFIG, this.manifest);
    this.io.emit(EVENTS.PLATFORM_LIST, Object.values(this.manifest.arenas || {}));
    this.io.emit(EVENTS.SELECTED_PLATFORM, this.selectedPlatform);
    this.io.emit(EVENTS.GAME_LIST, this._getGameList());
  }

  _getGameList() {
    return Object.entries(this.games).map(([id, g]) => ({
      id,
      title: g.manifest?.meta?.title || id,
      description: g.manifest?.meta?.description || '',
      active: this.manifest?.meta?.id === id,
    }));
  }

  getPlayerName(slot) {
    return this.manifest.players?.slots?.[slot]?.name
      || this.game.playerNames?.[slot]
      || `Player ${slot}`;
  }

  init() {
    if (this.game.init) this.game.init(this);
    this.selectedPlatform = Object.keys(this.manifest.arenas || this.game.arenas || {})[0];
    return this;
  }

  // -- Timer management --
  clearTimers() {
    Object.values(this.timers).forEach(t => {
      if (t) clearInterval(t);
      if (t) clearTimeout(t);
    });
    this.timers = {};
  }

  setInterval(key, fn, ms) {
    if (this.timers[key]) clearInterval(this.timers[key]);
    this.timers[key] = setInterval(fn, ms);
  }

  setTimeout(key, fn, ms) {
    if (this.timers[key]) clearTimeout(this.timers[key]);
    this.timers[key] = setTimeout(fn, ms);
  }

  // -- Player management --
  getAvailableSlot() {
    const used = new Set(Object.values(this.players).map(p => p.slot));
    for (let i = 0; i < this.config.maxPlayers; i++) {
      if (!used.has(i)) return i;
    }
    return -1;
  }

  createPlayer(socketId, slot) {
    const spawnFn = this.game.getSpawnPosition || this.defaultSpawn;
    const pos = spawnFn(slot, this.selectedArena());
    const base = this.manifest.players?.baseAttributes || {};
    const styles = this.manifest.players?.styles || this.game.playerStyles || [];
    const defaultStyle = this.manifest.players?.defaultStyle || styles[0]?.id || 'sphere';
    this.players[socketId] = {
      id: socketId, slot,
      x: pos.x, z: pos.z, vx: 0, vz: 0,
      alive: false, score: 0, pushes: 0,
      powerup: null, powerupTimer: 0,
      ...base,
      style: defaultStyle,
    };
    return this.players[socketId];
  }

  resetPlayer(p) {
    const spawnFn = this.game.getSpawnPosition || this.defaultSpawn;
    const pos = spawnFn(p.slot, this.selectedArena());
    const base = this.manifest.players?.baseAttributes || {};
    p.x = pos.x; p.z = pos.z; p.vx = 0; p.vz = 0;
    p.alive = true; p.pushes = 0;
    p.powerup = null; p.powerupTimer = 0;
    Object.assign(p, base);
  }

  defaultSpawn(slot, arena) {
    const angle = (slot / this.config.maxPlayers) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.cos(angle) * 6, z: Math.sin(angle) * 6 };
  }

  selectedArena() {
    const arenas = this.manifest.arenas || this.game.arenas || {};
    return arenas[this.selectedPlatform] || {};
  }

  // -- Serialization --
  serializePlayers() {
    const serializeFn = this.game.serializePlayer || (p => ({
      id: p.id, slot: p.slot,
      name: this.getPlayerName(p.slot),
      x: p.x, z: p.z, vx: p.vx, vz: p.vz,
      alive: p.alive, score: p.score, powerup: p.powerup,
      powerupTimer: p.powerupTimer, radius: p.radius, mass: p.mass,
      shielded: p.shielded, speedMult: p.speedMult,
      knockbackMult: p.knockbackMult, giant: p.giant, pushes: p.pushes,
      style: p.style
    }));
    return Object.values(this.players).map(serializeFn);
  }

  // -- Game flow --
  startCountdown() {
    this.clearTimers();
    let count = this.config.countdownSeconds;
    this.io.emit(EVENTS.COUNTDOWN, count);
    this.state = STATES.COUNTDOWN;

    this.setInterval('countdown', () => {
      count--;
      if (count >= 0) this.io.emit(EVENTS.COUNTDOWN, count);
      if (count <= 0) {
        clearInterval(this.timers.countdown);
        delete this.timers.countdown;
        this.setTimeout('startGame', () => this.startGame(), 1000);
      }
    }, 1000);
  }

  startGame() {
    this.clearTimers();
    this.state = STATES.PLAYING;
    Object.values(this.players).forEach(p => this.resetPlayer(p));
    this.powerups = {};

    if (this.game.initPowerups) {
      this.game.initPowerups(this);
    } else if (this.manifest.powerups?.enabled !== false) {
      this.defaultInitPowerups();
    }

    this.io.emit(EVENTS.GAME_START, {
      players: this.serializePlayers(),
      powerups: Object.values(this.powerups),
      platform: this.selectedArena()
    });

    this.setInterval('gameLoop', () => this.gameTick(), 1000 / this.config.tickRate);

    if (this.manifest.powerups?.enabled !== false) {
      this.setInterval('powerupSpawn', () => {
        if (this.state !== STATES.PLAYING) return;
        const active = Object.values(this.powerups).filter(p => p.active).length;
        if (active < this.config.powerupMaxActive) {
          const pu = this.spawnPowerup();
          this.io.emit(EVENTS.POWERUP_SPAWNED, pu);
        }
      }, this.config.powerupSpawnIntervalMs);
    }
  }

  defaultInitPowerups() {
    for (let i = 0; i < this.config.powerupMaxActive; i++) this.spawnPowerup();
  }

  spawnPowerup() {
    const spawnFn = this.game.spawnPowerupPosition || this.defaultPowerupSpawn;
    const id = 'pu_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
    const types = this.manifest.powerups?.types?.map(t => t.id)
      || this.game.powerupTypes
      || ['speed', 'shield', 'giant', 'knockback'];
    const pos = spawnFn(this.selectedArena());
    this.powerups[id] = {
      id, type: types[Math.floor(Math.random() * types.length)],
      x: pos.x, z: pos.z, active: true
    };
    return this.powerups[id];
  }

  defaultPowerupSpawn(arena) {
    const r = (arena.radius || 18) * 0.6;
    const a = Math.random() * Math.PI * 2;
    return { x: Math.cos(a) * Math.random() * r, z: Math.sin(a) * Math.random() * r };
  }

  gameTick() {
    if (this.state !== STATES.PLAYING) return;
    if (this.game.update) this.game.update(this);
    this.io.emit(EVENTS.STATE_UPDATE, this.serializePlayers());
  }

  // -- Reset --
  _resetToLobby() {
    this.clearTimers();
    this.powerups = {};
    this.state = STATES.LOBBY;
    Object.values(this.players).forEach(p => { p.score = 0; p.pushes = 0; });
    this.io.emit(EVENTS.BACK_TO_LOBBY);
  }

  // -- Round/Match logic --
  checkRoundEnd() {
    // Allow game to define custom end condition
    if (this.game.checkRoundEnd) {
      const result = this.game.checkRoundEnd(this);
      if (!result) return; // game says not ended yet
      this.clearTimers();
      this._handleRoundResult(result);
      return;
    }

    // Default: last player alive wins
    const alive = Object.values(this.players).filter(p => p.alive);
    if (alive.length > 1) return;

    this.clearTimers();
    if (alive.length === 1) alive[0].score++;

    this._handleRoundResult({
      survivor: alive.length === 1 ? alive[0] : null,
    });
  }

  _handleRoundResult(result) {
    const getName = p => this.getPlayerName(p.slot);

    this.io.emit(EVENTS.ROUND_END, {
      players: Object.values(this.players).map(p => ({
        id: p.id, name: getName(p),
        slot: p.slot, pushes: p.pushes, score: p.score, alive: p.alive,
        ...(result.playerExtra?.(p) || {})
      })),
      survivor: result.survivor ? {
        id: result.survivor.id, name: getName(result.survivor), slot: result.survivor.slot
      } : null
    });

    const winner = Object.values(this.players).find(p => p.score >= this.config.winningScore);
    if (winner) {
      this.state = STATES.MATCH_END;
      this.io.emit(EVENTS.MATCH_END, {
        winner: { id: winner.id, name: getName(winner), slot: winner.slot, score: winner.score },
        players: Object.values(this.players).map(p => ({
          id: p.id, name: getName(p), slot: p.slot, score: p.score, pushes: p.pushes,
          ...(result.playerExtra?.(p) || {})
        }))
      });
      this.setTimeout('matchReset', () => this._resetToLobby(), this.config.matchEndDelayMs);
    } else {
      this.state = STATES.ROUND_END;
      this.setTimeout('nextRound', () => {
        if (Object.keys(this.players).length === 0) { this._resetToLobby(); return; }
        this.startCountdown();
      }, this.config.roundEndDelayMs);
    }
  }

  // -- Network handlers --
  handleConnection(socket) {
    socket.emit(EVENTS.SERVER_INFO, { localIP: this.game.localIP, port: this.game.port });
    socket.emit(EVENTS.GAME_CONFIG, this.manifest);
    socket.emit(EVENTS.GAME_LIST, this._getGameList());
    socket.emit(EVENTS.PLATFORM_LIST, Object.values(this.manifest.arenas || this.game.arenas || {}));
    socket.emit(EVENTS.SELECTED_PLATFORM, this.selectedPlatform);

    socket.on(EVENTS.SELECT_GAME, id => this.switchGame(id));
    socket.on(EVENTS.JOIN, () => this.handleJoin(socket));
    socket.on(EVENTS.SELECT_PLATFORM, id => this.handleSelectPlatform(socket, id));
    socket.on(EVENTS.SELECT_STYLE, style => this.handleSelectStyle(socket, style));
    socket.on(EVENTS.START_GAME, () => this.handleStartGame(socket));
    socket.on(EVENTS.INPUT, data => this.handleInput(socket, data));
    socket.on(EVENTS.JOYSTICK, data => this.handleJoystick(socket, data));
    socket.on(EVENTS.DASH, () => this.handleDash(socket));
    socket.on(EVENTS.DISCONNECT, () => this.handleDisconnect(socket));
  }

  handleJoin(socket) {
    if (this.state !== STATES.LOBBY) return socket.emit(EVENTS.ERROR, 'Game in progress');
    if (Object.keys(this.players).length >= this.config.maxPlayers) return socket.emit(EVENTS.ERROR, 'Game is full');
    const slot = this.getAvailableSlot();
    if (slot === -1) return socket.emit(EVENTS.ERROR, 'No slots');
    this.createPlayer(socket.id, slot);
    socket.emit(EVENTS.JOINED, { slot, name: this.getPlayerName(slot) });
    this.io.emit(EVENTS.PLAYER_LIST, this.serializePlayerList());
    if (Object.keys(this.players).length >= this.config.minPlayers) this.io.emit(EVENTS.CAN_START);
  }

  handleSelectPlatform(socket, id) {
    const arenas = this.manifest.arenas || this.game.arenas || {};
    if (this.state !== STATES.LOBBY || !arenas[id]) return;
    this.selectedPlatform = id;
    this.io.emit(EVENTS.SELECTED_PLATFORM, id);
  }

  handleSelectStyle(socket, style) {
    const styles = this.manifest.players?.styles?.map(s => s.id) || this.game.playerStyles || [];
    if (this.state !== STATES.LOBBY || !styles.includes(style)) return;
    if (this.players[socket.id]) this.players[socket.id].style = style;
    this.io.emit(EVENTS.PLAYER_LIST, this.serializePlayerList());
  }

  handleStartGame(socket) {
    if (this.state !== STATES.LOBBY || Object.keys(this.players).length < this.config.minPlayers) return;
    this.startCountdown();
  }

  handleInput(socket, data) {
    const p = this.players[socket.id];
    if (!p || !p.alive || this.state !== STATES.PLAYING) return;
    if (this.game.processInput) this.game.processInput(p, data);
  }

  handleJoystick(socket, data) {
    const p = this.players[socket.id];
    if (!p || !p.alive || this.state !== STATES.PLAYING) return;
    if (this.game.processJoystick) this.game.processJoystick(p, data);
  }

  handleDash(socket) {
    const p = this.players[socket.id];
    if (!p || !p.alive || this.state !== STATES.PLAYING) return;
    if (this.game.processDash) this.game.processDash(p);
  }

  handleDisconnect(socket) {
    if (this.state === STATES.PLAYING && this.players[socket.id]) {
      this.io.emit(EVENTS.PLAYER_ELIMINATED, { playerId: socket.id, pusherId: null });
    }
    delete this.players[socket.id];
    this.io.emit(EVENTS.PLAYER_LIST, this.serializePlayerList());

    // If no players remain, force reset to lobby regardless of state
    if (Object.keys(this.players).length === 0 && this.state !== STATES.LOBBY) {
      this._resetToLobby();
      return;
    }

    if (this.state === STATES.PLAYING) this.checkRoundEnd();
    // Cancel countdown if below minimum players
    if (this.state === STATES.COUNTDOWN && Object.keys(this.players).length < this.config.minPlayers) {
      this._resetToLobby();
    }
  }

  serializePlayerList() {
    return Object.values(this.players).map(p => ({
      id: p.id, slot: p.slot,
      name: this.getPlayerName(p.slot),
      style: p.style
    }));
  }
}
