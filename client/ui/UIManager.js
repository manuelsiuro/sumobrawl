export class UIManager {
  constructor() {
    this.platforms = [];
    this.myId = null;
    this.client = null;
    this.manifest = null;
  }

  setManifest(manifest) {
    this.manifest = manifest;
    const title = document.querySelector('.title');
    if (title && manifest.meta?.title) title.textContent = manifest.meta.title;
    if (manifest.meta?.title) document.title = manifest.meta.title;
    const subtitle = document.querySelector('.subtitle');
    if (subtitle && manifest.meta?.description) subtitle.textContent = manifest.meta.description;
  }

  init(client) {
    this.client = client;
    document.getElementById('btn-join')?.addEventListener('click', () => client.join());
    document.getElementById('btn-start')?.addEventListener('click', () => client.startGame());
    this._generateQRCode();
  }

  // -- Manifest helpers --

  _getSlot(index) {
    return this.manifest?.players?.slots?.[index] || {};
  }

  _getSlotColor(index) {
    const slot = this._getSlot(index);
    return '#' + (slot.color || 0xffffff).toString(16).padStart(6, '0');
  }

  _getSlotName(index) {
    return this._getSlot(index).name || `Player ${index}`;
  }

  _getPowerupName(typeId) {
    const typeDef = this.manifest?.powerups?.types?.find(t => t.id === typeId);
    return typeDef?.name || typeId;
  }

  _getStyleIcon(styleId) {
    const styleDef = this.manifest?.players?.styles?.find(s => s.id === styleId);
    return styleDef?.icon || '';
  }

  // -- Event handlers --

  onServerInfo(data) {
    this._generateQRCode(data.localIP);
  }

  onGameList(games) {
    const section = document.getElementById('game-section');
    const grid = document.getElementById('game-grid');
    if (!section || !grid || games.length <= 1) return;
    section.style.display = 'block';
    grid.innerHTML = games.map(g => `
      <div class="game-option ${g.active ? 'selected' : ''}" data-id="${g.id}">
        <div class="game-title">${g.title}</div>
        <div class="game-desc">${g.description}</div>
      </div>
    `).join('');
    grid.querySelectorAll('.game-option').forEach(el => {
      el.addEventListener('click', () => {
        grid.querySelectorAll('.game-option').forEach(e => e.classList.remove('selected'));
        el.classList.add('selected');
        if (this.client) this.client.selectGame(el.dataset.id);
      });
    });
  }

  onPlatformList(platforms) {
    this.platforms = platforms;
    this._renderPlatformSelector();
  }

  onSelectedPlatform(id) {
    document.querySelectorAll('.platform-option').forEach(el => {
      el.classList.toggle('selected', el.dataset.id === id);
    });
  }

  onJoined(data) {
    const btn = document.getElementById('btn-join');
    if (btn) { btn.disabled = true; btn.textContent = `Joined as ${data.name}`; }
  }

  onPlayerList(players) {
    const maxSlots = this.manifest?.players?.max || 4;
    for (let i = 0; i < maxSlots; i++) {
      const el = document.getElementById(`slot-${i}`);
      if (!el) continue;
      const p = players.find(p => p.slot === i);
      const slot = this._getSlot(i);
      el.className = 'slot ' + (p ? (slot.cssClass || 'filled') : 'empty');
      const styleIcon = p ? this._getStyleIcon(p.style) : '';
      el.textContent = p ? `${p.name} ${styleIcon}` : `${this._getSlotName(i)} - Empty`;
    }
    const minPlayers = this.manifest?.players?.min || 2;
    document.getElementById('btn-start').disabled = players.length < minPlayers;
    this._renderStyleSelector(players);
  }

  onCanStart() { document.getElementById('btn-start').disabled = false; }

  onError(msg) {
    const el = document.getElementById('error-msg');
    el.textContent = msg; el.classList.add('active');
    setTimeout(() => el.classList.remove('active'), 3000);
  }

  onCountdown(count) {
    const el = document.getElementById('countdown');
    document.getElementById('game-over').classList.remove('active');
    document.getElementById('lobby-screen').classList.add('hidden');
    if (count > 0) {
      el.textContent = count; el.classList.add('active');
      el.style.animation = 'none'; el.offsetHeight; el.style.animation = 'pulse 0.5s ease-in-out';
    } else if (count === 0) {
      el.textContent = 'GO!'; el.style.color = '#48dbfb'; el.classList.add('active');
      el.style.animation = 'none'; el.offsetHeight; el.style.animation = 'pulse 0.5s ease-in-out';
      setTimeout(() => { el.classList.remove('active'); el.style.color = 'white'; }, 600);
    }
  }

  onGameStart(data) {
    document.getElementById('lobby-screen').classList.add('hidden');
    document.getElementById('hud').classList.add('active');
    document.getElementById('game-over').classList.remove('active');
    const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent) || ('ontouchstart' in window && window.innerWidth < 1024);
    const hint = document.getElementById('controls-hint');
    hint.classList.toggle('active', !isMobile);
    const actionLabel = this.manifest?.input?.actionLabel || 'Dash';
    hint.innerHTML = `<span class="key">W</span><span class="key">A</span><span class="key">S</span><span class="key">D</span> Move &nbsp;|&nbsp; <span class="key">SPACE</span> ${actionLabel}`;
  }

  onStateUpdate(players) {
    this._updateHUD(players);
  }

  onRoundEnd(data) {
    const el = document.getElementById('game-over');
    const wt = document.getElementById('winner-text');
    const rt = document.getElementById('results-table');
    if (data.survivor) {
      const c = this._getSlotColor(data.survivor.slot);
      wt.innerHTML = `<span style="color:${c}">${data.survivor.name} wins the round!</span>`;
    } else { wt.textContent = 'DRAW!'; }
    const winScore = this.manifest?.scoring?.winningScore || 5;
    rt.innerHTML = data.players.sort((a, b) => b.score - a.score || b.pushes - a.pushes).map((p, i) => {
      const c = this._getSlotColor(p.slot);
      const detail = p.resultText || `Score: ${p.score}/${winScore} | Pushes: ${p.pushes}`;
      return `<div class="result-row"><span style="color:${c}">${i + 1}. ${p.name}</span><span>${detail}</span></div>`;
    }).join('');
    el.classList.add('active');
  }

  onMatchEnd(data) {
    const el = document.getElementById('game-over');
    const wt = document.getElementById('winner-text');
    const rt = document.getElementById('results-table');
    const c = this._getSlotColor(data.winner.slot);
    wt.innerHTML = `<span style="color:${c}">\uD83C\uDFC6 ${data.winner.name} WINS THE MATCH! \uD83C\uDFC6</span>`;
    rt.innerHTML = data.players.sort((a, b) => b.score - a.score || b.pushes - a.pushes).map((p, i) => {
      const pc = this._getSlotColor(p.slot);
      const detail = p.resultText || `${i === 0 ? '\uD83C\uDFC6' : '\u2B50'} Score: ${p.score} | Pushes: ${p.pushes}`;
      return `<div class="result-row"><span style="color:${pc}">${i + 1}. ${p.name}</span><span>${detail}</span></div>`;
    }).join('');
    el.classList.add('active');
  }

  onGameStatus(data) {
    let el = document.getElementById('game-status');
    if (!el) {
      el = document.createElement('div');
      el.id = 'game-status';
      el.className = 'game-status';
      document.getElementById('hud')?.parentElement?.appendChild(el);
    }
    el.textContent = data.text;
    if (data.style) el.className = `game-status ${data.style}`;
  }

  onBackToLobby() {
    document.getElementById('game-status')?.remove();
    document.getElementById('lobby-screen').classList.remove('hidden');
    document.getElementById('hud').classList.remove('active');
    document.getElementById('game-over').classList.remove('active');
    document.getElementById('controls-hint').classList.remove('active');
    const btn = document.getElementById('btn-join');
    if (btn) { btn.disabled = false; btn.textContent = 'Join Game'; }
    document.getElementById('btn-start').disabled = true;
    const maxSlots = this.manifest?.players?.max || 4;
    for (let i = 0; i < maxSlots; i++) {
      const el = document.getElementById(`slot-${i}`);
      if (!el) continue;
      el.className = 'slot empty';
      el.textContent = `${this._getSlotName(i)} - Empty`;
    }
  }

  // -- HUD --

  _updateHUD(players) {
    const winScore = this.manifest?.scoring?.winningScore || 5;
    document.getElementById('hud').innerHTML = players.map(p => {
      const c = this._getSlotColor(p.slot);
      const name = this._getSlotName(p.slot);
      const isMe = p.id === this.myId;
      const score = p.score || 0;
      let pips = '';
      for (let i = 0; i < winScore; i++) pips += `<div class="score-pip ${i < score ? 'filled' : ''}"></div>`;
      let puHtml = '';
      if (p.powerup) {
        puHtml = `<div class="powerup-indicator powerup-${p.powerup} active">${this._getPowerupName(p.powerup)} (${Math.ceil(p.powerupTimer)}s)</div>`;
      } else {
        puHtml = `<div class="powerup-indicator">&nbsp;</div>`;
      }
      return `<div class="player-card" style="${isMe ? 'border-color:' + c + ';box-shadow:0 0 20px ' + c + '40' : ''}">
        <div class="name" style="color:${c}">${name}${isMe ? ' (You)' : ''}</div>
        <div class="status">${p.statusText || (p.alive ? '\uD83D\uDFE2 Alive' : '\uD83D\uDD34 Out')}</div>
        <div class="score-display">${pips}</div>${puHtml}</div>`;
    }).join('');
  }

  // -- Selectors --

  _renderPlatformSelector() {
    const section = document.getElementById('platform-section');
    const grid = document.getElementById('platform-grid');
    if (!section || !grid || !this.platforms.length) return;
    section.style.display = 'block';
    grid.innerHTML = this.platforms.map(p => {
      const icon = p.icon || '\uD83C\uDFAE';
      return `<div class="platform-option" data-id="${p.id}">
        <div class="icon">${icon}</div>
        <div class="name">${p.name}</div>
        <div class="desc">${p.desc}</div>
      </div>`;
    }).join('');
    grid.querySelectorAll('.platform-option').forEach(el => {
      el.addEventListener('click', () => {
        grid.querySelectorAll('.platform-option').forEach(e => e.classList.remove('selected'));
        el.classList.add('selected');
        if (this.client) this.client.selectPlatform(el.dataset.id);
      });
    });
  }

  _renderStyleSelector(players) {
    const section = document.getElementById('style-section');
    const grid = document.getElementById('style-grid');
    if (!section || !grid) return;
    const styles = this.manifest?.players?.styles || [];
    if (!styles.length) return;
    const myPlayer = players.find(p => p.id === this.myId);
    const myStyle = myPlayer?.style || this.manifest?.players?.defaultStyle || 'sphere';
    section.style.display = 'block';
    grid.innerHTML = styles.map(s => `
      <div class="platform-option ${s.id === myStyle ? 'selected' : ''}" data-id="${s.id}">
        <div class="icon">${s.icon || ''}</div>
        <div class="name">${s.name || s.id}</div>
      </div>
    `).join('');
    grid.querySelectorAll('.platform-option').forEach(el => {
      el.addEventListener('click', () => {
        grid.querySelectorAll('.platform-option').forEach(e => e.classList.remove('selected'));
        el.classList.add('selected');
        if (this.client) this.client.selectStyle(el.dataset.id);
      });
    });
  }

  // -- QR Code --

  _generateQRCode(localIP) {
    const section = document.getElementById('qr-section');
    const container = document.getElementById('qrcode');
    const urlDisplay = document.getElementById('server-url');
    if (!section || !container) return;
    const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent) || ('ontouchstart' in window && window.innerWidth < 1024);
    if (isMobile) { section.style.display = 'none'; return; }
    section.style.display = 'block';
    const port = window.location.port || '3000';
    const url = localIP ? `http://${localIP}:${port}` : window.location.href;
    urlDisplay.textContent = url;
    container.innerHTML = '';
    if (typeof QRCode !== 'undefined') {
      new QRCode(container, { text: url, width: 150, height: 150, colorDark: '#1a1a2e', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
    } else {
      setTimeout(() => this._generateQRCode(localIP), 1000);
    }
  }
}
