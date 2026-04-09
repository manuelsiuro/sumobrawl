export class InputManager {
  constructor(client) {
    this.client = client;
    this.keys = {};
    this.lastInputTime = 0;
    this.joystickActive = false;
    this.joystickX = 0;
    this.joystickY = 0;
    this.joystickTouchId = null;
    this.isMobile = /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || ('ontouchstart' in window && window.innerWidth < 1024);
  }

  init() {
    document.addEventListener('keydown', e => {
      this.keys[e.key.toLowerCase()] = true;
      if (e.key === ' ' && this.client.state === 'PLAYING') { e.preventDefault(); this.client.dash(); }
    });
    document.addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });

    if (this.isMobile) {
      this._setupJoystick();
      this._setupDashButton();
      document.getElementById('mobile-controls')?.classList.add('active');
    }
  }

  _setupJoystick() {
    const zone = document.getElementById('joystick-zone');
    const base = document.getElementById('joystick-base');
    const thumb = document.getElementById('joystick-thumb');
    const maxDist = 45;

    zone.addEventListener('touchstart', e => {
      e.preventDefault();
      const t = e.changedTouches[0];
      this.joystickTouchId = t.identifier; this.joystickActive = true;
      thumb.classList.add('active');
      this._updateJoystick(t, base, thumb, maxDist);
    }, { passive: false });

    zone.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.joystickTouchId) { this._updateJoystick(t, base, thumb, maxDist); break; }
      }
    }, { passive: false });

    const end = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joystickTouchId) {
          this.joystickActive = false; this.joystickTouchId = null; this.joystickX = this.joystickY = 0;
          thumb.style.transform = 'translate(-50%, -50%)'; thumb.classList.remove('active'); break;
        }
      }
    };
    zone.addEventListener('touchend', end);
    zone.addEventListener('touchcancel', end);
  }

  _updateJoystick(touch, base, thumb, maxDist) {
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    let dx = touch.clientX - cx, dy = touch.clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxDist) { dx = (dx / d) * maxDist; dy = (dy / d) * maxDist; }
    this.joystickX = dx / maxDist; this.joystickY = dy / maxDist;
    thumb.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }

  _setupDashButton() {
    const btn = document.getElementById('dash-btn');
    if (!btn) return;
    // Update label from manifest if available
    const label = this.client.manifest?.input?.actionLabel || 'DASH';
    btn.textContent = label;
    btn.addEventListener('touchstart', e => {
      e.preventDefault();
      if (this.client.state === 'PLAYING') this.client.dash();
    }, { passive: false });
  }

  update() {
    if (this.client.state !== 'PLAYING') return;
    const activeKeys = Object.keys(this.keys).filter(k => this.keys[k]);
    const hasInput = activeKeys.length > 0 || (this.isMobile && this.joystickActive);
    if (!hasInput) return;

    const now = Date.now();
    if (now - this.lastInputTime < 50) return;
    this.lastInputTime = now;

    if (this.isMobile && this.joystickActive) {
      this.client.sendJoystick({ x: this.joystickX, y: this.joystickY });
    } else {
      this.client.sendInput({ keys: activeKeys });
    }
  }
}
