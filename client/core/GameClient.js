export class GameClient {
  constructor(socket, renderer, audioManager, uiManager) {
    this.socket = socket;
    this.renderer = renderer;
    this.audio = audioManager;
    this.ui = uiManager;
    this.input = null;
    this.state = 'LOBBY';
    this.myId = null;
    this.mySlot = -1;
    this.serverLocalIP = null;
    this.platforms = [];
    this.currentPlatform = 'circle';
    this.manifest = null;
  }

  init() {
    this._setupSocketListeners();
    this.renderer.init();
    this.audio.init();
    this.ui.init(this);
    this.renderer.startLoop(() => {
      if (this.input) this.input.update();
      this.renderer.update(this.state);
    });
    return this;
  }

  setInputManager(inputManager) {
    this.input = inputManager;
  }

  _setupSocketListeners() {
    const s = this.socket;

    s.on('gameConfig', manifest => {
      this.manifest = manifest;
      this.renderer.setManifest(manifest);
      this.ui.setManifest(manifest);
      this.audio.setManifest(manifest);
    });

    s.on('playSound', name => this.audio.play(name));

    s.on('serverInfo', d => {
      this.serverLocalIP = d.localIP;
      this.ui.onServerInfo(d);
    });

    s.on('gameList', games => {
      this.ui.onGameList(games);
    });

    s.on('platformList', platforms => {
      this.platforms = platforms;
      this.ui.onPlatformList(platforms);
    });

    s.on('selectedPlatform', id => {
      this.currentPlatform = id;
      this.ui.onSelectedPlatform(id);
      const arena = this.platforms.find(p => p.id === id);
      if (arena) this.renderer.rebuildPlatform(arena);
    });

    s.on('joined', d => {
      this.mySlot = d.slot;
      this.myId = this.socket.id;
      this.ui.myId = this.socket.id;
      this.renderer.setLocalPlayerId(this.socket.id);
      this.ui.onJoined(d);
    });

    s.on('playerList', players => this.ui.onPlayerList(players));
    s.on('canStart', () => this.ui.onCanStart());
    s.on('error', msg => this.ui.onError(msg));

    s.on('countdown', count => {
      this.state = 'COUNTDOWN';
      this.ui.onCountdown(count);
      if (count > 0) this.audio.play('countdown');
      else if (count === 0) this.audio.play('go');
    });

    s.on('gameStart', data => {
      this.state = 'PLAYING';
      this.renderer.onGameStart(data);
      this.ui.onGameStart(data);
    });

    s.on('stateUpdate', players => {
      this.renderer.onStateUpdate(players);
      this.ui.onStateUpdate(players);
    });

    s.on('powerupSpawned', pu => this.renderer.onPowerupSpawned(pu));
    s.on('powerupCollected', data => {
      this.audio.play('powerup');
      this.renderer.onPowerupCollected(data);
    });

    s.on('playerEliminated', data => {
      this.audio.play('eliminated');
      this.renderer.onPlayerEliminated(data);
    });

    s.on('roundEnd', data => {
      this.state = 'ROUND_END';
      this.audio.play('roundWin');
      this.ui.onRoundEnd(data);
    });

    s.on('matchEnd', data => {
      this.state = 'MATCH_END';
      this.audio.play('matchWin');
      this.ui.onMatchEnd(data);
    });

    s.on('backToLobby', () => {
      this.state = 'LOBBY';
      this.ui.onBackToLobby();
      this.renderer.onBackToLobby();
    });

    // Generic game plugin events
    s.on('gameEntities', entities => this.renderer.onGameEntities(entities));
    s.on('gameEffect', effect => {
      this.renderer.onGameEffect(effect);
      if (effect.sound) this.audio.play(effect.sound);
    });
    s.on('gameStatus', data => this.ui.onGameStatus(data));
  }

  selectGame(id) { this.socket.emit('selectGame', id); }
  join() { this.socket.emit('join'); }
  selectPlatform(id) { this.socket.emit('selectPlatform', id); }
  selectStyle(style) { this.socket.emit('selectStyle', style); }
  startGame() { this.socket.emit('startGame'); }
  sendInput(data) { this.socket.emit('input', data); }
  sendJoystick(data) { this.socket.emit('joystick', data); }
  dash() {
    this.socket.emit('dash');
    const soundName = this.manifest?.input?.actionType === 'shoot' ? 'shoot' : 'dash';
    this.audio.play(soundName);
  }
}
