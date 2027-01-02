import * as THREE from 'three';
import { QUESTIONS } from './questions.js';
import { VOICE_MP3_B64, VOICE_INDEX } from './voice/voice_data.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const $ = (id) => document.getElementById(id);

// ---------- Map ----------
const MAP = [
  "#########################",
  "#...........#...........#",
  "#..$........#........$..#",
  "#...........D...........#",
  "#.....###...#...###.....#",
  "#.....#.........#.......#",
  "#..$..#.........#....$..#",
  "####.###.........###.####",
  "#.......................#",
  "#....#####.....#####....#",
  "#....#.............#....#",
  "#.$..#......#......#..$.#",
  "#....#.............#....#",
  "###.###....###.....###.##",
  "#.......................#",
  "#..........EEE..........#",
  "#########################"
];

const ROWS = MAP.length;
const COLS = MAP[0].length;
const TS = 2.4;
const WH = 3.4;

const wx = (c) => (c - (COLS - 1) / 2) * TS;
const wz = (r) => (r - (ROWS - 1) / 2) * TS;
const cell = (c, r) => (r < 0 || c < 0 || r >= ROWS || c >= COLS ? '#' : MAP[r][c]);
let doorsLocked = false;
const solid = (c, r) => {
  const ch = cell(c, r);
  return ch === '#' || (ch === 'D' && doorsLocked);
};

// ---------- Renderer & Environment (TiFtesla-grade PBR) ----------
const canvas = $('world');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.24;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#16203a');
scene.fog = new THREE.Fog('#16203a', 32, 82);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(52, 1, 0.15, 160);

// ---------- Lighting (bright, readable night museum) ----------
const hemi = new THREE.HemisphereLight('#d6e5ff', '#3c3448', 1.65);
scene.add(hemi);

const moon = new THREE.DirectionalLight('#e8f1ff', 2.2);
moon.position.set(-14, 28, 12);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
Object.assign(moon.shadow.camera, { left: -36, right: 36, top: 28, bottom: -28, near: 2, far: 78 });
moon.shadow.bias = -0.0006;
moon.shadow.normalBias = 0.03;
scene.add(moon);

const fillLight = new THREE.DirectionalLight('#ffdcb0', 0.65);
fillLight.position.set(16, 14, -12);
scene.add(fillLight);

// Warm gallery ambient point lights in key rooms
const galleryLights = [
  [wx(6), 4.6, wz(3), '#ffe3b8', 14, 18],
  [wx(18), 4.6, wz(3), '#ffe3b8', 14, 18],
  [wx(12), 4.8, wz(8), '#dce8ff', 16, 22],
  [wx(12), 4.6, wz(14), '#ffe0b5', 14, 18],
];
for (const [lx, ly, lz, col, inten, dist] of galleryLights) {
  const pl = new THREE.PointLight(col, inten, dist, 1.4);
  pl.position.set(lx, ly, lz);
  scene.add(pl);
}

// ---------- Procedural PBR Textures ----------
function makeMarbleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  // Light slate & cream checkerboard marble
  const tile = 256;
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const light = (tx + ty) % 2 === 0;
      g.fillStyle = light ? '#465273' : '#353f5c';
      g.fillRect(tx * tile, ty * tile, tile, tile);
      // Subtle marble veins
      g.strokeStyle = light ? 'rgba(220,232,255,0.14)' : 'rgba(150,175,220,0.10)';
      g.lineWidth = 2;
      for (let v = 0; v < 5; v++) {
        g.beginPath();
        let px = tx * tile + (v * 53) % tile;
        let py = ty * tile;
        g.moveTo(px, py);
        for (let s = 1; s <= 4; s++) {
          px += Math.sin(v * 2.1 + s) * 28;
          py = ty * tile + (s * tile) / 4;
          g.lineTo(px, py);
        }
        g.stroke();
      }
      // Subtle gold/dark grout border
      g.strokeStyle = 'rgba(20,26,44,0.55)';
      g.lineWidth = 4;
      g.strokeRect(tx * tile + 2, ty * tile + 2, tile - 4, tile - 4);
      g.strokeStyle = 'rgba(214,184,116,0.16)';
      g.lineWidth = 1.5;
      g.strokeRect(tx * tile + 10, ty * tile + 10, tile - 20, tile - 20);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(COLS / 2, ROWS / 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeWallTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  // Upper museum plaster
  g.fillStyle = '#5d6b8f';
  g.fillRect(0, 0, 256, 175);
  // Lower wainscoting
  g.fillStyle = '#3d4868';
  g.fillRect(0, 175, 256, 81);
  // Chair rail molding
  g.fillStyle = '#8b99bd';
  g.fillRect(0, 170, 256, 8);
  // Baseboard
  g.fillStyle = '#252d44';
  g.fillRect(0, 236, 256, 20);
  // Subtle recessed architectural panels
  g.strokeStyle = 'rgba(255,255,255,0.14)';
  g.lineWidth = 3;
  g.strokeRect(20, 22, 216, 132);
  g.strokeStyle = 'rgba(15,20,38,0.28)';
  g.strokeRect(24, 188, 96, 38);
  g.strokeRect(136, 188, 96, 38);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePaintingTexture(idx) {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 128;
  const g = c.getContext('2d');
  const palettes = [
    ['#1e2e5c', '#f2c14e', '#e76f51', '#8ecae6'],
    ['#2b1e4a', '#ff93c2', '#61ffdf', '#ffd166'],
    ['#183a37', '#efd6ac', '#c44900', '#432534'],
    ['#1d3557', '#e63946', '#f1faee', '#a8dadc'],
    ['#2a2d43', '#ffce86', '#9b72cf', '#56cfe1'],
  ];
  const pal = palettes[idx % palettes.length];
  const grd = g.createLinearGradient(0, 0, 192, 128);
  grd.addColorStop(0, pal[0]);
  grd.addColorStop(1, pal[3]);
  g.fillStyle = grd;
  g.fillRect(0, 0, 192, 128);

  if (idx % 3 === 0) {
    // Moonlit hills
    g.fillStyle = pal[1];
    g.beginPath(); g.arc(140, 38, 22, 0, Math.PI * 2); g.fill();
    g.fillStyle = pal[2];
    g.beginPath(); g.moveTo(0, 128); g.quadraticCurveTo(60, 55, 130, 100); g.lineTo(192, 72); g.lineTo(192, 128); g.fill();
  } else if (idx % 3 === 1) {
    // Modernist geometric
    g.fillStyle = pal[1]; g.fillRect(24, 20, 62, 86);
    g.fillStyle = pal[2]; g.beginPath(); g.arc(124, 64, 34, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff8'; g.lineWidth = 4; g.strokeRect(50, 35, 90, 58);
  } else {
    // Classical bust silhouette
    g.fillStyle = pal[1]; g.beginPath(); g.arc(96, 48, 22, 0, Math.PI * 2); g.fill();
    g.fillStyle = pal[2]; g.beginPath(); g.ellipse(96, 106, 44, 32, 0, Math.PI, 0); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- Floor & Carpets ----------
const floorMat = new THREE.MeshPhysicalMaterial({
  map: makeMarbleTexture(),
  roughness: 0.28,
  metalness: 0.12,
  clearcoat: 0.35,
  clearcoatRoughness: 0.22,
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(COLS * TS + 6, ROWS * TS + 6), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Red velvet museum carpets with gold border
function addCarpet(x, z, w, d) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.025, d),
    new THREE.MeshStandardMaterial({ color: '#7d1c30', roughness: 0.88 })
  );
  base.receiveShadow = true;
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.18, 0.018, d + 0.18),
    new THREE.MeshStandardMaterial({ color: '#d4af5a', metalness: 0.55, roughness: 0.35 })
  );
  trim.receiveShadow = true;
  g.add(trim, base);
  g.position.set(x, 0.012, z);
  scene.add(g);
}
addCarpet(wx(12), wz(8), 20 * TS, 1.5);
addCarpet(wx(12), wz(14), 16 * TS, 1.5);
addCarpet(wx(12), wz(5.5), 1.6, 5 * TS);

// ---------- Museum Walls, Moldings, Windows, Columns & Paintings ----------
const wallCells = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    if (MAP[r][c] === '#') wallCells.push([c, r]);
  }
}

const wallTex = makeWallTexture();
const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.65, metalness: 0.05 });
const crownMat = new THREE.MeshStandardMaterial({ color: '#c8b48a', metalness: 0.35, roughness: 0.42 });

const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(TS, WH, TS), wallMat, wallCells.length);
const crowns = new THREE.InstancedMesh(new THREE.BoxGeometry(TS * 1.03, 0.22, TS * 1.03), crownMat, wallCells.length);
const M4 = new THREE.Matrix4();
wallCells.forEach(([c, r], i) => {
  M4.makeTranslation(wx(c), WH / 2, wz(r));
  walls.setMatrixAt(i, M4);
  M4.makeTranslation(wx(c), WH + 0.08, wz(r));
  crowns.setMatrixAt(i, M4);
});
walls.castShadow = true;
walls.receiveShadow = true;
scene.add(walls, crowns);

// Fluted marble columns at gallery intersections
const colMat = new THREE.MeshPhysicalMaterial({ color: '#dfd9cc', roughness: 0.38, metalness: 0.08, clearcoat: 0.2 });
const goldMat = new THREE.MeshStandardMaterial({ color: '#d9b566', metalness: 0.78, roughness: 0.26 });
const colCoords = [
  [5, 8], [19, 8], [9, 8], [15, 8],
  [5, 14], [19, 14], [8, 14], [16, 14],
  [9, 2], [15, 2],
];
for (const [cc, cr] of colCoords) {
  if (cell(cc, cr) !== '.') continue;
  const x = wx(cc) + (cc < 12 ? -0.82 : 0.82);
  const z = wz(cr) + (cr < 10 ? -0.82 : 0.82);
  const cg = new THREE.Group();
  cg.position.set(x, 0, z);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.56), colMat);
  plinth.position.y = 0.14; plinth.castShadow = plinth.receiveShadow = true;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, WH - 0.5, 12), colMat);
  shaft.position.y = WH / 2; shaft.castShadow = shaft.receiveShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.56), goldMat);
  cap.position.y = WH - 0.11;
  cg.add(plinth, shaft, cap);
  scene.add(cg);
}

// Moonlit tall arched windows on north wall + soft light pools
const winMat = new THREE.MeshStandardMaterial({
  color: '#b8d4ff',
  emissive: '#78abff',
  emissiveIntensity: 1.15,
  roughness: 0.2,
});
const frameDarkMat = new THREE.MeshStandardMaterial({ color: '#222a40', metalness: 0.5, roughness: 0.4 });
for (const c of [4, 8, 16, 20]) {
  const wg = new THREE.Group();
  wg.position.set(wx(c), 1.9, wz(0) + TS / 2 + 0.03);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.0), winMat);
  const border = new THREE.Mesh(new THREE.BoxGeometry(1.66, 2.16, 0.05), frameDarkMat);
  border.position.z = -0.03;
  const barV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.0, 0.06), frameDarkMat);
  const barH = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.06), frameDarkMat);
  wg.add(border, pane, barV, barH);
  scene.add(wg);

  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 2.6),
    new THREE.MeshBasicMaterial({ color: '#9ec5ff', transparent: true, opacity: 0.13, depthWrite: false })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(wx(c), 0.02, wz(1) + 0.2);
  scene.add(pool);
}

// Ornate framed paintings with brass picture lights
let paintIdx = 0;
const paintingSpots = [
  [2, 0, 1], [6, 0, 1], [10, 0, 1], [14, 0, 1], [18, 0, 1], [22, 0, 1],
  [7, 9, -1], [17, 9, -1], [12, 13, 1],
];
for (const [c, r, dirZ] of paintingSpots) {
  if (cell(c, r) !== '#') continue;
  const pg = new THREE.Group();
  pg.position.set(wx(c), 1.95, wz(r) + dirZ * (TS / 2 + 0.04));
  if (dirZ < 0) pg.rotation.y = Math.PI;
  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(1.65, 1.1),
    new THREE.MeshStandardMaterial({ map: makePaintingTexture(paintIdx++), roughness: 0.45 })
  );
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.32, 0.08), goldMat);
  frame.position.z = -0.045;
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.16), goldMat);
  lamp.position.set(0, 0.78, 0.08);
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.55, 0.06),
    new THREE.MeshBasicMaterial({ color: '#fff0c8' })
  );
  glow.position.set(0, 0.73, 0.1);
  glow.rotation.x = Math.PI / 2;
  pg.add(frame, art, lamp, glow);
  scene.add(pg);
}

// Security Doors (lock during alarm)
const doorMeshes = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    if (MAP[r][c] === 'D') {
      const horiz = cell(c - 1, r) === '#' || cell(c + 1, r) === '#';
      const dg = new THREE.Group();
      dg.position.set(wx(c), 0, wz(r));
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(horiz ? TS : 0.24, WH - 0.1, horiz ? 0.24 : TS),
        new THREE.MeshPhysicalMaterial({
          color: '#ff4252',
          emissive: '#ff1830',
          emissiveIntensity: 0.85,
          transparent: true,
          opacity: 0.62,
          roughness: 0.15,
        })
      );
      panel.position.y = (WH - 0.1) / 2;
      dg.add(panel);
      dg.visible = false;
      scene.add(dg);
      doorMeshes.push(dg);
    }
  }
}

// Fire Exit ("IEȘIRE")
const exitCells = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    if (MAP[r][c] === 'E') exitCells.push([c, r]);
  }
}
const exitCenterX = exitCells.reduce((s, [c]) => s + wx(c), 0) / exitCells.length;
const exitCenterZ = wz(exitCells[0][1]);
const exitMat = new THREE.MeshStandardMaterial({
  color: '#ff5358',
  emissive: '#ff2030',
  emissiveIntensity: 0.9,
  roughness: 0.3,
});
const exitPad = new THREE.Mesh(new THREE.BoxGeometry(exitCells.length * TS, 0.1, TS * 0.85), exitMat);
exitPad.position.set(exitCenterX, 0.05, exitCenterZ);
scene.add(exitPad);

const exitSign = (() => {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 72;
  const g = c.getContext('2d');
  g.fillStyle = '#0c4424'; g.fillRect(0, 0, 256, 72);
  g.strokeStyle = '#7dffb0'; g.lineWidth = 6; g.strokeRect(4, 4, 248, 64);
  g.fillStyle = '#8affba'; g.font = 'bold 42px Arial'; g.textAlign = 'center';
  g.fillText('IEȘIRE', 128, 51);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
  s.scale.set(2.8, 0.78, 1);
  s.position.set(exitCenterX, 2.9, exitCenterZ + 0.5);
  scene.add(s);
  return s;
})();
const exitLight = new THREE.PointLight('#ff3040', 10, 12);
exitLight.position.set(exitCenterX, 2.2, exitCenterZ - 0.6);
scene.add(exitLight);

// ---------- Articulated 3D Characters (Thief & Guards) ----------
function buildCharacter(opts) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: '#f0c7a4', roughness: 0.6 });
  const jacketMat = new THREE.MeshPhysicalMaterial({
    color: opts.jacket,
    roughness: 0.45,
    metalness: 0.12,
    clearcoat: 0.18,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: opts.pants, roughness: 0.7 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: opts.accent,
    emissive: opts.accentGlow || '#000000',
    emissiveIntensity: opts.accentGlow ? 0.55 : 0,
    roughness: 0.35,
    metalness: 0.3,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#e6ecf5', roughness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#141824', roughness: 0.6 });

  // Legs (pivoted at hip y = 0.78)
  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.16, 0.78, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.42, 4, 10), pantsMat);
    thigh.position.y = -0.32;
    thigh.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.31), shoeMat);
    shoe.position.set(0, -0.68, 0.05);
    shoe.castShadow = true;
    const toe = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.06, 0.32), darkMat);
    toe.position.set(0, -0.72, 0.05);
    hip.add(thigh, shoe, toe);
    return hip;
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);
  bodyPivot.add(legL, legR);

  // Torso (y = 0.78 .. 1.48)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.8;
  bodyPivot.add(torsoGroup);

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.38, 6, 12), jacketMat);
  chest.position.y = 0.34;
  chest.scale.set(1.06, 1, 0.84);
  chest.castShadow = true;
  torsoGroup.add(chest);

  // Utility belt
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.1, 14), accentMat);
  belt.position.y = 0.08;
  torsoGroup.add(belt);

  // Collar / scarf or badge
  if (opts.isThief) {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.065, 8, 16), accentMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.62;
    torsoGroup.add(scarf);

    // Glowing back stripe so thief is unmistakable from 3rd-person chase camera
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.06), accentMat);
    stripe.position.set(0, 0.35, -0.23);
    torsoGroup.add(stripe);
  } else {
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.05), accentMat);
    badge.position.set(-0.14, 0.44, 0.23);
    torsoGroup.add(badge);
    const epL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.14), accentMat);
    epL.position.set(-0.27, 0.57, 0);
    const epR = epL.clone(); epR.position.x = 0.27;
    torsoGroup.add(epL, epR);
  }

  // Arms (pivoted at shoulder)
  function makeArm(side) {
    const sh = new THREE.Group();
    sh.position.set(side * 0.34, 0.55, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.36, 4, 8), jacketMat);
    sleeve.position.y = -0.22;
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), opts.isThief ? darkMat : skinMat);
    hand.position.y = -0.46;
    sh.add(sleeve, hand);
    return sh;
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);
  torsoGroup.add(armL, armR);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.82;
  torsoGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  if (opts.isThief) {
    // Classic domino mask + crisp white eyes + knit beanie
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.22), darkMat);
    mask.position.set(0, 0.02, 0.11);
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.03), eyeMat);
    eyeL.position.set(-0.08, 0.02, 0.22);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.08;
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.235, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), darkMat);
    beanie.position.y = 0.04;
    const beanieRim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 16), accentMat);
    beanieRim.rotation.x = Math.PI / 2;
    beanieRim.position.y = 0.09;
    headGroup.add(mask, eyeL, eyeR, beanie, beanieRim);
  } else {
    // Guard peaked cap + sunglasses/eyes
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.14, 14), jacketMat);
    capTop.position.y = 0.17;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.22), darkMat);
    visor.position.set(0, 0.11, 0.18);
    const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.045, 14), accentMat);
    capBand.position.y = 0.12;
    headGroup.add(capTop, visor, capBand);

    // Flashlight in right hand
    const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.26, 8), darkMat);
    torch.rotation.x = Math.PI / 2;
    torch.position.set(0, -0.45, 0.14);
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.042, 8), new THREE.MeshBasicMaterial({ color: '#fff4c2' }));
    bulb.position.set(0, -0.45, 0.275);
    armR.add(torch, bulb);
  }

  return { root, bodyPivot, torsoGroup, headGroup, legL, legR, armL, armR };
}

function animateChar(ch, phase, speedNorm, crouched, isGuard) {
  const swing = Math.sin(phase) * 0.72 * speedNorm;
  ch.legL.rotation.x = swing;
  ch.legR.rotation.x = -swing;
  ch.armL.rotation.x = -swing * 0.85;
  ch.armR.rotation.x = isGuard ? -0.95 + swing * 0.15 : swing * 0.85;
  const bob = Math.abs(Math.sin(phase)) * 0.07 * speedNorm;
  ch.bodyPivot.position.y = (crouched ? -0.24 : 0) + bob;
  ch.torsoGroup.rotation.x = crouched ? 0.34 : speedNorm * 0.12;
  ch.headGroup.rotation.x = crouched ? -0.25 : 0;
}

// Build Player Thief
const thief = buildCharacter({
  isThief: true,
  jacket: '#2d374e',
  pants: '#1d2436',
  accent: '#61ffdf',
  accentGlow: '#24b89c',
});
thief.root.scale.setScalar(1.08);
scene.add(thief.root);

// Stylized cinched loot sack with gold rope tie on thief's back (grows as you steal)
const bag = new THREE.Group();
bag.position.set(0, 0.34, -0.33);
const sackMat = new THREE.MeshStandardMaterial({ color: '#784c24', roughness: 0.78 });
const sackBody = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 1), sackMat);
sackBody.scale.set(0.95, 1.08, 0.78);
sackBody.castShadow = true;
const sackTie = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 12), goldMat);
sackTie.rotation.x = Math.PI / 2;
sackTie.position.y = 0.21;
const sackTop = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 8), sackMat);
sackTop.rotation.x = Math.PI;
sackTop.position.y = 0.27;
bag.add(sackBody, sackTie, sackTop);
thief.torsoGroup.add(bag);

// Subtle cyan ground ring + dedicated rim light so thief is ALWAYS crisp and readable
const playerRing = new THREE.Mesh(
  new THREE.RingGeometry(0.45, 0.58, 28),
  new THREE.MeshBasicMaterial({ color: '#61ffdf', transparent: true, opacity: 0.7, side: THREE.DoubleSide })
);
playerRing.rotation.x = -Math.PI / 2;
playerRing.position.y = 0.035;
thief.root.add(playerRing);

const playerRimLight = new THREE.PointLight('#88ffea', 3.2, 6.5, 1.5);
playerRimLight.position.set(0, 2.2, 0.3);
thief.root.add(playerRimLight);

// ---------- Treasures in Glass Display Cases ----------
const lootDefs = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    if (MAP[r][c] === '$') lootDefs.push([c, r]);
  }
}
const lootNames = [
  'Diamantul Aurora',
  'Rubinul Nopții',
  'Coroana de Aur',
  'Safirul Albastru',
  'Ametistul Regal',
  'Ochiul Dragonului',
];
const lootColors = ['#61ffdf', '#ff6fa5', '#ffd166', '#6da8ff', '#c78dff', '#ff825c'];
const lootValues = [1200, 900, 1500, 800, 2000, 1100];

const glassCaseMat = new THREE.MeshPhysicalMaterial({
  color: '#d8f0ff',
  roughness: 0.08,
  metalness: 0.05,
  transparent: true,
  opacity: 0.28,
  clearcoat: 1,
  clearcoatRoughness: 0.05,
});

const markersEl = $('markers');
const loot = lootDefs.map(([c, r], i) => {
  const g = new THREE.Group();
  g.position.set(wx(c), 0, wz(r));

  // Tiered marble & brass pedestal
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.18, 1.18), colMat);
  base.position.y = 0.09; base.castShadow = base.receiveShadow = true;
  const ped = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.88, 0.92), colMat);
  ped.position.y = 0.58; ped.castShadow = ped.receiveShadow = true;
  const brass = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 1.02), goldMat);
  brass.position.y = 1.04;
  const cushion = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.1, 0.68),
    new THREE.MeshStandardMaterial({ color: '#7d1c30', roughness: 0.85 })
  );
  cushion.position.y = 1.12;

  // Glass vitrine
  const vitrine = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.95, 0.92), glassCaseMat);
  vitrine.position.y = 1.56;

  // Glowing faceted artifact
  let gemGeo;
  if (i === 2) gemGeo = new THREE.TorusKnotGeometry(0.22, 0.075, 48, 8);
  else if (i % 2 === 0) gemGeo = new THREE.OctahedronGeometry(0.32, 0);
  else gemGeo = new THREE.DodecahedronGeometry(0.3, 0);
  const gem = new THREE.Mesh(
    gemGeo,
    new THREE.MeshPhysicalMaterial({
      color: lootColors[i],
      emissive: lootColors[i],
      emissiveIntensity: 0.85,
      metalness: 0.25,
      roughness: 0.12,
      clearcoat: 1,
    })
  );
  gem.position.y = 1.55;
  gem.castShadow = true;

  // Pulsing floor ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.82, 1.04, 32),
    new THREE.MeshBasicMaterial({ color: lootColors[i], transparent: true, opacity: 0.62, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;

  // Dedicated warm/colored display light
  const spot = new THREE.PointLight(lootColors[i], 10, 9.5, 1.4);
  spot.position.set(0, 2.9, 0);

  g.add(base, ped, brass, cushion, vitrine, gem, ring, spot);
  scene.add(g);

  // On-screen marker element
  const mkr = document.createElement('div');
  mkr.className = 'mkr';
  mkr.style.borderColor = lootColors[i];
  markersEl.appendChild(mkr);

  return {
    c, r, g, gem, vitrine, ring, spot, mkr,
    taken: false,
    name: lootNames[i],
    value: lootValues[i],
    color: lootColors[i],
  };
});

// Exit on-screen marker
const exitMarker = document.createElement('div');
exitMarker.className = 'mkr exit';
exitMarker.style.display = 'none';
markersEl.appendChild(exitMarker);

// ---------- Guards with Flashlights & Vision Cones ----------
const guardPaths = [
  [[3, 1], [3, 5], [9, 5], [9, 1]],
  [[21, 1], [21, 5], [15, 5], [15, 1]],
  [[2, 8], [22, 8]],
  [[6, 10], [6, 12], [9, 12], [9, 10]],
  [[18, 10], [18, 12], [15, 12], [15, 10]],
  [[3, 14], [6, 14]],
];

function makeConeMesh(range, halfAngle, color) {
  const seg = 28;
  const geo = new THREE.BufferGeometry();
  const pos = [0, 0, 0];
  for (let i = 0; i <= seg; i++) {
    const a = -halfAngle + (2 * halfAngle * i) / seg;
    pos.push(Math.sin(a) * range, 0, Math.cos(a) * range);
  }
  const idx = [];
  for (let i = 1; i <= seg; i++) idx.push(0, i, i + 1);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })
  );
  mesh.position.y = 0.05;
  return mesh;
}

const GUARD_RANGE = 8.4;
const GUARD_HALF = 0.48;
const guards = guardPaths.map((path, i) => {
  const ch = buildCharacter({
    isThief: false,
    jacket: '#2852b5',
    pants: '#1a2747',
    accent: '#ffd166',
  });
  scene.add(ch.root);

  const cone = makeConeMesh(GUARD_RANGE, GUARD_HALF, '#ffe48c');
  ch.root.add(cone);

  // Subtle volumetric 3D flashlight beam
  const beamGeo = new THREE.ConeGeometry(1.5, 4.5, 14, 1, true);
  beamGeo.translate(0, -2.25, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      color: '#fff1b8',
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  beam.position.set(0.32, 1.15, 0.4);
  ch.root.add(beam);

  return {
    ch, cone, beam,
    path: path.map(([c, r]) => ({ x: wx(c), z: wz(r) })),
    i: 0, dir: 1,
    x: wx(path[0][0]), z: wz(path[0][1]),
    a: 0, phase: i * 1.3,
    speed: 2.0 + (i % 3) * 0.22,
    wait: 0, state: 'patrol', searchT: 0, stuck: 0, lastSeen: null,
  };
});

// ---------- Security Cameras ----------
const camDefs = [
  { c: 12, r: 1, base: Math.PI, sweep: 0.95 },
  { c: 1, r: 8, base: Math.PI / 2, sweep: 0.85 },
  { c: 23, r: 8, base: -Math.PI / 2, sweep: 0.85 },
  { c: 12, r: 14, base: 0, sweep: 0.95 },
];
const cams = camDefs.map((d, i) => {
  const g = new THREE.Group();
  g.position.set(wx(d.c), 0, wz(d.r));
  const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.35, 8), frameDarkMat);
  mount.position.y = 3.05;
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.3, 0.64),
    new THREE.MeshStandardMaterial({ color: '#d8e0f0', metalness: 0.55, roughness: 0.3 })
  );
  head.position.y = 2.85;
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff3048' }));
  lens.position.set(0, 2.85, 0.34);
  const cone = makeConeMesh(7.6, 0.42, '#ff6b78');
  g.add(mount, head, lens, cone);
  scene.add(g);
  return { g, cone, base: d.base, sweep: d.sweep, ph: i * 1.7, a: d.base, range: 7.6, half: 0.42 };
});

// ---------- Pulsing Laser Barriers ----------
const laserDefs = [
  { r: 8, c1: 10, c2: 14, ph: 0 },
  { r: 14, c1: 4, c2: 8, ph: 1.5 },
  { r: 14, c1: 16, c2: 20, ph: 3.0 },
];
const lasers = laserDefs.map((d) => {
  const g = new THREE.Group();
  const x1 = wx(d.c1), x2 = wx(d.c2), z = wz(d.r);
  for (const x of [x1, x2]) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.16, 1.5, 10),
      new THREE.MeshStandardMaterial({ color: '#455070', metalness: 0.7, roughness: 0.3 })
    );
    post.position.set(x, 0.75, z);
    post.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: '#ff3050' }));
    cap.position.set(x, 1.52, z);
    g.add(post, cap);
  }
  const beams = [];
  for (const y of [0.35, 0.8, 1.25]) {
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(x2 - x1, 0.055, 0.055),
      new THREE.MeshBasicMaterial({ color: '#ff4260' })
    );
    core.position.set((x1 + x2) / 2, y, z);
    const halo = new THREE.Mesh(
      new THREE.BoxGeometry(x2 - x1, 0.15, 0.15),
      new THREE.MeshBasicMaterial({ color: '#ff2040', transparent: true, opacity: 0.28, depthWrite: false })
    );
    halo.position.copy(core.position);
    g.add(core, halo);
    beams.push(core, halo);
  }
  scene.add(g);
  return { ...d, x1, x2, z, beams, on: true };
});

// ---------- Audio (WebAudio synthesized SFX) ----------
let AC = null;
let muted = false;
function getAudio() {
  if (!AC) {
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch {}
  }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, dur = 0.15, type = 'sine', vol = 0.14, slide = 0) {
  if (muted) return;
  const ac = getAudio();
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ac.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ac.currentTime + dur);
  g.gain.setValueAtTime(vol, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination);
  o.start();
  o.stop(ac.currentTime + dur);
}
const sfx = {
  pick() { tone(880, 0.12, 'triangle', 0.18); setTimeout(() => tone(1320, 0.22, 'triangle', 0.18), 85); },
  caught() { tone(290, 0.75, 'sawtooth', 0.15, -220); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.17), i * 130)); },
  step() { tone(95, 0.045, 'sine', 0.04); },
};


// ---------- Background ambience (real museum field recording) ----------
// Ambience: "Atmos Museum quiet MET NYC.wav" by v_hazard, Freesound, CC0.
const AMBIENCE_MP3_B64 = (document.getElementById('packed-ambience') || {}).textContent || '__AMBIENCE_B64__';
const AMBIENCE_VOL = 0.55;
let ambBuffer = null, ambSource = null, ambGain = null, masterGain = null;
let ambStarted = false, ambDecoding = false;
let ambDecodeState = 'idle';
let duckLevel = 1;

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function ensureMix() {
  const ac = getAudio();
  if (!ac || masterGain) return ac;
  masterGain = ac.createGain();
  masterGain.gain.value = muted ? 0 : 1;
  masterGain.connect(ac.destination);
  ambGain = ac.createGain();
  ambGain.gain.value = 0;
  ambGain.connect(masterGain);
  return ac;
}

function startAmbience() {
  const ac = ensureMix();
  if (!ac || ambStarted || ambDecoding) { if (ambSource) return; if (ambStarted) return; }
  ambDecoding = true;
  ambDecodeState = 'decoding';
  const bytes = b64ToBytes(AMBIENCE_MP3_B64);
  const done = (buf) => {
    ambDecoding = false;
    ambBuffer = buf;
    ambDecodeState = 'decoded';
    if (ambSource) return;
    ambSource = ac.createBufferSource();
    ambSource.buffer = buf;
    ambSource.loop = true;
    ambSource.connect(ambGain);
    ambSource.start();
    ambStarted = true;
    ambGain.gain.setTargetAtTime(AMBIENCE_VOL, ac.currentTime, 0.6);
  };
  const fail = (err) => { ambDecoding = false; ambDecodeState = 'error: ' + (err && err.message || err); };
  try {
    const pr = ac.decodeAudioData(bytes.buffer, done, fail);
    if (pr && pr.then) pr.then(done, fail);
  } catch (err) { fail(err); }
}

function updateAudioMix(dt) {
  if (!AC) return;
  if (ambGain && ambStarted) {
    const duckTarget = ttsSpeaking ? 0.28 : 1;
    duckLevel += (duckTarget - duckLevel) * Math.min(1, dt * 6);
    ambGain.gain.setTargetAtTime(AMBIENCE_VOL * duckLevel, AC.currentTime, 0.1);
  }
}

function applyMute() {
  if (masterGain && AC) masterGain.gain.setTargetAtTime(muted ? 0 : 1, AC.currentTime, 0.03);
  if (muted) stopSpeech();
}

function audioDebug() {
  return {
    decode: ambDecodeState,
    started: ambStarted,
    duration: ambBuffer ? ambBuffer.duration : 0,
    channels: ambBuffer ? ambBuffer.numberOfChannels : 0,
    sampleRate: ambBuffer ? ambBuffer.sampleRate : 0,
    ambGain: ambGain ? ambGain.gain.value : null,
    master: masterGain ? masterGain.gain.value : null,
    muted,
    ctx: AC ? AC.state : null,
    speaking: ttsSpeaking,
  };
}

// ---------- Quiz voice: pre-rendered Romanian male guard voice (Piper ro_RO-mihai-medium) ----------
// Clips are packed in one mono AAC file embedded as base64 and decoded lazily on the first quiz.
let ttsSpeaking = false;
let ttsVoice = null;
let ttsToken = 0;
const ttsLog = [];
let voiceBuffer = null;
let voiceState = 'idle'; // idle | decoding | ready | error
let voiceDecodePromise = null;
let voiceSources = [];
let voiceQueue = [];      // clip ids of the current utterance sequence
let voiceKind = null;     // 'quiz' | 'feedback'
let voicePending = null;  // sequence waiting for the decode
const voicePlayed = [];   // debug: clip ids actually started, in order

function refreshVoices() {
  try {
    const vs = window.speechSynthesis ? speechSynthesis.getVoices() : [];
    const ro = vs.filter((v) => /^ro/i.test(v.lang));
    const male = ro.find((v) => /male|b[aă]rbat|mihai|andrei|ionu[tț]|george|emil|masculin/i.test(v.name) && !/female/i.test(v.name));
    ttsVoice = male || ro.find((v) => /^ro[-_]RO$/i.test(v.lang)) || ro[0] || null;
  } catch { ttsVoice = null; }
}
if (typeof window !== 'undefined' && window.speechSynthesis) {
  refreshVoices();
  try { speechSynthesis.addEventListener('voiceschanged', refreshVoices); } catch { speechSynthesis.onvoiceschanged = refreshVoices; }
}

function ensureVoice() {
  if (voiceState === 'ready' || voiceState === 'error') return voiceDecodePromise || Promise.resolve();
  if (voiceDecodePromise) return voiceDecodePromise;
  const ac = ensureMix();
  if (!ac) { voiceState = 'error'; return Promise.resolve(); }
  voiceState = 'decoding';
  voiceDecodePromise = new Promise((resolve) => {
    const done = (buf) => {
      voiceBuffer = buf;
      voiceState = 'ready';
      resolve();
      if (voicePending) {
        const p = voicePending;
        voicePending = null;
        if (p.token === ttsToken && !muted) playVoiceClips(p.ids, p.token);
      }
    };
    const fail = () => {
      voiceState = 'error';
      resolve();
      if (voicePending) {
        const p = voicePending;
        voicePending = null;
        if (p.token === ttsToken && !muted) speakFallback(p.lines, p.token);
      }
    };
    try {
      const bytes = b64ToBytes((document.getElementById('packed-voice') || {}).textContent || VOICE_MP3_B64);
      const pr = ac.decodeAudioData(bytes.buffer, done, fail);
      if (pr && pr.then) pr.then(done, fail);
    } catch { fail(); }
  });
  return voiceDecodePromise;
}

function stopVoiceSources() {
  for (const src of voiceSources) {
    try { src.onended = null; src.stop(); } catch {}
    try { src.disconnect(); } catch {}
  }
  voiceSources = [];
}

function stopSpeech() {
  ttsToken++;
  ttsSpeaking = false;
  voicePending = null;
  voiceQueue = [];
  stopVoiceSources();
  try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch {}
}

// Last-resort fallback: browser speech synthesis, normal pitch and rate.
function speakFallback(lines, token) {
  if (muted || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') { ttsSpeaking = false; return; }
  refreshVoices();
  ttsSpeaking = true;
  lines.forEach((text, i) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ro-RO';
    if (ttsVoice) u.voice = ttsVoice;
    u.rate = 1;
    u.pitch = 1;
    u.volume = 1;
    ttsLog.push({ text, lang: u.lang, voice: ttsVoice ? ttsVoice.name : null, fallback: true });
    const last = i === lines.length - 1;
    u.onend = () => { if (token === ttsToken && last) ttsSpeaking = false; };
    u.onerror = () => { if (token === ttsToken) ttsSpeaking = false; };
    try { speechSynthesis.speak(u); } catch { ttsSpeaking = false; }
  });
}

function playVoiceClips(ids, token) {
  const ac = ensureMix();
  if (!ac || !voiceBuffer || muted || token !== ttsToken) { ttsSpeaking = false; return; }
  const sr = VOICE_INDEX.sr;
  const ratio = voiceBuffer.sampleRate / sr;
  let t = ac.currentTime + 0.06;
  const sources = [];
  ids.forEach((id) => {
    const c = VOICE_INDEX.clips[id];
    if (!c) return;
    const src = ac.createBufferSource();
    src.buffer = voiceBuffer;
    src.connect(masterGain);
    const offset = (c[0] * ratio) / voiceBuffer.sampleRate;
    const dur = c[1] / sr;
    src.start(t, offset, dur + 0.02);
    const gap = /^v[123]$/.test(id) ? 0.1 : 0.38;
    t += dur + gap;
    sources.push(src);
    voicePlayed.push(id);
  });
  voiceSources = sources;
  ttsSpeaking = sources.length > 0;
  const last = sources[sources.length - 1];
  if (last) last.onended = () => { if (token === ttsToken) { ttsSpeaking = false; voiceSources = []; } };
}

// seq: { ids: [...clip ids], lines: [...texts for fallback], kind }
function speakSequence(seq) {
  if (muted) return;
  stopSpeech();
  const token = ttsToken;
  voiceQueue = seq.ids.slice();
  voiceKind = seq.kind;
  ttsLog.push({ clips: seq.ids.slice(), lines: seq.lines.slice(), kind: seq.kind });
  if (voiceState === 'ready') playVoiceClips(seq.ids, token);
  else if (voiceState === 'error') speakFallback(seq.lines, token);
  else {
    ttsSpeaking = true;
    voicePending = { ids: seq.ids, lines: seq.lines, token };
    ensureVoice();
  }
}

function answerClip(text) {
  return VOICE_INDEX.answers[text] || null;
}

function quizSequence() {
  if (!quiz) return null;
  const qi = QUESTIONS.indexOf(quiz.entry);
  const ids = ['intro'];
  const lines = ['Răspunde corect și te las să pleci.'];
  if (qi >= 0) ids.push('q' + qi);
  lines.push(quiz.entry[1]);
  quiz.answers.forEach((a, i) => {
    const ac = answerClip(a.text);
    if (ac) ids.push('v' + (i + 1), ac);
    lines.push('Varianta ' + (i + 1) + ': ' + a.text);
  });
  return { ids, lines, kind: 'quiz' };
}
function speakQuiz() { const s = quizSequence(); if (s) speakSequence(s); }

function feedbackSequence(ok, entry) {
  if (ok) return { ids: ['ok', 'ok2'], lines: ['Corect!', 'Bine, de data asta scapi.'], kind: 'feedback' };
  const ids = ['bad'];
  const ac = answerClip(entry[2]);
  if (ac) ids.push(ac);
  return { ids, lines: ['Greșit! Răspunsul corect era: ' + entry[2]], kind: 'feedback' };
}

// ---------- Game State ----------
const P = { x: 0, z: 0, a: Math.PI, vx: 0, vz: 0, phase: 0, exitHint: 0 };
let mode = 'menu';
let sneak = false;
let lootCount = 0;
let money = 0;
let time = 0;
let detect = 0;
let alarmT = 0;
// Single camera: tactical high angled view
const CAM_DIST_DEFAULT = 14.0;
const CAM_DIST_MIN = 7.0;
const CAM_DIST_MAX = 23.0;
const CAM_PITCH_DEFAULT = 0.95;
const CAM_RETURN_DELAY = 2.0;   // seconds without manual camera input before yaw eases back behind the thief
let camYaw = 0;          // world yaw actually used by the camera
let camOffset = 0;       // manual yaw offset relative to "behind the thief"
let camPitch = CAM_PITCH_DEFAULT;
let camDist = CAM_DIST_DEFAULT;
let camUserZoom = CAM_DIST_DEFAULT; // zoom chosen by the player (kept across auto-return)
let camIdle = 99;        // seconds since last manual camera input
let camManualHold = 0;   // >0 while a manual camera control is held
let camReturning = false;
let camReturnT = 0;
let camAutoVel = 0;
let turnVel = 0;
const JOY_DEADZONE = 0.12;
const FREE_TURN_RATE = 9.42;  // rad/s, about 540 degrees/s
const PLAYER_RAD = 0.34;
try { localStorage.removeItem('tifHeistControl'); } catch {}
let playerMoving = false;
let stoppedT = 99;

function clearMovementInput() {
  turnVel = 0;
}

let spotPenalty = 0;
let stepT = 0;
let msgT = 0;
let best = 0;
try { best = +localStorage.getItem('tifHeistBest') || 0; } catch {}
$('best').textContent = best;

function setExit(open) {
  exitMat.color.set(open ? '#39e08a' : '#ff5358');
  exitMat.emissive.set(open ? '#1fd070' : '#ff2030');
  exitLight.color.set(open ? '#39e08a' : '#ff3040');
}

function fmt(t) {
  t = Math.floor(t);
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
}

function updateHud() {
  $('hudLoot').textContent = lootCount + ' / ' + loot.length;
  $('loot').textContent = money;
  $('hudTime').textContent = fmt(time);
  $('detectBar').style.width = Math.round(detect * 100) + '%';
  const st = $('status');
  if (alarmT > 0) {
    st.textContent = 'ALARMĂ · UȘILE SUNT BLOCATE';
    st.style.color = '#ff5358';
  } else if (detect > 0.05) {
    st.textContent = 'TE OBSERVĂ CINEVA!';
    st.style.color = '#ffce86';
  } else {
    st.textContent = 'NEOBSERVAT';
    st.style.color = '#61ffdf';
  }
}

function msg(t, dur = 2.2) {
  $('msg').textContent = t;
  $('msg').style.opacity = 1;
  msgT = dur;
}

function guide(t, danger = false) {
  $('guide').textContent = t;
  $('guide').classList.toggle('danger', danger);
}

function spawn() {
  stopSpeech();
  clearQuiz();
  quizDeck = shuffle(QUESTIONS.slice());
  correctAnswers = 0;
  quizBonus = 0;
  invulnT = 0;
  updateShield(0);
  P.x = wx(9);
  P.z = wz(12);
  P.a = Math.PI;
  P.vx = P.vz = P.phase = P.exitHint = 0;
  clearMovementInput();
  resetCamera(true);
  lootCount = 0;
  money = 0;
  time = 0;
  detect = 0;
  alarmT = 0;
  spotPenalty = 0;
  doorsLocked = false;
  setSneak(false);
  bag.scale.setScalar(1);

  loot.forEach((l) => {
    l.taken = false;
    l.gem.visible = true;
    l.vitrine.visible = true;
    l.ring.visible = true;
    l.spot.intensity = 10;
    l.mkr.style.display = '';
  });
  exitMarker.style.display = 'none';
  guards.forEach((gd) => {
    gd.i = 0;
    gd.dir = 1;
    gd.x = gd.path[0].x;
    gd.z = gd.path[0].z;
    gd.a = 0;
    gd.wait = 0;
    gd.state = 'patrol';
    gd.lastSeen = null;
    gd.stuck = 0;
  });
  doorMeshes.forEach((d) => (d.visible = false));
  setExit(false);
  thief.root.position.set(P.x, 0, P.z);
  thief.root.rotation.y = P.a;
  updateHud();
}

// ---------- Input: Keyboard, Mouse Orbit, Mobile Touch Joystick & Camera Drag ----------
const keys = {};
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (mode === 'quiz') {
    if ([' ', 'enter', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'escape'].includes(k)) e.preventDefault();
    if (!e.repeat) {
      const n = { '1': 0, '2': 1, '3': 2 }[k];
      if (n !== undefined) { e.preventDefault(); answerQuiz(n); }
      else if (k === 'm') toggleMute();
    }
    return;
  }
  keys[k] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'shift') setSneak(true);
  if ((k === 'e' || k === ' ') && mode === 'play') act();
  if (k === 'r' && !e.repeat) resetCamera(false);
  if (k === 'm') toggleMute();
  if (k === 'escape') {
    if (mode === 'play') pause();
    else if (mode === 'pause') resume();
  }
  if (k === 'enter' && mode !== 'play' && mode !== 'pause') $('go').click();
});
addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = false;
  if (mode === 'quiz') return;
  if (k === 'shift') setSneak(false);
});

function setSneak(v) {
  sneak = v;
  $('sneakBtn').textContent = 'FURIȘAT: ' + (sneak ? 'ON' : 'OFF');
  $('sneakBtn').classList.toggle('on', sneak);
  $('tsneak').classList.toggle('on', sneak);
}
$('sneakBtn').onclick = () => setSneak(!sneak);
$('tsneak').onclick = () => setSneak(!sneak);
$('tact').onclick = () => { if (mode === 'play') act(); };

function toggleMute() {
  muted = !muted;
  $('mute').textContent = muted ? '🔇' : '🔊';
  applyMute();
}
$('mute').onclick = toggleMute;

// Mouse / touch camera orbit on canvas (one pointer) + pinch zoom (two pointers)
const camPtrs = new Map();
let pinchD = 0;
function noteCamManual() { camIdle = 0; camReturning = false; }
function orbitBy(dYaw) {
  camYaw = wrapAngle(camYaw + dYaw);
  camOffset = wrapAngle(camYaw - (P.a + Math.PI));
  camAutoVel = 0;
  noteCamManual();
}
function zoomBy(factor) {
  camUserZoom = Math.max(CAM_DIST_MIN, Math.min(CAM_DIST_MAX, camUserZoom * factor));
  noteCamManual();
}
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
function resetCamera(silent) {
  camOffset = 0;
  camUserZoom = CAM_DIST_DEFAULT;
  camDist = CAM_DIST_DEFAULT;
  camPitch = CAM_PITCH_DEFAULT;
  camIdle = 99;
  camReturning = false;
  camReturnT = 0;
  camAutoVel = 0;
  camYaw = P.a + Math.PI;
  if (!silent && mode === 'play') msg('Cameră centrată', 1.2);
}
canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'play') return;
  camPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { canvas.setPointerCapture(e.pointerId); } catch {}
  if (camPtrs.size === 2) {
    const [a, b] = [...camPtrs.values()];
    pinchD = Math.hypot(a.x - b.x, a.y - b.y);
  }
});
canvas.addEventListener('pointermove', (e) => {
  const p = camPtrs.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x;
  const dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;
  if (camPtrs.size >= 2) {
    const [a, b] = [...camPtrs.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchD > 10 && d > 10) zoomBy(pinchD / d);
    pinchD = d;
    return;
  }
  if (dx || dy) {
    orbitBy(-dx * 0.0065);
    camPitch = Math.max(0.55, Math.min(1.18, camPitch + dy * 0.005));
  }
});
const endOrbit = (e) => { camPtrs.delete(e.pointerId); pinchD = 0; };
canvas.addEventListener('pointerup', endOrbit);
canvas.addEventListener('pointercancel', endOrbit);
canvas.addEventListener('wheel', (e) => {
  if (mode !== 'play') return;
  e.preventDefault();
  zoomBy(Math.exp(e.deltaY * 0.0012));
}, { passive: false });

$('camReset').onclick = () => resetCamera(false);
$('camReset').addEventListener('click', () => $('camReset').blur());
$('quizRepeat').onclick = (e) => {
  e.stopPropagation();
  if (mode !== 'quiz' || !quiz) return;
  if (quiz.answered) {
    const ok = quiz.answers.some((a, j) => a.correct && $('quizAnswers').children[j].classList.contains('correct')) && $('quizFeedback').classList.contains('correct');
    speakSequence(feedbackSequence(ok, quiz.entry));
  } else speakQuiz();
};
function updateCameraControls(dt) {
  const left = keys.q || keys[','];
  const right = keys.x || keys['.'];
  const zin = keys['+'] || keys['='] || keys.add;
  const zout = keys['-'] || keys._ || keys.subtract;
  const orbitSpeed = 1.7; // rad/s
  if (left) orbitBy(orbitSpeed * dt);
  if (right) orbitBy(-orbitSpeed * dt);
  if (zin) zoomBy(Math.exp(-0.9 * dt));
  if (zout) zoomBy(Math.exp(0.9 * dt));
  const dragging = camPtrs.size > 0;
  if (dragging || left || right || zin || zout) camIdle = 0;
  else camIdle += dt;

  // Only manual input changes the camera direction while the thief is moving.
  const holdFree = playerMoving || stoppedT < CAM_RETURN_DELAY;
  const diff = wrapAngle((P.a + Math.PI) - camYaw);
  if (!holdFree && camIdle >= CAM_RETURN_DELAY && !(dragging)) {
    if (Math.abs(diff) > 0.0005) {
      camReturning = true;
      camReturnT += dt;
      const r = Math.min(1, camReturnT / 0.65);
      const ease = r * r * (3 - 2 * r);
      const targetVel = Math.max(-1.6, Math.min(1.6, diff * 2.2)) * ease;
      camAutoVel = targetVel;
      const step = targetVel * dt;
      if (Math.abs(step) >= Math.abs(diff)) camYaw += diff;
      else camYaw += step;
    } else {
      camReturning = false;
      camAutoVel = 0;
      camYaw = P.a + Math.PI;
    }
    if (Math.abs(wrapAngle((P.a + Math.PI) - camYaw)) < 0.002) {
      camYaw = P.a + Math.PI;
      camReturning = false;
      camAutoVel = 0;
    }
    camPitch += (CAM_PITCH_DEFAULT - camPitch) * (1 - Math.exp(-dt * 2.2));
    if (Math.abs(camPitch - CAM_PITCH_DEFAULT) < 0.001) camPitch = CAM_PITCH_DEFAULT;
  } else {
    camReturning = false;
    camReturnT = 0;
    camAutoVel = 0;
  }
  // Smooth zoom toward the player's chosen zoom
  camDist += (camUserZoom - camDist) * (1 - Math.exp(-dt * 10));
  camYaw = wrapAngle(camYaw);
  camOffset = wrapAngle(camYaw - (P.a + Math.PI));
}

// Virtual touch joystick (mobile)
const joy = { x: 0, y: 0, ptr: null, cx: 0, cy: 0, max: 56 };
const joyZone = $('joyZone');
const joyKnob = $('joyKnob');
function updateJoy(px, py) {
  let dx = px - joy.cx;
  let dy = py - joy.cy;
  const d = Math.hypot(dx, dy);
  if (d > joy.max) { dx = (dx / d) * joy.max; dy = (dy / d) * joy.max; }
  joy.x = dx / joy.max;
  joy.y = dy / joy.max;
  joyKnob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
}
joyZone.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  const rect = joyZone.getBoundingClientRect();
  joy.ptr = e.pointerId;
  joy.cx = rect.left + rect.width / 2;
  joy.cy = rect.top + rect.height / 2;
  joy.max = Math.max(36, rect.width * 0.34);
  joyZone.setPointerCapture(e.pointerId);
  updateJoy(e.clientX, e.clientY);
});
joyZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joy.ptr) return;
  updateJoy(e.clientX, e.clientY);
});
const resetJoy = (e) => {
  if (e.pointerId !== joy.ptr) return;
  joy.ptr = null;
  joy.x = joy.y = 0;
  joyKnob.style.transform = '';
};
joyZone.addEventListener('pointerup', resetJoy);
joyZone.addEventListener('pointercancel', resetJoy);

// ---------- Collision & Line of Sight ----------
function blocked(x, z, rad) {
  const c0 = Math.floor(x / TS + (COLS - 1) / 2 + 0.5);
  const r0 = Math.floor(z / TS + (ROWS - 1) / 2 + 0.5);
  for (let r = r0 - 1; r <= r0 + 1; r++) {
    for (let c = c0 - 1; c <= c0 + 1; c++) {
      if (!solid(c, r)) continue;
      const cx = wx(c), cz = wz(r);
      const nx = Math.max(cx - TS / 2, Math.min(x, cx + TS / 2));
      const nz = Math.max(cz - TS / 2, Math.min(z, cz + TS / 2));
      if ((x - nx) ** 2 + (z - nz) ** 2 < rad * rad) return true;
    }
  }
  return false;
}

function moveEnt(e, dx, dz, rad) {
  if (!blocked(e.x + dx, e.z, rad)) e.x += dx;
  if (!blocked(e.x, e.z + dz, rad)) e.z += dz;
}

// Circle vs. wall boxes, resolved along the contact normal so the thief slides
// along walls and around corners instead of stopping.
function resolveCircle(e, rad) {
  for (let iter = 0; iter < 4; iter++) {
    let pushed = false;
    const c0 = Math.floor(e.x / TS + (COLS - 1) / 2 + 0.5);
    const r0 = Math.floor(e.z / TS + (ROWS - 1) / 2 + 0.5);
    for (let r = r0 - 1; r <= r0 + 1; r++) {
      for (let c = c0 - 1; c <= c0 + 1; c++) {
        if (!solid(c, r)) continue;
        const cx = wx(c), cz = wz(r);
        const minX = cx - TS / 2, maxX = cx + TS / 2;
        const minZ = cz - TS / 2, maxZ = cz + TS / 2;
        const nx = Math.max(minX, Math.min(e.x, maxX));
        const nz = Math.max(minZ, Math.min(e.z, maxZ));
        let dx = e.x - nx, dz = e.z - nz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= rad * rad) continue;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          const push = rad - d + 0.001;
          e.x += (dx / d) * push;
          e.z += (dz / d) * push;
        } else {
          // Center is inside the box: leave through the nearest face.
          const left = e.x - minX, right = maxX - e.x, top = e.z - minZ, bot = maxZ - e.z;
          const m = Math.min(left, right, top, bot);
          if (m === left) e.x = minX - rad - 0.001;
          else if (m === right) e.x = maxX + rad + 0.001;
          else if (m === top) e.z = minZ - rad - 0.001;
          else e.z = maxZ + rad + 0.001;
        }
        pushed = true;
      }
    }
    if (!pushed) break;
  }
}

function movePlayer(dx, dz) {
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(dist / 0.12));
  for (let i = 0; i < steps; i++) {
    P.x += dx / steps;
    P.z += dz / steps;
    resolveCircle(P, PLAYER_RAD);
  }
}

function los(x1, z1, x2, z2) {
  const d = Math.hypot(x2 - x1, z2 - z1);
  const n = Math.ceil(d / 0.28);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = x1 + (x2 - x1) * t;
    const z = z1 + (z2 - z1) * t;
    const c = Math.round(x / TS + (COLS - 1) / 2);
    const r = Math.round(z / TS + (ROWS - 1) / 2);
    if (solid(c, r)) return false;
  }
  return true;
}

function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

function sees(vx, vz, va, range, half, mult = 1) {
  const dx = P.x - vx, dz = P.z - vz;
  const d = Math.hypot(dx, dz);
  if (d > range * mult) return 0;
  const a = Math.atan2(dx, dz);
  if (Math.abs(angDiff(a, va)) > half && d > 1.1) return 0;
  if (!los(vx, vz, P.x, P.z)) return 0;
  return 1 - (d / (range * mult)) * 0.6;
}

// ---------- Actions & Alarm ----------
function act() {
  let near = null, bd = 2.2;
  for (const l of loot) {
    if (l.taken) continue;
    const d = Math.hypot(P.x - l.g.position.x, P.z - l.g.position.z);
    if (d < bd) { bd = d; near = l; }
  }
  if (near) {
    near.taken = true;
    near.gem.visible = false;
    near.vitrine.visible = false;
    near.ring.visible = false;
    near.spot.intensity = 2;
    near.mkr.style.display = 'none';
    lootCount++;
    money += near.value;
    sfx.pick();
    const bs = 1 + lootCount * 0.11;
    bag.scale.setScalar(bs);
    if (lootCount === loot.length) {
      setExit(true);
      exitMarker.style.display = '';
      msg('TOATE COMORILE SUNT LA TINE! Fugi la IEȘIRE', 3.5);
    } else {
      msg('+' + near.value + ' lei · ' + near.name, 1.8);
    }
  }
}

function triggerAlarm(why) {
  if (alarmT > 0 || invulnT > 0) return;
  alarmT = 12;
  doorsLocked = true;
  doorMeshes.forEach((d) => (d.visible = true));
  spotPenalty++;
  msg('🚨 ALARMĂ! ' + why, 2.5);
  guards.forEach((gd) => {
    gd.state = 'hunt';
    gd.lastSeen = { x: P.x, z: P.z };
  });
}

// ---------- Quiz when caught by a guard ----------
let quizDeck = [];
let quiz = null;
let quizTimer = null;
let correctAnswers = 0;
let quizBonus = 0;
let invulnT = 0;

const shield = new THREE.Mesh(
  new THREE.SphereGeometry(0.95, 24, 16),
  new THREE.MeshBasicMaterial({ color: '#61ffdf', transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide })
);
shield.scale.set(0.62, 1.08, 0.62);
shield.position.y = 1.05;
shield.visible = false;
thief.root.add(shield);

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function clearQuiz() {
  // Feedback lines may finish after the quiz panel closes; anything else is stopped.
  if (voiceKind !== 'feedback' || !ttsSpeaking) stopSpeech();
  if (quizTimer) clearTimeout(quizTimer);
  quizTimer = null;
  quiz = null;
  $('quiz').hidden = true;
  document.body.classList.remove('quiz-open');
}

function clearQuizInput() {
  Object.keys(keys).forEach((k) => { keys[k] = false; });
  joy.ptr = null;
  joy.x = joy.y = 0;
  joyKnob.style.transform = '';
  camPtrs.clear();
  clearMovementInput();
  P.vx = P.vz = 0;
}

function openQuiz(guard) {
  if (mode !== 'play' || invulnT > 0) return;
  if (!quizDeck.length) quizDeck = shuffle(QUESTIONS.slice());
  const entry = quizDeck.pop();
  const answers = shuffle([
    { text: entry[2], correct: true },
    { text: entry[3], correct: false },
    { text: entry[4], correct: false },
  ]);
  quiz = { guard, entry, answers, answered: false, openedAt: performance.now() };
  mode = 'quiz';
  clearQuizInput();
  animateChar(thief, P.phase, 0, sneak, false);
  guards.forEach((gd) => animateChar(gd.ch, gd.phase, 0, false, true));

  $('quizCategory').textContent = 'TE-A PRINS PAZNICUL · ' + entry[0].toUpperCase();
  $('quizQuestion').textContent = entry[1];
  $('quizFeedback').textContent = '';
  $('quizFeedback').className = '';
  const box = $('quizAnswers');
  box.innerHTML = '';
  answers.forEach((a, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'quiz-answer';
    const n = document.createElement('span');
    n.className = 'quiz-num';
    n.textContent = String(i + 1);
    const t = document.createElement('span');
    t.textContent = a.text;
    b.append(n, t);
    b.addEventListener('click', () => answerQuiz(i));
    box.appendChild(b);
  });
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  $('quiz').hidden = false;
  $('quiz').scrollTop = 0;
  document.body.classList.add('quiz-open');
  tone(330, 0.16, 'triangle', 0.12, -80);
  speakQuiz();
}

function updateShield(dt) {
  if (invulnT > 0) invulnT = Math.max(0, invulnT - dt);
  const active = invulnT > 0;
  shield.visible = active;
  if (active) {
    shield.material.opacity = 0.18 + 0.14 * (0.5 + 0.5 * Math.sin(invulnT * 12));
    playerRing.material.color.set('#ffffff');
  } else {
    playerRing.material.color.set('#61ffdf');
  }
  // Blink a subtle part of the thief while keeping the character clearly visible.
  playerRing.visible = !active || Math.floor(invulnT * 6) % 2 === 0;
}

function turnGuardAway(gd) {
  const away = Math.atan2(gd.x - P.x, gd.z - P.z);
  // Prefer a patrol waypoint that leads away from the thief.
  let bestIdx = gd.i, bestScore = -Infinity;
  gd.path.forEach((p, i) => {
    const d = Math.hypot(p.x - gd.x, p.z - gd.z);
    if (d < 0.5) return;
    const score = Math.hypot(p.x - P.x, p.z - P.z) - d * 0.25;
    if (score > bestScore) { bestScore = score; bestIdx = i; }
  });
  gd.i = bestIdx;
  if (gd.i === 0) gd.dir = 1;
  else if (gd.i === gd.path.length - 1) gd.dir = -1;
  gd.a = away;
  gd.ch.root.rotation.y = away;
}

function answerQuiz(i) {
  if (mode !== 'quiz' || !quiz || quiz.answered) return;
  if (i < 0 || i >= quiz.answers.length) return;
  quiz.answered = true;
  const current = quiz;
  const ok = current.answers[i].correct;
  const buttons = [...$('quizAnswers').querySelectorAll('button')];
  buttons.forEach((b, j) => {
    b.disabled = true;
    if (current.answers[j].correct) b.classList.add('correct');
    else if (j === i) b.classList.add('wrong');
  });
  const fb = $('quizFeedback');
  stopSpeech();
  if (ok) {
    correctAnswers++;
    quizBonus += 100;
    fb.textContent = 'Corect! Paznicul te lasă să pleci. +100 puncte';
    speakSequence(feedbackSequence(true, current.entry));
    fb.className = 'correct';
    sfx.pick();
    quizTimer = setTimeout(() => {
      const guard = current.guard;
      clearQuiz();
      alarmT = 0;
      detect = 0;
      doorsLocked = false;
      doorMeshes.forEach((d) => { d.visible = false; });
      $('alarm').classList.remove('on');
      guards.forEach((gd) => {
        gd.state = 'patrol';
        gd.lastSeen = null;
        gd.searchT = 0;
        gd.stuck = 0;
        gd.wait = 0;
        gd.cone.material.color.set('#ffe48c');
        gd.cone.material.opacity = 0.26;
        gd.beam.material.color.set('#ffe48c');
      });
      if (guard) {
        turnGuardAway(guard);
        guard.wait = 1.5;
      }
      invulnT = 4;
      updateShield(0);
      updateHud();
      guide('');
      mode = 'play';
      msg('Ai scăpat! Alarma s-a oprit. Ești protejat 4 secunde.', 2.5);
    }, 1000);
  } else {
    fb.textContent = 'Greșit! Răspunsul corect este: ' + current.entry[2] + '.';
    speakSequence(feedbackSequence(false, current.entry));
    fb.className = 'wrong';
    tone(220, 0.3, 'sawtooth', 0.1, -100);
    quizTimer = setTimeout(() => {
      clearQuiz();
      caught('Un paznic te-a prins!');
    }, 1800);
  }
}

function caught(why) {
  mode = 'over';
  sfx.caught();
  showEnd(false, why);
}

// ---------- Update Loop ----------
function update(dt) {
  time += dt;
  if (invulnT > 0) updateShield(dt);

  const joyMag = Math.min(1, Math.hypot(joy.x, joy.y));
  const joyActive = joyMag > JOY_DEADZONE;
  let jx = 0, jy = 0, joyN = 0;
  if (joyActive) {
    joyN = (joyMag - JOY_DEADZONE) / (1 - JOY_DEADZONE);
    // Mild curve: precise near the center, but responsive.
    const curved = joyN * (0.45 + 0.55 * joyN);
    jx = joy.x / Math.hypot(joy.x, joy.y) * curved;
    jy = joy.y / Math.hypot(joy.x, joy.y) * curved;
  }
  const ks = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  const keyActive = kx !== 0 || ks !== 0;
  let rawX = 0, rawY = 0;
  if (joyActive) { rawX = jx; rawY = jy; }
  else if (keyActive) { rawX = kx; rawY = ks; }
  const len = Math.hypot(rawX, rawY);
  if (len > 1) { rawX /= len; rawY /= len; }
  const active = joyActive || keyActive;

  const walk = sneak ? 2.4 : 4.3;
  const sprint = !sneak && joyActive && joyMag > 0.92;
  const sp = sprint ? 5.8 : walk;
  let wantVX = 0, wantVZ = 0;
  let desiredTurn = 0;

  // Move in the stick direction relative to the camera, turn quickly toward it.
  const fwdX = -Math.sin(camYaw), fwdZ = -Math.cos(camYaw);
  const rightX = Math.cos(camYaw), rightZ = -Math.sin(camYaw);
  const ix = rightX * rawX - fwdX * rawY;
  const iz = rightZ * rawX - fwdZ * rawY;
  const amount = Math.min(1, Math.hypot(ix, iz));
  if (active && amount > 0.0001) {
    const want = Math.atan2(ix, iz);
    const diff = angDiff(want, P.a);
    desiredTurn = Math.max(-FREE_TURN_RATE, Math.min(FREE_TURN_RATE, diff * 14));
    wantVX = Math.sin(want) * amount * sp;
    wantVZ = Math.cos(want) * amount * sp;
  }

  // Smooth, quick turning.
  const turnEase = 18;
  turnVel += (desiredTurn - turnVel) * (1 - Math.exp(-dt * turnEase));
  if (!active && Math.abs(turnVel) < 0.02) turnVel = 0;
  P.a = wrapAngle(P.a + turnVel * dt);

  // Instant-feeling acceleration, about 0.1 s.
  const accel = 1 - Math.exp(-dt / 0.08);
  P.vx += (wantVX - P.vx) * accel;
  P.vz += (wantVZ - P.vz) * accel;
  if (!active && Math.hypot(P.vx, P.vz) < 0.03) P.vx = P.vz = 0;
  movePlayer(P.vx * dt, P.vz * dt);

  const speed = Math.hypot(P.vx, P.vz);
  playerMoving = active || speed > 0.2;
  if (playerMoving) stoppedT = 0;
  else stoppedT += dt;

  if (speed > 0.25) {
    P.phase += dt * (sneak ? 6.5 : 10.5) * Math.min(1, speed / walk);
    stepT -= dt;
    if (stepT <= 0 && !sneak) { sfx.step(); stepT = 0.32; }
  } else {
    P.phase += dt * 1.5;
  }

  thief.root.position.set(P.x, 0, P.z);
  thief.root.rotation.y = P.a;
  animateChar(thief, P.phase, Math.min(1, speed / 3.5), sneak, false);
  playerRing.material.opacity = sneak ? 0.4 + Math.sin(time * 5) * 0.15 : 0.72;

  // Animate treasures
  loot.forEach((l, i) => {
    if (l.taken) return;
    l.gem.rotation.y += dt * 1.6;
    l.gem.position.y = 1.55 + Math.sin(time * 2.2 + i) * 0.08;
    l.ring.material.opacity = 0.42 + Math.sin(time * 3 + i) * 0.2;
  });

  // Guards & detection
  let vis = 0;
  const sneakMul = sneak ? 0.62 : 1;
  for (const gd of guards) {
    let tx, tz;
    if (gd.state === 'hunt') {
      const t = gd.lastSeen || gd.path[0];
      tx = t.x; tz = t.z;
    } else {
      const t = gd.path[gd.i];
      tx = t.x; tz = t.z;
    }
    let gMoving = 0;
    if (gd.wait > 0) {
      gd.wait -= dt;
    } else {
      const dx = tx - gd.x, dz = tz - gd.z, d = Math.hypot(dx, dz);
      if (d < 0.2) {
        if (gd.state === 'hunt') { gd.state = 'search'; gd.searchT = 4; }
        else if (gd.state !== 'search') {
          gd.i += gd.dir;
          if (gd.i >= gd.path.length || gd.i < 0) { gd.dir *= -1; gd.i += 2 * gd.dir; }
          gd.wait = 0.85;
        }
      } else {
        const spd = gd.state === 'hunt' ? 4.1 : gd.speed;
        const step = Math.min(d, spd * dt);
        const ox = gd.x, oz = gd.z;
        moveEnt(gd, (dx / d) * step, (dz / d) * step, 0.4);
        const want = Math.atan2(dx, dz);
        gd.a += angDiff(want, gd.a) * Math.min(1, dt * 8);
        gMoving = 1;
        gd.phase += dt * (gd.state === 'hunt' ? 10 : 6.5);
        if (Math.hypot(gd.x - ox, gd.z - oz) < step * 0.2) {
          gd.stuck += dt;
          if (gd.stuck > 1.2) {
            gd.stuck = 0;
            if (gd.state === 'hunt') { gd.state = 'search'; gd.searchT = 2; }
            else { gd.dir *= -1; gd.i = Math.max(0, Math.min(gd.path.length - 1, gd.i + gd.dir)); }
          }
        } else gd.stuck = 0;
      }
    }
    if (gd.state === 'search') {
      gd.searchT -= dt;
      gd.a += dt * 2.1;
      if (gd.searchT <= 0) gd.state = 'patrol';
    }
    gd.ch.root.position.set(gd.x, 0, gd.z);
    gd.ch.root.rotation.y = gd.a;
    animateChar(gd.ch, gd.phase, gMoving, false, true);

    const v = invulnT > 0 ? 0 : sees(gd.x, gd.z, gd.a, GUARD_RANGE, GUARD_HALF, sneakMul * (alarmT > 0 ? 1.15 : 1));
    if (v > 0) {
      vis = Math.max(vis, v * (gd.state === 'hunt' ? 1.55 : 1));
      gd.lastSeen = { x: P.x, z: P.z };
      if (gd.state !== 'hunt' && detect > 0.45) gd.state = 'hunt';
      if (gd.state === 'search') gd.state = 'hunt';
      if (Math.hypot(P.x - gd.x, P.z - gd.z) < 0.95) return openQuiz(gd);
    }
    const col = v > 0 ? '#ff4a54' : gd.state !== 'patrol' ? '#ff9f40' : '#ffe48c';
    gd.cone.material.color.set(col);
    gd.cone.material.opacity = v > 0 ? 0.44 : 0.26;
    gd.beam.material.color.set(col);
  }

  // Cameras
  for (const c of cams) {
    c.a = c.base + Math.sin(time * 0.55 + c.ph) * c.sweep;
    c.g.rotation.y = c.a;
    const v = invulnT > 0 ? 0 : sees(c.g.position.x, c.g.position.z, c.a, c.range, c.half, sneakMul);
    if (v > 0) {
      vis = Math.max(vis, v * 0.9);
      c.cone.material.color.set('#ff2030');
      c.cone.material.opacity = 0.42;
    } else {
      c.cone.material.color.set('#ff6b78');
      c.cone.material.opacity = 0.24;
    }
  }

  // Lasers
  for (const l of lasers) {
    const on = ((time + l.ph) % 3.4) < 2.1;
    l.on = on;
    l.beams.forEach((b) => (b.visible = on));
    if (on && invulnT <= 0 && Math.abs(P.z - l.z) < 0.34 && P.x > l.x1 - 0.12 && P.x < l.x2 + 0.12) {
      triggerAlarm('Ai atins un laser!');
      detect = Math.max(detect, 0.5);
    }
  }

  // Detection & Alarm
  if (vis > 0) detect = Math.min(1, detect + dt * (0.35 + vis * 0.9) * (sneak ? 0.8 : 1));
  else detect = Math.max(0, detect - dt * 0.38);
  if (detect >= 1) triggerAlarm('Ai fost văzut!');

  if (alarmT > 0) {
    alarmT -= dt;
    $('alarm').classList.add('on');
    if (alarmT <= 0) {
      doorsLocked = false;
      doorMeshes.forEach((d) => (d.visible = false));
      guards.forEach((gd) => { if (gd.state === 'hunt') { gd.state = 'search'; gd.searchT = 3; } });
      msg('Alarma s-a oprit. Ușile s-au deblocat.', 2);
    }
  } else {
    $('alarm').classList.remove('on');
  }

  // Exit check
  const onExit = exitCells.some(([c, r]) => Math.abs(P.x - wx(c)) < TS * 0.6 && Math.abs(P.z - wz(r)) < TS * 0.6);
  if (onExit) {
    if (lootCount === loot.length) {
      mode = 'won';
      sfx.win();
      showEnd(true);
    } else if (!P.exitHint || time - P.exitHint > 3) {
      P.exitHint = time;
      msg('Ieșirea se deschide doar cu toate cele ' + loot.length + ' comori!', 2.2);
    }
  }

  // Guide pill
  const near = loot.find((l) => !l.taken && Math.hypot(P.x - l.g.position.x, P.z - l.g.position.z) < 2.2);
  if (alarmT > 0) guide('🚨 ALARMĂ · ascunde-te după pereți până se liniștesc paznicii', true);
  else if (near) guide('✋ Apasă E / Spațiu / IA — fură ' + near.name);
  else if (lootCount === loot.length) guide('🚪 Ieșirea de incendiu e deschisă — fugi la IEȘIRE!');
  else guide('');

  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').style.opacity = 0; }
  updateHud();
}

// ---------- Third-Person Chase Camera with Wall Collision ----------
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const tmpVec = new THREE.Vector3();

function collideCamera(ox, oy, oz, tx, ty, tz) {
  const dx = tx - ox, dy = ty - oy, dz = tz - oz;
  const dist = Math.hypot(dx, dy, dz);
  const steps = Math.ceil(dist / 0.25);
  let lastGood = 1;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = ox + dx * t;
    const y = oy + dy * t;
    const z = oz + dz * t;
    if (y < WH + 0.15 && blocked(x, z, 0.38)) {
      lastGood = Math.max(0.28, (i - 2) / steps);
      break;
    }
  }
  return tmpVec.set(ox + dx * lastGood, Math.max(1.1, oy + dy * lastGood), oz + dz * lastGood);
}

function updateCam(dt) {
  const anchorX = P.x, anchorY = 1.45, anchorZ = P.z;
  let desired;
  let look;

  if (mode === 'menu') {
    // Showcase 3/4 front view of the thief framed to the right of the start panel
    const t = performance.now() * 0.0004;
    const yaw = Math.PI - 0.55 + Math.sin(t) * 0.35;
    const dist = 4.6;
    const pitch = 0.24;
    const dx = Math.sin(yaw) * dist * Math.cos(pitch);
    const dy = Math.sin(pitch) * dist;
    const dz = Math.cos(yaw) * dist * Math.cos(pitch);
    desired = collideCamera(anchorX, anchorY, anchorZ, anchorX + dx, anchorY + dy, anchorZ + dz).clone();
    const rightShift = innerWidth > 820 ? 1.15 : 0;
    look = new THREE.Vector3(anchorX + rightShift, 1.15, anchorZ);
  } else {
    // Tactical high angled camera, looking at the thief.
    const portrait = camera.aspect < 0.8 ? 1.12 : 1;
    const dist = camDist * portrait;
    const pitch = camPitch;
    const dx = Math.sin(camYaw) * dist * Math.cos(pitch);
    const dy = Math.sin(pitch) * dist;
    const dz = Math.cos(camYaw) * dist * Math.cos(pitch);
    desired = collideCamera(anchorX, anchorY, anchorZ, anchorX + dx, anchorY + dy, anchorZ + dz).clone();
    look = new THREE.Vector3(anchorX, 0.9, anchorZ);
  }

  const k = mode === 'menu' ? Math.min(1, dt * 6) : Math.min(1, dt * 10);
  camPos.lerp(desired, k);
  camLook.lerp(look, k);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}

// ---------- On-Screen 3D-Projected Treasure & Exit Markers ----------
const proj = new THREE.Vector3();
function updateMarkers() {
  if (mode !== 'play') return;
  const W = innerWidth, H = innerHeight;
  const padX = 48, padY = 86;

  function place(el, wxPos, wyPos, wzPos, label) {
    const dist = Math.round(Math.hypot(wxPos - P.x, wzPos - P.z));
    proj.set(wxPos, wyPos, wzPos).project(camera);
    const behind = proj.z > 1;
    let sx = (proj.x * 0.5 + 0.5) * W;
    let sy = (-proj.y * 0.5 + 0.5) * H;
    if (behind) { sx = W - sx; sy = H - padY; }
    const off = behind || sx < padX || sx > W - padX || sy < padY || sy > H - padY;
    sx = Math.max(padX, Math.min(W - padX, sx));
    sy = Math.max(padY, Math.min(H - padY, sy));
    el.style.left = sx + 'px';
    el.style.top = sy + 'px';
    el.classList.toggle('off', off);
    el.textContent = label + ' ' + dist + 'm';
  }

  for (const l of loot) {
    if (l.taken) continue;
    place(l.mkr, l.g.position.x, 2.35, l.g.position.z, '💎');
  }
  if (lootCount === loot.length) {
    place(exitMarker, exitCenterX, 2.6, exitCenterZ, '🚪 IEȘIRE');
  }
}

// ---------- Minimap ----------
const mc = $('map');
const mg = mc.getContext('2d');
function drawMap() {
  const W = mc.width, H = mc.height, sx = W / COLS, sy = H / ROWS;
  mg.clearRect(0, 0, W, H);
  mg.fillStyle = '#0c1428ee';
  mg.fillRect(0, 0, W, H);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const ch = MAP[r][c];
      if (ch === '#') {
        mg.fillStyle = '#536291';
        mg.fillRect(c * sx, r * sy, sx + 0.5, sy + 0.5);
      } else if (ch === 'D' && doorsLocked) {
        mg.fillStyle = '#ff5358';
        mg.fillRect(c * sx, r * sy, sx, sy);
      }
    }
  }
  mg.fillStyle = lootCount === loot.length ? '#39e08a' : '#ff5358';
  exitCells.forEach(([c, r]) => mg.fillRect(c * sx, r * sy + sy * 0.25, sx, sy * 0.5));
  loot.forEach((l) => {
    if (l.taken) return;
    mg.fillStyle = l.color;
    mg.beginPath();
    mg.arc((l.c + 0.5) * sx, (l.r + 0.5) * sy, sx * 0.32, 0, Math.PI * 2);
    mg.fill();
  });
  const px = (x) => (x / TS + (COLS - 1) / 2 + 0.5) * sx;
  const pz = (z) => (z / TS + (ROWS - 1) / 2 + 0.5) * sy;

  lasers.forEach((l) => {
    if (!l.on) return;
    mg.strokeStyle = '#ff3050';
    mg.lineWidth = 2.5;
    mg.beginPath(); mg.moveTo(px(l.x1), pz(l.z)); mg.lineTo(px(l.x2), pz(l.z)); mg.stroke();
  });
  const wedge = (x, z, a, range, half, col) => {
    mg.fillStyle = col;
    mg.beginPath();
    mg.moveTo(px(x), pz(z));
    mg.arc(px(x), pz(z), (range / TS) * sx, Math.PI / 2 - a - half, Math.PI / 2 - a + half);
    mg.closePath();
    mg.fill();
  };
  cams.forEach((c) => wedge(c.g.position.x, c.g.position.z, c.a, c.range, c.half, '#ff6b7844'));
  guards.forEach((gd) => {
    wedge(gd.x, gd.z, gd.a, GUARD_RANGE, GUARD_HALF, '#ffe48c55');
    mg.fillStyle = '#5386ff';
    mg.beginPath(); mg.arc(px(gd.x), pz(gd.z), sx * 0.32, 0, Math.PI * 2); mg.fill();
  });
  mg.save();
  mg.translate(px(P.x), pz(P.z));
  mg.rotate(-P.a);
  mg.fillStyle = '#61ffdf';
  mg.beginPath();
  mg.moveTo(0, sx * 0.5);
  mg.lineTo(sx * 0.34, -sx * 0.36);
  mg.lineTo(-sx * 0.34, -sx * 0.36);
  mg.closePath();
  mg.fill();
  mg.restore();
}

// ---------- Screens ----------
function showPanel() { $('panel').hidden = false; }
function start() {
  getAudio();
  startAmbience();
  spawn();
  mode = 'play';
  $('panel').hidden = true;
  msg('Fură cele 6 comori și scapă pe IEȘIRE', 3);
  const startDist = CAM_DIST_DEFAULT * (camera.aspect < 0.8 ? 1.12 : 1);
  camPos.copy(collideCamera(P.x, 1.45, P.z,
    P.x + Math.sin(camYaw) * startDist * Math.cos(camPitch),
    1.45 + startDist * Math.sin(camPitch),
    P.z + Math.cos(camYaw) * startDist * Math.cos(camPitch)));
}
function pause() {
  mode = 'pause';
  showPanel();
  $('title').innerHTML = 'PAUZĂ<br><b>JAF</b>';
  $('info').textContent = 'Jocul este oprit.';
  $('go').hidden = true;
  $('resume').hidden = false;
  $('quit').hidden = false;
  $('stats').hidden = true;
}
function resume() { mode = 'play'; $('panel').hidden = true; }
function menu() {
  mode = 'menu';
  spawn();
  showPanel();
  $('title').innerHTML = 'MUZEUL<br><b>NOPȚII</b>';
  $('info').textContent = 'Ești un hoț în Muzeul Nopții. Fură cele 6 comori din vitrine fără să intri în raza paznicilor, camerelor și laserelor, apoi fugi pe ieșirea de incendiu.';
  $('go').hidden = false;
  $('go').textContent = 'ÎNCEPE JAFUL';
  $('resume').hidden = true;
  $('quit').hidden = true;
  $('stats').hidden = true;
  $('alarm').classList.remove('on');
  guide('');
}
function showEnd(win, why) {
  $('alarm').classList.remove('on');
  guide('');
  showPanel();
  const timeBonus = win ? Math.max(0, Math.round(900 - time * 6)) : 0;
  const stealth = win ? Math.max(0, 600 - spotPenalty * 200) : 0;
  const score = (win ? money + timeBonus + stealth : Math.round(money * 0.5)) + quizBonus;
  let rec = false;
  if (win && score > best) {
    best = score;
    rec = true;
    try { localStorage.setItem('tifHeistBest', String(best)); } catch {}
  }
  $('best').textContent = best;
  $('title').innerHTML = win ? 'JAF<br><b>REUȘIT!</b>' : 'PRINS!<br><b>JAF EȘUAT</b>';
  $('info').textContent = win
    ? (rec ? 'Record nou! Ai scăpat cu toată prada.' : 'Ai scăpat cu toată prada. Mai poți bate recordul.')
    : (why || 'Ai fost prins.') + ' Mai încearcă, pe furiș.';
  const s = $('stats');
  s.hidden = false;
  s.innerHTML =
    '<article>PRADĂ<b>' + money + ' lei</b></article>' +
    '<article>TIMP<b>' + fmt(time) + '</b></article>' +
    '<article>BONUS TIMP + FURIȘARE<b>' + (timeBonus + stealth) + '</b></article>' +
    '<article>SCOR<b>' + score + '</b></article>' +
    '<article class="quiz-stat">Întrebări corecte: <b>' + correctAnswers + '</b>' +
    (quizBonus ? '<span>Bonus întrebări: +' + quizBonus + '</span>' : '') + '</article>';
  $('go').hidden = false;
  $('go').textContent = win ? 'ÎNCĂ UN JAF' : 'ÎNCEARCĂ DIN NOU';
  $('resume').hidden = true;
  $('quit').hidden = false;
}

$('go').onclick = start;
$('resume').onclick = resume;
$('quit').onclick = menu;
$('menu').onclick = () => {
  if (mode === 'quiz') return;
  if (mode === 'play') pause();
  else if (mode === 'pause') resume();
  else menu();
};

// ---------- Resize & Main Loop ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = h > w ? 62 : 52;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

let debugFrozen = false;
let last = performance.now();
let frames = 0, fpsAcc = 0, fps = 60;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  frames++;
  fpsAcc += dt;
  if (fpsAcc >= 0.5) { fps = Math.round(frames / fpsAcc); frames = 0; fpsAcc = 0; }

  if (mode === 'play') {
    if (!debugFrozen) {
      update(dt);
      updateCameraControls(dt);
    }
  } else if (mode === 'quiz') {
    // Freeze the entire scene while the player answers.
  } else {
    const t = now * 0.001;
    loot.forEach((l, i) => { l.gem.rotation.y += dt * 1.2; l.gem.position.y = 1.55 + Math.sin(t * 2 + i) * 0.07; });
    cams.forEach((c) => { c.a = c.base + Math.sin(t * 0.55 + c.ph) * c.sweep; c.g.rotation.y = c.a; });
    animateChar(thief, t * 2, 0, false, false);
  }
  updateCam(dt);
  updateAudioMix(dt);
  updateMarkers();
  renderer.render(scene, camera);
  drawMap();
  requestAnimationFrame(loop);
}

spawn();
menu();
camPos.set(P.x - 2.3, 2.5, P.z - 3.8);
requestAnimationFrame(loop);

window.__heist = {
  get mode() { return mode; },
  get fps() { return fps; },
  P, loot, guards,
  get lootCount() { return lootCount; },
  get detect() { return detect; },
  get alarmT() { return alarmT; },
  get camYaw() { return camYaw; },
  set camYaw(v) { camYaw = v; },
  exit: () => ({ x: exitCenterX, z: exitCenterZ }),
  triggerAlarm,
  get quiz() { return quiz ? { question: quiz.entry[1], correct: quiz.answers.findIndex(a => a.correct), answered: quiz.answered } : null; },
  snapshot: () => JSON.stringify({
    time, detect, alarmT, loot: loot[0].gem.rotation.y,
    guards: guards.map(g => [g.x, g.z, g.a, g.state]),
    cams: cams.map(c => c.a), p: [P.x, P.z]
  }),
  get invulnT() { return invulnT; },
  get doorsLocked() { return doorsLocked; },
  get shield() { return shield.visible; },
  get correctAnswers() { return correctAnswers; },
  start,
  caught: () => caught('Un paznic te-a prins!'),
  camera: () => ({
    yaw: camYaw, offset: camOffset, behind: wrapAngle(P.a + Math.PI), facing: P.a,
    dist: camDist, userZoom: camUserZoom, pitch: camPitch, idle: camIdle, returning: camReturning,
    mode: 'tactical', defaultDist: CAM_DIST_DEFAULT,
    pos: camera.position.toArray(),
  }),
  resetCamera,
  audio: () => audioDebug(),
  movement: () => ({ turnVel, joyX: joy.x, joyY: joy.y, joyMax: joy.max, camAutoVel, moving: playerMoving, stoppedT, rad: PLAYER_RAD }),
  mapInfo: () => ({ MAP: MAP.slice(), TS, wx9: wx(9), wz12: wz(12) }),
  simulate: (seconds, dt = 1 / 60) => {
    const out = [];
    const n = Math.round(seconds / dt);
    for (let i = 0; i < n; i++) {
      if (mode !== 'play') break;
      invulnT = Math.max(invulnT, 1);
      if (!window.__simFree) { P.x = wx(9); P.z = wz(12); }
      const beforeA = P.a, beforeC = camYaw;
      update(dt);
      updateCameraControls(dt);
      out.push({ a: P.a, yaw: camYaw, da: wrapAngle(P.a - beforeA) / dt, dc: wrapAngle(camYaw - beforeC) / dt,
        speed: Math.hypot(P.vx, P.vz), vx: P.vx, vz: P.vz, offset: camOffset, idle: camIdle, x: P.x, z: P.z, stoppedT });
    }
    return out;
  },
  freezeLoop: (v) => { debugFrozen = v; },
  tts: () => ttsLog.slice(),
  voice: () => ({ state: voiceState, speaking: ttsSpeaking, kind: voiceKind, queue: voiceQueue.slice(), played: voicePlayed.slice(),
    active: voiceSources.length, pending: !!voicePending, duration: voiceBuffer ? voiceBuffer.duration : 0, sampleRate: voiceBuffer ? voiceBuffer.sampleRate : 0,
    ctxTime: AC ? AC.currentTime : 0 }),
  voiceResetPlayed: () => { voicePlayed.length = 0; },
  ensureVoice,
};
