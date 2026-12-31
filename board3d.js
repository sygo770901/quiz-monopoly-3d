import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const TILE_COUNT = 40;
const SIDE_LEN = 10;
const HALF_SIDE = 5;
const TILE_STEP = 2.25;
const BOARD_Y = 0.22;
const FEVER_HALO_Y = 1.92;
const START_ARCH_BACK = 1.7; // v36：起點拱門往外移的距離
const PAWN_GROUND_Y = BOARD_Y + 0.19;
const PAWN_FOOT = 0.04; // 模型腳底相對 group 原點的高度
// v36：各動物頭頂高度（相對 group 原點；上面那隻的腳底 0.04 要剛好踩在這個高度）
const PAWN_HEAD_TOP = { cat: 1.028, fox: 1.042, bunny: 1.154, pig: 1.174, penguin: 1.176, dog: 1.191, polar: 0.801, panda: 1.17, lion: 1.007, chick: 1.099, monkey: 1.089, elephant: 1.22 };
const MODEL_ROOT = "assets/models/";

export const PAWN_SHAPES = [
  { id: "cat",     name: "小貓咪", icon: "🐱", file: "cube-pets/animal-cat.glb" },
  { id: "dog",     name: "小狗狗", icon: "🐶", file: "cube-pets/animal-dog.glb" },
  { id: "penguin", name: "小企鵝", icon: "🐧", file: "cube-pets/animal-penguin.glb" },
  { id: "polar",   name: "北極熊", icon: "🐻‍❄️", file: "cube-pets/animal-polar.glb" },
  { id: "bunny",   name: "小兔子", icon: "🐰", file: "cube-pets/animal-bunny.glb" },
  { id: "fox",     name: "小狐狸", icon: "🦊", file: "cube-pets/animal-fox.glb" },
  { id: "pig",     name: "小豬豬", icon: "🐷", file: "cube-pets/animal-pig.glb" },
  { id: "panda",   name: "貓熊",   icon: "🐼", file: "cube-pets/animal-panda.glb" },
  { id: "lion",    name: "小獅子", icon: "🦁", file: "cube-pets/animal-lion.glb" },
  { id: "chick",   name: "小雞",   icon: "🐥", file: "cube-pets/animal-chick.glb" },
  { id: "monkey",  name: "小猴子", icon: "🐵", file: "cube-pets/animal-monkey.glb" },
  { id: "elephant",name: "小象",   icon: "🐘", file: "cube-pets/animal-elephant.glb" }
];

// 舊版 10 種幾何棋子 shapeId → 現行 8 隻 Cube Pets，避免 localStorage / 舊房間資料報錯
export const LEGACY_SHAPE_MAP = {
  crown: "cat",
  cat: "cat",
  duck: "penguin",
  rocket: "fox",
  robot: "dog",
  wizard: "bunny",
  car: "pig",
  star: "panda",
  castle: "polar",
  dino: "fox",
  dog: "dog",
  penguin: "penguin",
  polar: "polar",
  bunny: "bunny",
  fox: "fox",
  pig: "pig",
  panda: "panda",
  lion: "lion",
  chick: "chick",
  monkey: "monkey",
  elephant: "elephant"
};

export function resolvePawnShape(id) {
  if (PAWN_SHAPES.some((s) => s.id === id)) return id;
  if (id && LEGACY_SHAPE_MAP[id]) return LEGACY_SHAPE_MAP[id];
  return PAWN_SHAPES[0].id;
}

const SHAPE_BY_ID = Object.fromEntries(PAWN_SHAPES.map((s) => [s.id, s]));
const gltfLoader = new GLTFLoader();
const gltfCache = new Map();

const HERO_TREE_FILE = "holiday/tree-decorated-snow.glb";
const VILLAGE_FILES = [
  "holiday/cabin-wall.glb",
  "holiday/cabin-wall-roof.glb",
  "holiday/cabin-corner-logs.glb",
  "holiday/cabin-window-a.glb",
  "holiday/cabin-window-b.glb",
  "holiday/cabin-window-large.glb",
  "holiday/cabin-doorway.glb",
  "holiday/cabin-overhang-doorway.glb",
  "holiday/cabin-roof-snow.glb",
  "holiday/cabin-roof-snow-chimney.glb",
  "holiday/cabin-roof.glb",
  "holiday/cabin-roof-chimney.glb",
  "holiday/cabin-roof-dormer.glb",
  "holiday/wreath-decorated.glb",
  "holiday/lantern-hanging.glb",
  "holiday/bench.glb",
  "holiday/trainset-rail-detailed-bend.glb",
  "holiday/train-locomotive.glb",
  "holiday/train-wagon-short.glb",
  "holiday/train-tender.glb",
  "holiday/lantern.glb",
  "holiday/lights-colored.glb",
  "holiday/lights-red.glb",
  "holiday/lights-green.glb",
  "holiday/snowman-hat.glb",
  "holiday/reindeer.glb",
  "holiday/sled.glb",
  "holiday/present-a-cube.glb",
  "holiday/present-b-cube.glb",
  "holiday/present-a-rectangle.glb",
  "holiday/present-b-rectangle.glb",
  "holiday/present-a-round.glb",
  "holiday/present-b-round.glb",
  "holiday/tree-snow-a.glb",
  "holiday/tree-snow-b.glb",
  "holiday/tree-snow-c.glb",
  "holiday/tree.glb",
  "holiday/tree-decorated.glb",
  "holiday/snow-pile.glb",
  "holiday/snow-flat.glb",
  "holiday/snow-flat-large.glb",
  "holiday/rocks-small.glb",
  "holiday/rocks-medium.glb",
  "holiday/rocks-large.glb",
  "holiday/candy-cane-red.glb",
  "holiday/candy-cane-green.glb"
];
const TILE_PROP_FILES = [
  "holiday/present-a-cube.glb",
  "platformer/coin-gold.glb",
  "platformer/crate-item.glb",
  "platformer/flag.glb",
  "poly-pizza/dynamite-with-timer.glb",
  "platformer/heart.glb",
  "platformer/star.glb"
];
const PAWN_FILES = PAWN_SHAPES.map((s) => s.file);
const PRELOAD_FILES = [...new Set([HERO_TREE_FILE, ...VILLAGE_FILES, ...TILE_PROP_FILES, ...PAWN_FILES])];
const GLTF_LOAD_CONCURRENCY = 12;

function loadGltf(relPath) {
  const url = MODEL_ROOT + relPath;
  if (!gltfCache.has(url)) {
    // Cache the in-flight Promise immediately so lobby preload and Board3D share one request.
    const pending = new Promise((resolve, reject) => {
      gltfLoader.load(url, resolve, undefined, (err) => {
        gltfCache.delete(url);
        reject(err);
      });
    });
    gltfCache.set(url, pending);
  }
  return gltfCache.get(url);
}

async function loadGltfBatch(files, concurrency = GLTF_LOAD_CONCURRENCY) {
  const list = [...new Set(files)];
  const results = new Map();
  if (!list.length) return results;
  let next = 0;
  const workerCount = Math.max(1, Math.min(concurrency, list.length));
  async function worker() {
    while (next < list.length) {
      const file = list[next++];
      try {
        results.set(file, { status: "fulfilled", value: await loadGltf(file) });
      } catch (reason) {
        results.set(file, { status: "rejected", reason });
      }
    }
  }
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}

let preloadBoardModelsPromise = null;

export function preloadBoardModels() {
  if (!preloadBoardModelsPromise) {
    preloadBoardModelsPromise = loadGltfBatch(PRELOAD_FILES, GLTF_LOAD_CONCURRENCY).catch((err) => {
      preloadBoardModelsPromise = null;
      throw err;
    });
  }
  return preloadBoardModelsPromise;
}

if (typeof window !== "undefined") {
  window.preloadBoardModels = preloadBoardModels;
}

function cloneGltfScene(gltf) {
  const root = gltf.scene.clone(true);
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (Array.isArray(obj.material)) obj.material = obj.material.map((m) => m.clone());
      else if (obj.material) obj.material = obj.material.clone();
    }
  });
  return root;
}

function fitObject(root, targetHeight) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const h = Math.max(size.y, 0.001);
  root.scale.multiplyScalar(targetHeight / h);
  root.updateMatrixWorld(true);
  const fitted = new THREE.Box3().setFromObject(root);
  const center = fitted.getCenter(new THREE.Vector3());
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= fitted.min.y;
  return root;
}

function makeGlowTexture() {
  const S = 128;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  grd.addColorStop(0, "rgba(255, 214, 120, 0.95)");
  grd.addColorStop(0.35, "rgba(255, 176, 64, 0.42)");
  grd.addColorStop(1, "rgba(255, 160, 40, 0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSnowTexture() {
  const S = 64;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  grd.addColorStop(0, "rgba(255,255,255,0.95)");
  grd.addColorStop(0.45, "rgba(236,246,255,0.55)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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
  { id: "coral",    name: "珊瑚玫",   hex: "#f43f5e", num: 0xf43f5e },
  { id: "lime",     name: "萊姆黃綠", hex: "#a3e635", num: 0xa3e635 },
  { id: "charcoal", name: "墨黑",     hex: "#1f2937", num: 0x1f2937 }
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

// Kenney Cube Pets 與後備幾何棋子正面都朝 local +Z；yaw = atan2(dx, dz) 讓臉朝向位移方向
function yawFromDelta(dx, dz) {
  if (Math.abs(dx) < 1e-8 && Math.abs(dz) < 1e-8) return 0;
  return Math.atan2(dx, dz);
}

function tileForwardYaw(tileIdx) {
  const from = tileGridPos(tileIdx);
  const to = tileGridPos((tileIdx + 1) % TILE_COUNT);
  return yawFromDelta(to.x - from.x, to.z - from.z);
}

function lerpAngle(from, to, t) {
  let delta = to - from;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return from + delta * t;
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

const DIE_SIZE = 1.38;
const DIE_HALF = DIE_SIZE * 0.5;
const DIE_TREE_GAP = 0.42; // 骰子底部與聖誕樹頂端星星的清楚間隙
const DIE_PAIR_OFFSET = 0.86; // 雙骰左右對稱、置中於 x=0
const DIE_BOUNCE = 1.85; // 彈跳幅度，避免飛出畫面頂端
const TREE_TOP_FALLBACK = 4.18;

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

const SLOT_SYMBOLS = ["diamond", "coin", "gift", "bomb", "star"];
const SLOT_ICON_COUNT = 10; // 兩圈圖示，方便對準正面

function drawSlotIcon(g, id, cx, cy, size) {
  g.save();
  g.translate(cx, cy);
  if (id === "diamond") {
    g.fillStyle = "#38bdf8";
    g.strokeStyle = "#0369a1";
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(0, -size * 0.46);
    g.lineTo(size * 0.40, 0);
    g.lineTo(0, size * 0.46);
    g.lineTo(-size * 0.40, 0);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.55)";
    g.beginPath();
    g.moveTo(0, -size * 0.28);
    g.lineTo(size * 0.16, -size * 0.04);
    g.lineTo(0, size * 0.06);
    g.lineTo(-size * 0.16, -size * 0.04);
    g.closePath();
    g.fill();
  } else if (id === "coin") {
    g.fillStyle = "#f59e0b";
    g.beginPath();
    g.arc(0, 0, size * 0.42, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#b45309";
    g.lineWidth = 7;
    g.stroke();
    g.fillStyle = "#fde68a";
    g.beginPath();
    g.arc(0, 0, size * 0.28, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#b45309";
    g.font = "900 " + Math.round(size * 0.38) + "px 'Baloo 2', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("$", 0, 2);
  } else if (id === "gift") {
    g.fillStyle = "#ef4444";
    roundRect(g, -size * 0.36, -size * 0.18, size * 0.72, size * 0.52, 10);
    g.fill();
    g.fillStyle = "#facc15";
    g.fillRect(-size * 0.07, -size * 0.18, size * 0.14, size * 0.52);
    g.fillRect(-size * 0.36, 0.02 * size, size * 0.72, size * 0.12);
    g.fillStyle = "#dc2626";
    roundRect(g, -size * 0.40, -size * 0.30, size * 0.80, size * 0.16, 8);
    g.fill();
    g.fillStyle = "#facc15";
    g.beginPath();
    g.ellipse(-size * 0.12, -size * 0.34, size * 0.12, size * 0.08, -0.5, 0, Math.PI * 2);
    g.ellipse(size * 0.12, -size * 0.34, size * 0.12, size * 0.08, 0.5, 0, Math.PI * 2);
    g.fill();
  } else if (id === "bomb") {
    g.fillStyle = "#1e293b";
    g.beginPath();
    g.arc(0, size * 0.08, size * 0.34, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#64748b";
    g.fillRect(-size * 0.08, -size * 0.28, size * 0.16, size * 0.16);
    g.strokeStyle = "#f97316";
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(0, -size * 0.28);
    g.quadraticCurveTo(size * 0.18, -size * 0.46, size * 0.08, -size * 0.52);
    g.stroke();
    g.fillStyle = "#facc15";
    g.beginPath();
    g.arc(size * 0.10, -size * 0.54, size * 0.07, 0, Math.PI * 2);
    g.fill();
  } else {
    g.fillStyle = "#facc15";
    g.strokeStyle = "#d97706";
    g.lineWidth = 5;
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * (Math.PI * 2 / 5);
      const b = a + Math.PI / 5;
      const x1 = Math.cos(a) * size * 0.46;
      const y1 = Math.sin(a) * size * 0.46;
      const x2 = Math.cos(b) * size * 0.20;
      const y2 = Math.sin(b) * size * 0.20;
      if (i === 0) g.moveTo(x1, y1);
      else g.lineTo(x1, y1);
      g.lineTo(x2, y2);
    }
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.restore();
}

function makeSlotReelTexture() {
  const w = 1024;
  const h = 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  const cell = w / SLOT_ICON_COUNT;
  for (let i = 0; i < SLOT_ICON_COUNT; i++) {
    const x = i * cell;
    g.fillStyle = i % 2 === 0 ? "#fff7ed" : "#ffedd5";
    g.fillRect(x, 0, cell + 1, h);
    g.strokeStyle = "rgba(180, 83, 9, 0.18)";
    g.lineWidth = 4;
    g.strokeRect(x + 6, 10, cell - 12, h - 20);
    drawSlotIcon(g, SLOT_SYMBOLS[i % SLOT_SYMBOLS.length], x + cell / 2, h / 2, 150);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeSlotMarqueeTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, "#fef3c7");
  grad.addColorStop(1, "#fde68a");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = "#b91c1c";
  g.font = "900 54px 'Noto Sans TC', 'Baloo 2', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("歡樂拉霸", 256, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function slotSymbolIndex(id) {
  const i = SLOT_SYMBOLS.indexOf(id);
  return i >= 0 ? i : 0;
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
    this.liteMode = typeof location !== "undefined" && /[?&]lite=1(?:&|$)/.test(location.search);
    this._liteFrame = 0;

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
    this._buildSlotMachine();
    this._buildCenterLandmarks();
    this._buildClouds();
    this._buildSnow();
    this._buildDie();
    this._initControls();
    this.resize();
    this._applyOverviewInstant();
    this.artStatus = { ready: false, loaded: [], failed: [], fallback: true };
    this.trainRide = null;
    this.artReady = this._upgradeArt();
    this._loop();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(this.liteMode ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.liteMode;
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

    // Inner snow meadow — keep outer 40 tiles high-contrast and readable
    const grass = new THREE.Mesh(
      new THREE.BoxGeometry(19.9, 0.18, 19.9),
      new THREE.MeshStandardMaterial({ color: 0xe8f1f8, roughness: 0.88 })
    );
    grass.position.y = 0.12;
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Inner decorative wooden border around the meadow
    const meadowRim = new THREE.Mesh(
      new THREE.BoxGeometry(20.24, 0.14, 20.24),
      new THREE.MeshStandardMaterial({ color: 0xbfd4e6, roughness: 0.55, metalness: 0.12 })
    );
    meadowRim.position.y = 0.09;
    meadowRim.receiveShadow = true;
    this.scene.add(meadowRim);

    // Radial stone paths across the meadow
    const pathMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78 });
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
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 })
    );
    plaza.position.y = 0.18;
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    // Decorative gold ring on courtyard
    const plazaRing = new THREE.Mesh(
      new THREE.RingGeometry(3.85, 4.10, 36),
      new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide })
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
      mesh.userData.tileIdx = idx;
      this.scene.add(mesh);
      this.tileMeshes[idx] = mesh;

      // Decorative 3D accents on special tiles (placed on inner corner)
      const yaw = tileOutwardYaw(idx);
      const cornerOff = new THREE.Vector3(0.68, 0, -0.68).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      if (tile.type === "START") {
        this._buildStartArch(pos.x, pos.z);
      } else if (tile.type === "ITEM" || tile.type === "CHANCE" || tile.type === "DUEL" || tile.type === "BOMB" || tile.type === "TRUST" || tile.type === "BONUS" || tile.type === "MINIGAME") {
        const floater = this._makeFallbackFloater(tile.type);
        const baseY = tile.type === "DUEL" || tile.type === "MINIGAME" ? 1.0 : 0.96;
        floater.position.set(pos.x + cornerOff.x, baseY, pos.z + cornerOff.z);
        this.scene.add(floater);
        this.floaters.push({
          mesh: floater,
          baseY,
          phase: idx * 0.75,
          spin: tile.type === "BONUS" ? 2.4 : 1.6,
          tileType: tile.type,
          usingGlb: false
        });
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

  _makeFallbackFloater(tileType) {
    const g = new THREE.Group();
    g.userData.fallback = true;
    if (tileType === "ITEM") {
      const gift = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.36, 0.36),
        new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.3, metalness: 0.2 })
      );
      gift.castShadow = true;
      g.add(gift);
    } else if (tileType === "CHANCE") {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.38, 0.38),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 })
      );
      box.castShadow = true;
      g.add(box);
    } else if (tileType === "DUEL") {
      const flag = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.18, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
      );
      flag.position.set(0.1, 0.12, 0);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4 })
      );
      g.add(pole, flag);
    } else if (tileType === "BOMB") {
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.42, 10),
        new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4 })
      );
      body.rotation.z = Math.PI / 2;
      g.add(body);
    } else if (tileType === "TRUST") {
      const heart = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.35 })
      );
      g.add(heart);
    } else if (tileType === "BONUS") {
      const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.2, roughness: 0.22, metalness: 0.68 })
      );
      coin.rotation.x = Math.PI / 2;
      coin.castShadow = true;
      g.add(coin);
    } else {
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 })
      );
      g.add(star);
    }
    return g;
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
    // v36：起點開局 8 隻疊疊樂，拱門往外側（+Z）退到格子外緣，讓整疊站在拱門前方不被穿過
    g.position.set(x, 0, z + START_ARCH_BACK);
    this.startArch = g;
    this.scene.add(g);
  }

  _buildSlotMachine() {
    const start = tileGridPos(0);
    const group = new THREE.Group();
    // 平時隱藏；經過起點時再從棋子頭頂彈出
    group.position.set(start.x, 1.85, start.z);
    group.rotation.y = 0.78;
    group.scale.setScalar(0.001);
    group.visible = false;

    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, metalness: 0.12 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.46, metalness: 0.04 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.55 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.42, metalness: 0.08 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.22
    });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.82 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.22, 1.08), goldMat);
    base.position.y = 0.34;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.42, 0.96), redMat);
    body.position.y = 1.14;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const creamPanel = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1.12, 0.08), creamMat);
    creamPanel.position.set(0, 1.16, 0.50);
    group.add(creamPanel);

    const windowFrame = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.62, 0.08), goldMat);
    windowFrame.position.set(0, 1.22, 0.55);
    group.add(windowFrame);

    const windowInner = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.50, 0.06), darkMat);
    windowInner.position.set(0, 1.22, 0.40);
    group.add(windowInner);

    const reelTex = makeSlotReelTexture();
    const reels = [];
    for (let i = 0; i < 3; i++) {
      const reelGroup = new THREE.Group();
      reelGroup.position.set(-0.32 + i * 0.32, 1.22, 0.54);
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.23, 0.23, 0.28, 28, 1, true),
        new THREE.MeshBasicMaterial({ map: reelTex, side: THREE.DoubleSide })
      );
      cyl.rotation.z = Math.PI / 2;
      cyl.castShadow = true;
      reelGroup.add(cyl);
      const capL = new THREE.Mesh(new THREE.CircleGeometry(0.23, 20), creamMat);
      capL.position.x = -0.145;
      capL.rotation.y = -Math.PI / 2;
      const capR = capL.clone();
      capR.position.x = 0.145;
      capR.rotation.y = Math.PI / 2;
      reelGroup.add(capL);
      reelGroup.add(capR);
      group.add(reelGroup);
      reels.push({
        group: reelGroup,
        angle: i * 0.7,
        idle: 0.35 + i * 0.08,
        spinning: false,
        stopAt: 0,
        targetAngle: 0,
        startAngle: 0,
        spinFrom: 0
      });
    }

    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.54, 0.04), glassMat);
    glass.position.set(0, 1.22, 0.64);
    group.add(glass);

    const marquee = new THREE.Mesh(
      new THREE.BoxGeometry(1.34, 0.28, 0.18),
      new THREE.MeshStandardMaterial({ map: makeSlotMarqueeTexture(), roughness: 0.4 })
    );
    marquee.position.set(0, 1.98, 0.18);
    marquee.castShadow = true;
    group.add(marquee);

    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 10, 24, Math.PI), goldMat);
    arch.position.set(0, 1.92, 0.10);
    arch.rotation.x = Math.PI / 2;
    arch.rotation.z = Math.PI;
    group.add(arch);

    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), goldMat);
    star.position.set(0, 2.58, 0.10);
    star.castShadow = true;
    group.add(star);

    const bulbs = [];
    const bulbColors = [0xfef08a, 0xfca5a5, 0x86efac, 0x7dd3fc, 0xf9a8d4];
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const ang = Math.PI * (1 - t);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 10, 10),
        new THREE.MeshStandardMaterial({
          color: bulbColors[i % bulbColors.length],
          emissive: bulbColors[i % bulbColors.length],
          emissiveIntensity: 0.7,
          roughness: 0.25
        })
      );
      bulb.position.set(Math.cos(ang) * 0.62, 1.92 + Math.sin(ang) * 0.62, 0.18);
      group.add(bulb);
      bulbs.push(bulb);
    }

    const leverPivot = new THREE.Group();
    leverPivot.position.set(0.86, 1.18, 0.08);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.72, 10), metalMat);
    rod.position.y = 0.36;
    rod.castShadow = true;
    leverPivot.add(rod);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.22, metalness: 0.18 })
    );
    knob.position.y = 0.76;
    knob.castShadow = true;
    leverPivot.add(knob);
    group.add(leverPivot);

    this.scene.add(group);
    this.slotMachine = {
      group,
      reels,
      bulbs,
      star,
      leverPivot,
      leverT: 0,
      leverMode: "idle",
      spinStartedAt: 0,
      spinning: false,
      mode: "hidden",
      displayScale: 0.68,
      headY: 1.85,
      hoverY: 3.25,
      popT: 0,
      hideT: 0,
      baseYaw: 0.78
    };
    this._applySlotReelAngles();
  }

  getPawnHeadY(playerId) {
    const rec = playerId ? this.pawns.get(playerId) : null;
    if (rec) return rec.group.position.y + 1.42;
    return BOARD_Y + 0.19 + 1.42;
  }

  focusStartSlot() {
    this.slotCamPrev = {
      followActive: this.followActive,
      manualPause: this.manualPause
    };
    this.followActive = false;
    this.manualPause = true;
    const start = tileGridPos(0);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const portrait = (w / Math.max(1, h)) < 0.85;
    this.target.set(start.x, portrait ? 1.85 : 1.70, start.z);
    this.yaw = portrait ? 0.62 : 0.48;
    this.pitch = portrait ? 0.78 : 0.70;
    this.radius = portrait ? 10.4 : 8.6;
    this._updateCamera();
  }

  restoreSlotCamera() {
    const prev = this.slotCamPrev;
    this.slotCamPrev = null;
    if (!prev) return;
    this.followActive = prev.followActive;
    this.manualPause = prev.manualPause;
    if (!this.followActive) this._applyOverviewInstant();
    this._emitFollowChange();
  }

  showSlotShowcase(playerId) {
    const sm = this.slotMachine;
    if (!sm) return;
    const start = tileGridPos(0);
    const headY = this.getPawnHeadY(playerId);
    sm.mode = "pop";
    sm.popT = 0;
    sm.headY = headY;
    sm.hoverY = headY + 1.4;
    sm.baseYaw = 0.78;
    sm.group.visible = true;
    sm.group.position.set(start.x, headY, start.z);
    sm.group.rotation.y = sm.baseYaw;
    sm.group.scale.setScalar(0.05);
    this.focusStartSlot();
  }

  holdSlotHover(playerId) {
    const sm = this.slotMachine;
    if (!sm) return;
    if (sm.mode === "pop" || sm.mode === "hover") return;
    const start = tileGridPos(0);
    const headY = this.getPawnHeadY(playerId);
    sm.mode = "hover";
    sm.headY = headY;
    sm.hoverY = headY + 1.4;
    sm.group.visible = true;
    sm.group.position.set(start.x, sm.hoverY, start.z);
    sm.group.rotation.y = sm.baseYaw;
    sm.group.scale.setScalar(sm.displayScale);
    this.focusStartSlot();
  }

  hideSlotShowcase() {
    const sm = this.slotMachine;
    if (!sm || sm.mode === "hidden" || sm.mode === "hide") return;
    sm.mode = "hide";
    sm.hideT = 0;
    sm.hideFromY = sm.group.position.y;
    sm.hideFromScale = sm.group.scale.x;
    sm.hideFromYaw = sm.group.rotation.y;
  }

  isSlotShowcaseVisible() {
    const sm = this.slotMachine;
    return !!(sm && sm.group.visible && sm.mode !== "hidden");
  }

  _slotAngleForSymbol(symbolId) {
    const idx = slotSymbolIndex(symbolId);
    // 圓柱正面朝 +Z；每格圖示佔 1/10 圈，取第一圈該圖示
    return -((idx + 0.5) / SLOT_ICON_COUNT) * Math.PI * 2;
  }

  _applySlotReelAngles() {
    const sm = this.slotMachine;
    if (!sm) return;
    sm.reels.forEach((reel) => {
      reel.group.rotation.x = reel.angle;
    });
  }

  triggerSlotMachine(reels) {
    const sm = this.slotMachine;
    if (!sm) return;
    const targets = Array.isArray(reels) && reels.length === 3 ? reels : ["star", "coin", "gift"];
    const now = performance.now();
    sm.spinning = true;
    sm.spinStartedAt = now;
    sm.leverMode = "pull";
    sm.leverT = 0;
    sm.reels.forEach((reel, i) => {
      reel.spinning = true;
      reel.spinFrom = now;
      reel.startAngle = reel.angle;
      reel.stopAt = now + 900 + i * 600;
      const base = this._slotAngleForSymbol(targets[i]);
      const extraTurns = 4 + i;
      reel.targetAngle = reel.startAngle - extraTurns * Math.PI * 2;
      const twoPi = Math.PI * 2;
      let aligned = reel.targetAngle;
      const diff = ((base - aligned) % twoPi + twoPi) % twoPi;
      reel.targetAngle = aligned - (twoPi - diff);
    });
  }

  lookAtStartSlot() {
    this.focusStartSlot();
  }

  getSlotMachineLayout() {
    const sm = this.slotMachine;
    if (!sm) return null;
    return {
      x: sm.group.position.x,
      y: sm.group.position.y,
      z: sm.group.position.z,
      scale: sm.group.scale.x,
      visible: !!sm.group.visible,
      mode: sm.mode,
      plaza: false,
      spinning: !!sm.spinning,
      reels: sm.reels.map((r) => r.angle)
    };
  }

  _easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  _updateSlotMachine(dt, t) {
    const sm = this.slotMachine;
    if (!sm) return;
    const now = performance.now();
    const start = tileGridPos(0);

    if (sm.mode === "pop") {
      sm.popT += dt;
      const u = Math.min(1, sm.popT / 0.55);
      const e = this._easeOutBack(u);
      sm.group.visible = true;
      sm.group.position.set(start.x, sm.headY + (sm.hoverY - sm.headY) * e, start.z);
      sm.group.rotation.y = sm.baseYaw + u * Math.PI * 2;
      const sc = 0.05 + (sm.displayScale - 0.05) * e;
      sm.group.scale.setScalar(Math.max(0.05, sc));
      if (sm.popT >= 0.90) {
        sm.mode = "hover";
        sm.group.rotation.y = sm.baseYaw;
        sm.group.scale.setScalar(sm.displayScale);
        sm.group.position.set(start.x, sm.hoverY, start.z);
      }
    } else if (sm.mode === "hover") {
      sm.group.visible = true;
      sm.group.position.set(start.x, sm.hoverY + Math.sin(t * 2.4) * 0.08, start.z);
      sm.group.rotation.y = sm.baseYaw;
      sm.group.scale.setScalar(sm.displayScale);
    } else if (sm.mode === "hide") {
      sm.hideT += dt;
      const u = Math.min(1, sm.hideT / 0.55);
      const k = 1 - u;
      sm.group.position.set(start.x, sm.headY + (sm.hideFromY - sm.headY) * k, start.z);
      sm.group.rotation.y = sm.hideFromYaw + u * Math.PI * 2;
      sm.group.scale.setScalar(Math.max(0.001, sm.hideFromScale * k));
      if (u >= 1) {
        sm.mode = "hidden";
        sm.group.visible = false;
        sm.group.scale.setScalar(0.001);
        this.restoreSlotCamera();
      }
    } else if (sm.mode === "hidden") {
      sm.group.visible = false;
    }

    sm.bulbs.forEach((bulb, i) => {
      const wave = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 5.4 + i * 0.85));
      bulb.material.emissiveIntensity = 0.28 + wave * 1.25;
      bulb.scale.setScalar(0.86 + wave * 0.22);
    });
    if (sm.star) sm.star.rotation.y = t * 1.4;

    if (sm.leverMode === "pull") {
      sm.leverT += dt * 3.4;
      const k = Math.min(1, sm.leverT);
      sm.leverPivot.rotation.x = k * 0.95;
      if (k >= 1) {
        sm.leverMode = "return";
        sm.leverT = 0;
      }
    } else if (sm.leverMode === "return") {
      sm.leverT += dt * 2.6;
      const k = Math.min(1, sm.leverT);
      const spring = 1 - k;
      sm.leverPivot.rotation.x = spring * 0.95 + Math.sin(k * Math.PI * 3) * 0.08 * (1 - k);
      if (k >= 1) {
        sm.leverPivot.rotation.x = 0;
        sm.leverMode = "idle";
      }
    }

    let stillSpinning = false;
    sm.reels.forEach((reel) => {
      if (reel.spinning) {
        stillSpinning = true;
        if (now < reel.stopAt) {
          const elapsed = (now - reel.spinFrom) / 1000;
          reel.angle = reel.startAngle - elapsed * (16 + reel.idle * 4);
        } else {
          const settle = Math.min(1, (now - reel.stopAt) / 180);
          const bounce = Math.sin(settle * Math.PI) * 0.12 * (1 - settle);
          reel.angle = reel.targetAngle + bounce;
          if (settle >= 1) {
            reel.angle = reel.targetAngle;
            reel.spinning = false;
          }
        }
      } else if (!sm.spinning) {
        reel.angle -= dt * reel.idle * 0.18;
      }
      reel.group.rotation.x = reel.angle;
    });
    if (sm.spinning && !stillSpinning) sm.spinning = false;
  }

  _buildCenterLandmarks() {
    this.centerDecor = new THREE.Group();
    this.scene.add(this.centerDecor);
    this.treeLights = [];
    this.glowSprites = [];
    this.glowTex = makeGlowTexture();

    const mound = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.85, 0.28, 24),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.86 })
    );
    mound.position.set(0, 0.36, 0);
    mound.receiveShadow = true;
    this.centerDecor.add(mound);

    const fallbackTree = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.22, 0.7, 8),
      new THREE.MeshStandardMaterial({ color: 0x7c4a1e, roughness: 0.8 })
    );
    trunk.position.y = 0.55;
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(1.05, 2.3, 8),
      new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.7 })
    );
    crown.position.y = 1.85;
    fallbackTree.add(trunk, crown);
    fallbackTree.position.set(0, 0.42, 0);
    this.centerDecor.add(fallbackTree);
    this.fallbackTree = fallbackTree;

    this.fallbackHouses = [];
    const houseSpecs = [
      { x: -6.6, z: -6.6, rot: 0.78 },
      { x: 6.6,  z: -6.6, rot: -0.78 },
      { x: -6.6, z: 6.6,  rot: 2.35 },
      { x: 6.6,  z: 6.6,  rot: -2.35 }
    ];
    for (const h of houseSpecs) {
      const hg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.08, 1.24), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }));
      body.position.y = 0.66;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.16, 0.92, 4), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 }));
      roof.position.y = 1.64;
      roof.rotation.y = Math.PI / 4;
      hg.add(body, roof);
      hg.scale.setScalar(1.2);
      hg.position.set(h.x, 0.14, h.z);
      hg.rotation.y = h.rot;
      this.centerDecor.add(hg);
      this.fallbackHouses.push(hg);
    }

    this.fallbackTrees = [];
    [[-3.5, -7.6], [3.5, -7.6], [-7.6, -3.5], [7.6, -3.5], [-7.6, 3.5], [7.6, 3.5], [-3.5, 7.6], [3.5, 7.6]].forEach(([tx, tz]) => {
      const tg = new THREE.Group();
      const tTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.55, 7), new THREE.MeshStandardMaterial({ color: 0x7c4a1e, roughness: 0.85 }));
      tTrunk.position.y = 0.38;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.35, 7), new THREE.MeshStandardMaterial({ color: 0x1f7a4d, roughness: 0.75 }));
      leaf.position.y = 1.2;
      tg.add(tTrunk, leaf);
      tg.position.set(tx, 0.14, tz);
      this.centerDecor.add(tg);
      this.fallbackTrees.push(tg);
    });

    this.fallbackLamps = [];
    const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.5 });
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.75, roughness: 0.2 });
    [[-3.2, -3.2], [3.2, -3.2], [-3.2, 3.2], [3.2, 3.2]].forEach(([lx, lz]) => {
      const lg = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.25, 8), lampPostMat);
      pole.position.y = 0.72;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), bulbMat);
      bulb.position.y = 1.42;
      lg.add(pole, bulb);
      lg.position.set(lx, 0.22, lz);
      this.centerDecor.add(lg);
      this.fallbackLamps.push(lg);
      this._addGlowSprite(lg, 0, 1.42, 0, 1.15);
    });
  }

  _addGlowSprite(parent, x, y, z, scale) {
    const mat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xffd27a,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(x, y, z);
    sp.scale.setScalar(scale);
    parent.add(sp);
    this.glowSprites.push(sp);
    return sp;
  }

  _buildSnow() {
    if (this.liteMode) return;
    const count = 420;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 28;
      positions[i * 3 + 1] = 1.2 + Math.random() * 12;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 28;
      speeds[i] = 0.35 + Math.random() * 0.55;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: makeSnowTexture(),
      color: 0xdbeafe,
      size: 0.5,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      sizeAttenuation: true
    });
    this.snow = new THREE.Points(geo, mat);
    this.snow.frustumCulled = false;
    this.snowSpeeds = speeds;
    this.scene.add(this.snow);
  }

  async _upgradeArt() {
    const mark = (file, ok) => {
      if (ok) this.artStatus.loaded.push(file);
      else this.artStatus.failed.push(file);
    };
    const place = async (file, height) => {
      const gltf = await loadGltf(file);
      const model = cloneGltfScene(gltf);
      fitObject(model, height);
      mark(file, true);
      return model;
    };

    const floaterMap = {
      ITEM: { file: "holiday/present-a-cube.glb", h: 0.52 },
      BONUS: { file: "platformer/coin-gold.glb", h: 0.5 },
      CHANCE: { file: "platformer/crate-item.glb", h: 0.5 },
      DUEL: { file: "platformer/flag.glb", h: 0.72 },
      BOMB: { file: "poly-pizza/dynamite-with-timer.glb", h: 0.38 },
      TRUST: { file: "platformer/heart.glb", h: 0.48 },
      MINIGAME: { file: "platformer/star.glb", h: 0.5 }
    };
    const floaterFiles = [...new Set(Object.values(floaterMap).map((s) => s.file))];

    const treeTask = (async () => {
      try {
        const tree = await place(HERO_TREE_FILE, 3.35);
        if (this.fallbackTree) this.centerDecor.remove(this.fallbackTree);
        tree.position.set(0, 0.42, 0);
        this.centerDecor.add(tree);
        this.heroTree = tree;
        const lightColors = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xf472b6, 0xf97316];
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2;
          const y = 0.95 + (i % 4) * 0.52;
          const rad = 0.72 - (i % 4) * 0.12;
          const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.055, 8, 8),
            new THREE.MeshStandardMaterial({
              color: lightColors[i % lightColors.length],
              emissive: lightColors[i % lightColors.length],
              emissiveIntensity: 0.9,
              roughness: 0.25
            })
          );
          bulb.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
          tree.add(bulb);
          this.treeLights.push(bulb);
        }
        this._addGlowSprite(tree, 0, 2.1, 0, 2.4);
      } catch (e) {
        mark(HERO_TREE_FILE, false);
      }
    })();

    const villageFiles = VILLAGE_FILES;
    const villageTask = loadGltfBatch(villageFiles, GLTF_LOAD_CONCURRENCY);
    const floaterTask = loadGltfBatch(floaterFiles, GLTF_LOAD_CONCURRENCY);
    const pawnTask = loadGltfBatch(PAWN_FILES, GLTF_LOAD_CONCURRENCY);
    const [, villageLoaded] = await Promise.all([treeTask, villageTask, floaterTask, pawnTask]);

    const village = {};
    villageFiles.forEach((f) => {
      const rec = villageLoaded.get(f);
      if (rec && rec.status === "fulfilled") {
        village[f] = rec.value;
        mark(f, true);
      } else {
        mark(f, false);
      }
    });

    try {
      const cabinCoreReady = !!(village["holiday/cabin-wall.glb"] && village["holiday/cabin-corner-logs.glb"]);
      const treeReady = ["holiday/tree-snow-a.glb", "holiday/tree-snow-b.glb", "holiday/tree-snow-c.glb", "holiday/tree.glb", "holiday/tree-decorated.glb"].some((f) => village[f]);
      if (cabinCoreReady) this.fallbackHouses.forEach((h) => this.centerDecor.remove(h));
      if (treeReady) this.fallbackTrees.forEach((t) => this.centerDecor.remove(t));
      if (village["holiday/lantern.glb"]) this.fallbackLamps.forEach((l) => this.centerDecor.remove(l));

      const piece = (file, x, y, z, rotY = 0, sx = 1, sy = 1, sz = 1) => {
        if (!village[file]) return null;
        const model = cloneGltfScene(village[file]);
        model.position.set(x, y, z);
        model.rotation.y = rotY;
        model.scale.set(sx, sy, sz);
        return model;
      };
      const addPiece = (parent, file, x, y, z, rotY = 0, sx = 1, sy = 1, sz = 1) => {
        const model = piece(file, x, y, z, rotY, sx, sy, sz);
        if (model) parent.add(model);
        return model;
      };
      const addWallRing = (cabin, y, faces) => {
        const cells = [-0.5, 0.5];
        for (let i = 0; i < 2; i++) {
          addPiece(cabin, faces.front[i], cells[i], y, 0.5, 0);
          addPiece(cabin, faces.back[i], cells[1 - i], y, -0.5, Math.PI);
          addPiece(cabin, faces.right[i], 0.5, y, cells[i], Math.PI / 2);
          addPiece(cabin, faces.left[i], -0.5, y, cells[1 - i], -Math.PI / 2);
        }
        [[-0.5, 0.5, 0], [0.5, 0.5, -Math.PI / 2], [0.5, -0.5, Math.PI], [-0.5, -0.5, Math.PI / 2]].forEach(([x, z, r]) => {
          addPiece(cabin, "holiday/cabin-corner-logs.glb", x, y, z, r);
        });
      };
      const addGable = (cabin, y) => {
        // cabin-wall-roof 預設左高右低；左半片左右鏡射後，山牆才會在中央收成尖頂
        addPiece(cabin, "holiday/cabin-wall-roof.glb", -0.5, y, 0.5, 0, -1, 1, 1);
        addPiece(cabin, "holiday/cabin-wall-roof.glb", 0.5, y, 0.5, 0);
        addPiece(cabin, "holiday/cabin-wall-roof.glb", -0.5, y, -0.5, Math.PI);
        addPiece(cabin, "holiday/cabin-wall-roof.glb", 0.5, y, -0.5, Math.PI, -1, 1, 1);
      };
      const addSlopeRoof = (cabin, leftName, rightName, y, z, ridgeShift) => {
        addPiece(cabin, leftName, ridgeShift, y, z, 0);
        addPiece(cabin, rightName, -ridgeShift, y, z, Math.PI);
      };
      const buildWreathCabin = () => {
        const cabin = new THREE.Group();
        addWallRing(cabin, 0, {
          front: ["holiday/cabin-window-large.glb", "holiday/cabin-overhang-doorway.glb"],
          back: ["holiday/cabin-wall.glb", "holiday/cabin-window-a.glb"],
          left: ["holiday/cabin-window-b.glb", "holiday/cabin-wall.glb"],
          right: ["holiday/cabin-wall.glb", "holiday/cabin-window-a.glb"]
        });
        addGable(cabin, 1);
        addSlopeRoof(cabin, "holiday/cabin-roof-snow-chimney.glb", "holiday/cabin-roof-snow.glb", 0.90, -0.42, 0.45);
        addSlopeRoof(cabin, "holiday/cabin-roof-snow.glb", "holiday/cabin-roof-snow.glb", 0.90, 0.42, 0.45);
        addPiece(cabin, "holiday/wreath-decorated.glb", -0.10, 1.22, 1.22, 0);
        return cabin;
      };
      const buildGreenCabin = () => {
        const cabin = new THREE.Group();
        addWallRing(cabin, 0, {
          front: ["holiday/cabin-doorway.glb", "holiday/cabin-window-large.glb"],
          back: ["holiday/cabin-window-a.glb", "holiday/cabin-wall.glb"],
          left: ["holiday/cabin-window-b.glb", "holiday/cabin-wall.glb"],
          right: ["holiday/cabin-wall.glb", "holiday/cabin-window-a.glb"]
        });
        addWallRing(cabin, 1, {
          front: ["holiday/cabin-window-b.glb", "holiday/cabin-window-a.glb"],
          back: ["holiday/cabin-wall.glb", "holiday/cabin-window-b.glb"],
          left: ["holiday/cabin-window-a.glb", "holiday/cabin-wall.glb"],
          right: ["holiday/cabin-window-b.glb", "holiday/cabin-wall.glb"]
        });
        addGable(cabin, 2);
        addSlopeRoof(cabin, "holiday/cabin-roof.glb", "holiday/cabin-roof.glb", 1.96, 0.46, 0.5);
        addSlopeRoof(cabin, "holiday/cabin-roof-chimney.glb", "holiday/cabin-roof.glb", 1.96, -0.46, 0.5);
        addPiece(cabin, "holiday/cabin-roof-dormer.glb", 0.48, 2.18, 0.28, Math.PI / 2, 0.85, 0.85, 0.85);
        addPiece(cabin, "holiday/lantern-hanging.glb", -0.98, 2.02, 1.08, 0);
        addPiece(cabin, "holiday/bench.glb", -1.22, 0, 1.28, 0.35, 0.72, 0.72, 0.72);
        return cabin;
      };

      const cabinSpecs = [
        { kind: "wreath", x: -6.15, z: -6.05 },
        { kind: "green", x: 6.15, z: -6.05 },
        { kind: "green", x: -6.15, z: 6.05 },
        { kind: "wreath", x: 6.15, z: 6.05 }
      ];
      cabinSpecs.forEach((spec) => {
        const cabin = spec.kind === "green" ? buildGreenCabin() : buildWreathCabin();
        cabin.scale.setScalar(spec.kind === "green" ? 1.12 : 1.22);
        cabin.position.set(spec.x, 0.22, spec.z);
        cabin.rotation.y = Math.atan2(-spec.x, -spec.z);
        this.centerDecor.add(cabin);
        this._addGlowSprite(cabin, 0, 0.78, 0.7, 0.9);
      });

      const treeSpots = [
        ["holiday/tree-snow-a.glb", -8.15, -3.4, 2.15],
        ["holiday/tree-snow-b.glb", -3.5, -8.2, 1.85],
        ["holiday/tree.glb", 3.6, -8.15, 1.7],
        ["holiday/tree-snow-c.glb", 8.15, -3.3, 2.05],
        ["holiday/tree-decorated.glb", 8.05, 3.5, 1.9],
        ["holiday/tree-snow-a.glb", 3.4, 8.2, 2.2],
        ["holiday/tree.glb", -3.6, 8.1, 1.65],
        ["holiday/tree-snow-b.glb", -8.2, 3.35, 1.95],
        ["holiday/tree-snow-c.glb", -8.35, -7.55, 1.55],
        ["holiday/tree-snow-a.glb", 8.3, -7.6, 1.7],
        ["holiday/tree.glb", 8.25, 7.55, 1.5],
        ["holiday/tree-snow-b.glb", -8.3, 7.6, 1.6]
      ];
      treeSpots.forEach(([file, tx, tz, h], i) => {
        if (!village[file]) return;
        const model = cloneGltfScene(village[file]);
        fitObject(model, h);
        model.position.set(tx, 0.2, tz);
        model.rotation.y = i * 0.7;
        this.centerDecor.add(model);
      });

      const lampSpots = [[-3.55, -3.55], [3.55, -3.55], [3.55, 3.55], [-3.55, 3.55]];
      lampSpots.forEach(([lx, lz]) => {
        if (!village["holiday/lantern.glb"]) return;
        const lamp = cloneGltfScene(village["holiday/lantern.glb"]);
        fitObject(lamp, 1.72);
        lamp.position.set(lx, 0.28, lz);
        this.centerDecor.add(lamp);
        this._addGlowSprite(lamp, 0, 1.48, 0, 1.28);
      });
      const lightFiles = ["holiday/lights-colored.glb", "holiday/lights-red.glb", "holiday/lights-green.glb"];
      const hangLights = (x1, z1, x2, z2, file) => {
        if (!village[file]) return;
        const dx = x2 - x1;
        const dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        const count = 5;
        for (let i = 0; i < count; i++) {
          const t = (i + 0.5) / count;
          const strand = cloneGltfScene(village[file]);
          const sag = Math.sin(Math.PI * t) * 0.22;
          strand.position.set(x1 + dx * t, 1.42 - sag, z1 + dz * t);
          strand.rotation.y = Math.atan2(-dz, dx);
          strand.scale.set((len / count) / 1.01, 1.2, 1.2);
          this.centerDecor.add(strand);
        }
      };
      for (let i = 0; i < lampSpots.length; i++) {
        const a = lampSpots[i];
        const b = lampSpots[(i + 1) % lampSpots.length];
        hangLights(a[0], a[1], b[0], b[1], lightFiles[i % lightFiles.length]);
      }

      const trackScale = 2.55;
      const trackRadius = 0.75 * trackScale;
      const trackY = 0.30;
      if (village["holiday/trainset-rail-detailed-bend.glb"]) {
        const track = new THREE.Group();
        for (let i = 0; i < 4; i++) {
          const bend = cloneGltfScene(village["holiday/trainset-rail-detailed-bend.glb"]);
          bend.position.set(0.5, 0, 0.5);
          const holder = new THREE.Group();
          holder.add(bend);
          holder.rotation.y = i * Math.PI / 2;
          track.add(holder);
        }
        track.scale.setScalar(trackScale);
        track.position.y = trackY;
        this.centerDecor.add(track);
      }

      const makeCar = (file, phase) => {
        if (!village[file]) return null;
        const model = cloneGltfScene(village[file]);
        model.rotation.y = -Math.PI / 2;
        const wrap = new THREE.Group();
        wrap.add(model);
        wrap.scale.setScalar(trackScale);
        this.centerDecor.add(wrap);
        return { wrap, phase };
      };
      const cars = [
        makeCar("holiday/train-locomotive.glb", 0),
        makeCar("holiday/train-wagon-short.glb", 0.46),
        makeCar("holiday/train-tender.glb", 0.78)
      ].filter(Boolean);
      if (cars.length) {
        this.trainRide = {
          radius: trackRadius,
          y: trackY + 0.02,
          angle: 0.2,
          speed: 0.62,
          cars
        };
        this._placeTrain();
      }

      const fitted = (file, h, x, z, rot, y = 0.22) => {
        if (!village[file]) return null;
        const model = cloneGltfScene(village[file]);
        fitObject(model, h);
        model.position.set(x, y, z);
        model.rotation.y = rot;
        this.centerDecor.add(model);
        return model;
      };
      fitted("holiday/snowman-hat.glb", 1.28, -2.55, 3.15, 0.55);
      fitted("holiday/snowman-hat.glb", 1.12, 3.35, -2.7, -0.7);
      fitted("holiday/reindeer.glb", 1.05, -4.55, -4.15, 0.9);
      fitted("holiday/reindeer.glb", 0.92, 4.7, 4.35, -2.2);
      fitted("holiday/sled.glb", 0.42, -4.85, 4.55, 0.4);
      fitted("holiday/sled.glb", 0.38, 5.05, -4.7, -0.8);
      fitted("holiday/present-a-cube.glb", 0.46, 2.35, 1.55, 0.3, 0.3);
      fitted("holiday/present-b-cube.glb", 0.4, 2.7, 1.15, -0.5, 0.3);
      fitted("holiday/present-a-rectangle.glb", 0.36, 2.15, 1.05, 0.9, 0.3);
      fitted("holiday/present-b-rectangle.glb", 0.34, -2.4, 1.7, 0.2, 0.3);
      fitted("holiday/present-a-round.glb", 0.38, -2.15, 1.25, -0.4, 0.3);
      fitted("holiday/present-b-round.glb", 0.32, 1.85, -2.35, 0.6, 0.3);
      fitted("holiday/present-a-cube.glb", 0.3, -2.55, -2.05, 1.1, 0.3);
      fitted("holiday/snow-pile.glb", 0.28, -7.4, -4.6, 0.3);
      fitted("holiday/snow-pile.glb", 0.24, 7.5, 4.5, -0.4);
      fitted("holiday/snow-flat.glb", 0.16, -4.2, 7.3, 0.2);
      fitted("holiday/snow-flat-large.glb", 0.18, 4.4, -7.35, 0.5);
      fitted("holiday/snow-flat.glb", 0.14, 7.2, -4.8, -0.3);
      fitted("holiday/rocks-medium.glb", 0.72, -7.7, 5.6, 0.4);
      fitted("holiday/rocks-large.glb", 0.95, 7.65, -5.7, -0.6);
      fitted("holiday/rocks-small.glb", 0.42, -5.3, 7.55, 0.8);
      fitted("holiday/rocks-small.glb", 0.36, 5.5, 7.4, -0.2);
      fitted("holiday/candy-cane-red.glb", 0.85, -3.15, 4.55, 0.2);
      fitted("holiday/candy-cane-green.glb", 0.78, 3.2, -4.6, -0.3);
    } catch (e) {
      villageFiles.forEach((f) => { if (!this.artStatus.loaded.includes(f)) mark(f, false); });
    }

    await Promise.all(this.floaters.map(async (f) => {
      if (!f.tileType || !floaterMap[f.tileType]) return;
      const spec = floaterMap[f.tileType];
      try {
        const gltf = await loadGltf(spec.file);
        const model = cloneGltfScene(gltf);
        fitObject(model, spec.h);
        if (f.tileType === "BOMB") {
          const spark = new THREE.Mesh(
            new THREE.SphereGeometry(0.05, 8, 8),
            new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xef4444, emissiveIntensity: 1.1 })
          );
          spark.position.set(0.12, 0.22, 0);
          model.add(spark);
          f.spark = spark;
        }
        while (f.mesh.children.length) f.mesh.remove(f.mesh.children[0]);
        f.mesh.add(model);
        f.usingGlb = true;
        mark(spec.file, true);
      } catch (e) {
        mark(spec.file, false);
      }
    }));

    this.artStatus.fallback = this.artStatus.failed.length > 0;
    this.artStatus.ready = true;
    return this.artStatus;
  }

  getArtStatus() {
    const pawns = [...this.pawns.values()].map((p) => ({ shape: p.shape, usingGlb: !!(p.usingGlb || p.group.userData.usingGlb) }));
    const mines = [...this.mineMeshes.values()].map((m) => ({ usingGlb: !!m.usingGlb }));
    const floaters = this.floaters.filter((f) => f.tileType).map((f) => ({ type: f.tileType, usingGlb: !!f.usingGlb }));
    return {
      ready: !!this.artStatus.ready,
      failed: this.artStatus.failed.slice(),
      loaded: [...new Set(this.artStatus.loaded)],
      heroTree: !!this.heroTree,
      snow: !!this.snow,
      train: !!(this.trainRide && this.trainRide.cars.length),
      trainAngle: this.trainRide ? this.trainRide.angle : null,
      treeLights: this.treeLights.length,
      pawns,
      mines,
      floaters
    };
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

  _makeDieMesh() {
    const mats = [
      makeDieFaceTexture(2), // +X
      makeDieFaceTexture(5), // -X
      makeDieFaceTexture(1), // +Y
      makeDieFaceTexture(6), // -Y
      makeDieFaceTexture(3), // +Z
      makeDieFaceTexture(4)  // -Z
    ].map((tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.28, metalness: 0.06 }));
    const die = new THREE.Mesh(new THREE.BoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE), mats);
    die.castShadow = true;
    die.visible = false;
    this.scene.add(die);
    return die;
  }

  _buildDie() {
    this.die = this._makeDieMesh();
    this.die.position.set(0, 3.6, 0);
    this.diePair = [this._makeDieMesh(), this._makeDieMesh()];
    this.diePair[0].position.set(-DIE_PAIR_OFFSET, 3.6, 0);
    this.diePair[1].position.set(DIE_PAIR_OFFSET, 3.6, 0);
  }

  measureTreeTopY() {
    const tree = this.heroTree || this.fallbackTree;
    if (!tree) return TREE_TOP_FALLBACK;
    tree.updateMatrixWorld(true);
    // 只量實體網格（含頂端星星與閃燈），排除光暈 Sprite，避免把 restY 抬得過高
    let top = -Infinity;
    tree.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return;
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      if (Number.isFinite(box.max.y)) top = Math.max(top, box.max.y);
    });
    if (this.treeLights) {
      for (const bulb of this.treeLights) {
        bulb.updateMatrixWorld(true);
        const p = bulb.getWorldPosition(new THREE.Vector3());
        top = Math.max(top, p.y + 0.06);
      }
    }
    if (!Number.isFinite(top)) top = TREE_TOP_FALLBACK;
    this.treeTopY = top;
    return top;
  }

  dieRestY() {
    return this.measureTreeTopY() + DIE_HALF + DIE_TREE_GAP;
  }

  getDiceLayout() {
    const restY = this.dieRestY();
    const treeTopY = this.treeTopY || this.measureTreeTopY();
    const dieBottom = (mesh) => {
      mesh.updateMatrixWorld(true);
      return new THREE.Box3().setFromObject(mesh).min.y;
    };
    return {
      treeTopY,
      restY,
      gap: DIE_TREE_GAP,
      dieHalf: DIE_HALF,
      single: {
        visible: !!this.die.visible,
        pos: this.die.position.toArray(),
        bottomY: this.die.visible ? dieBottom(this.die) : null
      },
      pair: (this.diePair || []).map((mesh, i) => ({
        visible: !!mesh.visible,
        pos: mesh.position.toArray(),
        bottomY: mesh.visible ? dieBottom(mesh) : null,
        side: i === 0 ? "left" : "right"
      }))
    };
  }

  _createPawnMesh(shapeId, colorNum, idx) {
    const g = new THREE.Group();
    const resolved = resolvePawnShape(shapeId);
    const mainMat = new THREE.MeshStandardMaterial({ color: colorNum, roughness: 0.34, metalness: 0.10 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.26, metalness: 0.45 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.40 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.40, 0.62, 28),
      new THREE.MeshBasicMaterial({ color: colorNum, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.025;
    g.add(halo);

    const bodyGroup = buildPawnShapeGeometry(resolved === "cat" ? "cat" : "crown", mainMat, accentMat, whiteMat, darkMat);
    bodyGroup.scale.setScalar(1.08);
    bodyGroup.userData.fallback = true;
    g.add(bodyGroup);
    this._attachPawnModel(g, bodyGroup, resolved);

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
    const faceYaw = tileForwardYaw(0);
    g.rotation.y = faceYaw;
    this.stackSeq = (this.stackSeq || 0) + 1;
    return { stackOrder: this.stackSeq, stackTile: 0, group: g, ring, shield, feverAura, feverSparks: sparks, tile: 0, idx, shape: resolved, colorNum, animating: false, bodyGroup, usingGlb: false, faceYaw };
  }

  _attachPawnModel(group, fallbackBody, shapeId) {
    const spec = SHAPE_BY_ID[shapeId] || PAWN_SHAPES[0];
    loadGltf(spec.file).then((gltf) => {
      if (this.disposed) return;
      const model = cloneGltfScene(gltf);
      fitObject(model, 1.18);
      model.position.y += 0.04;
      group.remove(fallbackBody);
      group.add(model);
      group.userData.usingGlb = true;
      const rec = [...this.pawns.values()].find((r) => r.group === group);
      if (rec) {
        rec.bodyGroup = model;
        rec.usingGlb = true;
      }
      this._layoutStaticPawns(); // v36：模型載入後頭頂高度才確定，重新計算疊疊樂高度
      this.artStatus.loaded.push(spec.file);
    }).catch(() => {
      this.artStatus.failed.push(spec.file);
    });
  }

  holdPawn(playerId, tile) {
    const rec = this.pawns.get(playerId);
    if (!rec || rec.animating) return;
    rec.animating = true;
    rec.tile = tile;
    // v36：不再瞬間拉回地面中央，保留目前疊疊樂位置，起跳時從這裡出發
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
      const shapeId = resolvePawnShape(p.shape || PAWN_SHAPES[idx % PAWN_SHAPES.length].id);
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
        const nt = p.pos || 0;
        if (rec.tile !== nt) { this.stackSeq = (this.stackSeq || 0) + 1; rec.stackOrder = this.stackSeq; }
        rec.tile = nt;
        if (rec.faceYaw == null) rec.faceYaw = tileForwardYaw(rec.tile);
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

  _headTop(rec) {
    if (rec.usingGlb && PAWN_HEAD_TOP[rec.shape] != null) return PAWN_HEAD_TOP[rec.shape];
    return 1.2;
  }

  // v36：算出某格目前疊疊樂的順序（下面 -> 上面），不含正在移動的棋子
  _stackList(tileIdx, excludeId) {
    const list = [];
    for (const [id, rec] of this.pawns.entries()) {
      if (rec.animating || id === excludeId) continue;
      if (rec.tile === tileIdx) list.push(rec);
    }
    list.sort((a, b) => (a.stackOrder || 0) - (b.stackOrder || 0));
    return list;
  }

  // v45：同格超過 4 隻時分散成 2 柱（5～8 隻）或 2×2 四柱（9～12 隻），避免 12 隻疊太高超出畫面
  _stackColumns(totalCount) {
    if (totalCount <= 4) return [{ dx: 0, dz: 0 }];
    if (totalCount <= 8) return [{ dx: -0.44, dz: 0 }, { dx: 0.44, dz: 0 }];
    return [
      { dx: -0.44, dz: -0.44 },
      { dx: 0.44, dz: -0.44 },
      { dx: -0.44, dz: 0.44 },
      { dx: 0.44, dz: 0.44 }
    ];
  }

  // 新落地的棋子要站的高度（疊在所屬柱子的現有棋子頭頂）
  _landingY(tileIdx, moverId) {
    const list = this._stackList(tileIdx, moverId);
    const cols = this._stackColumns(list.length + 1);
    const myCol = list.length % cols.length;
    let y = PAWN_GROUND_Y;
    list.forEach((rec, i) => {
      if (i % cols.length === myCol) y += this._headTop(rec) - PAWN_FOOT;
    });
    return y;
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
      list.sort((a, b) => (a.stackOrder || 0) - (b.stackOrder || 0));
      const cols = this._stackColumns(list.length);
      const colY = cols.map(() => PAWN_GROUND_Y);
      list.forEach((rec, idx) => {
        const ci = idx % cols.length;
        const off = cols[ci];
        const y = colY[ci];
        rec.stackLevel = Math.round((y - PAWN_GROUND_Y) * 1000) / 1000;
        rec.layoutTarget = { x: base.x + off.dx, y, z: base.z + off.dz };
        if (!rec.layoutPlaced) {
          rec.layoutPlaced = true;
          rec.group.position.set(base.x + off.dx, y, base.z + off.dz);
        }
        colY[ci] += this._headTop(rec) - PAWN_FOOT;
        const restYaw = tileForwardYaw(tileIdx);
        if (rec.faceYaw == null) rec.faceYaw = restYaw;
        rec.group.rotation.y = rec.faceYaw;
      });
    }
  }

  // v36：沒在移動的棋子平滑滑向疊疊樂目標位置（補上空位、站上格子中央）
  _settlePawns(dt) {
    const k = 1 - Math.exp(-9 * dt);
    for (const rec of this.pawns.values()) {
      if (rec.animating || !rec.layoutTarget) continue;
      const p = rec.group.position, t = rec.layoutTarget;
      const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
      if (Math.abs(dx) < 0.002 && Math.abs(dy) < 0.002 && Math.abs(dz) < 0.002) {
        if (dx || dy || dz) p.set(t.x, t.y, t.z);
        continue;
      }
      p.set(p.x + dx * k, p.y + dy * k, p.z + dz * k);
    }
  }

  // 測試用：回傳每隻棋子的疊疊樂資訊
  getStackInfo() {
    const out = {};
    for (const [id, rec] of this.pawns.entries()) {
      out[id] = { shape: rec.shape, tile: rec.tile, order: rec.stackOrder, animating: !!rec.animating, usingGlb: !!rec.usingGlb,
        pos: rec.group.position.toArray(), target: rec.layoutTarget ? [rec.layoutTarget.x, rec.layoutTarget.y, rec.layoutTarget.z] : null,
        headTop: this._headTop(rec) };
    }
    return out;
  }

  _facePawnToward(rec, dx, dz, dt, snap) {
    const target = yawFromDelta(dx, dz);
    if (rec.faceYaw == null) rec.faceYaw = rec.group.rotation.y || 0;
    if (snap) rec.faceYaw = target;
    else rec.faceYaw = lerpAngle(rec.faceYaw, target, 1 - Math.exp(-14 * dt));
    rec.group.rotation.y = rec.faceYaw;
  }

  getPawnFacing(playerId) {
    const rec = this.pawns.get(playerId);
    if (!rec) return null;
    rec.group.updateMatrixWorld(true);
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(rec.group.getWorldQuaternion(new THREE.Quaternion()));
    const restYaw = tileForwardYaw(rec.tile);
    const restDir = { x: Math.sin(restYaw), z: Math.cos(restYaw) };
    return {
      tile: rec.tile,
      faceYaw: rec.faceYaw,
      rotationY: rec.group.rotation.y,
      restYaw,
      forward: { x: forward.x, y: forward.y, z: forward.z },
      restDir,
      aligned: forward.x * restDir.x + forward.z * restDir.z
    };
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
    const rec = { group: g, ledMat, warnRing, usingGlb: false };
    this._attachMineModel(rec);
    return rec;
  }

  _attachMineModel(rec) {
    loadGltf("poly-pizza/dynamite-with-timer.glb").then((gltf) => {
      if (this.disposed) return;
      const model = cloneGltfScene(gltf);
      fitObject(model, 0.42);
      model.rotation.y = Math.PI / 2;
      const keep = rec.group.children.filter((c) => c === rec.warnRing);
      rec.group.children.slice().forEach((c) => {
        if (c !== rec.warnRing) rec.group.remove(c);
      });
      rec.group.add(model);
      keep.forEach((c) => rec.group.add(c));
      const spark = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        rec.ledMat
      );
      spark.position.set(0.16, 0.28, 0);
      rec.group.add(spark);
      rec.usingGlb = true;
      this.artStatus.loaded.push("poly-pizza/dynamite-with-timer.glb");
    }).catch(() => {
      this.artStatus.failed.push("poly-pizza/dynamite-with-timer.glb");
    });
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

  // v33：棋子頭頂的螢幕座標（給跳分動畫用）
  getPawnScreenPos(playerId) {
    const rec = this.pawns.get(playerId);
    if (!rec) return { x: 0, y: 0, visible: false };
    rec.group.updateWorldMatrix(true, false);
    const v = rec.group.getWorldPosition(new THREE.Vector3());
    v.y = Math.max(v.y, rec.group.position.y) + 2.05;
    v.project(this.camera);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const x = (v.x * 0.5 + 0.5) * w;
    const y = (-v.y * 0.5 + 0.5) * h;
    const visible = v.z < 1 && v.z > -1 && x >= 0 && x <= w && y >= 0 && y <= h && rec.group.visible !== false;
    return { x, y, visible };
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

  animateDicePair(d1, d2) {
    const run = () => this._animateDicePairNow(d1, d2);
    const p = (this.diceQueue || Promise.resolve()).then(run, run);
    this.diceQueue = p.catch(() => {});
    return p;
  }

  hideDie() {
    this.die.visible = false;
    if (this.diePair) this.diePair.forEach((mesh) => { mesh.visible = false; });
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
      if (this.diePair) this.diePair.forEach((mesh) => { mesh.visible = false; });
      this.die.visible = true;
      this.diceFocus = true;
      this.resumeFollow(); // 開始擲骰就恢復跟隨
      const restY = this.dieRestY();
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
        const bounce = Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t) * DIE_BOUNCE;
        this.die.position.set(0, restY + bounce, 0);
        this.die.rotation.set(
          THREE.MathUtils.lerp(startRot.x, targetEuler.x + spinsX, ease),
          THREE.MathUtils.lerp(startRot.y, targetEuler.y, ease),
          THREE.MathUtils.lerp(startRot.z, targetEuler.z + spinsZ, ease)
        );
        if (t >= 1) {
          this.die.rotation.copy(targetEuler);
          this.die.position.set(0, this.dieRestY(), 0);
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

  _animateDicePairNow(d1, d2) {
    return new Promise((resolve) => {
      clearTimeout(this.dieHideTimer);
      this.die.visible = false;
      const pair = this.diePair || [];
      pair.forEach((mesh) => { mesh.visible = true; });
      this.diceFocus = true;
      this.resumeFollow();
      const restY = this.dieRestY();
      const vals = [d1, d2];
      const targets = vals.map((v) => DIE_ROTATIONS[v] || DIE_ROTATIONS[1]);
      const starts = pair.map(() => ({ x: Math.random() * 6, y: Math.random() * 6, z: Math.random() * 6 }));
      const xs = [-DIE_PAIR_OFFSET, DIE_PAIR_OFFSET];
      const spinsX = Math.PI * 4;
      const spinsZ = Math.PI * 4;
      const dur = 0.9;
      let elapsed = 0;

      this.activeAnims.push((dt) => {
        elapsed += dt;
        const t = Math.min(1, elapsed / dur);
        const ease = 1 - Math.pow(1 - t, 3);
        pair.forEach((mesh, i) => {
          const bounce = Math.abs(Math.sin(t * Math.PI * 3 + i * 0.55)) * (1 - t) * DIE_BOUNCE;
          mesh.position.set(xs[i], restY + bounce, 0);
          mesh.rotation.set(
            THREE.MathUtils.lerp(starts[i].x, targets[i].x + spinsX, ease),
            THREE.MathUtils.lerp(starts[i].y, targets[i].y, ease),
            THREE.MathUtils.lerp(starts[i].z, targets[i].z + spinsZ, ease)
          );
        });
        if (t >= 1) {
          const landY = this.dieRestY();
          pair.forEach((mesh, i) => {
            mesh.rotation.copy(targets[i]);
            mesh.position.set(xs[i], landY, 0);
          });
          this.landedPair = [d1, d2];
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
    // v36：從目前實際位置（可能疊在別隻頭上）起跳
    let hopStart = rec.group.position.clone();

    return new Promise((resolve) => {
      const nextHop = () => {
        if (stepIdx >= count) {
          rec.animating = false;
          rec.tile = cur;
          this.stackSeq = (this.stackSeq || 0) + 1;
          rec.stackOrder = this.stackSeq; // 新來的站最上面
          this._layoutStaticPawns();
          this.highlightTile(cur);
          resolve();
          return;
        }
        const startPos = hopStart.clone();
        cur = (cur + dir + TILE_COUNT) % TILE_COUNT;
        const endPos = tileGridPos(cur);
        stepIdx++;
        const last = stepIdx >= count;
        const endY = last ? this._landingY(cur, playerId) : PAWN_GROUND_Y;
        if (onHop) onHop(cur);

        let elapsed = 0;
        const hopDur = 0.24;
        const dx = endPos.x - startPos.x;
        const dz = endPos.z - startPos.z;
        this.activeAnims.push((dt) => {
          elapsed += dt;
          const t = Math.min(1, elapsed / hopDur);
          rec.group.position.set(
            THREE.MathUtils.lerp(startPos.x, endPos.x, t),
            THREE.MathUtils.lerp(startPos.y, endY, t) + Math.sin(t * Math.PI) * 1.25,
            THREE.MathUtils.lerp(startPos.z, endPos.z, t)
          );
          this._facePawnToward(rec, dx, dz, dt, false);
          if (t >= 1) {
            rec.tile = cur;
            hopStart = rec.group.position.clone();
            this._facePawnToward(rec, dx, dz, dt, true);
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
    const destY = this._landingY(toTile, playerId);

    return new Promise((resolve) => {
      this.activeAnims.push((dt) => {
        elapsed += dt;
        const t = Math.min(1, elapsed / dur);
        rec.group.position.set(
          THREE.MathUtils.lerp(startPos.x, dest.x, t),
          THREE.MathUtils.lerp(startPos.y, destY, t) + Math.sin(t * Math.PI) * 4.0,
          THREE.MathUtils.lerp(startPos.z, dest.z, t)
        );
        rec.group.rotation.y = t * Math.PI * 4;
        rec.faceYaw = rec.group.rotation.y;
        if (t >= 1) {
          rec.animating = false;
          rec.tile = toTile;
          this.stackSeq = (this.stackSeq || 0) + 1;
          rec.stackOrder = this.stackSeq;
          rec.faceYaw = tileForwardYaw(toTile);
          rec.group.rotation.y = rec.faceYaw;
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
      // v44：直式手機全景改為正面視角，並自動拉遠到整個棋盤＋起點 8 人疊疊樂都在畫面內
      const yaw = 0;
      const pitch = 1.05;
      const target = new THREE.Vector3(0, -0.45, 0.45);
      return {
        yaw,
        pitch,
        radius: this._fitPortraitOverviewRadius(yaw, pitch, target, w, h),
        target
      };
    }
    return {
      yaw: 0.30,
      pitch: 0.88,
      radius: 40.5,
      target: new THREE.Vector3(0, -0.35, 0.45)
    };
  }

  // v44：直式全景鏡頭距離：把棋盤外框四角與起點 8 人疊疊樂投影到螢幕，找出能全部放進安全範圍的最近距離
  _fitPortraitOverviewRadius(yaw, pitch, target, w, h) {
    const pts = [];
    const edge = 14.25; // 棋盤外框（含木框底座）
    for (const x of [-edge, edge]) {
      for (const z of [-edge, edge]) {
        for (const y of [-1.6, 0.5]) pts.push(new THREE.Vector3(x, y, z));
      }
    }
    // 起點 #0（-11.25, 11.25）上最多 12 人的 2×2 疊疊樂，含棋子寬度
    for (const y of [0.4, 2.4, 4.6]) {
      for (const dx of [-1.25, 1.25]) {
        for (const dz of [-1.25, 1.25]) pts.push(new THREE.Vector3(-11.25 + dx, y, 11.25 + dz));
      }
    }
    // 起點後方的拱門
    for (const dx of [-1.8, 1.8]) {
      for (const y of [0.2, 3.4]) pts.push(new THREE.Vector3(-11.25 + dx, y, 11.25 + START_ARCH_BACK + 0.8));
    }
    const marginX = Math.max(10, w * 0.03);
    const topLimit = Math.max(196, h * 0.24);
    const bottomLimit = h - Math.max(104, h * 0.14);
    const saved = { yaw: this.yaw, pitch: this.pitch, radius: this.radius, target: this.target.clone() };
    const v = new THREE.Vector3();
    const fits = (radius) => {
      this.yaw = yaw;
      this.pitch = pitch;
      this.radius = radius;
      this.target.copy(target);
      this._updateCamera();
      this.camera.updateMatrixWorld();
      for (const pt of pts) {
        v.copy(pt).project(this.camera);
        if (v.z < -1 || v.z > 1) return false;
        const sx = (v.x * 0.5 + 0.5) * w;
        const sy = (-v.y * 0.5 + 0.5) * h;
        if (sx < marginX || sx > w - marginX) return false;
        if (sy < topLimit || sy > bottomLimit) return false;
      }
      return true;
    };
    let lo = 36, hi = 150;
    if (fits(lo)) {
      hi = lo;
    } else {
      for (let i = 0; i < 18; i++) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) hi = mid; else lo = mid;
      }
    }
    this.yaw = saved.yaw;
    this.pitch = saved.pitch;
    this.radius = saved.radius;
    this.target.copy(saved.target);
    this._updateCamera();
    return hi;
  }

  // v36：跟隨的棋子所在格疊得越高，鏡頭稍微抬高、拉遠，讓整疊都看得到
  _stackCamLift(pawnPos) {
    let top = 0;
    for (const rec of this.pawns.values()) {
      if (rec.animating) continue;
      const dx = rec.group.position.x - pawnPos.x, dz = rec.group.position.z - pawnPos.z;
      if (Math.hypot(dx, dz) < 1.2) top = Math.max(top, rec.group.position.y - PAWN_GROUND_Y);
    }
    return Math.max(0, top);
  }

  _followParams(pawnPos) {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    const isPortrait = aspect < 0.85;
    if (this.diceFocus) {
      const restY = this.dieRestY();
      return {
        pitch: isPortrait ? 0.90 : 0.78,
        radius: isPortrait ? 29.5 : 22.5,
        target: new THREE.Vector3(0, restY - 0.55, 0.2)
      };
    }
    return {
      pitch: isPortrait ? 0.86 : 0.76,
      radius: (isPortrait ? 21.5 : 15.8) + this._stackCamLift(pawnPos) * (isPortrait ? 0.9 : 0.75),
      target: new THREE.Vector3(pawnPos.x * 0.90, 0.55 + this._stackCamLift(pawnPos) * 0.55, pawnPos.z * 0.90)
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
      if (this.pointers.size === 1) {
        this.isDragging = true;
        // v34：記錄按下位置，放開時判斷是「點一下」還是「拖曳轉視角」
        this._tapStart = { x: e.clientX, y: e.clientY, moved: 0, multi: false, id: e.pointerId };
      } else if (this._tapStart) {
        this._tapStart.multi = true;
      }
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener("pointermove", (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      const prev = this.pointers.get(e.pointerId);
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this._tapStart) {
        this._tapStart.moved = Math.max(this._tapStart.moved, Math.hypot(e.clientX - this._tapStart.x, e.clientY - this._tapStart.y));
      }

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
      const tap = this._tapStart;
      const isUp = e.type === "pointerup";
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.lastPinchDist = 0;
      if (this.pointers.size === 0) this.isDragging = false;
      if (tap && tap.id === e.pointerId) {
        this._tapStart = null;
        if (isUp && !tap.multi && tap.moved < 6 && typeof this.onTileTap === "function") {
          const idx = this.pickTile(e.clientX, e.clientY);
          if (idx >= 0) {
            try { this.onTileTap(idx, e.clientX, e.clientY); } catch (err) { console.warn(err); }
          } else if (typeof this.onEmptyTap === "function") {
            try { this.onEmptyTap(); } catch (err) {}
          }
        }
      }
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

  _placeTrain() {
    const ride = this.trainRide;
    if (!ride) return;
    ride.cars.forEach((car) => {
      const ang = ride.angle + car.phase;
      car.wrap.position.set(Math.cos(ang) * ride.radius, ride.y, Math.sin(ang) * ride.radius);
      // 角度遞減時，切線方向為 (sin, -cos)，車頭與車廂都朝前進方向
      car.wrap.rotation.y = Math.atan2(Math.sin(ang), -Math.cos(ang));
    });
  }

  _loop() {
    if (this.disposed) return;
    requestAnimationFrame(() => this._loop());
    if (this.liteMode && ((this._liteFrame = (this._liteFrame + 1) % 4) !== 0)) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(0.05, rawDt);
    const animDt = Math.min(0.25, rawDt);
    const t = this.clock.elapsedTime;

    for (const f of this.floaters) {
      f.mesh.position.y = f.baseY + Math.sin(t * 2.1 + f.phase) * (f.amp || 0.1);
      f.mesh.rotation.y += dt * (f.spin || 0.8);
    }

    if (this.snow) {
      const pos = this.snow.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - this.snowSpeeds[i] * dt;
        let x = pos.getX(i) + Math.sin(t * 0.6 + i) * 0.08 * dt;
        if (y < 0.15) {
          y = 11.5 + Math.random() * 1.4;
          x = (Math.random() - 0.5) * 28;
          pos.setZ(i, (Math.random() - 0.5) * 28);
        }
        pos.setX(i, x);
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }

    if (this.treeLights) {
      this.treeLights.forEach((bulb, i) => {
        const wave = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4 + i * 0.9));
        bulb.material.emissiveIntensity = 0.35 + wave * 1.15;
        bulb.scale.setScalar(0.86 + wave * 0.22);
      });
    }
    if (this.glowSprites) {
      this.glowSprites.forEach((sp, i) => {
        sp.material.opacity = 0.52 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.8 + i));
      });
    }
    if (this.trainRide) {
      this.trainRide.angle -= dt * this.trainRide.speed;
      this._placeTrain();
    }
    this._updateSlotMachine(dt, t);

    // Active turn ring pulse + Golden Fever Aura
    for (const rec of this.pawns.values()) {
      if (!rec.animating && rec.ring.visible) {
        rec.ring.rotation.z = t * 1.6;
        const s = 1 + Math.sin(t * 5) * 0.06;
        rec.ring.scale.set(s, s, 1);
      }
      if (!rec.animating) {
        const restYaw = tileForwardYaw(rec.tile);
        if (rec.faceYaw == null) rec.faceYaw = restYaw;
        rec.faceYaw = lerpAngle(rec.faceYaw, restYaw, 1 - Math.exp(-10 * dt));
        rec.group.rotation.y = rec.faceYaw;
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
    for (const f of this.floaters) {
      if (f.spark) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 8.2 + f.phase);
        f.spark.material.emissiveIntensity = 0.4 + pulse * 1.3;
        f.spark.scale.setScalar(0.8 + pulse * 0.45);
      }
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

    this._settlePawns(animDt);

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

  // v34：把螢幕座標轉成點到的格子編號（沒點到格子回傳 -1）
  pickTile(clientX, clientY) {
    if (!this.camera || !this.tileMeshes || !this.tileMeshes.length) return -1;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return -1;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    if (!this._raycaster) this._raycaster = new THREE.Raycaster();
    this._raycaster.setFromCamera(ndc, this.camera);
    const hits = this._raycaster.intersectObjects(this.tileMeshes, false);
    if (hits.length) {
      const idx = hits[0].object.userData.tileIdx;
      if (typeof idx === "number") return idx;
    }
    // 點到格子上方的小裝飾或棋子時，改用棋盤平面交點找最近的格子
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(BOARD_Y + 0.19));
    const pt = new THREE.Vector3();
    if (!this._raycaster.ray.intersectPlane(plane, pt)) return -1;
    let best = -1, bestD = Infinity;
    for (let i = 0; i < this.tileMeshes.length; i++) {
      const g = tileGridPos(i);
      const d = Math.hypot(pt.x - g.x, pt.z - g.z);
      if (d < bestD) { bestD = d; best = i; }
    }
    return bestD <= 1.25 ? best : -1;
  }

  // v34：格子中心的螢幕座標
  getTileScreenPos(tileIdx) {
    const g = tileGridPos(tileIdx);
    const v = new THREE.Vector3(g.x, BOARD_Y + 0.25, g.z);
    v.project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      left: rect.left,
      top: rect.top,
      visible: v.z < 1 && v.z > -1
    };
  }

  dispose() {
    this.disposed = true;
    window.removeEventListener("resize", this._onResize);
    this.renderer.dispose();
  }
}
