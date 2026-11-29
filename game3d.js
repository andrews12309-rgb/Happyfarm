import * as THREE from './vendor/three.module.js';

const TAU = Math.PI * 2;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

const THEMES = [
  { sky: 0xc9e9f5, fog: 0xe0f1e3, grass: 0x8ec96b, side: 0x9a6b43, sun: 0xfff2cc, hemiSky: 0xdaf3ff, hemiGround: 0x7eae5d, leaf: 0x62a951, particle: 0xffc6dd, particleSize: 0.14, particleSpeed: 0.35, sunPower: 2.15 },
  { sky: 0xbfe4f7, fog: 0xe6f3d8, grass: 0x83bd59, side: 0x996341, sun: 0xfff0b0, hemiSky: 0xe4f7ff, hemiGround: 0x78a34e, leaf: 0x4f9845, particle: 0xffe58a, particleSize: 0.11, particleSpeed: 0.28, sunPower: 2.45 },
  { sky: 0xe6d5b8, fog: 0xf0e2c6, grass: 0xa6ad5c, side: 0x8b5b39, sun: 0xffd79a, hemiSky: 0xffeacb, hemiGround: 0x8f8a4d, leaf: 0xc5813c, particle: 0xe39a4c, particleSize: 0.17, particleSpeed: 0.5, sunPower: 1.9 },
  { sky: 0xcbdbe6, fog: 0xe6eef3, grass: 0xa9c3b3, side: 0x8a6f58, sun: 0xeaf4ff, hemiSky: 0xeaf5ff, hemiGround: 0x91a79c, leaf: 0xdbe9e4, particle: 0xffffff, particleSize: 0.18, particleSpeed: 0.42, sunPower: 1.45 }
];

const CROP_STYLE = {
  carrot: { fruit: 0xef8b38, leaf: 0x59a44a, form: 'root', count: 3 },
  tomato: { fruit: 0xe4503c, leaf: 0x4d9843, form: 'sphere', count: 4 },
  strawberry: { fruit: 0xe9506a, leaf: 0x4f9c45, form: 'sphere', count: 3 },
  corn: { fruit: 0xf0c743, leaf: 0x5aa64b, form: 'cone', count: 2 },
  pumpkin: { fruit: 0xdf8831, leaf: 0x4b9042, form: 'sphere', count: 2 },
  flower: { fruit: 0xf5cf3f, leaf: 0x58a64a, form: 'flower', count: 1 },
  radish: { fruit: 0xd85b7c, leaf: 0x59a44a, form: 'root', count: 3 },
  blueberry: { fruit: 0x5e6cc8, leaf: 0x4c9145, form: 'sphere', count: 4 }
};

const matCache = new Map();
function cropMat(color) {
  if (!matCache.has(color)) {
    matCache.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.78, flatShading: true }));
  }
  return matCache.get(color);
}

function mesh(geometry, material, { cast = false, receive = false } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

export function initFarm3D({ container, getState, getSeasonIndex, onPlotClick }) {
  if (!container) throw new Error('Container 3D não encontrado.');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (error) {
    container.innerHTML = '<div class="webgl-fallback">🌱 Este navegador não conseguiu abrir o modo 3D. Tente com WebGL ativado.</div>';
    return { sync() {}, plant() {}, harvest() {}, water() {}, theft() {}, resetView() {} };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-8, 8, 8, -8, 0.1, 100);
  const clock = new THREE.Clock();
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const target = new THREE.Vector3(0, 0.5, 0);

  let azimuth = -0.72;
  let polar = 0.96;
  let zoom = 1;
  let hoverIndex = -1;
  let appliedSeason = -1;
  let plotViews = [];
  let signatures = [];
  let raycastTargets = [];
  let particles = null;
  let grassTop;
  let soilSide;
  const clouds = [];
  const treeLeaves = [];
  const effects = [];

  const hemi = new THREE.HemisphereLight(0xdaf3ff, 0x7eae5d, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2cc, 2.1);
  sun.position.set(-7, 13, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -15;
  sun.shadow.camera.right = 15;
  sun.shadow.camera.top = 15;
  sun.shadow.camera.bottom = -15;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 40;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffffff, 0.45);
  fill.position.set(9, 7, -8);
  scene.add(fill);

  const world = new THREE.Group();
  scene.add(world);
  const plotGroup = new THREE.Group();
  world.add(plotGroup);

  const materials = {
    soil: new THREE.MeshStandardMaterial({ color: 0x8b5a38, roughness: 1, flatShading: true }),
    soilDark: new THREE.MeshStandardMaterial({ color: 0x6e452b, roughness: 1, flatShading: true }),
    wood: new THREE.MeshStandardMaterial({ color: 0xb98656, roughness: 0.9, flatShading: true }),
    grass: new THREE.MeshStandardMaterial({ color: 0x8ec96b, roughness: 1, flatShading: true }),
    side: new THREE.MeshStandardMaterial({ color: 0x9a6b43, roughness: 1, flatShading: true }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x8a5c3a, roughness: 1, flatShading: true }),
    treeLeaf: new THREE.MeshStandardMaterial({ color: 0x62a951, roughness: 0.9, flatShading: true }),
    shirt: new THREE.MeshStandardMaterial({ color: 0xef8f76, roughness: 0.85, flatShading: true }),
    skin: new THREE.MeshStandardMaterial({ color: 0xf0c09a, roughness: 0.9, flatShading: true }),
    hat: new THREE.MeshStandardMaterial({ color: 0xe9c46a, roughness: 0.9, flatShading: true }),
    white: new THREE.MeshStandardMaterial({ color: 0xfffdf6, roughness: 0.9, flatShading: true }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2f3b33, roughness: 0.9, flatShading: true }),
    beak: new THREE.MeshStandardMaterial({ color: 0xf0a63e, roughness: 0.9, flatShading: true }),
    red: new THREE.MeshStandardMaterial({ color: 0xd85c5c, roughness: 0.9, flatShading: true }),
    fox: new THREE.MeshStandardMaterial({ color: 0xd98243, roughness: 0.85, flatShading: true }),
    highlight: new THREE.MeshBasicMaterial({ color: 0xfff3a6, transparent: true, opacity: 0.38, depthWrite: false })
  };
  const invisible = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

  function buildIsland() {
    soilSide = mesh(new THREE.CylinderGeometry(11.9, 11.1, 1.1, 56), materials.side, { receive: true });
    soilSide.position.y = -0.57;
    world.add(soilSide);
    grassTop = mesh(new THREE.CylinderGeometry(11.7, 11.7, 0.2, 56), materials.grass, { receive: true });
    grassTop.position.y = -0.06;
    world.add(grassTop);

    const pathMat = new THREE.MeshStandardMaterial({ color: 0xd8c39a, roughness: 1, flatShading: true });
    const pathA = mesh(new THREE.BoxGeometry(21, 0.03, 1.1), pathMat, { receive: true });
    pathA.position.set(0, 0.05, 6.5);
    world.add(pathA);
    const pathB = mesh(new THREE.BoxGeometry(1.1, 0.03, 14), pathMat, { receive: true });
    pathB.position.set(-8.4, 0.05, 0);
    world.add(pathB);
  }

  function fenceLine(x1, z1, x2, z2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const parts = Math.max(1, Math.round(len / 2.1));
    for (let i = 0; i <= parts; i++) {
      const t = i / parts;
      const post = mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.05, 6), materials.wood, { cast: true });
      post.position.set(x1 + dx * t, 0.52, z1 + dz * t);
      world.add(post);
    }
    const angle = -Math.atan2(dz, dx);
    [0.38, 0.78].forEach(y => {
      const rail = mesh(new THREE.BoxGeometry(len, 0.08, 0.08), materials.wood, { cast: true });
      rail.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
      rail.rotation.y = angle;
      world.add(rail);
    });
  }

  function buildFence() {
    const x = 9.3;
    const z = 8.1;
    fenceLine(-x, -z, x, -z);
    fenceLine(x, -z, x, z);
    fenceLine(x, z, -x, z);
    fenceLine(-x, z, -x, -z);
  }

  function buildTree(x, z, scale) {
    const g = new THREE.Group();
    const trunk = mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.5, 7), materials.trunk, { cast: true });
    trunk.position.y = 0.75;
    g.add(trunk);
    [[0, 1.8, 0, 0.85], [-0.55, 1.45, 0.2, 0.62], [0.5, 1.5, -0.25, 0.68], [0.05, 2.3, 0.05, 0.6]].forEach(([px, py, pz, r]) => {
      const leaf = mesh(new THREE.SphereGeometry(r, 9, 7), materials.treeLeaf, { cast: true });
      leaf.position.set(px, py, pz);
      leaf.scale.y = 0.85;
      g.add(leaf);
      treeLeaves.push(leaf);
    });
    g.position.set(x, 0.05, z);
    g.scale.setScalar(scale);
    world.add(g);
  }

  function buildFarmer() {
    const g = new THREE.Group();
    const body = mesh(new THREE.ConeGeometry(0.46, 1.0, 8), materials.shirt, { cast: true });
    body.position.y = 0.62;
    g.add(body);
    const head = mesh(new THREE.SphereGeometry(0.28, 12, 10), materials.skin, { cast: true });
    head.position.y = 1.32;
    g.add(head);
    const brim = mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.06, 16), materials.hat, { cast: true });
    brim.position.y = 1.55;
    g.add(brim);
    const crown = mesh(new THREE.CylinderGeometry(0.24, 0.29, 0.28, 12), materials.hat, { cast: true });
    crown.position.y = 1.7;
    g.add(crown);
    [-1, 1].forEach(s => {
      const arm = mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.58, 6), materials.skin, { cast: true });
      arm.position.set(s * 0.38, 0.78, 0.04);
      arm.rotation.z = s * 0.65;
      g.add(arm);
    });
    g.position.set(-6.6, 0.05, 5.6);
    g.rotation.y = 0.55;
    world.add(g);
    return g;
  }

  function buildChicken() {
    const g = new THREE.Group();
    const body = mesh(new THREE.SphereGeometry(0.34, 10, 8), materials.white, { cast: true });
    body.scale.set(1, 0.82, 1.18);
    body.position.y = 0.38;
    g.add(body);
    const head = mesh(new THREE.SphereGeometry(0.2, 10, 8), materials.white, { cast: true });
    head.position.set(0, 0.72, 0.24);
    g.add(head);
    const beak = mesh(new THREE.ConeGeometry(0.09, 0.22, 6), materials.beak, { cast: true });
    beak.position.set(0, 0.7, 0.46);
    beak.rotation.x = Math.PI / 2;
    g.add(beak);
    const comb = mesh(new THREE.SphereGeometry(0.09, 8, 6), materials.red, { cast: true });
    comb.position.set(0, 0.93, 0.2);
    comb.scale.set(0.7, 1.2, 0.7);
    g.add(comb);
    [-1, 1].forEach(s => {
      const eye = mesh(new THREE.SphereGeometry(0.035, 6, 5), materials.dark);
      eye.position.set(s * 0.12, 0.75, 0.4);
      g.add(eye);
    });
    g.position.set(6.5, 0.05, 5.7);
    g.rotation.y = -0.6;
    world.add(g);
    return g;
  }

  function buildClouds() {
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      [[0, 0, 0, 0.85], [-0.7, -0.12, 0, 0.6], [0.7, -0.08, 0.1, 0.66]].forEach(([px, py, pz, r]) => {
        const puff = mesh(new THREE.SphereGeometry(r, 9, 7), materials.white);
        puff.position.set(px, py, pz);
        puff.scale.y = 0.62;
        g.add(puff);
      });
      g.position.set(-12 + i * 6, 7.2 + (i % 2) * 1.1, -9 + (i % 3) * 6);
      g.scale.setScalar(0.8 + (i % 3) * 0.18);
      scene.add(g);
      clouds.push({ group: g, speed: 0.16 + (i % 3) * 0.06 });
    }
  }

  function buildDecorFlowers() {
    const positions = [[-7.7, -5.9], [-5.2, -7.1], [5.8, -6.8], [8.4, -3.5], [-9.1, 1.2], [8.6, 2.2], [-8.6, 6.7]];
    positions.forEach(([x, z], i) => {
      const g = new THREE.Group();
      const stem = mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.38, 5), materials.treeLeaf);
      stem.position.y = 0.2;
      g.add(stem);
      const petalColor = [0xffd166, 0xff9fbf, 0xffffff, 0xb99cf0][i % 4];
      const petalMat = cropMat(petalColor);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU;
        const petal = mesh(new THREE.SphereGeometry(0.1, 7, 5), petalMat);
        petal.position.set(Math.cos(a) * 0.12, 0.42, Math.sin(a) * 0.12);
        petal.scale.set(1, 0.45, 0.7);
        petal.rotation.y = -a;
        g.add(petal);
      }
      const center = mesh(new THREE.SphereGeometry(0.07, 7, 5), cropMat(0xf3b83f));
      center.position.y = 0.44;
      g.add(center);
      g.position.set(x, 0.05, z);
      world.add(g);
    });
  }

  buildIsland();
  buildFence();
  buildTree(-9.6, -5.8, 1.05);
  buildTree(9.7, -4.9, 0.95);
  buildTree(-9.2, 7.1, 0.9);
  buildTree(9.5, 7.4, 1.02);
  const farmer = buildFarmer();
  const chicken = buildChicken();
  buildClouds();
  buildDecorFlowers();

  function layoutPlots(count) {
    plotGroup.clear();
    plotViews = [];
    raycastTargets = [];
    signatures = [];
    hoverIndex = -1;
    const cols = Math.ceil(Math.sqrt(count));
    const rows = Math.ceil(count / cols);
    const spacingX = cols > 4 ? 2.45 : 2.7;
    const spacingZ = rows > 3 ? 2.4 : 2.55;
    const startX = -((cols - 1) * spacingX) / 2;
    const startZ = -((rows - 1) * spacingZ) / 2;

    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const base = new THREE.Group();
      base.position.set(startX + col * spacingX, 0.05, startZ + row * spacingZ);

      const under = mesh(new THREE.BoxGeometry(2.38, 0.13, 2.38), materials.soilDark, { receive: true });
      under.position.y = 0.06;
      base.add(under);
      const bed = mesh(new THREE.BoxGeometry(2.24, 0.26, 2.24), materials.soil, { receive: true });
      bed.position.y = 0.2;
      base.add(bed);

      const highlight = mesh(new THREE.BoxGeometry(2.48, 0.04, 2.48), materials.highlight);
      highlight.position.y = 0.35;
      highlight.visible = false;
      base.add(highlight);

      const cropAnchor = new THREE.Group();
      cropAnchor.position.y = 0.34;
      base.add(cropAnchor);

      const hit = mesh(new THREE.BoxGeometry(2.5, 1.8, 2.5), invisible);
      hit.position.y = 0.9;
      hit.userData.index = i;
      base.add(hit);
      raycastTargets.push(hit);

      plotGroup.add(base);
      plotViews.push({ base, cropAnchor, highlight, crop: null, sparkle: null });
    }
  }

  function addLeaves(group, style, height) {
    const leafCount = height > 0.8 ? 4 : 2;
    for (let k = 0; k < leafCount; k++) {
      const a = (k / leafCount) * TAU + 0.4;
      const leaf = mesh(new THREE.SphereGeometry(0.24, 8, 6), cropMat(style.leaf), { cast: true });
      leaf.scale.set(1, 0.22, 0.55);
      leaf.position.set(Math.cos(a) * 0.24, height * (0.34 + k * 0.09), Math.sin(a) * 0.24);
      leaf.rotation.y = -a;
      leaf.rotation.z = 0.18;
      group.add(leaf);
    }
  }

  function addFruits(group, style, height, ready) {
    const y = height * (ready ? 0.92 : 0.74);
    if (style.form === 'flower') {
      const center = mesh(new THREE.SphereGeometry(0.16, 10, 8), cropMat(0xf3b83f), { cast: true });
      center.position.y = y;
      group.add(center);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        const petal = mesh(new THREE.SphereGeometry(0.15, 8, 6), cropMat(0xffd864), { cast: true });
        petal.scale.set(1, 0.38, 0.72);
        petal.position.set(Math.cos(a) * 0.25, y, Math.sin(a) * 0.25);
        petal.rotation.y = -a;
        group.add(petal);
      }
      return;
    }
    for (let k = 0; k < style.count; k++) {
      const a = (k / style.count) * TAU + 0.5;
      const r = ready ? 0.32 : 0.2;
      let geo;
      if (style.form === 'root') geo = new THREE.ConeGeometry(0.16, 0.42, 8);
      else if (style.form === 'cone') geo = new THREE.ConeGeometry(0.14, 0.42, 8);
      else geo = new THREE.SphereGeometry(0.18, 10, 8);
      const fruit = mesh(geo, cropMat(style.fruit), { cast: true });
      fruit.position.set(Math.cos(a) * r, y + (k % 2) * 0.08, Math.sin(a) * r);
      if (style.form === 'root') fruit.rotation.x = Math.PI;
      group.add(fruit);
    }
  }

  function buildCrop(cropId, stage, watered) {
    const g = new THREE.Group();
    const style = CROP_STYLE[cropId] || CROP_STYLE.carrot;

    if (stage === 3) {
      for (let k = 0; k < 3; k++) {
        const stem = mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.5 + k * 0.1, 5), materials.soilDark, { cast: true });
        stem.position.set((k - 1) * 0.22, 0.24 + k * 0.03, (k % 2) * 0.15);
        stem.rotation.z = (k - 1) * 0.45;
        g.add(stem);
      }
      return { group: g, sparkle: null };
    }

    const height = stage === 0 ? 0.42 : stage === 1 ? 0.78 : 1.06;
    const stem = mesh(new THREE.CylinderGeometry(0.045, 0.075, height, 6), cropMat(style.leaf), { cast: true });
    stem.position.y = height / 2;
    g.add(stem);
    addLeaves(g, style, height);
    if (stage === 2) addFruits(g, style, height, true);
    else if (stage === 1 && style.form !== 'flower') addFruits(g, style, height, false);

    if (watered) {
      const ring = mesh(new THREE.TorusGeometry(0.55, 0.045, 6, 18), new THREE.MeshStandardMaterial({ color: 0x5cbfe8, transparent: true, opacity: 0.65, roughness: 0.4 }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      g.add(ring);
    }

    let sparkle = null;
    if (stage === 2) {
      sparkle = mesh(new THREE.OctahedronGeometry(0.13), new THREE.MeshStandardMaterial({ color: 0xffe27a, emissive: 0xffb52e, emissiveIntensity: 0.8, flatShading: true }));
      sparkle.position.y = height + 0.42;
      g.add(sparkle);
    }
    return { group: g, sparkle };
  }

  function stageFor(p) {
    if (!p) return -1;
    if (p.dead) return 3;
    const total = Math.max(1, p.readyAt - p.planted);
    const progress = clamp((Date.now() - p.planted) / total, 0, 1);
    if (progress >= 1) return 2;
    return progress > 0.5 ? 1 : 0;
  }

  function signatureFor(p) {
    if (!p) return 'empty';
    return `${p.crop}|${stageFor(p)}|${p.watered ? 1 : 0}`;
  }

  function applySeason(index) {
    const theme = THEMES[index];
    scene.background = new THREE.Color(theme.sky);
    if (!scene.fog) scene.fog = new THREE.Fog(theme.fog, 18, 48);
    else scene.fog.color.set(theme.fog);
    hemi.color.set(theme.hemiSky);
    hemi.groundColor.set(theme.hemiGround);
    sun.color.set(theme.sun);
    sun.intensity = theme.sunPower;
    materials.grass.color.set(theme.grass);
    materials.side.color.set(theme.side);
    materials.treeLeaf.color.set(theme.leaf);
    buildParticles(theme);
    appliedSeason = index;
  }

  function buildParticles(theme) {
    if (particles) {
      scene.remove(particles);
      particles.geometry.dispose();
      particles.material.dispose();
    }
    const count = 150;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 24;
      positions[i * 3 + 1] = Math.random() * 8 + 0.4;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 22;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: theme.particle, size: theme.particleSize, transparent: true, opacity: 0.82, depthWrite: false });
    particles = new THREE.Points(geo, mat);
    particles.userData = { speed: theme.particleSpeed, drift: indexSeasonDrift(theme) };
    scene.add(particles);
  }

  function indexSeasonDrift(theme) {
    return theme.particleSpeed * 0.45;
  }

  function updateParticles(dt) {
    if (!particles) return;
    const pos = particles.geometry.attributes.position;
    const speed = particles.userData.speed;
    const drift = particles.userData.drift;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - speed * dt;
      let x = pos.getX(i) + Math.sin(Date.now() * 0.001 + i) * drift * dt;
      if (y < 0.1) y = 8;
      if (x > 12) x = -12;
      if (x < -12) x = 12;
      pos.setY(i, y);
      pos.setX(i, x);
    }
    pos.needsUpdate = true;
  }

  function burstAt(index, color, count = 12) {
    const view = plotViews[index];
    if (!view) return;
    for (let i = 0; i < count; i++) {
      const p = mesh(new THREE.OctahedronGeometry(0.08 + Math.random() * 0.05), cropMat(color));
      p.position.copy(view.base.position).add(new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.7, (Math.random() - 0.5) * 0.7));
      scene.add(p);
      effects.push({
        type: 'burst', obj: p, age: 0, life: 0.75 + Math.random() * 0.35,
        vel: new THREE.Vector3((Math.random() - 0.5) * 2.6, 1.4 + Math.random() * 1.6, (Math.random() - 0.5) * 2.6),
        spin: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6)
      });
    }
  }

  function createFox() {
    const g = new THREE.Group();
    const body = mesh(new THREE.SphereGeometry(0.38, 10, 8), materials.fox, { cast: true });
    body.scale.set(1.35, 0.8, 0.9);
    body.position.y = 0.42;
    g.add(body);
    const head = mesh(new THREE.SphereGeometry(0.27, 10, 8), materials.fox, { cast: true });
    head.position.set(0.48, 0.68, 0);
    g.add(head);
    const snout = mesh(new THREE.ConeGeometry(0.12, 0.34, 7), materials.fox, { cast: true });
    snout.position.set(0.74, 0.62, 0);
    snout.rotation.z = -Math.PI / 2;
    g.add(snout);
    [-1, 1].forEach(s => {
      const ear = mesh(new THREE.ConeGeometry(0.12, 0.28, 5), materials.fox, { cast: true });
      ear.position.set(0.42, 0.96, s * 0.14);
      g.add(ear);
    });
    const tail = mesh(new THREE.ConeGeometry(0.19, 0.72, 8), materials.fox, { cast: true });
    tail.position.set(-0.66, 0.62, 0);
    tail.rotation.z = Math.PI / 2.6;
    g.add(tail);
    const tip = mesh(new THREE.SphereGeometry(0.15, 8, 6), materials.white, { cast: true });
    tip.position.set(-0.95, 0.82, 0);
    g.add(tip);
    return { group: g, tail };
  }

  function theftAt(index) {
    const view = plotViews[index];
    if (!view) return;
    const { group } = createFox();
    const start = view.base.position.clone().add(new THREE.Vector3(8, 0.1, 6));
    group.position.copy(start);
    scene.add(group);
    effects.push({ type: 'fox', obj: group, age: 0, life: 2.1, start, target: view.base.position.clone() });
    burstAt(index, 0xd98243, 8);
  }

  function updateEffects(dt) {
    for (let i = effects.length - 1; i >= 0; i--) {
      const fx = effects[i];
      fx.age += dt;
      const t = fx.age / fx.life;
      if (fx.type === 'burst') {
        fx.vel.y -= 3.4 * dt;
        fx.obj.position.addScaledVector(fx.vel, dt);
        fx.obj.rotation.x += fx.spin.x * dt;
        fx.obj.rotation.y += fx.spin.y * dt;
        fx.obj.scale.setScalar(Math.max(0.01, 1 - t));
      } else if (fx.type === 'fox') {
        const phase = t < 0.45 ? t / 0.45 : (t - 0.45) / 0.55;
        const from = t < 0.45 ? fx.start : fx.target;
        const to = t < 0.45 ? fx.target : fx.start.clone().add(new THREE.Vector3(-3, 0, 3));
        fx.obj.position.lerpVectors(from, to, phase);
        fx.obj.position.y = 0.12 + Math.abs(Math.sin(fx.age * 12)) * 0.14;
        fx.obj.rotation.y = Math.atan2(to.z - from.z, to.x - from.x) * -1;
      }
      if (t >= 1) {
        scene.remove(fx.obj);
        effects.splice(i, 1);
      }
    }
  }

  function sync(state) {
    if (plotViews.length !== state.plotCount) layoutPlots(state.plotCount);
    const season = getSeasonIndex ? getSeasonIndex() : Math.floor((Date.now() - state.seasonStarted) / (7 * 86400000)) % 4;
    if (season !== appliedSeason) applySeason(season);

    state.crops.forEach((p, i) => {
      const view = plotViews[i];
      if (!view) return;
      const sig = signatureFor(p);
      if (sig === signatures[i]) return;
      if (view.crop) view.cropAnchor.remove(view.crop);
      view.sparkle = null;
      if (p) {
        const built = buildCrop(p.crop, stageFor(p), p.watered);
        view.crop = built.group;
        view.sparkle = built.sparkle;
        view.cropAnchor.add(view.crop);
      } else {
        view.crop = null;
      }
      signatures[i] = sig;
    });
  }

  function updateHighlights() {
    plotViews.forEach((v, i) => { v.highlight.visible = i === hoverIndex; });
    renderer.domElement.style.cursor = hoverIndex >= 0 ? 'pointer' : 'grab';
  }

  function pick(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(raycastTargets, false);
    return hits.length ? hits[0].object.userData.index : -1;
  }

  const pointers = new Map();
  let moved = 0;
  let pinchDistance = 0;

  function pointerDistance() {
    const pts = [...pointers.values()];
    return pts.length < 2 ? 0 : Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  renderer.domElement.addEventListener('pointerdown', event => {
    renderer.domElement.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    moved = 0;
    if (pointers.size === 2) pinchDistance = pointerDistance();
  });

  renderer.domElement.addEventListener('pointermove', event => {
    const prev = pointers.get(event.pointerId);
    if (prev) {
      const dx = event.clientX - prev.x;
      const dy = event.clientY - prev.y;
      prev.x = event.clientX;
      prev.y = event.clientY;
      if (pointers.size === 1) {
        moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 5) {
          azimuth -= dx * 0.006;
          polar = clamp(polar - dy * 0.005, 0.42, 1.24);
        }
      } else if (pointers.size === 2 && pinchDistance > 0) {
        const distance = pointerDistance();
        zoom = clamp(zoom * (distance / pinchDistance), 0.7, 1.75);
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
        pinchDistance = distance;
      }
    }
    const next = pick(event);
    if (next !== hoverIndex) { hoverIndex = next; updateHighlights(); }
  });

  renderer.domElement.addEventListener('pointerup', event => {
    const wasSingle = pointers.size === 1;
    const index = pick(event);
    pointers.delete(event.pointerId);
    if (wasSingle && moved < 8 && index >= 0 && typeof onPlotClick === 'function') onPlotClick(index);
    if (pointers.size === 1) moved = 0;
    if (pointers.size < 2) pinchDistance = 0;
  });

  renderer.domElement.addEventListener('pointercancel', event => {
    pointers.delete(event.pointerId);
    pinchDistance = 0;
  });

  renderer.domElement.addEventListener('pointerleave', () => {
    hoverIndex = -1;
    updateHighlights();
  });

  renderer.domElement.addEventListener('wheel', event => {
    event.preventDefault();
    zoom = clamp(zoom * (event.deltaY > 0 ? 0.92 : 1.08), 0.7, 1.75);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  }, { passive: false });

  function resize() {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const aspect = width / height;
    const view = 16;
    camera.left = -view * aspect / 2;
    camera.right = view * aspect / 2;
    camera.top = view / 2;
    camera.bottom = -view / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  new ResizeObserver(resize).observe(container);
  resize();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = Date.now();

    const radius = 24;
    camera.position.set(
      target.x + radius * Math.sin(polar) * Math.sin(azimuth),
      target.y + radius * Math.cos(polar),
      target.z + radius * Math.sin(polar) * Math.cos(azimuth)
    );
    camera.lookAt(target);

    const state = getState();
    plotViews.forEach((v, i) => {
      const p = state && state.crops && state.crops[i];
      if (p && !p.dead) {
        const progress = clamp((t - p.planted) / Math.max(1, p.readyAt - p.planted), 0, 1);
        v.cropAnchor.scale.setScalar(0.62 + progress * 0.38);
      }
      if (v.sparkle) {
        v.sparkle.rotation.y += dt * 1.8;
        v.sparkle.position.y += Math.sin(t * 0.004 + i) * 0.0015;
      }
    });

    farmer.position.y = 0.05 + Math.sin(t * 0.0022) * 0.035;
    farmer.rotation.y = 0.55 + Math.sin(t * 0.0009) * 0.08;
    chicken.position.y = 0.05 + Math.abs(Math.sin(t * 0.003)) * 0.07;
    chicken.rotation.x = Math.sin(t * 0.004) * 0.12;

    clouds.forEach(c => {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 15) c.group.position.x = -15;
    });

    updateParticles(dt);
    updateEffects(dt);
    renderer.render(scene, camera);
  }
  animate();

  return {
    sync,
    plant(i) { burstAt(i, 0x7fce5c, 8); },
    harvest(i) {
      const p = getState()?.crops?.[i];
      const color = p ? (CROP_STYLE[p.crop]?.fruit || 0xffd166) : 0xffd166;
      burstAt(i, color, 14);
    },
    water(i) { burstAt(i, 0x5cbfe8, 10); },
    theft(i) { theftAt(i); },
    resetView() { azimuth = -0.72; polar = 0.96; zoom = 1; camera.zoom = 1; camera.updateProjectionMatrix(); }
  };
}
