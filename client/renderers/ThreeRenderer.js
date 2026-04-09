// Three.js is loaded via CDN as global `THREE`

// Color palette derived from a single base color
function palette(baseHex) {
  const c = new THREE.Color(baseHex);
  const hsl = {}; c.getHSL(hsl);
  const h = hsl.h, s = hsl.s, l = hsl.l;
  return {
    base: c.clone(),
    dark: new THREE.Color().setHSL(h, s, Math.max(l - 0.15, 0.05)),
    darker: new THREE.Color().setHSL(h, s, Math.max(l - 0.25, 0.03)),
    light: new THREE.Color().setHSL(h, Math.min(s + 0.1, 1), Math.min(l + 0.15, 0.9)),
    bright: new THREE.Color().setHSL(h, 1, 0.6),
    accent: new THREE.Color().setHSL((h + 0.08) % 1, 1, 0.55),
    accent2: new THREE.Color().setHSL((h + 0.55) % 1, 0.9, 0.55),
    warm: new THREE.Color().setHSL((h + 0.95) % 1, 0.8, 0.55),
    edge: new THREE.Color().setHSL(h, Math.min(s + 0.2, 1), Math.min(l + 0.25, 0.85)),
    danger: new THREE.Color().setHSL(0, 0.9, 0.5),
    center: new THREE.Color().setHSL((h + 0.15) % 1, 0.9, 0.6),
    glow: new THREE.Color().setHSL(h, 1, 0.7),
  };
}

const SHAPE_GEOMETRIES = {
  sphere: (p) => new THREE.SphereGeometry(p.radius || 1, p.segments || 32, p.segments || 32),
  box: (p) => new THREE.BoxGeometry(p.size || 1.6, p.size || 1.6, p.size || 1.6),
  octahedron: (p) => new THREE.OctahedronGeometry(p.radius || 1.1, 0),
  icosahedron: (p) => new THREE.IcosahedronGeometry(p.radius || 0.6),
  tetrahedron: (p) => new THREE.TetrahedronGeometry(p.radius || 0.7),
};

export class ThreeRenderer {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
    this.camera.position.set(0, 28, 22);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    this.platformGroup = new THREE.Group();
    this.scene.add(this.platformGroup);
    this.envGroup = new THREE.Group();
    this.scene.add(this.envGroup);

    this.playerMeshes = {};
    this.powerupMeshes = {};
    this.particles = [];
    this.platformMeshes = [];
    this._floatingCrystals = [];
    this.dangerRing = null;
    this.centerCircle = null;
    this.star = null;

    this.gameEntityMeshes = {};
    this.entityGeometryCache = {};
    this.baseMeshes = [];

    this._animFrame = null;
    this._updateCallback = null;
    this.localPlayerId = null;
    this.manifest = null;
    this._camHeight = 22;
    this._camOffsetZ = 16;
    this._particleSphereGeo = new THREE.SphereGeometry(0.15, 8, 8);
    this._particleBoxGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
  }

  setLocalPlayerId(id) { this.localPlayerId = id; }

  setManifest(manifest) {
    const isSwitch = this.manifest && this.manifest?.meta?.id !== manifest?.meta?.id;
    this.manifest = manifest;
    if (isSwitch) {
      this._rebuildEnvironment();
      this._setupDefaultPlatform();
    }
  }

  _rebuildEnvironment() {
    while (this.envGroup.children.length > 0) {
      const c = this.envGroup.children[0];
      this._disposeMesh(c);
      this.envGroup.remove(c);
    }
    this._floatingCrystals = [];
    if (this.scene.background?.dispose) this.scene.background.dispose();
    this._setupEnvironment();
  }

  init() {
    document.getElementById('game-canvas')?.parentElement?.insertBefore(this.renderer.domElement, document.getElementById('game-canvas'));
    document.getElementById('game-canvas')?.remove();
    this.renderer.domElement.id = 'game-canvas';

    this._setupLighting();
    this._setupEnvironment();
    this._setupDefaultPlatform();

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  // -- Helpers --

  _getSlot(slotIndex) {
    return this.manifest?.players?.slots?.[slotIndex] || {};
  }

  _getStyle(styleId) {
    return this.manifest?.players?.styles?.find(s => s.id === styleId);
  }

  _getPowerupType(typeId) {
    return this.manifest?.powerups?.types?.find(t => t.id === typeId);
  }

  _disposeMesh(m) {
    if (!m) return;
    if (m.geometry) m.geometry.dispose();
    if (m.material) {
      if (m.material.map) m.material.map.dispose();
      m.material.dispose();
    }
    if (m.children) m.children.forEach(c => this._disposeMesh(c));
  }

  // -- Setup --

  _setupLighting() {
    this.scene.add(new THREE.AmbientLight(0x8080a0, 1.2));
    const dir = new THREE.DirectionalLight(0xfff5e0, 1.2);
    dir.position.set(10, 30, 10);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.near = 1; dir.shadow.camera.far = 60;
    dir.shadow.camera.left = -30; dir.shadow.camera.right = 30;
    dir.shadow.camera.top = 30; dir.shadow.camera.bottom = -30;
    this.scene.add(dir);
    this.scene.add(new THREE.HemisphereLight(0xffd080, 0x406080, 0.8));
  }

  _setupEnvironment() {
    const env = this.manifest?.environment;
    const gradientColors = env?.background?.gradient || ['#1a3a5c', '#2a5a7c', '#4a7a6c', '#2a4a3c'];
    const fogColor = env?.fog?.color ?? 0x1a3a5c;
    const fogDensity = env?.fog?.density ?? 0.012;
    const orbColors = env?.orbs || [0xff4466, 0x44ff66, 0x4466ff, 0xffdd44, 0xff44ff, 0x44ffff, 0xff8844, 0x88ff44];

    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = bgCanvas.height = 512;
    const ctx = bgCanvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    const step = 1 / (gradientColors.length - 1);
    gradientColors.forEach((c, i) => g.addColorStop(i * step, c));
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 200; i++) {
      ctx.beginPath(); ctx.arc(Math.random() * 512, Math.random() * 512, Math.random() * 2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.7})`; ctx.fill();
    }
    this.scene.background = new THREE.CanvasTexture(bgCanvas);
    this.scene.fog = new THREE.FogExp2(fogColor, fogDensity);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, r = 23 + Math.random() * 3;
      const c = orbColors[i % orbColors.length];
      const lm = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 16),
        new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.5 }));
      lm.position.set(Math.cos(a) * r, 6 + Math.random() * 4, Math.sin(a) * r);
      this.envGroup.add(lm);
      const pl = new THREE.PointLight(c, 0.8, 18);
      pl.position.copy(lm.position);
      this.envGroup.add(pl);
    }

    const fGeo = new THREE.OctahedronGeometry(0.4, 0);
    this._floatingCrystals = [];
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2, d = 26 + Math.random() * 15;
      const fc = orbColors[Math.floor(Math.random() * orbColors.length)];
      const m = new THREE.Mesh(fGeo, new THREE.MeshStandardMaterial({
        color: fc, emissive: fc, emissiveIntensity: 0.5, transparent: true, opacity: 0.6
      }));
      m.position.set(Math.cos(a) * d, 5 + Math.random() * 15, Math.sin(a) * d);
      m.userData = { baseY: m.position.y, speed: 0.5 + Math.random(), angle: Math.random() * Math.PI * 2 };
      this.envGroup.add(m);
      this._floatingCrystals.push(m);
    }
  }

  _makeCanvasTexture(drawFn, size = 1024) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    drawFn(ctx, size);
    return new THREE.CanvasTexture(c);
  }

  _setupDefaultPlatform() {
    this.buildPlatform({ shape: 'circle', radius: 18 });
  }

  // -- Platform --

  clearPlatform() {
    this.platformMeshes.forEach(m => { this._disposeMesh(m); this.platformGroup.remove(m); });
    this.platformMeshes = [];
    if (this.dangerRing) { this._disposeMesh(this.dangerRing); this.platformGroup.remove(this.dangerRing); this.dangerRing = null; }
    if (this.centerCircle) { this._disposeMesh(this.centerCircle); this.platformGroup.remove(this.centerCircle); this.centerCircle = null; }
    if (this.star) { this._disposeMesh(this.star); this.platformGroup.remove(this.star); this.star = null; }
  }

  buildPlatform(platform) {
    this.clearPlatform();
    const arenaSize = platform.radius || platform.size / 2 || 18;
    this._camHeight = Math.max(22, arenaSize * 1.1);
    this._camOffsetZ = Math.max(16, arenaSize * 0.7);
    const s = platform.shape;
    if (s === 'circle') this._buildCircle(platform);
    else if (s === 'square') this._buildSquare(platform);
    else if (s === 'cross') this._buildCross(platform);
    else if (s === 'diamond') this._buildDiamond(platform);
    else if (s === 'hexagon') this._buildHexagon(platform);
    if (platform.obstacles) this._buildObstacles(platform.obstacles);
    if (platform.bases) this._buildBases(platform.bases);
  }

  _buildObstacles(obstacles) {
    obstacles.forEach(obs => {
      const color = new THREE.Color(obs.color || 0x44aa44);
      const geo = new THREE.BoxGeometry(obs.w, 2.5, obs.d);
      const mat = new THREE.MeshStandardMaterial({
        color, emissive: color, emissiveIntensity: 0.15,
        metalness: 0.4, roughness: 0.5,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(obs.x, 1.25, obs.z);
      mesh.castShadow = true; mesh.receiveShadow = true;
      this.platformGroup.add(mesh);
      this.platformMeshes.push(mesh);
      // Top edge glow
      const edgeGeo = new THREE.BoxGeometry(obs.w + 0.1, 0.15, obs.d + 0.1);
      const edgeMat = new THREE.MeshStandardMaterial({
        color, emissive: color, emissiveIntensity: 0.6,
        metalness: 0.8, roughness: 0.2,
      });
      const edge = new THREE.Mesh(edgeGeo, edgeMat);
      edge.position.set(obs.x, 2.55, obs.z);
      this.platformGroup.add(edge);
      this.platformMeshes.push(edge);
    });
  }

  _buildBases(bases) {
    this.baseMeshes.forEach(m => { this._disposeMesh(m); this.platformGroup.remove(m); });
    this.baseMeshes = [];
    const slots = this.manifest?.players?.slots || [];
    bases.forEach(base => {
      const slot = slots[base.slot];
      const color = new THREE.Color(slot?.color ?? 0xffffff);
      // Translucent circle on the ground
      const circleGeo = new THREE.CircleGeometry(base.radius, 32);
      const circleMat = new THREE.MeshStandardMaterial({
        color, emissive: color, emissiveIntensity: 0.3,
        transparent: true, opacity: 0.25, side: THREE.DoubleSide,
      });
      const circle = new THREE.Mesh(circleGeo, circleMat);
      circle.rotation.x = -Math.PI / 2;
      circle.position.set(base.x, 0.05, base.z);
      this.platformGroup.add(circle);
      this.baseMeshes.push(circle);
      this.platformMeshes.push(circle);
      // Pulsing ring
      const ringGeo = new THREE.TorusGeometry(base.radius, 0.15, 8, 32);
      const ringMat = new THREE.MeshStandardMaterial({
        color, emissive: color, emissiveIntensity: 0.6,
        metalness: 0.7, roughness: 0.3,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(base.x, 0.1, base.z);
      ring.userData.baseEmissive = 0.6;
      this.platformGroup.add(ring);
      this.baseMeshes.push(ring);
      this.platformMeshes.push(ring);
    });
  }

  _buildCircle(p) {
    const r = p.radius;
    const pal = palette(p.color || 0x6644cc);
    const tex = this._makeCanvasTexture((cx, sz) => {
      const g = cx.createRadialGradient(sz/2, sz/2, 0, sz/2, sz/2, sz/2);
      g.addColorStop(0, '#' + pal.base.getHexString()); g.addColorStop(0.5, '#' + pal.dark.getHexString()); g.addColorStop(1, '#' + pal.darker.getHexString());
      cx.fillStyle = g; cx.fillRect(0, 0, sz, sz);
      cx.strokeStyle = 'rgba(255,255,255,0.08)'; cx.lineWidth = 2;
      for (let i = 0; i < 36; i++) { const a = (i/36)*Math.PI*2; cx.beginPath(); cx.moveTo(sz/2,sz/2); cx.lineTo(sz/2+Math.cos(a)*sz/2, sz/2+Math.sin(a)*sz/2); cx.stroke(); }
    });
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 64),
      new THREE.MeshStandardMaterial({ map: tex, color: pal.base, metalness: 0.1, roughness: 0.7 }));
    plat.position.y = -0.5; plat.receiveShadow = true;
    this.platformGroup.add(plat); this.platformMeshes.push(plat);

    [pal.accent, pal.accent2, pal.warm, pal.light, pal.bright, pal.edge].forEach((c) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.3, 0.2, 8, 64),
        new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.4, metalness: 0.7, roughness: 0.3 }));
      ring.rotation.x = -Math.PI/2; ring.position.y = 0.01;
      this.platformGroup.add(ring); this.platformMeshes.push(ring);
    });

    this.dangerRing = new THREE.Mesh(new THREE.TorusGeometry(r - 0.3, 0.3, 16, 64),
      new THREE.MeshStandardMaterial({ color: pal.danger, emissive: pal.danger, emissiveIntensity: 0.6, metalness: 0.5, roughness: 0.3, transparent: true, opacity: 0.8 }));
    this.dangerRing.rotation.x = -Math.PI/2; this.dangerRing.position.y = 0.01;
    this.platformGroup.add(this.dangerRing); this.platformMeshes.push(this.dangerRing);

    this.centerCircle = new THREE.Mesh(new THREE.CircleGeometry(3, 32),
      new THREE.MeshStandardMaterial({ color: pal.center, emissive: pal.center, emissiveIntensity: 0.4, metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }));
    this.centerCircle.rotation.x = -Math.PI/2; this.centerCircle.position.y = 0.01;
    this.platformGroup.add(this.centerCircle); this.platformMeshes.push(this.centerCircle);

    const ss = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = (i/10)*Math.PI*2-Math.PI/2, rr = i%2===0?2:0.8; i===0?ss.moveTo(Math.cos(a)*rr,Math.sin(a)*rr):ss.lineTo(Math.cos(a)*rr,Math.sin(a)*rr); }
    ss.closePath();
    this.star = new THREE.Mesh(new THREE.ShapeGeometry(ss),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: pal.center, emissiveIntensity: 0.5, metalness: 0.8, roughness: 0.2, side: THREE.DoubleSide }));
    this.star.rotation.x = -Math.PI/2; this.star.position.y = 0.02;
    this.platformGroup.add(this.star); this.platformMeshes.push(this.star);
  }

  _buildSquare(p) {
    const sz = p.size, half = sz / 2;
    const pal = palette(p.color || 0xccaa44);
    const tex = this._makeCanvasTexture((cx, s) => {
      const t = 64;
      for (let x = 0; x < s; x += t) for (let y = 0; y < s; y += t) {
        cx.fillStyle = ((x/t + y/t) % 2 === 0) ? '#' + pal.base.getHexString() : '#' + pal.dark.getHexString();
        cx.fillRect(x, y, t, t);
      }
      cx.strokeStyle = '#' + pal.light.getHexString(); cx.lineWidth = 4; cx.strokeRect(10, 10, s-20, s-20);
    });
    const plat = new THREE.Mesh(new THREE.BoxGeometry(sz, 1, sz),
      new THREE.MeshStandardMaterial({ map: tex, color: pal.base, metalness: 0.2, roughness: 0.6 }));
    plat.position.y = -0.5; plat.receiveShadow = true;
    this.platformGroup.add(plat); this.platformMeshes.push(plat);

    const eMat = new THREE.MeshStandardMaterial({ color: pal.light, emissive: pal.edge, emissiveIntensity: 0.5, metalness: 0.7, roughness: 0.3 });
    [[-half,0],[half,0]].forEach(([x,z]) => {
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, sz), eMat);
      e.position.set(x, 0.01, z); this.platformGroup.add(e); this.platformMeshes.push(e);
    });
    [[0,-half],[0,half]].forEach(([x,z]) => {
      const e = new THREE.Mesh(new THREE.BoxGeometry(sz, 0.6, 0.4), eMat);
      e.position.set(x, 0.01, z); this.platformGroup.add(e); this.platformMeshes.push(e);
    });

    const cGeo = new THREE.SphereGeometry(0.5, 16, 16);
    const cMat = new THREE.MeshStandardMaterial({ color: pal.accent, emissive: pal.accent, emissiveIntensity: 0.8 });
    [[-half,-half],[-half,half],[half,-half],[half,half]].forEach(([x,z]) => {
      const c = new THREE.Mesh(cGeo, cMat); c.position.set(x, 0.3, z);
      this.platformGroup.add(c); this.platformMeshes.push(c);
    });
  }

  _buildCross(p) {
    const al = p.armLength, aw = p.armWidth;
    const pal = palette(p.color || 0x2a4a6a);
    const tex = this._makeCanvasTexture((cx, sz) => {
      cx.fillStyle = '#' + pal.darker.getHexString(); cx.fillRect(0, 0, sz, sz);
      const sc = sz / (al * 2.5);
      cx.save(); cx.translate(sz/2, sz/2); cx.scale(sc, sc);
      cx.fillStyle = '#' + pal.base.getHexString();
      cx.fillRect(-aw/2, -al/2, aw, al); cx.fillRect(-al/2, -aw/2, al, aw);
      cx.strokeStyle = '#' + pal.glow.getHexString(); cx.lineWidth = 0.3;
      cx.strokeRect(-aw/2, -al/2, aw, al); cx.strokeRect(-al/2, -aw/2, al, aw);
      cx.restore();
    });
    const plat = new THREE.Mesh(new THREE.ExtrudeGeometry(
      new THREE.Shape([[-aw/2,-al/2],[aw/2,-al/2],[aw/2,-aw/2],[al/2,-aw/2],[al/2,aw/2],[aw/2,aw/2],[aw/2,al/2],[-aw/2,al/2],[-aw/2,aw/2],[-al/2,aw/2],[-al/2,-aw/2],[-aw/2,-aw/2]]
        .map(([x,z]) => new THREE.Vector2(x, z))),
      { depth: 1, bevelEnabled: false }
    ), new THREE.MeshStandardMaterial({ map: tex, color: pal.base, metalness: 0.3, roughness: 0.5 }));
    plat.rotation.x = -Math.PI/2; plat.position.y = -0.5; plat.receiveShadow = true;
    this.platformGroup.add(plat); this.platformMeshes.push(plat);

    const nMat = new THREE.MeshStandardMaterial({ color: pal.glow, emissive: pal.glow, emissiveIntensity: 0.8, metalness: 0.5, roughness: 0.3 });
    [{x:0,z:-al/2,w:aw,d:0.2},{x:0,z:al/2,w:aw,d:0.2},{x:-al/2,z:0,w:0.2,d:aw},{x:al/2,z:0,w:0.2,d:aw}].forEach(e => {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(e.w, 0.5, e.d), nMat);
      edge.position.set(e.x, 0.01, e.z); this.platformGroup.add(edge); this.platformMeshes.push(edge);
    });

    const tMat = new THREE.MeshStandardMaterial({ color: pal.accent2, emissive: pal.accent2, emissiveIntensity: 1.0 });
    [[0,-al/2],[0,al/2],[-al/2,0],[al/2,0]].forEach(([x,z]) => {
      const t = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), tMat);
      t.position.set(x, 0.4, z); this.platformGroup.add(t); this.platformMeshes.push(t);
    });
  }

  _buildDiamond(p) {
    const r = p.radius;
    const pal = palette(p.color || 0x883355);
    const pts = [[0,-r],[r,0],[0,r],[-r,0]];
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
    shape.closePath();

    const tex = this._makeCanvasTexture((cx, sz) => {
      cx.fillStyle = '#' + pal.dark.getHexString(); cx.fillRect(0, 0, sz, sz);
      cx.strokeStyle = 'rgba(255,255,255,0.1)'; cx.lineWidth = 2;
      cx.beginPath(); cx.moveTo(sz/2,0); cx.lineTo(sz,sz/2); cx.lineTo(sz/2,sz); cx.lineTo(0,sz/2); cx.closePath(); cx.stroke();
      cx.fillStyle = 'rgba(255,255,255,0.05)';
      cx.beginPath(); cx.moveTo(sz/2,sz*0.25); cx.lineTo(sz*0.75,sz/2); cx.lineTo(sz/2,sz*0.75); cx.lineTo(sz*0.25,sz/2); cx.closePath(); cx.fill();
    });
    const plat = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }),
      new THREE.MeshStandardMaterial({ map: tex, color: pal.base, metalness: 0.2, roughness: 0.5 }));
    plat.rotation.x = -Math.PI/2; plat.position.y = -0.5; plat.receiveShadow = true;
    this.platformGroup.add(plat); this.platformMeshes.push(plat);

    const eMat = new THREE.MeshStandardMaterial({ color: pal.bright, emissive: pal.accent, emissiveIntensity: 0.6, metalness: 0.7, roughness: 0.3 });
    for (let i = 0; i < 4; i++) {
      const [x1,z1] = pts[i], [x2,z2] = pts[(i+1)%4];
      const len = Math.hypot(x2-x1, z2-z1), mx = (x1+x2)/2, mz = (z1+z2)/2;
      const angle = Math.atan2(z2-z1, x2-x1);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(len, 0.5, 0.2), eMat);
      edge.position.set(mx, 0.01, mz); edge.rotation.y = -angle + Math.PI/2;
      this.platformGroup.add(edge); this.platformMeshes.push(edge);
    }

    const tGeo = new THREE.OctahedronGeometry(0.4, 0);
    const tMat = new THREE.MeshStandardMaterial({ color: pal.light, emissive: pal.bright, emissiveIntensity: 0.8 });
    pts.forEach(([x,z]) => {
      const t = new THREE.Mesh(tGeo, tMat); t.position.set(x, 0.4, z); t.scale.y = 1.5;
      this.platformGroup.add(t); this.platformMeshes.push(t);
    });

    this.centerCircle = new THREE.Mesh(new THREE.CircleGeometry(2, 4),
      new THREE.MeshStandardMaterial({ color: pal.center, emissive: pal.bright, emissiveIntensity: 0.4, metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }));
    this.centerCircle.rotation.x = -Math.PI/2; this.centerCircle.position.y = 0.01;
    this.platformGroup.add(this.centerCircle); this.platformMeshes.push(this.centerCircle);
  }

  _buildHexagon(p) {
    const r = p.radius;
    const pal = palette(p.color || 0x44aacc);
    const tex = this._makeCanvasTexture((cx, sz) => {
      cx.fillStyle = '#' + pal.base.getHexString(); cx.fillRect(0, 0, sz, sz);
      cx.strokeStyle = 'rgba(255,255,255,0.15)'; cx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = (i/6)*Math.PI*2 - Math.PI/6;
        cx.beginPath(); cx.moveTo(sz/2, sz/2); cx.lineTo(sz/2+Math.cos(a)*sz/2, sz/2+Math.sin(a)*sz/2); cx.stroke();
      }
      cx.fillStyle = 'rgba(255,255,255,0.1)';
      cx.beginPath(); cx.arc(sz/2, sz/2, sz*0.15, 0, Math.PI*2); cx.fill();
    });
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 6),
      new THREE.MeshStandardMaterial({ map: tex, color: pal.base, metalness: 0.2, roughness: 0.5 }));
    plat.position.y = -0.5; plat.receiveShadow = true;
    this.platformGroup.add(plat); this.platformMeshes.push(plat);

    const eMat = new THREE.MeshStandardMaterial({ color: pal.light, emissive: pal.edge, emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.2 });
    for (let i = 0; i < 6; i++) {
      const a1 = (i/6)*Math.PI*2 - Math.PI/6, a2 = ((i+1)/6)*Math.PI*2 - Math.PI/6;
      const x1 = Math.cos(a1)*r, z1 = Math.sin(a1)*r, x2 = Math.cos(a2)*r, z2 = Math.sin(a2)*r;
      const mx = (x1+x2)/2, mz = (z1+z2)/2, len = Math.hypot(x2-x1, z2-z1), angle = Math.atan2(z2-z1, x2-x1);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(len, 0.5, 0.2), eMat);
      edge.position.set(mx, 0.01, mz); edge.rotation.y = -angle + Math.PI/2;
      this.platformGroup.add(edge); this.platformMeshes.push(edge);
    }

    const cGeo = new THREE.OctahedronGeometry(0.4, 0);
    const cMat = new THREE.MeshStandardMaterial({ color: pal.glow, emissive: pal.bright, emissiveIntensity: 0.7, transparent: true, opacity: 0.8 });
    for (let i = 0; i < 6; i++) {
      const a = (i/6)*Math.PI*2 - Math.PI/6;
      const c = new THREE.Mesh(cGeo, cMat); c.position.set(Math.cos(a)*r, 0.4, Math.sin(a)*r); c.scale.y = 1.5;
      this.platformGroup.add(c); this.platformMeshes.push(c);
    }

    this.centerCircle = new THREE.Mesh(new THREE.CircleGeometry(2.5, 6),
      new THREE.MeshStandardMaterial({ color: pal.glow, emissive: pal.bright, emissiveIntensity: 0.5, metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }));
    this.centerCircle.rotation.x = -Math.PI/2; this.centerCircle.position.y = 0.01;
    this.platformGroup.add(this.centerCircle); this.platformMeshes.push(this.centerCircle);
  }

  // -- Player models (manifest-driven) --

  createPlayerMesh(p) {
    const g = new THREE.Group();
    const slot = this._getSlot(p.slot);
    const styleDef = this._getStyle(p.style || 'sphere');
    const color = slot.color ?? 0xffffff;
    const emissive = slot.emissive ?? 0x000000;
    const mat = new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0.15, metalness: 0.3, roughness: 0.5 });
    const bodyY = styleDef?.bodyY ?? 1.5;
    const eyeOffsetY = styleDef?.eyeY ?? 1.7;
    const eyeZ = styleDef?.eyeZ ?? 0.85;
    const shapeId = styleDef?.shape || 'sphere';
    let body;

    if (shapeId === 'capsule') {
      const cp = styleDef?.params || {};
      const cg = new THREE.Group();
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(cp.radius || 0.8, cp.radius || 0.8, cp.height || 1.2, 24), mat);
      cg.add(cyl);
      const top = new THREE.Mesh(new THREE.SphereGeometry(cp.radius || 0.8, 24, 16, 0, Math.PI*2, 0, Math.PI/2), mat);
      top.position.y = (cp.height || 1.2) / 2; cg.add(top);
      const bot = new THREE.Mesh(new THREE.SphereGeometry(cp.radius || 0.8, 24, 16, 0, Math.PI*2, Math.PI/2, Math.PI/2), mat);
      bot.position.y = -(cp.height || 1.2) / 2; cg.add(bot);
      body = cg; body.position.y = bodyY;
    } else if (shapeId === 'mushroom') {
      const mp = styleDef?.params || {};
      const mg = new THREE.Group();
      const stemMat = mat.clone(); stemMat.color.lerp(new THREE.Color(0xffffff), 0.3);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(mp.stemRadius || 0.5, (mp.stemRadius || 0.5) + 0.1, mp.stemHeight || 1.2, 20), stemMat);
      stem.position.y = -0.1; mg.add(stem);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(mp.capRadius || 1.1, 24, 12, 0, Math.PI*2, 0, Math.PI/2), mat);
      cap.position.y = 0.5; mg.add(cap);
      body = mg; body.position.y = bodyY;
    } else {
      const params = styleDef?.params || {};
      const geoFn = SHAPE_GEOMETRIES[shapeId] || SHAPE_GEOMETRIES.sphere;
      body = new THREE.Mesh(geoFn(params), mat);
      body.position.y = bodyY;
      if (params.scaleY) body.scale.y = params.scaleY;

      if (styleDef?.edges && shapeId === 'box') {
        const s = params.size || 1.6;
        const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(s + 0.05, s + 0.05, s + 0.05));
        const edgeLine = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2 }));
        edgeLine.position.y = bodyY; g.add(edgeLine);
      }
    }

    body.castShadow = true; g.add(body);

    const eg = new THREE.Group(); eg.position.y = eyeOffsetY; g.add(eg);
    const eMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.1 });
    const pMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    [[-0.35], [0.35]].forEach(([x]) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), eMat);
      eye.position.set(x, 0, eyeZ); eg.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), pMat);
      pupil.position.set(x, 0, eyeZ + 0.15); eg.add(pupil);
    });

    const shield = new THREE.Mesh(new THREE.SphereGeometry(1.4, 32, 32),
      new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, emissive: 0x48dbfb, emissiveIntensity: 0.5, side: THREE.DoubleSide }));
    shield.position.y = 1.3; shield.visible = false; g.add(shield);

    g.position.set(p.x, p.alive ? 0 : -10, p.z);
    this.platformGroup.add(g);
    this.playerMeshes[p.id] = { group: g, body, eyes: eg, shield, style: p.style, slot: p.slot };
  }

  // -- Powerup models (manifest-driven) --

  createPowerupMesh(pu) {
    const typeDef = this._getPowerupType(pu.type);
    const c = typeDef?.color ?? 0xffffff;
    const shapeId = typeDef?.shape || 'sphere';
    const size = typeDef?.shapeSize || 0.6;
    const geoFn = SHAPE_GEOMETRIES[shapeId] || SHAPE_GEOMETRIES.sphere;
    const geo = geoFn({ radius: size, size: size });

    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.2 }));
    mesh.position.set(pu.x, 1.2, pu.z); mesh.castShadow = true;
    mesh.add(new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 16), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.15 })));
    this.platformGroup.add(mesh);
    this.powerupMeshes[pu.id] = { mesh, type: pu.type };
  }

  // -- Effects --

  burstEffect(x, y, z, color, count = 20, speed = 4, decay = 0.02) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this._particleSphereGeo,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 }));
      m.position.set(x, y, z); this.platformGroup.add(m);
      const a = Math.random() * Math.PI * 2;
      this.particles.push({ mesh: m, vx: Math.cos(a)*speed*(0.5+Math.random()), vy: 2+Math.random()*3, vz: Math.sin(a)*speed*(0.5+Math.random()), life: 1, decay });
    }
  }

  eliminationEffect(x, y, z, slotIndex) {
    const slot = this._getSlot(slotIndex);
    const color = slot.color ?? 0xff6b6b;
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(this._particleBoxGeo,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 }));
      m.position.set(x, y+1, z); this.platformGroup.add(m);
      const a = Math.random()*Math.PI*2, s = 3+Math.random()*6;
      this.particles.push({ mesh: m, vx: Math.cos(a)*s, vy: 3+Math.random()*5, vz: Math.sin(a)*s, life: 1, decay: 0.015 });
    }
  }

  // -- Event handlers --

  onGameStart(data) {
    Object.values(this.playerMeshes).forEach(o => { this._disposeMesh(o.group); this.platformGroup.remove(o.group); });
    this.playerMeshes = {};
    Object.values(this.powerupMeshes).forEach(o => { this._disposeMesh(o.mesh); this.platformGroup.remove(o.mesh); });
    this.powerupMeshes = {};

    if (data.platform) this.buildPlatform(data.platform);
    data.players.forEach(p => this.createPlayerMesh(p));
    if (data.powerups) data.powerups.filter(p => p.active).forEach(p => this.createPowerupMesh(p));
  }

  onStateUpdate(players) {
    const ids = new Set(players.map(p => p.id));
    Object.keys(this.playerMeshes).forEach(id => {
      if (!ids.has(id)) { this._disposeMesh(this.playerMeshes[id].group); this.platformGroup.remove(this.playerMeshes[id].group); delete this.playerMeshes[id]; }
    });

    players.forEach(p => {
      if (!this.playerMeshes[p.id]) this.createPlayerMesh(p);
      const o = this.playerMeshes[p.id];
      if (!o) return;

      o.group.position.set(p.x, o.group.position.y + ((p.alive ? 0 : -10) - o.group.position.y) * 0.1, p.z);
      const baseScale = p.giant ? 1.8 : 1;
      o.group.scale.setScalar(baseScale);

      if (p.alive && o.eyes) {
        const spd = Math.hypot(p.vx, p.vz);
        if (spd > 0.5) {
          const ta = Math.atan2(p.vx, p.vz);
          let diff = ta - o.group.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          o.group.rotation.y += diff * 0.15;
        }
      }

      if (p.powerup) {
        const pulse = 1 + Math.sin(Date.now() * 0.01) * 0.05;
        o.body.scale.setScalar(baseScale * pulse);
      } else {
        o.body.scale.setScalar(baseScale);
      }

      o.shield.visible = p.shielded;
      if (p.shielded) { o.shield.rotation.y += 0.05; o.shield.rotation.x = Math.sin(Date.now() * 0.003) * 0.2; }

      // Flag indicator on carrier
      if (p.hasFlag) {
        if (!o.flagIndicator) {
          const geo = new THREE.OctahedronGeometry(0.4, 0);
          const mat = new THREE.MeshStandardMaterial({ color: 0xFFD700, emissive: 0xFFD700, emissiveIntensity: 0.8 });
          o.flagIndicator = new THREE.Mesh(geo, mat);
          o.flagIndicator.position.y = 3.2;
          o.group.add(o.flagIndicator);
        }
        o.flagIndicator.visible = true;
        o.flagIndicator.rotation.y += 0.05;
      } else if (o.flagIndicator) {
        o.flagIndicator.visible = false;
      }
    });
  }

  onPowerupSpawned(pu) { if (pu?.active) this.createPowerupMesh(pu); }

  onPowerupCollected(data) {
    if (this.powerupMeshes[data.powerupId]) {
      const m = this.powerupMeshes[data.powerupId].mesh;
      const typeDef = this._getPowerupType(data.type);
      this.burstEffect(m.position.x, m.position.y, m.position.z, typeDef?.color ?? 0xffffff);
      this._disposeMesh(m); this.platformGroup.remove(m);
      delete this.powerupMeshes[data.powerupId];
    }
  }

  onPlayerEliminated(data) {
    if (this.playerMeshes[data.playerId]) {
      const o = this.playerMeshes[data.playerId];
      const p = o.group.position;
      this.eliminationEffect(p.x, p.y, p.z, o.slot);
    }
  }

  // -- Generic game entity system (manifest-driven) --

  onGameEntities(entities) {
    if (!this.manifest?.entities) return;
    const activeIds = new Set(entities.map(e => e.id));

    // Remove departed entities
    for (const id in this.gameEntityMeshes) {
      if (!activeIds.has(id)) {
        this._disposeMesh(this.gameEntityMeshes[id]);
        this.platformGroup.remove(this.gameEntityMeshes[id]);
        delete this.gameEntityMeshes[id];
      }
    }

    // Create/update entities
    const slots = this.manifest?.players?.slots || [];
    entities.forEach(e => {
      const def = this.manifest.entities[e.type];
      if (!def) return;

      if (!this.gameEntityMeshes[e.id]) {
        // Create — uses SHAPE_GEOMETRIES + manifest definition
        if (!this.entityGeometryCache[e.type]) {
          const geoFn = SHAPE_GEOMETRIES[def.shape] || SHAPE_GEOMETRIES.sphere;
          this.entityGeometryCache[e.type] = geoFn(def.params || {});
        }
        const geo = this.entityGeometryCache[e.type];
        const color = def.useSlotColor ? (slots[e.slot]?.color ?? 0xffffff) : (def.color ?? 0xffffff);
        const mat = new THREE.MeshStandardMaterial({
          color, emissive: color,
          emissiveIntensity: def.emissiveIntensity ?? 0.5,
          metalness: 0.6, roughness: 0.2,
        });
        const mesh = new THREE.Mesh(geo, mat);
        if (def.light) {
          mesh.add(new THREE.PointLight(def.light.color, def.light.intensity, def.light.distance));
        }
        mesh.userData.entityType = e.type;
        this.platformGroup.add(mesh);
        this.gameEntityMeshes[e.id] = mesh;
      }

      // Update position
      const mesh = this.gameEntityMeshes[e.id];
      mesh.position.set(e.x, def.y ?? 1, e.z);
    });
  }

  onGameEffect(effect) {
    const y = effect.y ?? 1;
    if (effect.type === 'burst') {
      this.burstEffect(effect.x, y, effect.z, effect.color ?? 0xffffff, effect.count ?? 20, effect.speed ?? 4, effect.decay ?? 0.02);
    } else if (effect.type === 'elimination') {
      this.eliminationEffect(effect.x, y, effect.z, effect.slot ?? 0);
    }
  }

  clearGameEntities() {
    Object.values(this.gameEntityMeshes).forEach(m => { this._disposeMesh(m); this.platformGroup.remove(m); });
    this.gameEntityMeshes = {};
    this.entityGeometryCache = {};
  }

  onBackToLobby() {
    Object.values(this.playerMeshes).forEach(o => { this._disposeMesh(o.group); this.platformGroup.remove(o.group); });
    this.playerMeshes = {};
    Object.values(this.powerupMeshes).forEach(o => { this._disposeMesh(o.mesh); this.platformGroup.remove(o.mesh); });
    this.powerupMeshes = {};
    this.particles.forEach(p => { this._disposeMesh(p.mesh); this.platformGroup.remove(p.mesh); });
    this.particles = [];
    this.clearGameEntities();
  }

  rebuildPlatform(platform) {
    if (this.playerMeshes && Object.keys(this.playerMeshes).length === 0) {
      this.buildPlatform(platform);
    }
  }

  // -- Render loop --

  update(state) {
    const time = Date.now() * 0.001;

    Object.values(this.powerupMeshes).forEach(pu => {
      pu.mesh.rotation.y += 0.03; pu.mesh.rotation.x += 0.02;
      pu.mesh.position.y = 1.2 + Math.sin(time * 3 + pu.mesh.position.x) * 0.3;
    });

    // Animate game entities based on manifest 'animate' property
    for (const id in this.gameEntityMeshes) {
      const mesh = this.gameEntityMeshes[id];
      const type = mesh.userData.entityType;
      const def = this.manifest?.entities?.[type];
      if (def?.animate?.includes('bob')) mesh.position.y = (def.y ?? 1) + Math.sin(time * 3) * 0.3;
      if (def?.animate?.includes('rotate')) { mesh.rotation.y += 0.02; mesh.rotation.x += 0.01; }
    }

    // Pulse base rings
    this.baseMeshes.forEach(m => {
      if (m.userData.baseEmissive != null && m.material) {
        m.material.emissiveIntensity = m.userData.baseEmissive + Math.sin(time * 2) * 0.2;
      }
    });

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= p.decay;
      if (p.vx !== undefined) {
        p.mesh.position.x += p.vx * 0.016;
        p.mesh.position.y += p.vy * 0.016;
        p.mesh.position.z += p.vz * 0.016;
        p.vy -= 9.8 * 0.016;
      }
      p.mesh.material.opacity = p.life;
      p.mesh.scale.setScalar(p.life);
      if (p.life <= 0) { this._disposeMesh(p.mesh); this.platformGroup.remove(p.mesh); this.particles.splice(i, 1); }
    }

    if (state === 'PLAYING') {
      const myMesh = this.playerMeshes[this.localPlayerId];
      if (myMesh) {
        const player = myMesh.group;
        this.camera.position.x += (player.position.x - this.camera.position.x) * 0.06;
        this.camera.position.z += (player.position.z + this._camOffsetZ - this.camera.position.z) * 0.06;
        this.camera.position.y += (this._camHeight - this.camera.position.y) * 0.06;
        this.camera.lookAt(player.position.x, 0, player.position.z);
      }
    }

    if (this.dangerRing?.material) this.dangerRing.material.emissiveIntensity = 0.4 + Math.sin(time * 3) * 0.3;
    if (this.star) this.star.rotation.z = time * 0.5;
    if (this.centerCircle?.material) this.centerCircle.material.emissiveIntensity = 0.3 + Math.sin(time * 2) * 0.2;

    this._floatingCrystals.forEach(c => {
      c.position.y = c.userData.baseY + Math.sin(time * c.userData.speed + c.userData.angle) * 1.5;
      c.rotation.x += 0.01; c.rotation.y += 0.015;
    });

    this.renderer.render(this.scene, this.camera);
  }

  startLoop(callback) {
    this._updateCallback = callback;
    const loop = () => {
      if (this._updateCallback) this._updateCallback();
      this._animFrame = requestAnimationFrame(loop);
    };
    loop();
  }
}
