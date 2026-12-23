/* Joyleestudio Studio — interactive WebGL vitrine (Three.js r160, vendored locally).
   Centerpiece: frosted-lilac rounded-diamond prism (the studio emblem in 3D) with two glossy eyes.
   Orbit: five selectable artifact tiles on pedestals — drag to orbit, hover to highlight, click to inspect.
   Falls back to assets/js/fallback.js (2D canvas) when WebGL, the CDN, or the module fails. */

const stage = document.querySelector('[data-stage]');
window.__studioBooted = true;
const bootStart = performance.now();

function startFallback(reason) {
  if (reason) console.warn('[studio] 2D fallback:', reason);
  if (window.JoyleeFallback && typeof window.JoyleeFallback.start === 'function') window.JoyleeFallback.start();
}

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch (e) { return false; }
}

if (stage) {
  if (window.__JOYLEE_FORCE_FALLBACK) {
    startFallback();
  } else if (!webglAvailable()) {
    startFallback('WebGL unavailable');
  } else {
    import('./vendor/three.module.min.js')
      .then(async (THREE) => {
        try { await Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise((r) => setTimeout(r, 900))]); } catch (e) {}
        try { init(THREE); } catch (err) { startFallback(err && err.message ? err.message : err); }
      })
      .catch((err) => startFallback('three.js failed to load: ' + (err && err.message ? err.message : err)));
  }
}

function init(THREE) {
  const canvas = stage.querySelector('[data-stage-canvas]');
  const labelsWrap = stage.querySelector('.stage-labels');
  const chips = Array.from(document.querySelectorAll('[data-chip]'));
  const items = chips.map((c) => ({
    id: c.getAttribute('data-chip'),
    label: (c.getAttribute('data-short') || c.textContent || '').replace(/^\s*\d+\s*/, '').trim(),
  }));
  if (!items.length || !canvas) { startFallback('no artifacts'); return; }

  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const DPR = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { startFallback('renderer: ' + e.message); return; }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);

  // studio lighting: warm-white key from camera-right, lilac rim from behind-left, soft fill
  scene.add(new THREE.HemisphereLight(0xF3EEFF, 0x14101F, 1.15));
  {
    const key = new THREE.DirectionalLight(0xFFFFFF, 1.7); key.position.set(3.5, 4.5, 6); scene.add(key);
    const rim = new THREE.DirectionalLight(0xA78BFA, 1.5); rim.position.set(-5, -2, -3.5); scene.add(rim);
    const fill = new THREE.PointLight(0xC4B5FD, 26, 14, 2); fill.position.set(-2.6, 1.6, 4.8); scene.add(fill);
    const top = new THREE.PointLight(0xEDE9FE, 18, 14, 2); top.position.set(1.2, 3.2, 2.6); scene.add(top);
  }

  /* ---------- tiny canvas helpers ---------- */
  function mk(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* ---------- environment (PMREM from a painted studio gradient) ---------- */
  function makeEnvCanvas() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const base = g.createLinearGradient(0, 0, 0, 256);
    base.addColorStop(0, '#0A0A10'); base.addColorStop(0.55, '#12121B'); base.addColorStop(1, '#07070A');
    g.fillStyle = base; g.fillRect(0, 0, 512, 256);
    let r = g.createRadialGradient(330, 74, 0, 330, 74, 190);
    r.addColorStop(0, 'rgba(196,181,253,.95)'); r.addColorStop(0.35, 'rgba(139,92,246,.45)'); r.addColorStop(1, 'rgba(139,92,246,0)');
    g.fillStyle = r; g.fillRect(0, 0, 512, 256);
    r = g.createRadialGradient(100, 190, 0, 100, 190, 150);
    r.addColorStop(0, 'rgba(56,189,248,.34)'); r.addColorStop(1, 'rgba(56,189,248,0)');
    g.fillStyle = r; g.fillRect(0, 0, 512, 256);
    r = g.createRadialGradient(150, 24, 0, 150, 24, 90);
    r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 512, 256);
    return c;
  }
  {
    const envTex = new THREE.CanvasTexture(makeEnvCanvas());
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    envTex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(envTex).texture;
    pmrem.dispose(); envTex.dispose();
  }

  /* ---------- backdrop wall (also what the transmissive prism refracts) ---------- */
  {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#070709'; g.fillRect(0, 0, 1024, 512);
    let r = g.createRadialGradient(512, 240, 0, 512, 240, 400);
    r.addColorStop(0, 'rgba(237,233,254,.88)'); r.addColorStop(0.35, 'rgba(196,181,253,.4)'); r.addColorStop(1, 'rgba(9,9,11,0)');
    g.fillStyle = r; g.fillRect(0, 0, 1024, 512);
    r = g.createRadialGradient(760, 140, 0, 760, 140, 420);
    r.addColorStop(0, 'rgba(139,92,246,.5)'); r.addColorStop(0.5, 'rgba(99,72,180,.16)'); r.addColorStop(1, 'rgba(9,9,11,0)');
    g.fillStyle = r; g.fillRect(0, 0, 1024, 512);
    r = g.createRadialGradient(180, 430, 0, 180, 430, 380);
    r.addColorStop(0, 'rgba(56,189,248,.13)'); r.addColorStop(1, 'rgba(9,9,11,0)');
    g.fillStyle = r; g.fillRect(0, 0, 1024, 512);
    r = g.createRadialGradient(512, 256, 160, 512, 256, 640);
    r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(0,0,0,.66)');
    g.fillStyle = r; g.fillRect(0, 0, 1024, 512);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(36, 21), new THREE.MeshBasicMaterial({ map: tex, depthWrite: false, toneMapped: false }));
    wall.position.set(0, 0.4, -11.5); scene.add(wall);
  }

  /* ---------- glow sprite texture ---------- */
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();

  /* ---------- artifact tile textures (painted in 2D, mapped on planes) ---------- */
  function drawGlyph(g, id, cx, cy, s) {
    g.save(); g.translate(cx, cy);
    g.strokeStyle = '#C4B5FD'; g.fillStyle = '#C4B5FD';
    g.lineWidth = Math.max(2, s * 0.055); g.lineJoin = 'round'; g.lineCap = 'round';
    if (id === 'mcp-core') {
      g.beginPath();
      for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3, x = Math.cos(a) * s * 0.34, y = Math.sin(a) * s * 0.34; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.closePath(); g.stroke();
      g.beginPath(); g.arc(0, 0, s * 0.085, 0, 6.3); g.fillStyle = '#EDE9FE'; g.fill();
      [0, 2, 4].forEach((k) => { const a2 = -Math.PI / 2 + k * Math.PI / 3; g.beginPath(); g.arc(Math.cos(a2) * s * 0.34, Math.sin(a2) * s * 0.34, s * 0.055, 0, 6.3); g.fillStyle = '#C4B5FD'; g.fill(); });
    } else if (id === 'skill-sheet') {
      mk(g, -s * 0.25, -s * 0.34, s * 0.5, s * 0.68, s * 0.07); g.stroke();
      g.lineWidth = Math.max(2, s * 0.04);
      [-0.15, -0.02, 0.11].forEach((yy, k) => { g.beginPath(); g.moveTo(-s * 0.14, yy * s); g.lineTo((k === 1 ? 0.02 : 0.14) * s, yy * s); g.stroke(); });
      g.beginPath(); g.moveTo(s * 0.07, -s * 0.34); g.lineTo(s * 0.25, -s * 0.16); g.lineTo(s * 0.07, -s * 0.16); g.closePath(); g.stroke();
      g.fillStyle = '#EDE9FE'; g.beginPath(); g.arc(-s * 0.15, s * 0.245, s * 0.03, 0, 6.3); g.fill();
    } else if (id === 'receipt-tablet') {
      g.beginPath(); g.moveTo(-s * 0.22, -s * 0.34); g.lineTo(s * 0.22, -s * 0.34); g.lineTo(s * 0.22, s * 0.26);
      for (let z = 0; z < 5; z++) { g.lineTo(s * (0.22 - (z + 0.5) * 0.088), z % 2 ? s * 0.26 : s * 0.33); g.lineTo(s * (0.22 - (z + 1) * 0.088), s * 0.26); }
      g.closePath(); g.stroke();
      g.lineWidth = Math.max(1.6, s * 0.035);
      [-0.22, -0.1, 0.02].forEach((yy, k) => { g.beginPath(); g.moveTo(-s * 0.14, yy * s); g.lineTo((0.14 - k * 0.05) * s, yy * s); g.stroke(); });
      g.save(); g.translate(0, s * 0.15); g.rotate(-0.14); g.fillStyle = '#C4B5FD'; mk(g, -s * 0.17, -s * 0.065, s * 0.34, s * 0.13, s * 0.03); g.fill();
      g.fillStyle = '#150A2E'; g.font = '700 ' + Math.max(9, s * 0.105) + 'px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PASS', 0, s * 0.008); g.restore();
    } else if (id === 'roblox-crystal') {
      g.beginPath();
      g.moveTo(-s * 0.30, -s * 0.12); g.lineTo(-s * 0.16, -s * 0.32); g.lineTo(s * 0.16, -s * 0.32); g.lineTo(s * 0.30, -s * 0.12); g.lineTo(0, s * 0.36); g.closePath();
      g.fillStyle = 'rgba(196,181,253,.20)'; g.fill(); g.stroke();
      g.lineWidth = Math.max(1.6, s * 0.035);
      g.beginPath(); g.moveTo(-s * 0.30, -s * 0.12); g.lineTo(s * 0.30, -s * 0.12); g.stroke();
      g.beginPath(); g.moveTo(-s * 0.16, -s * 0.32); g.lineTo(-s * 0.07, -s * 0.12); g.lineTo(0, s * 0.36); g.stroke();
      g.beginPath(); g.moveTo(s * 0.16, -s * 0.32); g.lineTo(s * 0.07, -s * 0.12); g.lineTo(0, s * 0.36); g.stroke();
      g.beginPath(); g.moveTo(-s * 0.07, -s * 0.12); g.lineTo(s * 0.07, -s * 0.12); g.stroke();
    } else if (id === 'music-disc') {
      g.beginPath(); g.arc(0, 0, s * 0.34, 0, 6.3); g.stroke();
      g.lineWidth = Math.max(1.4, s * 0.03); g.globalAlpha = 0.55;
      g.beginPath(); g.arc(0, 0, s * 0.24, 0, 6.3); g.stroke();
      g.globalAlpha = 1; g.lineWidth = Math.max(2.2, s * 0.065); g.lineCap = 'round'; g.strokeStyle = '#EDE9FE';
      [-0.15, -0.075, 0, 0.075, 0.15].forEach((xx, k) => { const hh = [0.07, 0.13, 0.19, 0.11, 0.06][k]; g.beginPath(); g.moveTo(xx * s, -hh * s); g.lineTo(xx * s, hh * s); g.stroke(); });
    } else {
      g.beginPath(); g.arc(0, 0, s * 0.3, 0, 6.3); g.stroke();
      g.beginPath(); g.arc(0, 0, s * 0.06, 0, 6.3); g.fill();
    }
    g.restore();
  }

  function makeTileTexture(id, index) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, '#1C1C27'); bg.addColorStop(1, '#0A0A0F');
    mk(g, 9, 9, 238, 238, 48); g.fillStyle = bg; g.fill();
    g.lineWidth = 3.5; g.strokeStyle = 'rgba(196,181,253,.56)'; g.stroke();
    g.fillStyle = 'rgba(196,181,253,.85)'; g.font = '500 21px "JetBrains Mono", monospace'; g.textBaseline = 'top'; g.textAlign = 'left';
    g.fillText('0' + (index + 1), 30, 28);
    g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(186, 37, 34, 2);
    drawGlyph(g, id, 128, 138, 122);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    return t;
  }

  /* ---------- centerpiece: frosted-lilac rounded-diamond prism ---------- */
  function roundedSquare(size, radius) {
    const h = size / 2, s = new THREE.Shape();
    s.moveTo(-h + radius, -h);
    s.lineTo(h - radius, -h); s.quadraticCurveTo(h, -h, h, -h + radius);
    s.lineTo(h, h - radius); s.quadraticCurveTo(h, h, h - radius, h);
    s.lineTo(-h + radius, h); s.quadraticCurveTo(-h, h, -h, h - radius);
    s.lineTo(-h, -h + radius); s.quadraticCurveTo(-h, -h, -h + radius, -h);
    return s;
  }

  const core = new THREE.Group(); core.position.y = 0.04; core.scale.setScalar(1.05); scene.add(core);
  {
    const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xDDD6FE, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    coreGlow.scale.set(4.2, 4.2, 1); coreGlow.position.set(0, 0, -0.8); core.add(coreGlow);

    const outerGeo = new THREE.ExtrudeGeometry(roundedSquare(2.0, 0.62), {
      depth: 0.32, bevelEnabled: true, bevelThickness: 0.17, bevelSize: 0.17, bevelSegments: 6, curveSegments: 18,
    });
    outerGeo.center();
    const outerMat = new THREE.MeshPhysicalMaterial({
      color: 0xD3C2FF, metalness: 0, roughness: 0.28, transmission: 0.5, thickness: 0.8, ior: 1.32,
      clearcoat: 1, clearcoatRoughness: 0.22, iridescence: 0.4, iridescenceIOR: 1.3,
      sheen: 0.6, sheenColor: new THREE.Color(0xF3EEFF), envMapIntensity: 1.5,
      attenuationColor: new THREE.Color(0xD9CCFF), attenuationDistance: 4.0,
      emissive: new THREE.Color(0x6A58C8), emissiveIntensity: 0.32,
    });
    const outer = new THREE.Mesh(outerGeo, outerMat);
    outer.rotation.z = Math.PI / 4;
    core.add(outer);

    const innerGeo = new THREE.ExtrudeGeometry(roundedSquare(1.34, 0.42), {
      depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 16,
    });
    innerGeo.center();
    const innerMat = new THREE.MeshPhysicalMaterial({
      color: 0xFFFFFF, roughness: 0.42, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.35,
      emissive: new THREE.Color(0xE4DEFF), emissiveIntensity: 0.85, envMapIntensity: 0.8,
    });
    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.rotation.z = Math.PI / 4; inner.position.z = 0.12;
    core.add(inner);

    const eyeGeo = new THREE.CapsuleGeometry(0.086, 0.16, 10, 24);
    const eyeMat = new THREE.MeshPhysicalMaterial({
      color: 0x07070A, roughness: 0.05, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.0,
    });
    [-1, 1].forEach((side) => {
      const e = new THREE.Mesh(eyeGeo, eyeMat);
      e.position.set(side * 0.205, 0.005, 0.315); e.scale.y = 1.06;
      core.add(e);
    });
  }

  /* ---------- halo rings, floor glow, dust ---------- */
  let ring2;
  {
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.006, 8, 160), new THREE.MeshBasicMaterial({ color: 0xC4B5FD, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false }));
    r1.rotation.x = Math.PI / 2 - 0.1; r1.position.y = -0.2; scene.add(r1);
    ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.64, 0.004, 8, 180), new THREE.MeshBasicMaterial({ color: 0xA78BFA, transparent: true, opacity: 0.2, depthWrite: false, toneMapped: false }));
    ring2.rotation.x = Math.PI / 2 - 0.52; ring2.rotation.y = 0.3; scene.add(ring2);

    const pool = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xC4B5FD, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.y = -2.08; scene.add(pool);
    const floorRing = new THREE.Mesh(new THREE.TorusGeometry(1.34, 0.005, 8, 120), new THREE.MeshBasicMaterial({ color: 0xC4B5FD, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }));
    floorRing.rotation.x = Math.PI / 2; floorRing.position.y = -2.04; scene.add(floorRing);

    const N = 84, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 10; pos[i * 3 + 1] = -1.9 + Math.random() * 4.6; pos[i * 3 + 2] = (Math.random() - 0.5) * 6 - 1.5;
    }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dust = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xC4B5FD, size: 0.028, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false }));
    dust.name = 'dust'; scene.add(dust);
  }

  /* ---------- orbiting artifact tiles ---------- */
  const ORBIT_R = 2.26, ORBIT_TILT = 0.32, STEP = (Math.PI * 2) / items.length;
  let orbitPhase = 0.52;
  const nodes = [];
  const pickables = [];

  items.forEach((it, i) => {
    const group = new THREE.Group(); scene.add(group);

    const tileMat = new THREE.MeshBasicMaterial({ map: makeTileTexture(it.id, i), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.84), tileMat);
    tile.userData.artifact = it.id; group.add(tile); pickables.push(tile);

    const pedMat = new THREE.MeshPhysicalMaterial({ color: 0x12121A, metalness: 0.78, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2, envMapIntensity: 1.1 });
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.31, 0.042, 44), pedMat);
    ped.position.y = -0.55; ped.userData.artifact = it.id; group.add(ped); pickables.push(ped);

    const ringMat = new THREE.MeshBasicMaterial({ color: 0xC4B5FD, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
    const pedRing = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.005, 8, 72), ringMat);
    pedRing.rotation.x = Math.PI / 2; pedRing.position.y = -0.528; group.add(pedRing);

    const glowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xC4B5FD, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const glow = new THREE.Sprite(glowMat); glow.scale.set(1.8, 1.8, 1); glow.position.set(0, 0, -0.05); group.add(glow);

    let labelEl = null;
    if (labelsWrap) {
      labelEl = document.createElement('span');
      labelEl.className = 'tile-label'; labelEl.textContent = it.label; labelEl.setAttribute('data-for', it.id);
      labelsWrap.appendChild(labelEl);
    }
    nodes.push({ id: it.id, label: it.label, group, tile, tileMat, ped, pedRing, ringMat, glow, glowMat, labelEl, scale: 1, glowO: 0.2, ringO: 0.5, phase: i * 1.7, sx: 0, sy: 0, rz: 0 });
  });

  /* ---------- interaction state ---------- */
  let hoverId = null, selectedId = null, needsRender = true;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(-9, -9);
  const cam = { dist: 9.9, yaw: 0, pitch: 0.075, tYaw: 0, tPitch: 0.075 };
  let dragging = false, dragMoved = false, downX = 0, downY = 0, lastX = 0, lastY = 0;
  let W = 1, H = 1;
  const state = { mode: 'webgl', ready: false, fps: 0, drawCalls: 0, triangles: 0, bootMs: 0, dpr: DPR, hasTransmission: true };

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    W = w; H = h;
    renderer.setPixelRatio(DPR);
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    camera.fov = aspect < 0.95 ? 38 : 34;
    cam.dist = 9.9 * Math.max(1, Math.min(1.4, (1 / aspect) * 0.94));
    camera.updateProjectionMatrix();
    needsRender = true;
  }

  /* ---------- pointer events ---------- */
  canvas.addEventListener('pointerdown', (ev) => {
    dragging = true; dragMoved = false; downX = lastX = ev.clientX; downY = lastY = ev.clientY;
    try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
    stage.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', (ev) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    if (dragging) {
      const dx = ev.clientX - lastX, dy = ev.clientY - lastY;
      lastX = ev.clientX; lastY = ev.clientY;
      if (Math.abs(ev.clientX - downX) + Math.abs(ev.clientY - downY) > 6) dragMoved = true;
      if (dragMoved) {
        cam.tYaw -= dx * 0.0052;
        cam.tPitch = Math.max(-0.1, Math.min(0.42, cam.tPitch + dy * 0.0036));
        needsRender = true;
      }
    } else { needsRender = true; }
  });
  function endPointer(ev) {
    if (!dragging) return;
    dragging = false; stage.classList.remove('is-dragging');
    if (!dragMoved) {
      updatePointer(ev);
      const hit = pickHover();
      const id = hit || hoverId;
      if (id && window.JoyleeUI) window.JoyleeUI.openArtifact(id);
    }
    needsRender = true;
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', () => { dragging = false; dragMoved = false; stage.classList.remove('is-dragging'); });
  canvas.addEventListener('pointerleave', () => {
    if (!dragging) { pointer.set(-9, -9); needsRender = true; }
  });
  function updatePointer(ev) {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
  }
  function pickHover() {
    if (pointer.x < -2) return null;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    if (!hits.length) return null;
    const obj = hits[0].object;
    return obj.userData.artifact || (obj.parent && obj.parent.userData && obj.parent.userData.artifact) || null;
  }

  /* ---------- public API ---------- */
  window.JoyleeScene = {
    select(id) { selectedId = id || null; needsRender = true; },
    resetCamera() { cam.tYaw = 0; cam.tPitch = 0.075; needsRender = true; },
  };
  window.__studioDebug = function () {
    const r = canvas.getBoundingClientRect();
    return nodes.map((n) => ({ id: n.id, x: r.left + n.sx * (r.width / W), y: r.top + n.sy * (r.height / H), z: n.rz }));
  };
  window.__studioState = state;

  canvas.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
    cancelAnimationFrame(raf);
    if (labelsWrap) labelsWrap.style.display = 'none';
    delete stage.dataset.render;
    startFallback('webgl context lost');
  });

  /* ---------- render loop ---------- */
  let raf = 0, last = performance.now(), frames = 0, fpsClock = 0, first = true, visible = true;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    if (document.hidden || !visible) return;
    const t = reduce ? 0 : (now - bootStart) / 1000;

    // camera easing + gentle idle sway
    cam.yaw += (cam.tYaw - cam.yaw) * Math.min(1, dt * 7);
    cam.pitch += (cam.tPitch - cam.pitch) * Math.min(1, dt * 7);
    const swayYaw = reduce ? 0 : Math.sin(t * 0.17) * 0.1;
    const swayPitch = reduce ? 0 : Math.sin(t * 0.12) * 0.018;
    const sr = stage.getBoundingClientRect();
    const scrollN = reduce ? 0 : Math.max(0, Math.min(1, -sr.top / Math.max(1, sr.height)));
    const yaw = cam.yaw + swayYaw, pitch = cam.pitch + swayPitch + scrollN * 0.16;
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * cam.dist,
      0.5 + Math.sin(pitch) * cam.dist + scrollN * 0.5,
      Math.cos(yaw) * Math.cos(pitch) * cam.dist
    );
    camera.lookAt(0, 0.02, 0);

    if (!reduce) orbitPhase += dt * 0.085 * ((hoverId || selectedId || dragging) ? 0.25 : 1);

    // core breathing
    core.rotation.y = Math.sin(t * 0.34) * 0.36 + scrollN * 0.55 + (dragging ? 0 : 0);
    core.rotation.x = Math.sin(t * 0.27) * 0.06;
    core.position.y = 0.04 + (reduce ? 0 : Math.sin(t * 0.55) * 0.045);
    if (ring2) ring2.rotation.z = t * 0.05;
    const dust = scene.getObjectByName('dust'); if (dust) dust.rotation.y = t * 0.02;

    // raycast hover
    const hit = dragging ? null : pickHover();
    if (hit !== hoverId) { hoverId = hit; stage.classList.toggle('is-hover', !!hit); needsRender = true; }

    // lay out orbit nodes
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const a = orbitPhase + i * STEP;
      const lx = Math.cos(a) * ORBIT_R, lz = Math.sin(a) * ORBIT_R;
      const y = -Math.sin(ORBIT_TILT) * lz + (reduce ? 0 : Math.sin(t * 0.75 + n.phase) * 0.05);
      n.group.position.set(lx, y, Math.cos(ORBIT_TILT) * lz);
      n.rz = Math.cos(ORBIT_TILT) * lz;
      n.tile.quaternion.copy(camera.quaternion);

      const active = n.id === hoverId || n.id === selectedId;
      const targetScale = active ? (n.id === selectedId ? 1.14 : 1.11) : 1;
      n.scale += (targetScale - n.scale) * Math.min(1, dt * 10);
      n.group.scale.setScalar(n.scale);
      const targetGlow = active ? 0.62 : 0.18;
      n.glowO += (targetGlow - n.glowO) * Math.min(1, dt * 8);
      n.glowMat.opacity = n.glowO;
      const targetRing = active ? 1 : 0.5;
      n.ringO += (targetRing - n.ringO) * Math.min(1, dt * 8);
      n.ringMat.opacity = n.ringO;

      const depth = (n.rz / ORBIT_R + 1) / 2; // 0 back .. 1 front
      const shade = active ? 1.12 : 0.66 + depth * 0.34;
      n.tileMat.color.setScalar(shade);
      n.tileMat.opacity = 1;
    }

    // project labels
    if (labelsWrap && W > 0) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const v = n.group.position.clone(); v.y += 0.0; v.project(camera);
        const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
        n.sx = sx; n.sy = sy;
        if (n.labelEl) {
          n.labelEl.style.transform = 'translate3d(' + sx.toFixed(1) + 'px,' + (sy + 59 * n.scale).toFixed(1) + 'px,0) translate(-50%,-50%)';
          const active = n.id === hoverId || n.id === selectedId;
          n.labelEl.classList.toggle('is-active', active);
          n.labelEl.classList.toggle('is-near', !active && n.rz < -0.35);
        }
      }
    }

    if (reduce && !needsRender) return;
    needsRender = false;

    scene.updateMatrixWorld(true);
    renderer.render(scene, camera);

    state.drawCalls = renderer.info.render.calls;
    state.triangles = renderer.info.render.triangles;
    frames++; fpsClock += dt;
    if (fpsClock >= 0.5) { state.fps = Math.round(frames / fpsClock); frames = 0; fpsClock = 0; }

    if (first) {
      first = false;
      state.bootMs = Math.round(performance.now() - bootStart);
      state.ready = true;
      stage.dataset.render = 'webgl';
      const rl = stage.querySelector('[data-render-label]'); if (rl) rl.textContent = 'WebGL · live';
      window.__studioReady = true;
    }
  }

  if (window.IntersectionObserver) {
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) { last = performance.now(); needsRender = true; } }, { threshold: 0.01 }).observe(stage);
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);
  window.addEventListener('resize', resize);

  resize();
  raf = requestAnimationFrame(frame);
}
