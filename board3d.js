import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const TILE_STEP = 1.88;
const BOARD_Y = 0.18;

const PAWN_COLORS = [
  0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b,
  0x8b5cf6, 0x06b6d4, 0xec4899, 0x84cc16
];

function tileGridPos(idx) {
  const i = ((idx % 24) + 24) % 24;
  let gx = 0, gz = 0;
  if (i <= 6) { gx = -3; gz = 3 - i; }
  else if (i <= 12) { gx = -3 + (i - 6); gz = -3; }
  else if (i <= 18) { gx = 3; gz = -3 + (i - 12); }
  else { gx = 3 - (i - 18); gz = 3; }
  return { x: gx * TILE_STEP, z: gz * TILE_STEP };
}

function makeTileTexture(tile, idx) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");

  // Outer frame
  g.fillStyle = tile.color;
  g.fillRect(0, 0, 256, 256);

  // Inner bright card
  g.fillStyle = "#ffffff";
  roundRect(g, 14, 14, 228, 228, 26);
  g.fill();

  // Top colored header band
  g.fillStyle = tile.color;
  roundRect(g, 14, 14, 228, 60, 22);
  g.fill();
  g.fillRect(14, 48, 228, 26);

  // Index pill
  g.fillStyle = "rgba(255,255,255,0.92)";
  g.font = "900 24px 'Baloo 2', sans-serif";
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillText("#" + idx, 26, 44);

  // Sub-type tag on right
  g.textAlign = "right";
  g.font = "800 20px 'Noto Sans TC', sans-serif";
  g.fillText(tile.badge || "", 230, 44);

  // Center big icon
  g.textAlign = "center";
  g.font = "76px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
  g.fillText(tile.icon, 128, 134);

  // Bottom crisp Traditional Chinese label
  g.fillStyle = "#0f172a";
  g.font = "900 34px 'Noto Sans TC', sans-serif";
  g.fillText(tile.short, 128, 206);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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

function makeDieFaceTexture(n) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#fffdf7";
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "#e2e8f0";
  g.lineWidth = 8;
  g.strokeRect(4, 4, 120, 120);

  const pips = {
    1: [[64, 64]],
    2: [[36, 36], [92, 92]],
    3: [[34, 34], [64, 64], [94, 94]],
    4: [[36, 36], [92, 36], [36, 92], [92, 92]],
    5: [[34, 34], [94, 34], [64, 64], [34, 94], [94, 94]],
    6: [[36, 30], [92, 30], [36, 64], [92, 64], [36, 98], [92, 98]]
  }[n];

  g.fillStyle = n === 1 ? "#ef4444" : "#1e293b";
  for (const [px, py] of pips) {
    g.beginPath();
    g.arc(px, py, n === 1 ? 18 : 12, 0, Math.PI * 2);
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

// 格子文字頂端朝外：下排(+Z)朝鏡頭、左排(-X)、上排(-Z)、右排(+X)。角落歸屬：0 下、6 左、12 上、18 右
function tileOutwardYaw(idx) {
  const i = ((idx % 24) + 24) % 24;
  if (i === 0 || i >= 19) return 0;
  if (i <= 6) return Math.PI / 2;
  if (i <= 12) return Math.PI;
  return -Math.PI / 2;
}

export class PartyBoard3D {
  constructor(canvas, tiles) {
    this.canvas = canvas;
    this.tiles = tiles;
    this.pawns = new Map();
    this.floaters = [];
    this.particles = [];
    this.activeAnims = [];
    this.clock = new THREE.Clock();
    this.disposed = false;

    // Orbit camera state
    this.yaw = 0.42;
    this.pitch = 0.84;
    this.radius = 20;
    this.target = new THREE.Vector3(0, 0, 0.2);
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
    this.resetCamera();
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
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 140);

    // Studio party lighting: Hemisphere + Key + Cool Fill + Warm Rim
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0xfef3c7, 0.92);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 1.38);
    key.position.set(11, 21, 10);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -12;
    key.shadow.camera.right = 12;
    key.shadow.camera.top = 12;
    key.shadow.camera.bottom = -12;
    key.shadow.camera.near = 4;
    key.shadow.camera.far = 45;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.025;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0x93c5fd, 0.58);
    fill.position.set(-14, 11, -6);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xfdba74, 0.65);
    rim.position.set(-7, 8, -15);
    this.scene.add(rim);
  }

  _buildTabletop() {
    // Warm wood base slab
    const baseGeo = new THREE.BoxGeometry(14.8, 0.9, 14.8);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.65, metalness: 0.05 });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = -0.46;
    base.receiveShadow = true;
    this.scene.add(base);

    // Lower coral trim skirt
    const skirtGeo = new THREE.BoxGeometry(15.2, 0.45, 15.2);
    const skirtMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.55 });
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.position.y = -0.95;
    skirt.receiveShadow = true;
    this.scene.add(skirt);

    // Inner bright mint meadow plaza
    const grassGeo = new THREE.BoxGeometry(9.35, 0.16, 9.35);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.85 });
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.position.y = 0.05;
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Sunny center circular stone plaza
    const plazaGeo = new THREE.CylinderGeometry(2.65, 2.85, 0.18, 24);
    const plazaMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.7 });
    const plaza = new THREE.Mesh(plazaGeo, plazaMat);
    plaza.position.y = 0.12;
    plaza.receiveShadow = true;
    this.scene.add(plaza);
  }

  _buildTiles() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const sideMatCache = new Map();
    const tileGeo = new THREE.BoxGeometry(1.68, 0.34, 1.68);
    this.tileMeshes = [];

    this.tiles.forEach((tile, idx) => {
      const pos = tileGridPos(idx);
      const tex = makeTileTexture(tile, idx);
      tex.anisotropy = Math.min(8, maxAniso);

      if (!sideMatCache.has(tile.color)) {
        sideMatCache.set(tile.color, new THREE.MeshStandardMaterial({
          color: new THREE.Color(tile.color),
          roughness: 0.48,
          metalness: 0.06
        }));
      }
      const sideMat = sideMatCache.get(tile.color);
      const topMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.42,
        metalness: 0.02
      });

      const mats = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];
      const mesh = new THREE.Mesh(tileGeo, mats);
      mesh.position.set(pos.x, BOARD_Y, pos.z);
      // 像實體大富翁：每一邊的格子文字都朝外，坐在那一邊的人看得正
      mesh.rotation.y = tileOutwardYaw(idx);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.tileMeshes[idx] = mesh;

      // Decorative 3D accents on special tiles
      if (tile.type === "START") {
        this._buildStartArch(pos.x, pos.z);
      } else if (tile.type === "ITEM") {
        const gift = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.32, 0.32),
          new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.35, metalness: 0.15 })
        );
        gift.position.set(pos.x + 0.56, 0.78, pos.z - 0.56);
        gift.castShadow = true;
        this.scene.add(gift);
        this.floaters.push({ mesh: gift, baseY: 0.78, phase: idx * 0.7, spin: 1.4 });
      } else if (tile.type === "CHANCE") {
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.22, 0),
          new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0x9a3412, emissiveIntensity: 0.2, roughness: 0.25 })
        );
        gem.position.set(pos.x + 0.56, 0.82, pos.z - 0.56);
        gem.castShadow = true;
        this.scene.add(gem);
        this.floaters.push({ mesh: gem, baseY: 0.82, phase: idx * 0.9, spin: 1.8 });
      }
    });

    // Active tile highlight frame
    const ringGeo = new THREE.RingGeometry(0.84, 1.02, 4);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });
    this.tileHighlight = new THREE.Mesh(ringGeo, ringMat);
    this.tileHighlight.rotation.x = -Math.PI / 2;
    this.tileHighlight.position.y = 0.37;
    this.tileHighlight.visible = false;
    this.scene.add(this.tileHighlight);
    this.landPulse = null;
  }

  _buildStartArch(x, z) {
    const g = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.3 });
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.4, 8), poleMat);
    p1.position.set(-0.72, 0.95, 0.72);
    const p2 = p1.clone();
    p2.position.set(0.72, 0.95, 0.72);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.24, 0.16), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 }));
    bar.position.set(0, 1.65, 0.72);
    [p1, p2, bar].forEach(m => { m.castShadow = true; g.add(m); });
    g.position.set(x, 0, z);
    this.scene.add(g);
  }

  _buildCenterLandmarks() {
    // Golden trophy pedestal
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 1.05, 0.72, 10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
    );
    ped.position.set(0, 0.55, 0);
    ped.castShadow = true;
    ped.receiveShadow = true;
    this.scene.add(ped);

    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.65 });
    const trophyGroup = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 0.45, 10), goldMat);
    stem.position.y = 0.22;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.28, 0.65, 12), goldMat);
    cup.position.y = 0.72;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({
      color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.35, roughness: 0.2, metalness: 0.5
    }));
    star.position.y = 1.42;
    [stem, cup, star].forEach(m => { m.castShadow = true; trophyGroup.add(m); });
    trophyGroup.position.set(0, 0.92, 0);
    this.scene.add(trophyGroup);
    this.floaters.push({ mesh: trophyGroup, baseY: 0.92, phase: 0, spin: 0.65, amp: 0.06 });

    // 4 cute low-poly houses in the inner plaza corners
    const houseSpecs = [
      { x: -3.2, z: -3.2, wall: 0xffffff, roof: 0xf43f5e, rot: 0.6 },
      { x: 3.2, z: -3.2, wall: 0xfffbeb, roof: 0x3b82f6, rot: -0.6 },
      { x: -3.2, z: 3.2, wall: 0xffffff, roof: 0x8b5cf6, rot: 2.5 },
      { x: 3.2, z: 3.2, wall: 0xfffbeb, roof: 0xf59e0b, rot: -2.5 }
    ];
    for (const h of houseSpecs) {
      const hg = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.9, 1.0),
        new THREE.MeshStandardMaterial({ color: h.wall, roughness: 0.7 })
      );
      body.position.y = 0.55;
      body.castShadow = true;
      body.receiveShadow = true;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(0.92, 0.75, 4),
        new THREE.MeshStandardMaterial({ color: h.roof, roughness: 0.5 })
      );
      roof.position.y = 1.36;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      hg.add(body, roof);
      hg.position.set(h.x, 0.08, h.z);
      hg.rotation.y = h.rot;
      this.scene.add(hg);
    }

    // Stylized low-poly trees
    const treePos = [
      [-1.9, -3.5], [1.9, -3.5], [-3.5, -1.6], [3.5, -1.6],
      [-3.5, 1.6], [3.5, 1.6], [-1.9, 3.5], [1.9, 3.5]
    ];
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
    const leafColors = [0x22c55e, 0x16a34a, 0x4ade80];
    treePos.forEach(([tx, tz], i) => {
      const tg = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.55, 6), trunkMat);
      trunk.position.y = 0.35;
      const leaves = new THREE.Mesh(
        new THREE.ConeGeometry(0.52, 1.15, 7),
        new THREE.MeshStandardMaterial({ color: leafColors[i % leafColors.length], roughness: 0.75 })
      );
      leaves.position.y = 1.05;
      trunk.castShadow = true;
      leaves.castShadow = true;
      tg.add(trunk, leaves);
      tg.position.set(tx, 0.08, tz);
      this.scene.add(tg);
    });
  }

  _buildClouds() {
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const spots = [[-11, 4.5, -9], [11.5, 5.2, -7], [-10.5, 3.8, 8], [11, 4.2, 9]];
    spots.forEach(([cx, cy, cz], i) => {
      const cg = new THREE.Group();
      [[0, 0, 0, 1.1], [0.9, -0.1, 0.2, 0.85], [-0.85, -0.15, -0.1, 0.8]].forEach(([x, y, z, r]) => {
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
    ].map(tex => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.05 }));

    this.die = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), mats);
    this.die.position.set(0, 3.2, 0);
    this.die.castShadow = true;
    this.die.visible = false;
    this.scene.add(this.die);
  }

  _createPawnMesh(colorHex, idx) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.38, metalness: 0.08 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.16, 12), whiteMat);
    base.position.y = 0.08;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.56, 12), mat);
    body.position.y = 0.44;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), mat);
    head.position.y = 0.88;

    // Cute mini party hat / crown accent
    const hat = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.28, 6),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.3 })
    );
    hat.position.y = 1.18;

    [base, body, head, hat].forEach(m => { m.castShadow = true; g.add(m); });

    // Turn indicator ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.52, 20),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    ring.visible = false;
    g.add(ring);

    // Shield bubble
    const shield = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 16, 12),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8, transparent: true, opacity: 0.32, roughness: 0.1, metalness: 0.2
      })
    );
    shield.position.y = 0.62;
    shield.visible = false;
    g.add(shield);

    this.scene.add(g);
    return { group: g, ring, shield, tile: 0, idx, animating: false };
  }

  holdPawn(playerId, tile) {
    const rec = this.pawns.get(playerId);
    if (!rec || rec.animating) return;
    rec.animating = true;
    rec.tile = tile;
    const p = tileGridPos(tile);
    rec.group.position.set(p.x, BOARD_Y + 0.17, p.z);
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

  syncPlayers(roster, activePlayerId) {
    const alive = new Set(roster.map(p => p.id));
    for (const [id, rec] of this.pawns.entries()) {
      if (!alive.has(id)) {
        this.scene.remove(rec.group);
        this.pawns.delete(id);
      }
    }

    roster.forEach((p, idx) => {
      let rec = this.pawns.get(p.id);
      if (!rec) {
        rec = this._createPawnMesh(PAWN_COLORS[idx % PAWN_COLORS.length], idx);
        rec.tile = p.pos || 0;
        this.pawns.set(p.id, rec);
      }
      rec.ring.visible = p.id === activePlayerId;
      rec.shield.visible = !!p.shield;
      if (!rec.animating) {
        rec.tile = p.pos || 0;
      }
    });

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
        const rad = list.length === 1 ? 0 : 0.38;
        rec.group.position.set(
          base.x + Math.cos(ang) * rad,
          BOARD_Y + 0.17,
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
    this.tileHighlight.position.set(p.x, BOARD_Y + 0.19, p.z);
    this.tileHighlight.rotation.z = Math.PI / 4 + tileOutwardYaw(tileIdx);
    this.tileHighlight.visible = true;
  }

  animateDice(val) {
    const run = () => this._animateDiceNow(val);
    const p = (this.diceQueue || Promise.resolve()).then(run, run);
    this.diceQueue = p.catch(() => {});
    return p;
  }

  hideDie() {
    this.die.visible = false;
    if (this.dieBadge) this.dieBadge.hidden = true;
  }

  setDieBadge(val, landed) {
    if (!this.dieBadge) {
      const el = document.createElement("div");
      el.id = "dice-badge";
      el.className = "dice-badge";
      (this.canvas.parentElement || document.body).appendChild(el);
      this.dieBadge = el;
    }
    const el = this.dieBadge;
    el.textContent = landed ? "🎲 " + val + " 點" : "🎲 …";
    el.classList.toggle("landed", !!landed);
    el.hidden = false;
    this._placeDieBadge();
  }

  _placeDieBadge() {
    if (!this.dieBadge || this.dieBadge.hidden) return;
    const v = this.die.position.clone();
    v.y += 1.15;
    v.project(this.camera);
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.dieBadge.style.left = ((v.x * 0.5 + 0.5) * w) + "px";
    this.dieBadge.style.top = ((-v.y * 0.5 + 0.5) * h) + "px";
  }

  topFaceValue() {
    // which face normal points up in world space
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

  _animateDiceNow(val) {
    return new Promise((resolve) => {
      clearTimeout(this.dieHideTimer); // 上一顆骰子的隱藏計時不能把這一顆藏掉
      this.die.visible = true;
      this.setDieBadge(val, false);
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
        const bounce = Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t) * 2.8;
        this.die.position.set(0, 2.3 + bounce, 0);
        this.die.rotation.set(
          THREE.MathUtils.lerp(startRot.x, targetEuler.x + spinsX, ease),
          THREE.MathUtils.lerp(startRot.y, targetEuler.y, ease),
          THREE.MathUtils.lerp(startRot.z, targetEuler.z + spinsZ, ease)
        );
        if (t >= 1) {
          this.die.rotation.copy(targetEuler);
          this.die.position.set(0, 2.3, 0);
          this.landedValue = val;
          this.setDieBadge(val, true);
          clearTimeout(this.dieHideTimer);
          this.dieHideTimer = setTimeout(() => this.hideDie(), 4500);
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
        cur = (cur + dir + 24) % 24;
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
            BOARD_Y + 0.17 + Math.sin(t * Math.PI) * 1.15,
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
    rec.animating = true;
    const dest = tileGridPos(toTile);
    let elapsed = 0;
    const dur = 0.48;
    const startPos = rec.group.position.clone();

    return new Promise((resolve) => {
      this.activeAnims.push((dt) => {
        elapsed += dt;
        const t = Math.min(1, elapsed / dur);
        rec.group.position.set(
          THREE.MathUtils.lerp(startPos.x, dest.x, t),
          BOARD_Y + 0.17 + Math.sin(t * Math.PI) * 3.5,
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

  resetCamera() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    if (aspect < 0.85) {
      // Portrait mobile: fit full 7x7 board cleanly between top HUD and bottom bar
      this.yaw = 0.14;
      this.pitch = 1.02;
      this.radius = Math.min(48, Math.max(30, 19.8 / Math.max(0.42, aspect)));
      this.target.set(0, -0.4, 0.35);
    } else {
      this.yaw = 0.34;
      this.pitch = 0.84;
      this.radius = 23.0;
      this.target.set(0, -0.3, 0.35);
    }
    this._updateCamera();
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
        this.yaw -= dx * 0.007;
        this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.006, 0.42, 1.38);
        this._updateCamera();
      } else if (this.pointers.size === 2) {
        const pts = Array.from(this.pointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.lastPinchDist > 0) {
          this.radius = THREE.MathUtils.clamp(this.radius - (dist - this.lastPinchDist) * 0.04, 12, 54);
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
      this.radius = THREE.MathUtils.clamp(this.radius + e.deltaY * 0.015, 12, 54);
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
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;

    for (const f of this.floaters) {
      f.mesh.position.y = f.baseY + Math.sin(t * 2.1 + f.phase) * (f.amp || 0.1);
      f.mesh.rotation.y += dt * (f.spin || 0.8);
    }

    // Subtle pawn bobbing
    for (const rec of this.pawns.values()) {
      if (!rec.animating && rec.ring.visible) {
        rec.ring.rotation.z = t * 1.6;
        const s = 1 + Math.sin(t * 5) * 0.06;
        rec.ring.scale.set(s, s, 1);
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

    // Step active animations
    if (this.activeAnims.length) {
      // 動畫結束時可能排入下一段動畫（例如下一跳）；先取出本幀清單，避免新排入的動畫被丟掉
      const running = this.activeAnims;
      this.activeAnims = this.activeAnims.filter(fn => !running.includes(fn));
      for (const fn of running) if (!fn(dt)) this.activeAnims.push(fn);
    }

    this.renderer.render(this.scene, this.camera);
    this._placeDieBadge();
  }

  dispose() {
    this.disposed = true;
    window.removeEventListener("resize", this._onResize);
    this.renderer.dispose();
  }
}
