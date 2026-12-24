import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const TILE_COUNT = 40;
const SIDE_LEN = 10;
const HALF_SIDE = 5;
const TILE_STEP = 2.25;
const BOARD_Y = 0.22;
const FEVER_HALO_Y = 1.92; // v10: 狂熱光環高度（棋子頭頂上方）

export const PAWN_SHAPES = [
  { id: "crown",  name: "皇冠騎士", icon: "👑" },
  { id: "cat",    name: "小貓咪",   icon: "🐱" },
  { id: "duck",   name: "小黃鴨",   icon: "🦆" },
  { id: "rocket", name: "小火箭",   icon: "🚀" },
  { id: "robot",  name: "機器人",   icon: "🤖" },
  { id: "wizard", name: "巫師帽",   icon: "🧙" },
  { id: "car",    name: "迷你賽車", icon: "🏎️" },
  { id: "star",   name: "星星精靈", icon: "⭐" },
  { id: "castle", name: "迷你城堡", icon: "🏰" },
  { id: "dino",   name: "小恐龍",   icon: "🦕" }
];

export const PAWN_COLORS = [
  { id: "red",    name: "烈焰紅", hex: "#ef4444", num: 0xef4444 },
  { id: "blue",   name: "皇家藍", hex: "#3b82f6", num: 0x3b82f6 },
  { id: "green",  name: "翡翠綠", hex: "#10b981", num: 0x10b981 },
  { id: "gold",   name: "陽光金", hex: "#f59e0b", num: 0xf59e0b },
  { id: "purple", name: "幻影紫", hex: "#8b5cf6", num: 0x8b5cf6 },
  { id: "orange", name: "橘子橙", hex: "#f97316", num: 0xf97316 },
  { id: "pink",   name: "桃紅粉", hex: "#ec4899", num: 0xec4899 },
  { id: "cyan",   name: "湖水青", hex: "#06b6d4", num: 0x06b6d4 },
  { id: "mint",   name: "薄荷綠", hex: "#14b8a6", num: 0x14b8a6 },
  { id: "coral",  name: "珊瑚玫", hex: "#f43f5e", num: 0xf43f5e }
];

const COLOR_BY_ID = Object.fromEntries(PAWN_COLORS.map((c) => [c.id, c]));

function resolveColorNum(colorRef, fallbackIdx) {
  if (typeof colorRef === "number") return colorRef;
  if (typeof colorRef === "string") {
    if (COLOR_BY_ID[colorRef]) return COLOR_BY_ID[colorRef].num;
    if (colorRef.startsWith("#")) return parseInt(colorRef.slice(1), 16);
  }
  return PAWN_COLORS[(fallbackIdx || 0) % PAWN_COLORS.length].num;
}

function tileGridPos(idx) {
  const i = ((idx % TILE_COUNT) + TILE_COUNT) % TILE_COUNT;
  let gx = 0, gz = 0;
  if (i <= SIDE_LEN) { gx = -HALF_SIDE; gz = HALF_SIDE - i; }
  else if (i <= SIDE_LEN * 2) { gx = -HALF_SIDE + (i - SIDE_LEN); gz = -HALF_SIDE; }
  else if (i <= SIDE_LEN * 3) { gx = HALF_SIDE; gz = -HALF_SIDE + (i - SIDE_LEN * 2); }
  else { gx = HALF_SIDE - (i - SIDE_LEN * 3); gz = HALF_SIDE; }
  return { x: gx * TILE_STEP, z: gz * TILE_STEP };
}

// 實體大富翁 40 格四邊朝外：色帶與標題在內側（靠近棋盤中央），文字底端在外側邊緣
// 四個角落：#0 下(+Z)、#10 左(-X)、#20 上(-Z)、#30 右(+X)
function tileOutwardYaw(idx) {
  const i = ((idx % TILE_COUNT) + TILE_COUNT) % TILE_COUNT;
  if (i === 0 || i > SIDE_LEN * 3) return 0;
  if (i <= SIDE_LEN) return -Math.PI / 2;
  if (i <= SIDE_LEN * 2) return Math.PI;
  return Math.PI / 2;
}

function tileOutwardNormal(idx) {
  const i = ((idx % TILE_COUNT) + TILE_COUNT) % TILE_COUNT;
  if (i === 0 || i > SIDE_LEN * 3) return new THREE.Vector3(0, 0, 1);
  if (i <= SIDE_LEN) return new THREE.Vector3(-1, 0, 0);
  if (i <= SIDE_LEN * 2) return new THREE.Vector3(0, 0, -1);
  return new THREE.Vector3(1, 0, 0);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function makeTileTexture(tile, idx) {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d");

  // Outer rich colored border
  g.fillStyle = tile.color;
  g.fillRect(0, 0, S, S);

  // Subtle metallic/gold inner rim
  g.strokeStyle = "rgba(255,255,255,0.42)";
  g.lineWidth = 10;
  roundRect(g, 14, 14, S - 28, S - 28, 44);
  g.stroke();

  // Inner ivory tabletop card
  const cardGrad = g.createLinearGradient(0, 24, 0, S - 24);
  cardGrad.addColorStop(0, "#ffffff");
  cardGrad.addColorStop(1, "#f8fafc");
  g.fillStyle = cardGrad;
  roundRect(g, 26, 26, S - 52, S - 52, 38);
  g.fill();

  // Subtle inner card outline
  g.strokeStyle = "rgba(15,23,42,0.08)";
  g.lineWidth = 4;
  roundRect(g, 28, 28, S - 56, S - 56, 36);
  g.stroke();

  // Top colored header band (inner side, facing board center)
  g.fillStyle = tile.color;
  roundRect(g, 26, 26, S - 52, 118, 36);
  g.fill();
  g.fillRect(26, 92, S - 52, 52);

  // Soft glossy highlight strip on header
  g.fillStyle = "rgba(255,255,255,0.18)";
  roundRect(g, 36, 34, S - 72, 34, 16);
  g.fill();

  // Index pill on left
  g.fillStyle = "rgba(255,255,255,0.96)";
  g.font = "900 44px 'Baloo 2', sans-serif";
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillText("#" + idx, 50, 86);

  // Sub-type badge on right
  if (tile.badge) {
    g.textAlign = "right";
    g.font = "800 38px 'Noto Sans TC', sans-serif";
    g.fillStyle = "rgba(255,255,255,0.96)";
    g.fillText(tile.badge, S - 50, 86);
  }

  // Soft tinted halo behind center icon
  g.save();
  g.globalAlpha = 0.12;
  g.fillStyle = tile.color;
  g.beginPath();
  g.arc(S / 2, 266, 98, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Center big crisp icon
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "146px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
  g.fillText(tile.icon, S / 2, 272);

  // Bottom crisp Traditional Chinese label (outer side, readable from outside)
  g.fillStyle = "#0f172a";
  g.font = (tile.short.length >= 5 ? "900 46px" : (tile.short.length >= 4 ? "900 56px" : "900 68px")) + " 'Noto Sans TC', sans-serif";
  g.fillText(tile.short, S / 2, 418);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeDieFaceTexture(n) {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d");

  // Ivory rounded face
  g.fillStyle = "#f1f5f9";
  g.fillRect(0, 0, S, S);
  const grad = g.createLinearGradient(0, 0, S, S);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(1, "#fef9ec");
  g.fillStyle = grad;
  roundRect(g, 12, 12, S - 24, S - 24, 34);
  g.fill();

  g.strokeStyle = "#cbd5e1";
  g.lineWidth = 10;
  roundRect(g, 12, 12, S - 24, S - 24, 34);
  g.stroke();

  const pips = {
    1: [[128, 128]],
    2: [[72, 72], [184, 184]],
    3: [[68, 68], [128, 128], [188, 188]],
    4: [[72, 72], [184, 72], [72, 184], [184, 184]],
    5: [[68, 68], [188, 68], [128, 128], [68, 188], [188, 188]],
    6: [[72, 60], [184, 60], [72, 128], [184, 128], [72, 196], [184, 196]]
  }[n];

  for (const [px, py] of pips) {
    const r = n === 1 ? 38 : 24;
    // Recessed pip shadow
    g.fillStyle = "rgba(15,23,42,0.14)";
    g.beginPath();
    g.arc(px + 2, py + 4, r, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = n === 1 ? "#ef4444" : "#0f172a";
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.fill();

    // Subtle specular dot
    g.fillStyle = "rgba(255,255,255,0.28)";
    g.beginPath();
    g.arc(px - r * 0.28, py - r * 0.28, r * 0.24, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const DIE_ROTATIONS = {
  1: new THREE.Euler(0, 0, 0),
  2: new THREE.Euler(0, 0, Math.PI / 2),
  3: new THREE.Euler(-Math.PI / 2, 0, 0),
  4: new THREE.Euler(Math.PI / 2, 0, 0),
  5: new THREE.Euler(0, 0, -Math.PI / 2),
  6: new THREE.Euler(Math.PI, 0, 0)
};

function buildPawnShapeGeometry(shapeId, mainMat, accentMat, whiteMat, darkMat) {
  const g = new THREE.Group();
  const add = (mesh) => { mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh; };

  // Clean white tabletop pedestal on all pawns for consistent scale & grounding
  const ped = add(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.16, 16), whiteMat));
  ped.position.y = 0.08;

  if (shapeId === "cat") {
    const body = add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.48, 14), mainMat));
    body.position.y = 0.40;
    const head = add(new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 14), mainMat));
    head.position.y = 0.86;
    const earGeo = new THREE.ConeGeometry(0.11, 0.24, 4);
    const e1 = add(new THREE.Mesh(earGeo, mainMat));
    e1.position.set(-0.18, 1.14, 0);
    e1.rotation.z = 0.22;
    const e2 = add(new THREE.Mesh(earGeo, mainMat));
    e2.position.set(0.18, 1.14, 0);
    e2.rotation.z = -0.22;
    const nose = add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.4 })));
    nose.position.set(0, 0.84, 0.28);
    const eyeGeo = new THREE.SphereGeometry(0.04, 8, 8);
    const eye1 = add(new THREE.Mesh(eyeGeo, darkMat)); eye1.position.set(-0.11, 0.91, 0.26);
    const eye2 = add(new THREE.Mesh(eyeGeo, darkMat)); eye2.position.set(0.11, 0.91, 0.26);
    const tail = add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.42, 8), mainMat));
    tail.position.set(0, 0.46, -0.32);
    tail.rotation.x = -0.65;
  } else if (shapeId === "duck") {
    const body = add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14), mainMat));
    body.scale.set(1.0, 0.82, 1.22);
    body.position.set(0, 0.42, -0.02);
    const head = add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), mainMat));
    head.position.set(0, 0.82, 0.14);
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });
    const beak = add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.22), beakMat));
    beak.position.set(0, 0.78, 0.38);
    const tail = add(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 6), mainMat));
    tail.position.set(0, 0.56, -0.40);
    tail.rotation.x = -0.85;
    const eyeGeo = new THREE.SphereGeometry(0.036, 8, 8);
    const eye1 = add(new THREE.Mesh(eyeGeo, darkMat)); eye1.position.set(-0.11, 0.88, 0.33);
    const eye2 = add(new THREE.Mesh(eyeGeo, darkMat)); eye2.position.set(0.11, 0.88, 0.33);
  } else if (shapeId === "rocket") {
    const nozzle = add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.18, 12), darkMat));
    nozzle.position.y = 0.25;
    const hull = add(new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.25, 0.66, 14), mainMat));
    hull.position.y = 0.66;
    const nose = add(new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.42, 14), accentMat));
    nose.position.y = 1.20;
    const port = add(new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.06, 12), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.4 })));
    port.rotation.x = Math.PI / 2;
    port.position.set(0, 0.74, 0.22);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const fin = add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.32, 0.26), accentMat));
      fin.position.set(Math.sin(a) * 0.27, 0.42, Math.cos(a) * 0.27);
      fin.rotation.y = a;
    }
  } else if (shapeId === "robot") {
    const torso = add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.36), mainMat));
    torso.position.y = 0.40;
    const head = add(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.38, 0.38), mainMat));
    head.position.y = 0.86;
    const visor = add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.06), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55, roughness: 0.2 })));
    visor.position.set(0, 0.88, 0.19);
    const ant = add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 8), darkMat));
    ant.position.y = 1.16;
    const ball = add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), accentMat));
    ball.position.y = 1.30;
    const earGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.08, 8);
    const e1 = add(new THREE.Mesh(earGeo, accentMat)); e1.rotation.z = Math.PI / 2; e1.position.set(-0.26, 0.86, 0);
    const e2 = add(new THREE.Mesh(earGeo, accentMat)); e2.rotation.z = Math.PI / 2; e2.position.set(0.26, 0.86, 0);
  } else if (shapeId === "wizard") {
    const robe = add(new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.62, 14), mainMat));
    robe.position.y = 0.46;
    const brim = add(new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.07, 16), mainMat));
    brim.position.y = 0.82;
    const hat = add(new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.66, 12), mainMat));
    hat.position.set(0.04, 1.14, 0);
    hat.rotation.z = -0.18;
    const band = add(new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.09, 14), accentMat));
    band.position.y = 0.89;
    const star = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), accentMat));
    star.position.set(0.11, 1.44, 0);
  } else if (shapeId === "car") {
    const chassis = add(new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.22, 0.78), mainMat));
    chassis.position.y = 0.34;
    const cabin = add(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.38), new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.2, metalness: 0.25 })));
    cabin.position.set(0, 0.54, -0.04);
    const spoiler = add(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.14), accentMat));
    spoiler.position.set(0, 0.56, -0.34);
    const wGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.10, 12);
    [[-0.27, 0.26, 0.24], [0.27, 0.26, 0.24], [-0.27, 0.26, -0.24], [0.27, 0.26, -0.24]].forEach(([wx, wy, wz]) => {
      const w = add(new THREE.Mesh(wGeo, darkMat));
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, wy, wz);
    });
  } else if (shapeId === "star") {
    const shape = new THREE.Shape();
    const spikes = 5, outerR = 0.44, innerR = 0.21;
    for (let k = 0; k < spikes * 2; k++) {
      const r = k % 2 === 0 ? outerR : innerR;
      const a = (k / (spikes * 2)) * Math.PI * 2 + Math.PI / 2;
      const sx = Math.cos(a) * r, sy = Math.sin(a) * r;
      if (k === 0) shape.moveTo(sx, sy); else shape.lineTo(sx, sy);
    }
    shape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2 });
    starGeo.center();
    const starMesh = add(new THREE.Mesh(starGeo, mainMat));
    starMesh.position.y = 0.68;
    const eyeGeo = new THREE.SphereGeometry(0.042, 8, 8);
    const e1 = add(new THREE.Mesh(eyeGeo, darkMat)); e1.position.set(-0.10, 0.72, 0.13);
    const e2 = add(new THREE.Mesh(eyeGeo, darkMat)); e2.position.set(0.10, 0.72, 0.13);
  } else if (shapeId === "castle") {
    const tower = add(new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.34, 0.76, 12), mainMat));
    tower.position.y = 0.54;
    const rim = add(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.34, 0.12, 12), mainMat));
    rim.position.y = 0.94;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const merlon = add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.12), mainMat));
      merlon.position.set(Math.cos(a) * 0.28, 1.06, Math.sin(a) * 0.28);
      merlon.rotation.y = -a;
    }
    const door = add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.08), darkMat));
    door.position.set(0, 0.30, 0.31);
    const pole = add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 6), whiteMat));
    pole.position.y = 1.18;
    const flag = add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.03), accentMat));
    flag.position.set(0.12, 1.28, 0);
  } else if (shapeId === "dino") {
    const body = add(new THREE.Mesh(new THREE.SphereGeometry(0.30, 14, 12), mainMat));
    body.scale.set(0.95, 1.15, 1.1);
    body.position.set(0, 0.46, -0.02);
    const neck = add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.34, 10), mainMat));
    neck.position.set(0, 0.78, 0.12);
    neck.rotation.x = 0.25;
    const head = add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.38), mainMat));
    head.position.set(0, 0.98, 0.22);
    const tail = add(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 8), mainMat));
    tail.position.set(0, 0.38, -0.36);
    tail.rotation.x = -1.15;
    for (let k = 0; k < 3; k++) {
      const sp = add(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.15, 5), accentMat));
      sp.position.set(0, 0.96 - k * 0.20, -0.06 - k * 0.12);
      sp.rotation.x = -0.6;
    }
    const eyeGeo = new THREE.SphereGeometry(0.036, 8, 8);
    const e1 = add(new THREE.Mesh(eyeGeo, darkMat)); e1.position.set(-0.14, 1.03, 0.30);
    const e2 = add(new THREE.Mesh(eyeGeo, darkMat)); e2.position.set(0.14, 1.03, 0.30);
  } else {
    // Default: "crown" 皇冠騎士
    const body = add(new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.34, 0.60, 14), mainMat));
    body.position.y = 0.46;
    const collar = add(new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.05, 8, 16), whiteMat));
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.75;
    const head = add(new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 14), mainMat));
    head.position.y = 0.95;
    const crownBase = add(new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.17, 0.16, 8), accentMat));
    crownBase.position.y = 1.24;
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      const tip = add(new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.16, 5), accentMat));
      tip.position.set(Math.cos(a) * 0.15, 1.36, Math.sin(a) * 0.15);
    }
  }

  return g;
}

export class PartyBoard3D {
  constructor(canvas, tiles, opts = {}) {
    this.canvas = canvas;
    this.tiles = tiles;
    this.onFollowChange = opts.onFollowChange || null;
    this.pawns = new Map();
    this.mineMeshes = new Map();
    this.floaters = [];
    this.activeAnims = [];
    this.clock = new THREE.Clock();
    this.disposed = false;

    // Orbit & follow camera state
    this.yaw = 0.34;
    this.pitch = 0.84;
    this.radius = 25.5;
    this.target = new THREE.Vector3(0, 0, 0.3);
    this.followActive = true;     // 預設開啟跟隨行動棋子
    this.manualPause = false;     // 使用者手動拖曳時暫停跟隨，下一輪自動恢復
    this.followPlayerId = null;
    this.followTurnKey = null;    // 回合識別（單人時玩家 id 不會變，所以用回合數判斷新回合）
    this.diceFocus = false;
    this.isDragging = false;
    this.pointers = new Map();
    this.lastPinchDist = 0;

    this._initRenderer();
    this._initScene();
    this._buildTabletop();
    this._buildTiles();
    this._buildCenterLandmarks();
    this._buildClouds();
    this._buildDie();
    this._initControls();
    this.resize();
    this._applyOverviewInstant();
    this._loop();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 260);

    // Studio party lighting: Hemisphere + Warm Key + Cool Fill + Golden Rim
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0xfef3c7, 0.90);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 1.42);
    key.position.set(18, 34, 17);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -22;
    key.shadow.camera.right = 22;
    key.shadow.camera.top = 22;
    key.shadow.camera.bottom = -22;
    key.shadow.camera.near = 4;
    key.shadow.camera.far = 78;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.028;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0x93c5fd, 0.58);
    fill.position.set(-17, 13, -7);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xfdba74, 0.68);
    rim.position.set(-9, 10, -18);
    this.scene.add(rim);
  }

  _buildTabletop() {
    // Rich walnut outer tabletop frame (40-tile scale)
    const outerWood = new THREE.Mesh(
      new THREE.BoxGeometry(27.6, 1.15, 27.6),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.55, metalness: 0.08 })
    );
    outerWood.position.y = -0.68;
    outerWood.receiveShadow = true;
    this.scene.add(outerWood);

    // Lower dark espresso plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(28.4, 0.52, 28.4),
      new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.62, metalness: 0.06 })
    );
    plinth.position.y = -1.32;
    plinth.receiveShadow = true;
    this.scene.add(plinth);

    // Brushed champagne-gold trim bevel
    const goldTrim = new THREE.Mesh(
      new THREE.BoxGeometry(26.5, 0.24, 26.5),
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.30, metalness: 0.55 })
    );
    goldTrim.position.y = -0.06;
    goldTrim.receiveShadow = true;
    this.scene.add(goldTrim);

    // Warm cream inlaid board surface
    const inlay = new THREE.Mesh(
      new THREE.BoxGeometry(25.9, 0.22, 25.9),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.62, metalness: 0.03 })
    );
    inlay.position.y = 0.02;
    inlay.receiveShadow = true;
    this.scene.add(inlay);

    // Inner lush emerald park meadow
    const grass = new THREE.Mesh(
      new THREE.BoxGeometry(19.9, 0.18, 19.9),
      new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.82 })
    );
    grass.position.y = 0.12;
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Inner decorative wooden border around the meadow
    const meadowRim = new THREE.Mesh(
      new THREE.BoxGeometry(20.24, 0.14, 20.24),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.22 })
    );
    meadowRim.position.y = 0.09;
    meadowRim.receiveShadow = true;
    this.scene.add(meadowRim);

    // Radial stone paths across the meadow
    const pathMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.72 });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(19.4, 0.06, 1.35), pathMat);
    p1.position.y = 0.21;
    p1.receiveShadow = true;
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 19.4), pathMat);
    p2.position.y = 0.21;
    p2.receiveShadow = true;
    this.scene.add(p1, p2);

    // Paved circular central courtyard
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(4.4, 4.65, 0.20, 36),
      new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.65 })
    );
    plaza.position.y = 0.18;
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    // Decorative gold ring on courtyard
    const plazaRing = new THREE.Mesh(
      new THREE.RingGeometry(3.85, 4.10, 36),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.45, side: THREE.DoubleSide })
    );
    plazaRing.rotation.x = -Math.PI / 2;
    plazaRing.position.y = 0.29;
    this.scene.add(plazaRing);
  }

  _buildTiles() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const sideMatCache = new Map();
    const tileGeo = new THREE.BoxGeometry(2.04, 0.38, 2.04);
    const plinthGeo = new THREE.BoxGeometry(2.12, 0.12, 2.12);
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.5, metalness: 0.12 });
    this.tileMeshes = [];

    this.tiles.forEach((tile, idx) => {
      const pos = tileGridPos(idx);
      const tex = makeTileTexture(tile, idx);
      tex.anisotropy = Math.min(8, maxAniso);

      if (!sideMatCache.has(tile.color)) {
        sideMatCache.set(tile.color, new THREE.MeshStandardMaterial({
          color: new THREE.Color(tile.color),
          roughness: 0.42,
          metalness: 0.08
        }));
      }
      const sideMat = sideMatCache.get(tile.color);
      const topMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.36,
        metalness: 0.03
      });

      const sub = new THREE.Mesh(plinthGeo, plinthMat);
      sub.position.set(pos.x, BOARD_Y - 0.13, pos.z);
      sub.receiveShadow = true;
      this.scene.add(sub);

      const mats = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];
      const mesh = new THREE.Mesh(tileGeo, mats);
      mesh.position.set(pos.x, BOARD_Y, pos.z);
      mesh.rotation.y = tileOutwardYaw(idx);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.tileMeshes[idx] = mesh;

      // Decorative 3D accents on special tiles (placed on inner corner)
      const yaw = tileOutwardYaw(idx);
      const cornerOff = new THREE.Vector3(0.68, 0, -0.68).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      if (tile.type === "START") {
        this._buildStartArch(pos.x, pos.z);
      } else if (tile.type === "ITEM") {
        const gift = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.36, 0.36),
          new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.3, metalness: 0.2 })
        );
        gift.position.set(pos.x + cornerOff.x, 0.92, pos.z + cornerOff.z);
        gift.castShadow = true;
        this.scene.add(gift);
        this.floaters.push({ mesh: gift, baseY: 0.92, phase: idx * 0.7, spin: 1.4 });
      } else if (tile.type === "CHANCE") {
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.25, 0),
          new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0x9a3412, emissiveIntensity: 0.22, roughness: 0.22 })
        );
        gem.position.set(pos.x + cornerOff.x, 0.96, pos.z + cornerOff.z);
        gem.castShadow = true;
        this.scene.add(gem);
        this.floaters.push({ mesh: gem, baseY: 0.96, phase: idx * 0.9, spin: 1.8 });
      } else if (tile.type === "DUEL") {
        const duelGem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.28, 0),
          new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 0.35, roughness: 0.2, metalness: 0.35 })
        );
        duelGem.scale.set(0.85, 1.35, 0.85);
        duelGem.position.set(pos.x + cornerOff.x, 1.0, pos.z + cornerOff.z);
        duelGem.castShadow = true;
        this.scene.add(duelGem);
        this.floaters.push({ mesh: duelGem, baseY: 1.0, phase: idx * 0.6, spin: 2.2 });
      } else if (tile.type === "BOMB") {
        const bg = new THREE.Group();
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 12, 10),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.45 })
        );
        const spark = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xef4444, emissiveIntensity: 0.9 })
        );
        spark.position.set(0.06, 0.28, 0);
        bg.add(ball, spark);
        bg.position.set(pos.x + cornerOff.x, 0.96, pos.z + cornerOff.z);
        this.scene.add(bg);
        this.floaters.push({ mesh: bg, baseY: 0.96, phase: idx * 1.1, spin: 1.6 });
      } else if (tile.type === "TRUST") {
        const trustG = new THREE.Group();
        const ringMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x0f766e, emissiveIntensity: 0.42, roughness: 0.22, metalness: 0.45 });
        const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.048, 8, 18), ringMat);
        const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.048, 8, 18), ringMat);
        ringA.rotation.y = 0.55;
        ringB.rotation.y = -0.55;
        ringB.position.x = 0.16;
        trustG.add(ringA, ringB);
        trustG.position.set(pos.x + cornerOff.x, 0.98, pos.z + cornerOff.z);
        this.scene.add(trustG);
        this.floaters.push({ mesh: trustG, baseY: 0.98, phase: idx * 0.75, spin: 1.7 });
      } else if (tile.type === "BONUS") {
        const coin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.2, roughness: 0.22, metalness: 0.68 })
        );
        coin.rotation.x = Math.PI / 2;
        coin.position.set(pos.x + cornerOff.x, 0.96, pos.z + cornerOff.z);
        coin.castShadow = true;
        this.scene.add(coin);
        this.floaters.push({ mesh: coin, baseY: 0.96, phase: idx * 0.8, spin: 2.4 });
      } else if (tile.type === "MINIGAME") {
        const mgGrp = new THREE.Group();
        const die = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.32, 0.32),
          new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0x9d174d, emissiveIntensity: 0.32, roughness: 0.22, metalness: 0.25 })
        );
        die.rotation.set(0.45, 0.6, 0.35);
        die.castShadow = true;
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.28, 0.04, 10, 24),
          new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xca8a04, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.65 })
        );
        halo.rotation.x = Math.PI / 2.6;
        mgGrp.add(die, halo);
        mgGrp.position.set(pos.x + cornerOff.x, 1.0, pos.z + cornerOff.z);
        this.scene.add(mgGrp);
        this.floaters.push({ mesh: mgGrp, baseY: 1.0, phase: idx * 0.85, spin: 2.1 });
      }
    });

    // Active tile highlight frame
    const ringGeo = new THREE.RingGeometry(1.04, 1.24, 4);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });
    this.tileHighlight = new THREE.Mesh(ringGeo, ringMat);
    this.tileHighlight.rotation.x = -Math.PI / 2;
    this.tileHighlight.position.y = BOARD_Y + 0.21;
    this.tileHighlight.visible = false;
    this.scene.add(this.tileHighlight);
    this.landPulse = null;
  }

  _buildStartArch(x, z) {
    const g = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.45 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.38 });
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 1.65, 10), goldMat);
    p1.position.set(-0.88, 1.12, 0.88);
    const p2 = p1.clone();
    p2.position.set(0.88, 1.12, 0.88);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.30, 0.20), redMat);
    bar.position.set(0, 1.96, 0.88);
    const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), goldMat);
    crown.position.set(0, 2.26, 0.88);
    [p1, p2, bar, crown].forEach((m) => { m.castShadow = true; g.add(m); });
    g.position.set(x, 0, z);
    this.scene.add(g);
  }

  _buildCenterLandmarks() {
    // Tiered marble & gold trophy fountain
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.05 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.68 });
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.25 });

    const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.68, 0.38, 20), marbleMat);
    basin.position.set(0, 0.45, 0);
    basin.castShadow = true;
    basin.receiveShadow = true;
    this.scene.add(basin);

    const water = new THREE.Mesh(new THREE.CylinderGeometry(1.30, 1.30, 0.06, 20), waterMat);
    water.position.set(0, 0.63, 0);
    this.scene.add(water);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.98, 0.72, 14), marbleMat);
    ped.position.set(0, 0.92, 0);
    ped.castShadow = true;
    ped.receiveShadow = true;
    this.scene.add(ped);

    const trophyGroup = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 0.52, 12), goldMat);
    stem.position.y = 0.26;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.32, 0.74, 14), goldMat);
    cup.position.y = 0.84;
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.34, 0),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.38, roughness: 0.18, metalness: 0.55 })
    );
    star.position.y = 1.66;
    [stem, cup, star].forEach((m) => { m.castShadow = true; trophyGroup.add(m); });
    trophyGroup.position.set(0, 1.28, 0);
    this.scene.add(trophyGroup);
    this.floaters.push({ mesh: trophyGroup, baseY: 1.28, phase: 0, spin: 0.65, amp: 0.07 });

    // 4 detailed charming cottages in the meadow corners
    const winMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.35, roughness: 0.3 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75 });
    const houseSpecs = [
      { x: -6.6, z: -6.6, wall: 0xffffff, roof: 0xf43f5e, rot: 0.78 },
      { x: 6.6,  z: -6.6, wall: 0xfffbeb, roof: 0x3b82f6, rot: -0.78 },
      { x: -6.6, z: 6.6,  wall: 0xffffff, roof: 0x8b5cf6, rot: 2.35 },
      { x: 6.6,  z: 6.6,  wall: 0xfffbeb, roof: 0xf59e0b, rot: -2.35 }
    ];
    for (const h of houseSpecs) {
      const hg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.08, 1.24), new THREE.MeshStandardMaterial({ color: h.wall, roughness: 0.65 }));
      body.position.y = 0.66;
      body.castShadow = true;
      body.receiveShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.16, 0.92, 4), new THREE.MeshStandardMaterial({ color: h.roof, roughness: 0.45 }));
      roof.position.y = 1.64;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 0.24), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7 }));
      chimney.position.set(0.36, 1.72, -0.18);
      chimney.castShadow = true;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 0.06), doorMat);
      door.position.set(0, 0.40, 0.63);
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.06), winMat);
      w1.position.set(-0.38, 0.78, 0.63);
      const w2 = w1.clone();
      w2.position.set(0.38, 0.78, 0.63);
      hg.add(body, roof, chimney, door, w1, w2);
      hg.scale.setScalar(1.28);
      hg.position.set(h.x, 0.14, h.z);
      hg.rotation.y = h.rot;
      this.scene.add(hg);
    }

    // Multi-tier low-poly pine & round trees
    const treePos = [
      [-3.5, -7.6], [3.5, -7.6], [-7.6, -3.5], [7.6, -3.5],
      [-7.6, 3.5], [7.6, 3.5], [-3.5, 7.6], [3.5, 7.6],
      [-4.8, -4.8], [4.8, -4.8], [-4.8, 4.8], [4.8, 4.8]
    ];
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
    const leafColors = [0x16a34a, 0x22c55e, 0x15803d, 0x4ade80];
    treePos.forEach(([tx, tz], i) => {
      const tg = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.65, 7), trunkMat);
      trunk.position.y = 0.42;
      trunk.castShadow = true;
      const leafMat = new THREE.MeshStandardMaterial({ color: leafColors[i % leafColors.length], roughness: 0.72 });
      if (i % 2 === 0) {
        const l1 = new THREE.Mesh(new THREE.ConeGeometry(0.64, 0.96, 7), leafMat);
        l1.position.y = 1.02;
        const l2 = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.82, 7), leafMat);
        l2.position.y = 1.56;
        l1.castShadow = true; l2.castShadow = true;
        tg.add(trunk, l1, l2);
      } else {
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.56, 1), leafMat);
        crown.position.y = 1.15;
        crown.castShadow = true;
        tg.add(trunk, crown);
      }
      tg.position.set(tx, 0.14, tz);
      this.scene.add(tg);
    });

    // 4 cute courtyard streetlamps
    const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.5 });
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.75, roughness: 0.2 });
    [[-3.2, -3.2], [3.2, -3.2], [-3.2, 3.2], [3.2, 3.2]].forEach(([lx, lz]) => {
      const lg = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.25, 8), lampPostMat);
      pole.position.y = 0.72;
      pole.castShadow = true;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), bulbMat);
      bulb.position.y = 1.42;
      lg.add(pole, bulb);
      lg.position.set(lx, 0.22, lz);
      this.scene.add(lg);
    });
  }

  _buildClouds() {
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const spots = [[-19.5, 6.5, -16], [20, 7.2, -14], [-19, 5.8, 15], [19.5, 6.2, 16]];
    spots.forEach(([cx, cy, cz], i) => {
      const cg = new THREE.Group();
      [[0, 0, 0, 1.25], [1.05, -0.1, 0.2, 0.95], [-0.95, -0.15, -0.1, 0.9]].forEach(([x, y, z, r]) => {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), cloudMat);
        puff.position.set(x, y, z);
        cg.add(puff);
      });
      cg.position.set(cx, cy, cz);
      this.scene.add(cg);
      this.floaters.push({ mesh: cg, baseY: cy, phase: i * 1.4, spin: 0.08, amp: 0.25 });
    });
  }

  _buildDie() {
    const mats = [
      makeDieFaceTexture(2), // +X
      makeDieFaceTexture(5), // -X
      makeDieFaceTexture(1), // +Y
      makeDieFaceTexture(6), // -Y
      makeDieFaceTexture(3), // +Z
      makeDieFaceTexture(4)  // -Z
    ].map((tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.28, metalness: 0.06 }));

    this.die = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.38, 1.38), mats);
    this.die.position.set(0, 3.6, 0);
    this.die.castShadow = true;
    this.die.visible = false;
    this.scene.add(this.die);
  }

  _createPawnMesh(shapeId, colorNum, idx) {
    const g = new THREE.Group();
    const mainMat = new THREE.MeshStandardMaterial({ color: colorNum, roughness: 0.34, metalness: 0.10 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.26, metalness: 0.45 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.40 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });

    const bodyGroup = buildPawnShapeGeometry(shapeId || "crown", mainMat, accentMat, whiteMat, darkMat);
    bodyGroup.scale.setScalar(1.08);
    g.add(bodyGroup);

    // Turn indicator ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.62, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    ring.visible = false;
    g.add(ring);

    // Shield bubble
    const shield = new THREE.Mesh(
      new THREE.SphereGeometry(0.76, 16, 12),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8, transparent: true, opacity: 0.30, roughness: 0.1, metalness: 0.2
      })
    );
    shield.position.y = 0.72;
    shield.visible = false;
    g.add(shield);

    // Golden Fever Aura (visible when streak >= 3)
    // v10: 光環移到棋子頭頂上方（最高的棋子約 1.6），像漂浮的金色光環，並加強特效
    const feverAura = new THREE.Group();
    const auraRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.05, 10, 36),
      new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffb300, emissiveIntensity: 1.6, roughness: 0.15, metalness: 0.55 })
    );
    auraRing1.rotation.x = Math.PI / 2 - 0.32;
    const auraRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.33, 0.028, 8, 32),
      new THREE.MeshStandardMaterial({ color: 0xfff7c2, emissive: 0xffd54a, emissiveIntensity: 1.9, roughness: 0.12, metalness: 0.4 })
    );
    auraRing2.rotation.x = Math.PI / 2 + 0.22;
    auraRing2.rotation.z = 0.18;
    // 柔光暈：外圈半透明金色光環
    const auraGlow = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.12, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    auraGlow.rotation.x = Math.PI / 2 - 0.32;
    const sparks = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.075, 0);
    const sparkMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffa000, emissiveIntensity: 1.8 });
    for (let si = 0; si < 8; si++) {
      const sp = new THREE.Mesh(sparkGeo, sparkMat);
      feverAura.add(sp);
      sparks.push(sp);
    }
    const feverLight = new THREE.PointLight(0xffc53d, 0, 3.6, 2);
    feverLight.position.set(0, 0, 0);
    feverAura.add(auraRing1, auraRing2, auraGlow, feverLight);
    feverAura.userData.glow = auraGlow;
    feverAura.userData.light = feverLight;
    feverAura.position.y = FEVER_HALO_Y;
    feverAura.visible = false;
    g.add(feverAura);

    this.scene.add(g);
    return { group: g, ring, shield, feverAura, feverSparks: sparks, tile: 0, idx, shape: shapeId || "crown", colorNum, animating: false };
  }

  holdPawn(playerId, tile) {
    const rec = this.pawns.get(playerId);
    if (!rec || rec.animating) return;
    rec.animating = true;
    rec.tile = tile;
    const p = tileGridPos(tile);
    rec.group.position.set(p.x, BOARD_Y + 0.19, p.z);
  }

  releasePawn(playerId) {
    const rec = this.pawns.get(playerId);
    if (rec) rec.animating = false;
    this._layoutStaticPawns();
  }

  pawnTile(playerId) {
    const rec = this.pawns.get(playerId);
    return rec ? rec.tile : -1;
  }

  pulseTile(tileIdx) {
    this.highlightTile(tileIdx);
    const mesh = this.tileMeshes[tileIdx];
    if (mesh) this.landPulse = { mesh, t: 0, dur: 1.6 };
  }

  // 跟隨模式中若被手動拖曳暫停，恢復自動跟隨（全景模式不動）
  resumeFollow() {
    if (this.followActive && this.manualPause) {
      this.manualPause = false;
      this._emitFollowChange();
    }
  }

  syncPlayers(roster, activePlayerId, turnKey) {
    const alive = new Set(roster.map((p) => p.id));
    for (const [id, rec] of this.pawns.entries()) {
      if (!alive.has(id)) {
        this.scene.remove(rec.group);
        this.pawns.delete(id);
      }
    }

    roster.forEach((p, idx) => {
      const shapeId = p.shape || PAWN_SHAPES[idx % PAWN_SHAPES.length].id;
      const colorNum = resolveColorNum(p.colorHex || p.color, idx);
      let rec = this.pawns.get(p.id);
      if (rec && (rec.shape !== shapeId || rec.colorNum !== colorNum)) {
        const prevTile = rec.tile;
        const wasAnim = rec.animating;
        this.scene.remove(rec.group);
        rec = this._createPawnMesh(shapeId, colorNum, idx);
        rec.tile = prevTile;
        rec.animating = wasAnim;
        this.pawns.set(p.id, rec);
      } else if (!rec) {
        rec = this._createPawnMesh(shapeId, colorNum, idx);
        rec.tile = p.pos || 0;
        this.pawns.set(p.id, rec);
      }
      rec.ring.visible = p.id === activePlayerId;
      rec.shield.visible = !!p.shield;
      if (rec.feverAura) rec.feverAura.visible = (p.streak || 0) >= 3;
      if (!rec.animating) {
        rec.tile = p.pos || 0;
      }
    });

    if (activePlayerId) this.followPlayerId = activePlayerId;
    // 新回合開始（不論是不是同一位玩家，例如單人玩）就恢復自動跟隨
    if (turnKey != null && turnKey !== this.followTurnKey) {
      const first = this.followTurnKey === null;
      this.followTurnKey = turnKey;
      if (!first) this.resumeFollow();
    }

    this._layoutStaticPawns();
  }

  _layoutStaticPawns() {
    const byTile = new Map();
    for (const rec of this.pawns.values()) {
      if (rec.animating) continue;
      if (!byTile.has(rec.tile)) byTile.set(rec.tile, []);
      byTile.get(rec.tile).push(rec);
    }
    for (const [tileIdx, list] of byTile.entries()) {
      const base = tileGridPos(tileIdx);
      list.forEach((rec, i) => {
        const ang = (i / Math.max(1, list.length)) * Math.PI * 2 + 0.4;
        const rad = list.length === 1 ? 0 : 0.46;
        rec.group.position.set(
          base.x + Math.cos(ang) * rad,
          BOARD_Y + 0.19,
          base.z + Math.sin(ang) * rad
        );
      });
    }
  }

  highlightTile(tileIdx) {
    if (tileIdx == null || tileIdx < 0) {
      this.tileHighlight.visible = false;
      return;
    }
    const p = tileGridPos(tileIdx);
    this.tileHighlight.position.set(p.x, BOARD_Y + 0.21, p.z);
    this.tileHighlight.rotation.z = Math.PI / 4 + tileOutwardYaw(tileIdx);
    this.tileHighlight.visible = true;
  }

  _createMineMesh(tileIdx) {
    const pos = tileGridPos(tileIdx);
    const g = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.65 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.16, 16), metalMat);
    body.position.y = 0.08;
    body.castShadow = true;
    g.add(body);
    for (let k = 0; k < 4; k++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), metalMat);
      const a = (k * Math.PI) / 2 + Math.PI / 4;
      spike.position.set(Math.cos(a) * 0.34, 0.14, Math.sin(a) * 0.34);
      spike.rotation.z = -Math.cos(a) * 0.7;
      spike.rotation.x = Math.sin(a) * 0.7;
      g.add(spike);
    }
    const ledMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.0, roughness: 0.15 });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), ledMat);
    led.position.y = 0.19;
    g.add(led);
    const warnRing = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.58, 24),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    warnRing.rotation.x = -Math.PI / 2;
    warnRing.position.y = 0.02;
    g.add(warnRing);
    g.position.set(pos.x, BOARD_Y + 0.19, pos.z);
    this.scene.add(g);
    return { group: g, ledMat, warnRing };
  }

  syncMines(minesObj) {
    const active = minesObj || {};
    for (const [k, rec] of this.mineMeshes.entries()) {
      if (!active[k]) {
        this.scene.remove(rec.group);
        this.mineMeshes.delete(k);
      }
    }
    Object.keys(active).forEach((k) => {
      const idx = Number(k);
      if (!this.mineMeshes.has(idx)) {
        this.mineMeshes.set(idx, this._createMineMesh(idx));
      }
    });
  }

  triggerMineBlast(tileIdx) {
    const pos = tileGridPos(tileIdx);
    const blast = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 })
    );
    blast.position.set(pos.x, BOARD_Y + 0.55, pos.z);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.55, 24),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, BOARD_Y + 0.25, pos.z);
    this.scene.add(blast, ring);
    let elapsed = 0;
    const dur = 0.72;
    this.activeAnims.push((dt) => {
      elapsed += dt;
      const t = Math.min(1, elapsed / dur);
      const s = 1 + t * 3.8;
      blast.scale.setScalar(s);
      blast.material.opacity = (1 - t) * 0.92;
      ring.scale.setScalar(1 + t * 5.2);
      ring.material.opacity = (1 - t) * 0.9;
      if (t >= 1) {
        this.scene.remove(blast, ring);
        blast.geometry.dispose(); blast.material.dispose();
        ring.geometry.dispose(); ring.material.dispose();
        return true;
      }
      return false;
    });
  }

  // v10: 炸彈接力爆炸 — 在受害者所在格子炸開（火花 + 衝擊波 + 閃光）；防護罩擋住時改成青色護盾光罩
  playBlast(tileIdx, blocked) {
    const pos = tileGridPos(tileIdx);
    const objs = [];
    const add = (mesh) => { this.scene.add(mesh); objs.push(mesh); };
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 18, 14),
      new THREE.MeshBasicMaterial({ color: blocked ? 0x67e8f9 : 0xfff1a8, transparent: true, opacity: 0.95, depthWrite: false })
    );
    core.position.set(pos.x, BOARD_Y + 0.7, pos.z);
    add(core);
    const fire = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 18, 14),
      new THREE.MeshBasicMaterial({ color: blocked ? 0x22d3ee : 0xf97316, transparent: true, opacity: 0.8, depthWrite: false })
    );
    fire.position.set(pos.x, BOARD_Y + 0.65, pos.z);
    add(fire);
    const rings = [0, 1].map((k) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.35, 0.6, 28),
        new THREE.MeshBasicMaterial({ color: blocked ? 0x06b6d4 : (k ? 0xfacc15 : 0xef4444), side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, BOARD_Y + 0.26 + k * 0.02, pos.z);
      add(ring);
      return ring;
    });
    const sparks = [];
    const nSparks = blocked ? 8 : 16;
    for (let i = 0; i < nSparks; i++) {
      const sp = new THREE.Mesh(
        new THREE.SphereGeometry(blocked ? 0.07 : 0.09, 8, 6),
        new THREE.MeshBasicMaterial({ color: blocked ? 0xa5f3fc : (i % 3 === 0 ? 0xfde047 : (i % 3 === 1 ? 0xfb923c : 0xef4444)), transparent: true, opacity: 1, depthWrite: false })
      );
      const ang = (i / nSparks) * Math.PI * 2 + Math.random() * 0.3;
      sp.position.set(pos.x, BOARD_Y + 0.6, pos.z);
      sp.userData.v = { x: Math.cos(ang) * (1.8 + Math.random() * 1.4), y: 2.6 + Math.random() * 2.2, z: Math.sin(ang) * (1.8 + Math.random() * 1.4) };
      add(sp);
      sparks.push(sp);
    }
    const flash = new THREE.PointLight(blocked ? 0x67e8f9 : 0xffa040, 0, 9, 2);
    flash.position.set(pos.x, BOARD_Y + 1.6, pos.z);
    add(flash);
    let elapsed = 0;
    const dur = 1.25;
    this.activeAnims.push((dt) => {
      elapsed += dt;
      const t = Math.min(1, elapsed / dur);
      const ease = 1 - Math.pow(1 - t, 2);
      core.scale.setScalar(0.6 + ease * (blocked ? 2.4 : 3.2));
      core.material.opacity = (1 - t) * 0.95;
      fire.scale.setScalar(1 + ease * (blocked ? 2.6 : 4.6));
      fire.material.opacity = (1 - t) * 0.8;
      rings.forEach((ring, k) => {
        const tk = Math.max(0, Math.min(1, (t - k * 0.12) / (1 - k * 0.12)));
        ring.scale.setScalar(1 + tk * (blocked ? 4.5 : 7));
        ring.material.opacity = (1 - tk) * 0.95;
      });
      sparks.forEach((sp) => {
        const v = sp.userData.v;
        sp.position.set(pos.x + v.x * elapsed, BOARD_Y + 0.6 + v.y * elapsed - 4.5 * elapsed * elapsed, pos.z + v.z * elapsed);
        sp.material.opacity = 1 - t;
      });
      flash.intensity = (1 - t) * (blocked ? 3 : 6) * (t < 0.08 ? t / 0.08 : 1);
      if (t >= 1) {
        objs.forEach((o) => {
          this.scene.remove(o);
          if (o.geometry) o.geometry.dispose();
          if (o.material) o.material.dispose();
        });
        return true;
      }
      return false;
    });
  }

  projectPawnScreen(playerId) {
    const rec = this.pawns.get(playerId);
    if (!rec) return null;
    const v = rec.group.position.clone();
    v.y += 1.95;
    v.project(this.camera);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      visible: v.z < 1
    };
  }

  animateDice(val) {
    const run = () => this._animateDiceNow(val);
    const p = (this.diceQueue || Promise.resolve()).then(run, run);
    this.diceQueue = p.catch(() => {});
    return p;
  }

  hideDie() {
    this.die.visible = false;
    this.diceFocus = false;
  }

  topFaceValue() {
    const faceVal = [2, 5, 1, 6, 3, 4];
    const normals = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
    this.die.updateMatrixWorld(true);
    const q = this.die.getWorldQuaternion(new THREE.Quaternion());
    let best = -1, bestY = -2;
    normals.forEach((n, i) => {
      const w = new THREE.Vector3(...n).applyQuaternion(q);
      if (w.y > bestY) { bestY = w.y; best = faceVal[i]; }
    });
    return { value: best, upDot: bestY };
  }

  verifyTileOrientations() {
    const bad = [];
    for (let i = 0; i < this.tileMeshes.length; i++) {
      const m = this.tileMeshes[i];
      m.updateMatrixWorld(true);
      const q = m.getWorldQuaternion(new THREE.Quaternion());
      // Local +Z is the bottom of the tile canvas (should point outward)
      const bottomDir = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
      const expected = tileOutwardNormal(i);
      const dot = bottomDir.dot(expected);
      if (dot < 0.99) bad.push({ idx: i, dot, got: bottomDir.toArray(), expected: expected.toArray() });
    }
    return { ok: bad.length === 0, total: this.tileMeshes.length, bad };
  }

  _animateDiceNow(val) {
    return new Promise((resolve) => {
      clearTimeout(this.dieHideTimer);
      this.die.visible = true;
      this.diceFocus = true;
      this.resumeFollow(); // 開始擲骰就恢復跟隨
      const targetEuler = DIE_ROTATIONS[val] || DIE_ROTATIONS[1];
      const startRot = { x: Math.random() * 6, y: Math.random() * 6, z: Math.random() * 6 };
      const spinsX = Math.PI * 4;
      const spinsZ = Math.PI * 4;
      const dur = 0.85;
      let elapsed = 0;

      this.activeAnims.push((dt) => {
        elapsed += dt;
        const t = Math.min(1, elapsed / dur);
        const ease = 1 - Math.pow(1 - t, 3);
        const bounce = Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t) * 3.1;
        this.die.position.set(0, 3.0 + bounce, 0);
        this.die.rotation.set(
          THREE.MathUtils.lerp(startRot.x, targetEuler.x + spinsX, ease),
          THREE.MathUtils.lerp(startRot.y, targetEuler.y, ease),
          THREE.MathUtils.lerp(startRot.z, targetEuler.z + spinsZ, ease)
        );
        if (t >= 1) {
          this.die.rotation.copy(targetEuler);
          this.die.position.set(0, 3.0, 0);
          this.landedValue = val;
          clearTimeout(this.dieHideTimer);
          this.dieHideTimer = setTimeout(() => this.hideDie(), 4200);
          resolve();
          return true;
        }
        return false;
      });
    });
  }

  animateMove(playerId, fromTile, steps, onHop) {
    const rec = this.pawns.get(playerId);
    if (!rec || steps === 0) return Promise.resolve();
    this.diceFocus = false;
    this.followPlayerId = playerId;
    this.resumeFollow();
    rec.animating = true;
    const dir = steps > 0 ? 1 : -1;
    const count = Math.abs(steps);
    let cur = fromTile;
    let stepIdx = 0;

    return new Promise((resolve) => {
      const nextHop = () => {
        if (stepIdx >= count) {
          rec.animating = false;
          rec.tile = cur;
          this._layoutStaticPawns();
          this.highlightTile(cur);
          resolve();
          return;
        }
        const startPos = tileGridPos(cur);
        cur = (cur + dir + TILE_COUNT) % TILE_COUNT;
        const endPos = tileGridPos(cur);
        stepIdx++;
        if (onHop) onHop(cur);

        let elapsed = 0;
        const hopDur = 0.24;
        this.activeAnims.push((dt) => {
          elapsed += dt;
          const t = Math.min(1, elapsed / hopDur);
          rec.group.position.set(
            THREE.MathUtils.lerp(startPos.x, endPos.x, t),
            BOARD_Y + 0.19 + Math.sin(t * Math.PI) * 1.25,
            THREE.MathUtils.lerp(startPos.z, endPos.z, t)
          );
          if (t >= 1) {
            rec.tile = cur;
            nextHop();
            return true;
          }
          return false;
        });
      };
      nextHop();
    });
  }

  animateTeleport(playerId, toTile) {
    const rec = this.pawns.get(playerId);
    if (!rec) return Promise.resolve();
    this.diceFocus = false;
    this.followPlayerId = playerId;
    this.resumeFollow();
    rec.animating = true;
    const dest = tileGridPos(toTile);
    let elapsed = 0;
    const dur = 0.52;
    const startPos = rec.group.position.clone();

    return new Promise((resolve) => {
      this.activeAnims.push((dt) => {
        elapsed += dt;
        const t = Math.min(1, elapsed / dur);
        rec.group.position.set(
          THREE.MathUtils.lerp(startPos.x, dest.x, t),
          BOARD_Y + 0.19 + Math.sin(t * Math.PI) * 4.0,
          THREE.MathUtils.lerp(startPos.z, dest.z, t)
        );
        rec.group.rotation.y = t * Math.PI * 4;
        if (t >= 1) {
          rec.group.rotation.y = 0;
          rec.animating = false;
          rec.tile = toTile;
          this._layoutStaticPawns();
          this.highlightTile(toTile);
          resolve();
          return true;
        }
        return false;
      });
    });
  }

  _overviewParams() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    if (aspect < 0.85) {
      return {
        yaw: 0.10,
        pitch: 1.05,
        radius: Math.min(78, Math.max(52, 34.0 / Math.max(0.42, aspect))),
        target: new THREE.Vector3(0, -0.45, 0.45)
      };
    }
    return {
      yaw: 0.30,
      pitch: 0.88,
      radius: 40.5,
      target: new THREE.Vector3(0, -0.35, 0.45)
    };
  }

  _followParams(pawnPos) {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    const isPortrait = aspect < 0.85;
    if (this.diceFocus) {
      return {
        pitch: isPortrait ? 0.94 : 0.82,
        radius: isPortrait ? 26.5 : 19.5,
        target: new THREE.Vector3(pawnPos.x * 0.25, 1.35, pawnPos.z * 0.25)
      };
    }
    return {
      pitch: isPortrait ? 0.86 : 0.76,
      radius: isPortrait ? 21.5 : 15.8,
      target: new THREE.Vector3(pawnPos.x * 0.90, 0.55, pawnPos.z * 0.90)
    };
  }

  _applyOverviewInstant() {
    const ov = this._overviewParams();
    this.yaw = ov.yaw;
    this.pitch = ov.pitch;
    this.radius = ov.radius;
    this.target.copy(ov.target);
    this._updateCamera();
  }

  setFollowMode(enabled, resetTurnKey) {
    if (resetTurnKey) this.followTurnKey = null;
    this.followActive = !!enabled;
    this.manualPause = false;
    if (!this.followActive) {
      this._applyOverviewInstant();
    }
    this._emitFollowChange();
  }

  isFollowing() {
    return this.followActive && !this.manualPause;
  }

  setOverview() {
    this.setFollowMode(false);
  }

  resetCamera() {
    if (this.followActive) {
      this.manualPause = false;
      this._emitFollowChange();
    } else {
      this._applyOverviewInstant();
    }
  }

  getCameraState() {
    return {
      followActive: this.followActive,
      manualPause: this.manualPause,
      following: this.isFollowing(),
      followPlayerId: this.followPlayerId,
      yaw: this.yaw,
      pitch: this.pitch,
      radius: this.radius,
      target: { x: this.target.x, y: this.target.y, z: this.target.z }
    };
  }

  _emitFollowChange() {
    if (this.onFollowChange) this.onFollowChange(this.isFollowing(), this.followActive);
  }

  _updateCamera() {
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    this.camera.position.set(
      this.target.x + this.radius * cp * Math.sin(this.yaw),
      this.target.y + this.radius * sp,
      this.target.z + this.radius * cp * Math.cos(this.yaw)
    );
    this.camera.lookAt(this.target);
  }

  _initControls() {
    const el = this.canvas;
    const pauseFollowOnManual = () => {
      if (this.followActive && !this.manualPause) {
        this.manualPause = true;
        this._emitFollowChange();
      }
    };
    el.addEventListener("pointerdown", (e) => {
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 1) this.isDragging = true;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener("pointermove", (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      const prev = this.pointers.get(e.pointerId);
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.pointers.size === 1 && this.isDragging) {
        if (Math.hypot(dx, dy) > 1.5) pauseFollowOnManual();
        this.yaw -= dx * 0.007;
        this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.006, 0.42, 1.38);
        this._updateCamera();
      } else if (this.pointers.size === 2) {
        const pts = Array.from(this.pointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.lastPinchDist > 0) {
          pauseFollowOnManual();
          this.radius = THREE.MathUtils.clamp(this.radius - (dist - this.lastPinchDist) * 0.045, 11, 88);
          this._updateCamera();
        }
        this.lastPinchDist = dist;
      }
    });
    const endPtr = (e) => {
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.lastPinchDist = 0;
      if (this.pointers.size === 0) this.isDragging = false;
    };
    el.addEventListener("pointerup", endPtr);
    el.addEventListener("pointercancel", endPtr);
    el.addEventListener("wheel", (e) => {
      e.preventDefault();
      pauseFollowOnManual();
      this.radius = THREE.MathUtils.clamp(this.radius + e.deltaY * 0.016, 11, 88);
      this._updateCamera();
    }, { passive: false });

    this._onResize = () => this.resize();
    window.addEventListener("resize", this._onResize);
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    if (w < 10 || h < 10) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this._updateCamera();
  }

  _loop() {
    if (this.disposed) return;
    requestAnimationFrame(() => this._loop());
    const rawDt = this.clock.getDelta();
    const dt = Math.min(0.05, rawDt);
    const animDt = Math.min(0.25, rawDt);
    const t = this.clock.elapsedTime;

    for (const f of this.floaters) {
      f.mesh.position.y = f.baseY + Math.sin(t * 2.1 + f.phase) * (f.amp || 0.1);
      f.mesh.rotation.y += dt * (f.spin || 0.8);
    }

    // Active turn ring pulse + Golden Fever Aura
    for (const rec of this.pawns.values()) {
      if (!rec.animating && rec.ring.visible) {
        rec.ring.rotation.z = t * 1.6;
        const s = 1 + Math.sin(t * 5) * 0.06;
        rec.ring.scale.set(s, s, 1);
      }
      if (rec.feverAura && rec.feverAura.visible) {
        const fa = rec.feverAura;
        fa.rotation.y = t * 1.8;
        fa.position.y = FEVER_HALO_Y + Math.sin(t * 2.6) * 0.07; // 輕輕上下漂浮
        const fs = 1 + Math.sin(t * 5) * 0.06;
        fa.scale.set(fs, 1, fs);
        const glow = fa.userData.glow;
        if (glow) glow.material.opacity = 0.2 + 0.16 * (0.5 + 0.5 * Math.sin(t * 4.2));
        const fl = fa.userData.light;
        if (fl) fl.intensity = 1.4 + 0.8 * (0.5 + 0.5 * Math.sin(t * 4.2));
        if (rec.feverSparks) {
          const n = rec.feverSparks.length;
          rec.feverSparks.forEach((sp, si) => {
            const prog = (t * 0.55 + si / n) % 1; // 0..1 往上飄
            const ang = t * 2.2 + si * (Math.PI * 2 / n);
            const rad = 0.42 + prog * 0.12;
            sp.position.set(Math.cos(ang) * rad, -0.55 + prog * 1.05, Math.sin(ang) * rad);
            const sc = 0.45 + Math.sin(prog * Math.PI) * 0.8;
            sp.scale.setScalar(sc);
            sp.rotation.y = t * 4;
            sp.rotation.x = t * 3;
          });
        }
      }
    }

    // Blinking landmine beacons
    for (const mRec of this.mineMeshes.values()) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 7.5);
      mRec.ledMat.emissiveIntensity = 0.35 + pulse * 1.15;
      const ms = 0.94 + pulse * 0.14;
      mRec.warnRing.scale.set(ms, ms, 1);
      mRec.warnRing.material.opacity = 0.38 + pulse * 0.48;
    }

    if (this.landPulse) {
      const lp = this.landPulse;
      lp.t += dt;
      const k = Math.min(1, lp.t / lp.dur);
      const s = 1 + Math.abs(Math.sin(k * Math.PI * 3)) * (1 - k) * 0.14;
      lp.mesh.scale.set(s, 1 + (s - 1) * 2.2, s);
      lp.mesh.position.y = BOARD_Y + (s - 1) * 0.6;
      if (k >= 1) { lp.mesh.scale.set(1, 1, 1); lp.mesh.position.y = BOARD_Y; this.landPulse = null; }
    }

    // Step active animations
    if (this.activeAnims.length) {
      const running = this.activeAnims;
      this.activeAnims = this.activeAnims.filter((fn) => !running.includes(fn));
      for (const fn of running) if (!fn(animDt)) this.activeAnims.push(fn);
    }

    // Smooth camera follow on active pawn
    if (this.followActive && !this.manualPause && !this.isDragging) {
      const rec = this.followPlayerId ? this.pawns.get(this.followPlayerId) : null;
      if (rec) {
        const fp = this._followParams(rec.group.position);
        const alpha = 1 - Math.exp(-5.5 * dt);
        this.target.lerp(fp.target, alpha);
        this.radius = THREE.MathUtils.lerp(this.radius, fp.radius, alpha);
        this.pitch = THREE.MathUtils.lerp(this.pitch, fp.pitch, alpha);
        this._updateCamera();
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    window.removeEventListener("resize", this._onResize);
    this.renderer.dispose();
  }
}
