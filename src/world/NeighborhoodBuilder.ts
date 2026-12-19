import * as THREE from 'three';
import type { CollidableBox } from './OverworldBuilder';
import {
  brickTexture,
  roadTexture,
  sidewalkTexture,
  woodPlankTexture,
} from './ProceduralTextures';

export interface NeighborhoodsResult {
  group: THREE.Group;
  colliders: CollidableBox[];
  update(dt: number, time: number): void;
}

interface ExclusionRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface Waypoint {
  x: number;
  z: number;
}

interface WalkingResident {
  root: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  path: Waypoint[];
  segmentIndex: number;
  segmentT: number;
  speed: number;
  phase: number;
}

interface TrafficLightSignal {
  redMat: THREE.MeshBasicMaterial;
  yellowMat: THREE.MeshBasicMaterial;
  greenMat: THREE.MeshBasicMaterial;
  axisOffset: number;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function addBoxCollider(
  colliders: CollidableBox[],
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number
): void {
  colliders.push({
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minY: cy - h / 2,
    maxY: cy + h / 2,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
  });
}

function cloneRepeatedTexture(
  base: THREE.CanvasTexture,
  rx: number,
  ry: number
): THREE.CanvasTexture {
  const cloned = base.clone();
  cloned.wrapS = THREE.RepeatWrapping;
  cloned.wrapT = THREE.RepeatWrapping;
  cloned.repeat.set(rx, ry);
  cloned.colorSpace = THREE.SRGBColorSpace;
  cloned.needsUpdate = true;
  return cloned;
}

const sidingCache = new Map<string, THREE.CanvasTexture>();
function lapSidingTexture(baseColor: string): THREE.CanvasTexture {
  const cached = sidingCache.get(baseColor);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  const boards = 10;
  const boardH = 256 / boards;
  for (let i = 0; i < boards; i++) {
    const y = i * boardH;
    // Subtle sunlit top gradient + shadow lip underneath each clapboard
    const grad = ctx.createLinearGradient(0, y, 0, y + boardH);
    grad.addColorStop(0, 'rgba(255,255,255,0.12)');
    grad.addColorStop(0.75, 'rgba(0,0,0,0.0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 256, boardH);

    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, y + boardH - 2, 256, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  sidingCache.set(baseColor, tex);
  return tex;
}

const shingleCache = new Map<string, THREE.CanvasTexture>();
function roofShingleTexture(baseColor: string): THREE.CanvasTexture {
  const cached = shingleCache.get(baseColor);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(808 + baseColor.length * 31);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 6;
  const rh = 256 / rows;
  const cw = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset;
      const y = r * rh;
      const delta = (rand() - 0.5) * 0.16;
      ctx.fillStyle = delta > 0 ? `rgba(255,255,255,${delta})` : `rgba(0,0,0,${-delta})`;
      ctx.fillRect(x + 1, y + 1, cw - 2, rh - 2);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x, y + rh - 2, cw, 2);
      ctx.fillRect(x, y, 2, rh);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  shingleCache.set(baseColor, tex);
  return tex;
}

let cachedStopSignTex: THREE.CanvasTexture | null = null;
function stopSignTexture(): THREE.CanvasTexture {
  if (cachedStopSignTex) return cachedStopSignTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  const drawOctagon = (inset: number, fill: string) => {
    const s = 64 - inset;
    const k = s * 0.414;
    ctx.beginPath();
    ctx.moveTo(64 - k, 64 - s);
    ctx.lineTo(64 + k, 64 - s);
    ctx.lineTo(64 + s, 64 - k);
    ctx.lineTo(64 + s, 64 + k);
    ctx.lineTo(64 + k, 64 + s);
    ctx.lineTo(64 - k, 64 + s);
    ctx.lineTo(64 - s, 64 + k);
    ctx.lineTo(64 - s, 64 - k);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  drawOctagon(2, '#ffffff');
  drawOctagon(7, '#d62828');

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px "Arial Black", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STOP', 64, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedStopSignTex = tex;
  return tex;
}

/**
 * Builds a single merged BufferGeometry for a lush 5-blade 3D grass tuft cluster
 * with vertex colors (rich root green -> sunlit tip green) ready for InstancedMesh.
 */
function createGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];

  const rootColor = new THREE.Color('#276b2c');
  const midColor = new THREE.Color('#47a83c');
  const tipColor = new THREE.Color('#8be354');

  const bladeConfigs = [
    { angle: 0.0, lean: 0.14, h: 0.62, w: 0.11, ox: 0.0, oz: 0.0 },
    { angle: 1.25, lean: 0.19, h: 0.54, w: 0.1, ox: 0.08, oz: 0.05 },
    { angle: 2.5, lean: 0.17, h: 0.68, w: 0.11, ox: -0.07, oz: 0.06 },
    { angle: 3.8, lean: 0.21, h: 0.48, w: 0.09, ox: -0.06, oz: -0.08 },
    { angle: 5.1, lean: 0.16, h: 0.58, w: 0.1, ox: 0.07, oz: -0.06 },
  ];

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const cb = new THREE.Vector3();
  const ab = new THREE.Vector3();

  const pushTri = (
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    c0: THREE.Color,
    c1: THREE.Color,
    c2: THREE.Color
  ) => {
    vA.copy(p0);
    vB.copy(p1);
    vC.copy(p2);
    cb.subVectors(vC, vB);
    ab.subVectors(vA, vB);
    cb.cross(ab).normalize();
    if (cb.lengthSq() < 0.001) cb.set(0, 1, 0);

    positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
    normals.push(cb.x, cb.y, cb.z, cb.x, cb.y, cb.z, cb.x, cb.y, cb.z);
    colors.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c2.r, c2.g, c2.b);
  };

  for (const b of bladeConfigs) {
    const cos = Math.cos(b.angle);
    const sin = Math.sin(b.angle);
    const px = -sin;
    const pz = cos;

    const bl = new THREE.Vector3(b.ox - px * b.w * 0.5, 0, b.oz - pz * b.w * 0.5);
    const br = new THREE.Vector3(b.ox + px * b.w * 0.5, 0, b.oz + pz * b.w * 0.5);

    const midLean = b.lean * 0.45;
    const ml = new THREE.Vector3(
      b.ox + cos * midLean - px * b.w * 0.32,
      b.h * 0.52,
      b.oz + sin * midLean - pz * b.w * 0.32
    );
    const mr = new THREE.Vector3(
      b.ox + cos * midLean + px * b.w * 0.32,
      b.h * 0.52,
      b.oz + sin * midLean + pz * b.w * 0.32
    );

    const tip = new THREE.Vector3(b.ox + cos * b.lean, b.h, b.oz + sin * b.lean);

    // Lower quad (2 triangles) + upper tip triangle
    pushTri(bl, br, mr, rootColor, rootColor, midColor);
    pushTri(bl, mr, ml, rootColor, midColor, midColor);
    pushTri(ml, mr, tip, midColor, midColor, tipColor);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

export function buildNeighborhoodsAndLandmarks(): NeighborhoodsResult {
  const group = new THREE.Group();
  group.name = 'neighborhoods_and_landmarks';

  const colliders: CollidableBox[] = [];
  const grassExclusions: ExclusionRect[] = [];
  const residents: WalkingResident[] = [];
  const trafficSignals: TrafficLightSignal[] = [];
  const swingObjects: THREE.Object3D[] = [];
  const bobbingDucks: { mesh: THREE.Object3D; baseY: number; phase: number }[] = [];
  const flutteringBanners: { mesh: THREE.Object3D; phase: number }[] = [];
  let pondWaterMesh: THREE.Mesh | null = null;
  let grassTimeUniform: { value: number } | null = null;

  const excludeRect = (minX: number, maxX: number, minZ: number, maxZ: number) => {
    grassExclusions.push({ minX, maxX, minZ, maxZ });
  };

  // Pre-exclude existing Boomtown core, main roads, and starter pad from 3D grass
  excludeRect(-132, 132, -288, -33); // Boomtown sidewalk plaza & buildings
  excludeRect(-11, 11, -330, 500); // Main N-S Boulevard & South Highway
  excludeRect(-395, 425, -63, -47); // East-West Blvd 1 & East Highway
  excludeRect(-395, 135, -133, -117); // East-West Blvd 2 & West Highway
  excludeRect(-21, 21, -25, 18); // Starter patio & Shed

  // Shared materials
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#d5dde6', roughness: 0.85 });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#262c38',
    metalness: 0.55,
    roughness: 0.4,
  });
  const whiteTrimMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 });
  const warmGlowMat = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#1b1f27', roughness: 0.85 });
  const hubcapMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    metalness: 0.75,
    roughness: 0.25,
  });
  const carGlassMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.12,
    metalness: 0.4,
  });
  const woodFenceMat = new THREE.MeshStandardMaterial({ color: '#fbfcfd', roughness: 0.7 });
  const barkMat = new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.92 });
  const mulchMat = new THREE.MeshStandardMaterial({ color: '#4a3222', roughness: 0.96 });

  // =========================================================================
  // 1. HELPER: NEIGHBORHOOD ROADS WITH RAISED CURBS, SIDEWALKS & CROSSWALKS
  // =========================================================================
  const addNeighborhoodRoad = (
    x: number,
    z: number,
    width: number,
    length: number,
    vertical: boolean
  ) => {
    const tex = cloneRepeatedTexture(roadTexture(), 1, Math.max(1, Math.round(length / 16)));
    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.84 })
    );
    roadMesh.rotation.x = -Math.PI / 2;
    if (!vertical) roadMesh.rotation.z = Math.PI / 2;
    roadMesh.position.set(x, 0.045, z);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    const sidewalkW = 2.6;
    const curbW = 0.42;
    const swTex = cloneRepeatedTexture(
      sidewalkTexture(),
      vertical ? 1 : Math.max(2, Math.round(length / 6)),
      vertical ? Math.max(2, Math.round(length / 6)) : 1
    );
    const swMat = new THREE.MeshStandardMaterial({ map: swTex, roughness: 0.82 });

    for (const side of [-1, 1]) {
      const curbOffset = side * (width / 2 + curbW / 2);
      const swOffset = side * (width / 2 + curbW + sidewalkW / 2);

      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(
          vertical ? curbW : length,
          0.22,
          vertical ? length : curbW
        ),
        concreteMat
      );
      curb.position.set(
        vertical ? x + curbOffset : x,
        0.11,
        vertical ? z : z + curbOffset
      );
      curb.receiveShadow = true;
      group.add(curb);

      const sw = new THREE.Mesh(
        new THREE.BoxGeometry(
          vertical ? sidewalkW : length,
          0.14,
          vertical ? length : sidewalkW
        ),
        swMat
      );
      sw.position.set(
        vertical ? x + swOffset : x,
        0.07,
        vertical ? z : z + swOffset
      );
      sw.receiveShadow = true;
      group.add(sw);
    }

    const totalHalfW = width / 2 + curbW + sidewalkW + 0.6;
    if (vertical) {
      excludeRect(x - totalHalfW, x + totalHalfW, z - length / 2, z + length / 2);
    } else {
      excludeRect(x - length / 2, x + length / 2, z - totalHalfW, z + totalHalfW);
    }
  };

  const addCrosswalk = (x: number, z: number, width: number, verticalRoad: boolean) => {
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 });
    const count = 5;
    const spacing = (width - 1.4) / count;
    for (let i = 0; i < count; i++) {
      const offset = -((count - 1) * spacing) / 2 + i * spacing;
      const stripe = new THREE.Mesh(
        new THREE.PlaneGeometry(verticalRoad ? spacing * 0.55 : 2.6, verticalRoad ? 2.6 : spacing * 0.55),
        stripeMat
      );
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(
        verticalRoad ? x + offset : x,
        0.06,
        verticalRoad ? z : z + offset
      );
      group.add(stripe);
    }
  };

  // =========================================================================
  // 2. HELPER: STREET FURNITURE (LAMPS, STOP SIGNS, TRAFFIC LIGHTS, HYDRANTS)
  // =========================================================================
  const addStreetLamp = (x: number, z: number) => {
    const lamp = new THREE.Group();
    lamp.position.set(x, 0, z);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.7, 8), darkMetalMat);
    base.position.y = 0.35;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 5.4, 8), darkMetalMat);
    pole.position.y = 3.2;
    pole.castShadow = true;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.42, 8), darkMetalMat);
    cap.position.y = 6.35;
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 10), warmGlowMat);
    globe.position.y = 5.95;

    lamp.add(base, pole, cap, globe);
    group.add(lamp);
  };

  const addStopSign = (x: number, z: number, rotY: number) => {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    sg.rotation.y = rotY;

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 2.9, 6),
      hubcapMat
    );
    post.position.y = 1.45;
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshStandardMaterial({
        map: stopSignTexture(),
        transparent: true,
        side: THREE.DoubleSide,
        roughness: 0.45,
      })
    );
    plate.position.set(0, 2.75, 0.07);
    sg.add(post, plate);
    group.add(sg);
  };

  const addTrafficLight = (x: number, z: number, rotY: number, axisOffset = 0) => {
    const tl = new THREE.Group();
    tl.position.set(x, 0, z);
    tl.rotation.y = rotY;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 6.4, 8), darkMetalMat);
    pole.position.y = 3.2;
    pole.castShadow = true;

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 4.4, 8), darkMetalMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(2.1, 6.1, 0);

    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 1.65, 0.52),
      new THREE.MeshStandardMaterial({ color: '#1c2026', roughness: 0.5 })
    );
    housing.position.set(3.5, 5.5, 0);

    const redMat = new THREE.MeshBasicMaterial({ color: '#ff2a2a' });
    const yellowMat = new THREE.MeshBasicMaterial({ color: '#4a3d10' });
    const greenMat = new THREE.MeshBasicMaterial({ color: '#0d4a26' });

    const rLens = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), redMat);
    rLens.position.set(3.5, 5.95, 0.22);
    const yLens = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), yellowMat);
    yLens.position.set(3.5, 5.5, 0.22);
    const gLens = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), greenMat);
    gLens.position.set(3.5, 5.05, 0.22);

    tl.add(pole, arm, housing, rLens, yLens, gLens);
    group.add(tl);
    trafficSignals.push({ redMat, yellowMat, greenMat, axisOffset });
  };

  const addFireHydrant = (x: number, z: number) => {
    const h = new THREE.Group();
    h.position.set(x, 0, z);
    const redMat = new THREE.MeshStandardMaterial({ color: '#d62828', roughness: 0.45 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.9, 8), redMat);
    body.position.y = 0.45;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.23, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2),
      redMat
    );
    dome.position.y = 0.9;
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.62, 6), redMat);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.y = 0.65;
    h.add(body, dome, nozzle);
    group.add(h);
  };

  // =========================================================================
  // 3. HELPER: REALISTIC MULTI-TIER LEAFY TREES (ROUNDED CLUSTERS, NOT CONES!)
  // =========================================================================
  const foliagePalette = [
    new THREE.MeshStandardMaterial({ color: '#2d7a36', roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: '#3b9441', roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: '#4fae4c', roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: '#63be52', roughness: 0.85 }),
  ];
  const autumnPalette = [
    new THREE.MeshStandardMaterial({ color: '#d99b26', roughness: 0.84 }),
    new THREE.MeshStandardMaterial({ color: '#e07a38', roughness: 0.84 }),
    new THREE.MeshStandardMaterial({ color: '#c4a62d', roughness: 0.85 }),
  ];
  const foliageGeo = new THREE.IcosahedronGeometry(1.0, 1);

  const addLeafyTree = (x: number, z: number, scale = 1.0, autumn = false, seed = 1) => {
    const rand = seededRand(Math.floor(Math.abs(x * 13 + z * 29 + seed * 97)) + 5);
    const tg = new THREE.Group();
    tg.position.set(x, 0, z);

    // Tapered slightly leaning bark trunk
    const trunkH = (3.4 + rand() * 1.1) * scale;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26 * scale, 0.48 * scale, trunkH, 8),
      barkMat
    );
    trunk.position.y = trunkH / 2;
    trunk.rotation.z = (rand() - 0.5) * 0.09;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tg.add(trunk);

    // Two angled branches reaching into canopy
    for (let b = 0; b < 2; b++) {
      const br = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12 * scale, 0.2 * scale, 1.9 * scale, 6),
        barkMat
      );
      const ang = b * Math.PI + rand() * 1.2;
      br.position.set(Math.cos(ang) * 0.5 * scale, trunkH * 0.82, Math.sin(ang) * 0.5 * scale);
      br.rotation.z = Math.cos(ang) * 0.55;
      br.rotation.x = Math.sin(ang) * 0.55;
      tg.add(br);
    }

    // 4 overlapping rounded foliage clusters
    const palette = autumn ? autumnPalette : foliagePalette;
    const clusterOffsets: [number, number, number, number][] = [
      [0, trunkH + 1.45 * scale, 0, 2.15 * scale],
      [-1.15 * scale, trunkH + 0.7 * scale, 0.65 * scale, 1.55 * scale],
      [1.15 * scale, trunkH + 0.75 * scale, -0.55 * scale, 1.6 * scale],
      [0.15 * scale, trunkH + 0.65 * scale, -1.1 * scale, 1.45 * scale],
      [-0.35 * scale, trunkH + 2.15 * scale, 0.25 * scale, 1.35 * scale],
    ];

    clusterOffsets.forEach(([cx, cy, cz, r], idx) => {
      const mat = palette[(idx + Math.floor(rand() * palette.length)) % palette.length];
      const puff = new THREE.Mesh(foliageGeo, mat);
      puff.position.set(
        cx + (rand() - 0.5) * 0.35 * scale,
        cy + (rand() - 0.5) * 0.25 * scale,
        cz + (rand() - 0.5) * 0.35 * scale
      );
      puff.scale.set(r * (0.95 + rand() * 0.2), r * (0.78 + rand() * 0.16), r * (0.95 + rand() * 0.2));
      puff.rotation.set(rand() * 2, rand() * 2, rand() * 2);
      puff.castShadow = true;
      puff.receiveShadow = true;
      tg.add(puff);
    });

    group.add(tg);
  };

  // =========================================================================
  // 4. HELPER: DETAILED STYLIZED-REALISTIC PARKED CAR
  // =========================================================================
  const createDetailedCar = (color: string): THREE.Group => {
    const car = new THREE.Group();
    const paintMat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.28,
      metalness: 0.32,
    });

    // Lower chassis
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.74, 4.45), paintMat);
    body.position.y = 0.72;
    body.castShadow = true;
    body.receiveShadow = true;
    car.add(body);

    // Chrome bumpers
    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.22, 0.18), hubcapMat);
    fBumper.position.set(0, 0.48, 2.24);
    const rBumper = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.22, 0.18), hubcapMat);
    rBumper.position.set(0, 0.48, -2.24);
    car.add(fBumper, rBumper);

    // Sculpted upper cabin + tinted windows
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.68, 2.25), paintMat);
    cabin.position.set(0, 1.38, -0.15);
    cabin.castShadow = true;
    const glassWrap = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.52, 2.05), carGlassMat);
    glassWrap.position.set(0, 1.36, -0.15);
    const frontWind = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.52, 2.3), carGlassMat);
    frontWind.position.set(0, 1.36, -0.15);
    car.add(cabin, glassWrap, frontWind);

    // Headlights & taillights
    const headMat = new THREE.MeshBasicMaterial({ color: '#fff9d6' });
    const tailMat = new THREE.MeshBasicMaterial({ color: '#ef233c' });
    for (const sx of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.08), headMat);
      hl.position.set(sx, 0.76, 2.24);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.08), tailMat);
      tl.position.set(sx, 0.76, -2.24);
      car.add(hl, tl);
    }

    // 4 Wheels with hubcaps
    for (const wx of [-1.06, 1.06]) {
      for (const wz of [-1.35, 1.35]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12), wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.38, wz);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10), hubcapMat);
        hub.rotation.z = Math.PI / 2;
        hub.position.set(wx, 0.38, wz);
        car.add(wheel, hub);
      }
    }

    return car;
  };

  // =========================================================================
  // 5. HELPER: RICHLY DETAILED SUBURBAN HOUSE
  // =========================================================================
  interface HouseConfig {
    x: number;
    z: number;
    rotY: number; // 0 = faces +Z, PI = faces -Z, PI/2 = faces +X, -PI/2 = faces -X
    sidingColor: string;
    roofColor: string;
    accentColor: string;
    carColor: string;
    width?: number;
    depth?: number;
    hasGarage?: boolean;
  }

  const createSuburbanHouse = (cfg: HouseConfig) => {
    const w = cfg.width ?? 11.4;
    const d = cfg.depth ?? 9.2;
    const h = 5.4;

    const house = new THREE.Group();
    house.position.set(cfg.x, 0, cfg.z);
    house.rotation.y = cfg.rotY;

    const sidingMat = new THREE.MeshStandardMaterial({
      map: lapSidingTexture(cfg.sidingColor),
      roughness: 0.78,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      map: roofShingleTexture(cfg.roofColor),
      roughness: 0.85,
    });
    const shutterMat = new THREE.MeshStandardMaterial({
      color: cfg.accentColor,
      roughness: 0.6,
    });
    const winGlassMat = new THREE.MeshStandardMaterial({
      color: '#ffe8a8',
      emissive: '#ffbe55',
      emissiveIntensity: 0.32,
      roughness: 0.18,
    });

    // Concrete foundation plinth
    const foundation = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.5, d + 0.3), concreteMat);
    foundation.position.y = 0.25;
    foundation.receiveShadow = true;
    house.add(foundation);

    // Main lap-siding walls
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), sidingMat);
    walls.position.y = 0.5 + h / 2;
    walls.castShadow = true;
    walls.receiveShadow = true;
    house.add(walls);

    // Crisp white corner trim boards
    for (const cx of [-w / 2, w / 2]) {
      for (const cz of [-d / 2, d / 2]) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.28, h, 0.28), whiteTrimMat);
        trim.position.set(cx, 0.5 + h / 2, cz);
        house.add(trim);
      }
    }

    // Pitched Gabled Roof with Overhangs (ExtrudeGeometry prism along X)
    const roofOverhangX = 0.85;
    const roofOverhangZ = 0.9;
    const roofHalfD = d / 2 + roofOverhangZ;
    const roofPeakH = 3.6;

    const gableShape = new THREE.Shape();
    gableShape.moveTo(-roofHalfD, 0);
    gableShape.lineTo(roofHalfD, 0);
    gableShape.lineTo(0, roofPeakH);
    gableShape.closePath();

    const roofLen = w + roofOverhangX * 2;
    const roofGeo = new THREE.ExtrudeGeometry(gableShape, {
      depth: roofLen,
      bevelEnabled: false,
    });
    roofGeo.rotateY(Math.PI / 2);
    roofGeo.translate(-roofLen / 2, 0.5 + h - 0.12, 0);

    const roofMesh = new THREE.Mesh(roofGeo, roofMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    house.add(roofMesh);

    // White fascia ridge trim along eaves
    for (const sz of [-roofHalfD, roofHalfD]) {
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(roofLen + 0.08, 0.24, 0.18), whiteTrimMat);
      fascia.position.set(0, 0.5 + h - 0.08, sz);
      house.add(fascia);
    }

    // Brick Chimney rising through roof
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 3.8, 1.35),
      new THREE.MeshStandardMaterial({ map: brickTexture('#a84632'), roughness: 0.88 })
    );
    chimney.position.set(-w * 0.28, 0.5 + h + 1.5, -d * 0.18);
    chimney.castShadow = true;
    const chimCap = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.24, 1.6), concreteMat);
    chimCap.position.set(-w * 0.28, 0.5 + h + 3.45, -d * 0.18);
    house.add(chimney, chimCap);

    // Front Porch (wooden deck, steps, 4 white columns, sloped porch roof, warm porch light)
    const porchW = w * 0.72;
    const porchD = 2.6;
    const porchZ = d / 2 + porchD / 2;
    const porchDeck = new THREE.Mesh(
      new THREE.BoxGeometry(porchW, 0.55, porchD),
      new THREE.MeshStandardMaterial({
        map: cloneRepeatedTexture(woodPlankTexture('#8c5b37'), 2, 1),
        roughness: 0.85,
      })
    );
    porchDeck.position.set(0, 0.275, porchZ);
    porchDeck.receiveShadow = true;
    house.add(porchDeck);

    // Front steps
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.42), concreteMat);
      step.position.set(0, 0.09 + (2 - s) * 0.16, d / 2 + porchD + 0.2 + s * 0.36);
      step.receiveShadow = true;
      house.add(step);
    }

    // Porch columns & railings
    const colXs = [-porchW / 2 + 0.28, -1.45, 1.45, porchW / 2 - 0.28];
    for (const cx of colXs) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 3.2, 8), whiteTrimMat);
      col.position.set(cx, 0.55 + 1.6, d / 2 + porchD - 0.22);
      col.castShadow = true;
      house.add(col);
    }
    // Railings on left & right of porch steps
    for (const side of [-1, 1]) {
      const railW = porchW / 2 - 1.5;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(railW, 0.12, 0.12), whiteTrimMat);
      rail.position.set(side * (1.5 + railW / 2), 1.45, d / 2 + porchD - 0.22);
      house.add(rail);
    }

    // Porch Roof
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(porchW + 0.6, 0.24, porchD + 0.5), roofMat);
    porchRoof.position.set(0, 3.9, porchZ + 0.1);
    porchRoof.rotation.x = 0.18;
    porchRoof.castShadow = true;
    house.add(porchRoof);

    // Warm Porch Light
    const porchLight = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), warmGlowMat);
    porchLight.position.set(1.1, 3.2, d / 2 + 0.25);
    house.add(porchLight);

    // Front Door with frame & doorknob
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.75, 0.18), whiteTrimMat);
    doorFrame.position.set(0, 0.55 + 1.375, d / 2 + 0.04);
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.38, 2.55, 0.22), shutterMat);
    doorPanel.position.set(0, 0.55 + 1.32, d / 2 + 0.07);
    const doorKnob = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 6, 6),
      new THREE.MeshStandardMaterial({ color: '#ffd166', metalness: 0.8, roughness: 0.2 })
    );
    doorKnob.position.set(0.48, 1.75, d / 2 + 0.22);
    house.add(doorFrame, doorPanel, doorKnob);

    // Framed glowing windows with shutters
    const addWindow = (wx: number, wy: number, wz: number, rotY = 0) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = rotY;

      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.85, 0.16), whiteTrimMat);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.58, 0.2), winGlassMat);
      const muntinV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 0.23), whiteTrimMat);
      const muntinH = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.23), whiteTrimMat);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.14, 0.28), whiteTrimMat);
      sill.position.y = -0.94;

      const shutL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.76, 0.12), shutterMat);
      shutL.position.set(-1.12, 0, 0.04);
      const shutR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.76, 0.12), shutterMat);
      shutR.position.set(1.12, 0, 0.04);

      wg.add(frame, glass, muntinV, muntinH, sill, shutL, shutR);
      house.add(wg);
    };

    // Front windows
    addWindow(-w * 0.31, 2.65, d / 2 + 0.05, 0);
    addWindow(w * 0.31, 2.65, d / 2 + 0.05, 0);
    // Side windows
    addWindow(-w / 2 - 0.05, 2.8, 0, -Math.PI / 2);
    addWindow(w / 2 + 0.05, 2.8, 0, Math.PI / 2);

    // Flowerbeds flanking the front porch
    const flowerColors = ['#ff595e', '#ffca3a', '#ff85a1', '#b388eb', '#ffffff'];
    for (const side of [-1, 1]) {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.22, 1.15), mulchMat);
      bed.position.set(side * (w * 0.31), 0.11, d / 2 + 3.2);
      house.add(bed);
      for (let f = 0; f < 5; f++) {
        const bush = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 6, 5),
          foliagePalette[f % foliagePalette.length]
        );
        bush.position.set(side * (w * 0.31) + (f - 2) * 0.58, 0.36, d / 2 + 3.2);
        const bloom = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 5, 5),
          new THREE.MeshStandardMaterial({
            color: flowerColors[(f + Math.abs(Math.round(cfg.x))) % flowerColors.length],
            roughness: 0.6,
          })
        );
        bloom.position.set(bush.position.x, 0.64, bush.position.z);
        house.add(bush, bloom);
      }
    }

    // Front concrete walkway
    const walkway = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 4.6), concreteMat);
    walkway.position.set(0, 0.04, d / 2 + 5.3);
    walkway.receiveShadow = true;
    house.add(walkway);

    // Paved Driveway + Parked Detailed Car on the right side
    const driveX = w / 2 + 2.6;
    const driveway = new THREE.Mesh(
      new THREE.BoxGeometry(4.0, 0.08, 12.6),
      new THREE.MeshStandardMaterial({ color: '#47505e', roughness: 0.88 })
    );
    driveway.position.set(driveX, 0.04, 2.2);
    driveway.receiveShadow = true;
    house.add(driveway);

    // Parked Car in driveway
    const car = createDetailedCar(cfg.carColor);
    car.position.set(driveX, 0.08, 3.2);
    house.add(car);

    // White Picket Fence along front yard
    const fenceZ = d / 2 + 6.9;
    const addFenceRun = (xStart: number, xEnd: number) => {
      const runLen = Math.abs(xEnd - xStart);
      const midX = (xStart + xEnd) / 2;
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(runLen, 0.09, 0.08), woodFenceMat);
      topRail.position.set(midX, 0.85, fenceZ);
      const botRail = new THREE.Mesh(new THREE.BoxGeometry(runLen, 0.09, 0.08), woodFenceMat);
      botRail.position.set(midX, 0.35, fenceZ);
      house.add(topRail, botRail);

      const pickets = Math.max(2, Math.floor(runLen / 0.42));
      for (let i = 0; i <= pickets; i++) {
        const px = xStart + (i / pickets) * (xEnd - xStart);
        const picket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.06), woodFenceMat);
        picket.position.set(px, 0.525, fenceZ);
        house.add(picket);
      }
    };
    addFenceRun(-w / 2 - 1.2, -1.35);
    addFenceRun(1.35, w / 2 + 0.4);

    // Mailbox by the curb
    const mbGroup = new THREE.Group();
    mbGroup.position.set(-1.9, 0, fenceZ + 0.85);
    const mbPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.14), barkMat);
    mbPost.position.y = 0.625;
    const mbBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.32, 0.62),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.5, roughness: 0.4 })
    );
    mbBox.position.y = 1.32;
    const mbFlag = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.22, 0.08),
      new THREE.MeshStandardMaterial({ color: '#ef233c' })
    );
    mbFlag.position.set(0.19, 1.44, 0.1);
    mbGroup.add(mbPost, mbBox, mbFlag);
    house.add(mbGroup);

    group.add(house);

    // World-space collider & grass exclusion (accounting for rotation)
    const rotated = Math.abs(Math.sin(cfg.rotY)) > 0.5;
    const colW = rotated ? d : w;
    const colD = rotated ? w : d;
    addBoxCollider(colliders, cfg.x, (h + 0.5) / 2, cfg.z, colW, h + 0.5, colD);

    // Exclude house footprint + driveway from grass
    const exW = rotated ? d + 3.2 : w + 6.5;
    const exD = rotated ? w + 6.5 : d + 3.2;
    excludeRect(cfg.x - exW / 2, cfg.x + exW / 2, cfg.z - exD / 2, cfg.z + exD / 2);
  };

  // =========================================================================
  // 6. BUILD THE 3 LIVELY SUBURBAN NEIGHBORHOODS
  // =========================================================================

  // --- A) MAPLE LANE NEIGHBORHOOD (West of starter road, x: -130..-45, z: -45..+45) ---
  addNeighborhoodRoad(-70, -24, 10, 124, false); // Maple Lane E-W connecting to Main Blvd
  addNeighborhoodRoad(-62, -4, 10, 96, true); // Maple Court N-S connecting to Boomtown Blvd 1
  addNeighborhoodRoad(-96, 40, 10, 74, false); // Maple South Loop

  addCrosswalk(-11, -24, 10, false);
  addCrosswalk(-62, -48, 10, true);
  addCrosswalk(-62, -17, 10, true);
  addStopSign(-16, -16, Math.PI / 2);
  addStopSign(-54, -32, 0);
  addTrafficLight(-11, -18, 0, 0);

  const mapleHouses: HouseConfig[] = [
    {
      x: -40,
      z: -40,
      rotY: 0,
      sidingColor: '#f5efe0',
      roofColor: '#5c4033',
      accentColor: '#2d6a4f',
      carColor: '#3a86ff',
    },
    {
      x: -84,
      z: -40,
      rotY: 0,
      sidingColor: '#9ec1d9',
      roofColor: '#3a3f4b',
      accentColor: '#1d3557',
      carColor: '#e63946',
    },
    {
      x: -112,
      z: -40,
      rotY: 0,
      sidingColor: '#a3b899',
      roofColor: '#2f4538',
      accentColor: '#6e3b32',
      carColor: '#f4a261',
    },
    {
      x: -44,
      z: 4,
      rotY: -Math.PI / 2,
      sidingColor: '#d9846c',
      roofColor: '#3a3f4b',
      accentColor: '#264653',
      carColor: '#2ec4b6',
    },
    {
      x: -44,
      z: 28,
      rotY: -Math.PI / 2,
      sidingColor: '#f2d68a',
      roofColor: '#5c4033',
      accentColor: '#9b2226',
      carColor: '#6c757d',
    },
    {
      x: -86,
      z: 56,
      rotY: Math.PI,
      sidingColor: '#748cab',
      roofColor: '#3a3f4b',
      accentColor: '#e9c46a',
      carColor: '#f8fafc',
    },
    {
      x: -114,
      z: 56,
      rotY: Math.PI,
      sidingColor: '#f5efe0',
      roofColor: '#6e3b32',
      accentColor: '#2a9d8f',
      carColor: '#ffbe0b',
    },
  ];
  mapleHouses.forEach(createSuburbanHouse);

  // --- B) SUNNYBROOK ESTATES (East of starter road, x: +45..+145, z: -30..+65) ---
  addNeighborhoodRoad(77, 16, 10, 142, false); // Sunnybrook Drive E-W connecting to Main Blvd
  addNeighborhoodRoad(96, 8, 10, 120, true); // Sunnybrook Lane N-S connecting to East Highway
  addNeighborhoodRoad(146, -16, 10, 74, true); // East Parkside Connector

  addCrosswalk(11, 16, 10, false);
  addCrosswalk(96, -48, 10, true);
  addCrosswalk(96, 24, 10, true);
  addStopSign(16, 24, -Math.PI / 2);
  addStopSign(88, 24, Math.PI);
  addTrafficLight(90, 9, 0, 1);

  const sunnybrookHouses: HouseConfig[] = [
    {
      x: 54,
      z: -2,
      rotY: 0,
      sidingColor: '#f2d68a',
      roofColor: '#5c4033',
      accentColor: '#264653',
      carColor: '#e63946',
    },
    {
      x: 76,
      z: -2,
      rotY: 0,
      sidingColor: '#748cab',
      roofColor: '#3a3f4b',
      accentColor: '#f4a261',
      carColor: '#f8fafc',
    },
    {
      x: 116,
      z: -2,
      rotY: 0,
      sidingColor: '#f5efe0',
      roofColor: '#6e3b32',
      accentColor: '#2d6a4f',
      carColor: '#3a86ff',
    },
    {
      x: 132,
      z: -2,
      rotY: 0,
      sidingColor: '#a3b899',
      roofColor: '#2f4538',
      accentColor: '#1d3557',
      carColor: '#ffd166',
    },
    {
      x: 54,
      z: 34,
      rotY: Math.PI,
      sidingColor: '#d9846c',
      roofColor: '#3a3f4b',
      accentColor: '#2a9d8f',
      carColor: '#457b9d',
    },
    {
      x: 76,
      z: 34,
      rotY: Math.PI,
      sidingColor: '#9ec1d9',
      roofColor: '#5c4033',
      accentColor: '#9b2226',
      carColor: '#06d6a0',
    },
    {
      x: 116,
      z: 34,
      rotY: Math.PI,
      sidingColor: '#f5efe0',
      roofColor: '#3a3f4b',
      accentColor: '#e76f51',
      carColor: '#8338ec',
    },
    {
      x: 136,
      z: 34,
      rotY: Math.PI,
      sidingColor: '#f2d68a',
      roofColor: '#2f4538',
      accentColor: '#1d3557',
      carColor: '#fb5607',
    },
    {
      x: 76,
      z: 56,
      rotY: Math.PI / 2,
      sidingColor: '#a3b899',
      roofColor: '#5c4033',
      accentColor: '#6e3b32',
      carColor: '#3a86ff',
    },
    {
      x: 116,
      z: 56,
      rotY: -Math.PI / 2,
      sidingColor: '#9ec1d9',
      roofColor: '#3a3f4b',
      accentColor: '#2d6a4f',
      carColor: '#e63946',
    },
  ];
  sunnybrookHouses.forEach(createSuburbanHouse);

  // --- C) OAKWOOD HEIGHTS (North-West / outer city ring, x: -195..-115, z: -155..-65) ---
  addNeighborhoodRoad(-155, -110, 10, 108, true); // Oakwood Ridge N-S
  addNeighborhoodRoad(-155, -88, 10, 84, false); // Oakwood Crest E-W

  addCrosswalk(-155, -118, 10, true);
  addCrosswalk(-148, -88, 10, false);
  addStopSign(-147, -96, 0);
  addStopSign(-163, -80, Math.PI);
  addTrafficLight(-162, -118, Math.PI, 0);

  const oakwoodHouses: HouseConfig[] = [
    {
      x: -176,
      z: -104,
      rotY: 0,
      sidingColor: '#a3b899',
      roofColor: '#5c4033',
      accentColor: '#1d3557',
      carColor: '#f4a261',
    },
    {
      x: -134,
      z: -104,
      rotY: 0,
      sidingColor: '#f5efe0',
      roofColor: '#3a3f4b',
      accentColor: '#9b2226',
      carColor: '#2ec4b6',
    },
    {
      x: -176,
      z: -72,
      rotY: Math.PI,
      sidingColor: '#748cab',
      roofColor: '#3a3f4b',
      accentColor: '#e9c46a',
      carColor: '#e63946',
    },
    {
      x: -134,
      z: -72,
      rotY: Math.PI,
      sidingColor: '#d9846c',
      roofColor: '#5c4033',
      accentColor: '#2d6a4f',
      carColor: '#f8fafc',
    },
    {
      x: -176,
      z: -144,
      rotY: 0,
      sidingColor: '#9ec1d9',
      roofColor: '#2f4538',
      accentColor: '#6e3b32',
      carColor: '#3a86ff',
    },
    {
      x: -134,
      z: -144,
      rotY: 0,
      sidingColor: '#f2d68a',
      roofColor: '#6e3b32',
      accentColor: '#264653',
      carColor: '#ffbe0b',
    },
  ];
  oakwoodHouses.forEach(createSuburbanHouse);

  // Streetlamps & Fire Hydrants across all 3 neighborhoods
  const lampCoords: [number, number][] = [
    [-28, -16],
    [-54, -16],
    [-86, -16],
    [-118, -16],
    [-54, 12],
    [-54, 34],
    [-92, 48],
    [32, 8],
    [64, 8],
    [104, 8],
    [136, 8],
    [88, -24],
    [88, 44],
    [-147, -68],
    [-147, -104],
    [-147, -142],
    [-182, -80],
    [-124, -80],
  ];
  lampCoords.forEach(([lx, lz]) => addStreetLamp(lx, lz));

  const hydrantCoords: [number, number][] = [
    [-22, -31],
    [-70, -16],
    [-54, 24],
    [42, 23],
    [88, 8],
    [126, 23],
    [-147, -80],
    [-163, -134],
  ];
  hydrantCoords.forEach(([hx, hz]) => addFireHydrant(hx, hz));

  // =========================================================================
  // 7. SUNNYBROOK COMMUNITY PARK (x: 75..155, z: -115..-64)
  // =========================================================================
  const parkGroup = new THREE.Group();
  parkGroup.name = 'sunnybrook_community_park';

  // Park gravel/stone perimeter & cross walking paths
  const pathMat = new THREE.MeshStandardMaterial({ color: '#dfd3bc', roughness: 0.92 });
  const parkPathH = new THREE.Mesh(new THREE.BoxGeometry(74, 0.08, 3.4), pathMat);
  parkPathH.position.set(115, 0.04, -67);
  parkPathH.receiveShadow = true;
  const parkPathV = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 46), pathMat);
  parkPathV.position.set(82, 0.04, -89);
  parkPathV.receiveShadow = true;
  parkGroup.add(parkPathH, parkPathV);

  // Shimmering Blue Pond (center at 115, -92)
  const pondRim = new THREE.Mesh(
    new THREE.CylinderGeometry(14.5, 15.6, 0.28, 28),
    new THREE.MeshStandardMaterial({ color: '#c4b69c', roughness: 0.92 })
  );
  pondRim.position.set(115, 0.05, -92);
  pondRim.scale.set(1.25, 1, 0.85);
  pondRim.receiveShadow = true;

  const pondWaterMat = new THREE.MeshStandardMaterial({
    color: '#18b8e8',
    emissive: '#0a7ca6',
    emissiveIntensity: 0.22,
    roughness: 0.14,
    metalness: 0.25,
  });
  pondWaterMesh = new THREE.Mesh(new THREE.CylinderGeometry(13.6, 13.6, 0.2, 28), pondWaterMat);
  pondWaterMesh.position.set(115, 0.14, -92);
  pondWaterMesh.scale.set(1.25, 1, 0.85);
  parkGroup.add(pondRim, pondWaterMesh);
  excludeRect(96, 134, -106, -78);

  // Lily pads & pink lotus blossoms on the pond
  const lilyMat = new THREE.MeshStandardMaterial({ color: '#38a149', roughness: 0.7 });
  const lotusMat = new THREE.MeshStandardMaterial({ color: '#ff85a1', roughness: 0.5 });
  const lilySpots: [number, number, number][] = [
    [104, -95, 0.85],
    [107, -97, 0.65],
    [124, -88, 0.9],
    [126, -91, 0.7],
    [121, -98, 0.8],
    [109, -86, 0.72],
  ];
  for (const [lx, lz, lr] of lilySpots) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(lr, lr, 0.05, 10, 1, false, 0, Math.PI * 1.85), lilyMat);
    pad.position.set(lx, 0.26, lz);
    pad.rotation.y = lx * 0.7;
    parkGroup.add(pad);
    if (lr > 0.75) {
      const lotus = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.28, 6), lotusMat);
      lotus.position.set(lx, 0.36, lz);
      parkGroup.add(lotus);
    }
  }

  // Cute bobbing ducks on the pond
  const duckMat = new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.55 });
  const beakMat = new THREE.MeshStandardMaterial({ color: '#fb8500', roughness: 0.5 });
  for (const [dx, dz, ph] of [
    [110, -90, 0],
    [122, -94, 2.1],
  ]) {
    const duck = new THREE.Group();
    duck.position.set(dx, 0.36, dz);
    const dBody = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), duckMat);
    dBody.scale.set(1.25, 0.8, 0.9);
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), duckMat);
    dHead.position.set(0.32, 0.34, 0);
    const dBeak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6), beakMat);
    dBeak.rotation.z = -Math.PI / 2;
    dBeak.position.set(0.56, 0.32, 0);
    duck.add(dBody, dHead, dBeak);
    parkGroup.add(duck);
    bobbingDucks.push({ mesh: duck, baseY: 0.36, phase: ph });
  }

  // Arched Wooden Footbridge spanning the pond (at x = 115, z = -92, running N-S)
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(115, 0, -92);
  const bridgeWoodMat = new THREE.MeshStandardMaterial({
    map: woodPlankTexture('#9e6438'),
    roughness: 0.85,
  });
  const plankCount = 17;
  const bridgeLen = 22;
  for (let i = 0; i < plankCount; i++) {
    const t = i / (plankCount - 1);
    const zPos = (t - 0.5) * bridgeLen;
    const archY = 0.35 + Math.sin(t * Math.PI) * 1.9;
    const slope = Math.cos(t * Math.PI) * 0.26;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 1.25), bridgeWoodMat);
    plank.position.set(0, archY, zPos);
    plank.rotation.x = -slope;
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridgeGroup.add(plank);

    if (i % 3 === 0) {
      for (const side of [-1.45, 1.45]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), bridgeWoodMat);
        post.position.set(side, archY + 0.58, zPos);
        bridgeGroup.add(post);
      }
    }
  }
  parkGroup.add(bridgeGroup);

  // Wooden Gazebo (at x = 90, z = -76)
  const gazebo = new THREE.Group();
  gazebo.position.set(90, 0, -76);
  const gazFloor = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.5, 0.5, 8), bridgeWoodMat);
  gazFloor.position.y = 0.25;
  gazFloor.receiveShadow = true;
  const gazRoof = new THREE.Mesh(
    new THREE.ConeGeometry(6.1, 3.2, 8),
    new THREE.MeshStandardMaterial({ map: roofShingleTexture('#2f4538'), roughness: 0.82 })
  );
  gazRoof.position.y = 5.4;
  gazRoof.castShadow = true;
  const gazLantern = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), warmGlowMat);
  gazLantern.position.y = 3.9;
  gazebo.add(gazFloor, gazRoof, gazLantern);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 8), whiteTrimMat);
    col.position.set(Math.cos(ang) * 4.5, 2.3, Math.sin(ang) * 4.5);
    col.castShadow = true;
    gazebo.add(col);
  }
  parkGroup.add(gazebo);
  excludeRect(84, 96, -82, -70);

  // Playground: Slide & Swing Set (at x = 140, z = -78)
  const playPit = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.14, 14),
    new THREE.MeshStandardMaterial({ color: '#d4a373', roughness: 0.95 })
  );
  playPit.position.set(140, 0.07, -78);
  playPit.receiveShadow = true;
  parkGroup.add(playPit);
  excludeRect(131, 149, -86, -70);

  // Slide
  const slideGroup = new THREE.Group();
  slideGroup.position.set(136, 0, -76);
  const slidePlat = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.25, 2.2),
    new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.5 })
  );
  slidePlat.position.y = 2.8;
  for (const sx of [-0.95, 0.95]) {
    for (const sz of [-0.95, 0.95]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.8, 6), darkMetalMat);
      leg.position.set(sx, 1.4, sz);
      slideGroup.add(leg);
    }
  }
  const chute = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.16, 4.4),
    new THREE.MeshStandardMaterial({ color: '#ffbe0b', roughness: 0.35 })
  );
  chute.position.set(0, 1.5, 2.6);
  chute.rotation.x = 0.62;
  slideGroup.add(slidePlat, chute);
  parkGroup.add(slideGroup);

  // Swing Set with gently swaying swings
  const swingSet = new THREE.Group();
  swingSet.position.set(143, 0, -80);
  const frameMat = new THREE.MeshStandardMaterial({ color: '#3a86ff', roughness: 0.45 });
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 5.4, 8), frameMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.y = 3.5;
  swingSet.add(topBar);
  for (const sx of [-2.5, 2.5]) {
    for (const tilt of [-0.32, 0.32]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 3.8, 6), frameMat);
      leg.position.set(sx, 1.8, tilt * 2.2);
      leg.rotation.x = tilt;
      swingSet.add(leg);
    }
  }
  for (const sx of [-1.0, 1.0]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 3.5, 0);
    for (const rx of [-0.32, 0.32]) {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 5), hubcapMat);
      chain.position.set(rx, -1.2, 0);
      pivot.add(chain);
    }
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.1, 0.4),
      new THREE.MeshStandardMaterial({ color: '#ef233c', roughness: 0.6 })
    );
    seat.position.set(0, -2.4, 0);
    pivot.add(seat);
    swingSet.add(pivot);
    swingObjects.push(pivot);
  }
  parkGroup.add(swingSet);

  // Picnic Tables & Park Benches
  const addPicnicTable = (x: number, z: number, rotY = 0) => {
    const pt = new THREE.Group();
    pt.position.set(x, 0, z);
    pt.rotation.y = rotY;
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 1.3), bridgeWoodMat);
    top.position.y = 0.95;
    top.castShadow = true;
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.45), bridgeWoodMat);
    b1.position.set(0, 0.52, 1.05);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.45), bridgeWoodMat);
    b2.position.set(0, 0.52, -1.05);
    for (const lx of [-1.0, 1.0]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, 2.2), bridgeWoodMat);
      leg.position.set(lx, 0.475, 0);
      pt.add(leg);
    }
    pt.add(top, b1, b2);
    parkGroup.add(pt);
  };
  addPicnicTable(94, -104, 0.2);
  addPicnicTable(104, -109, -0.15);
  addPicnicTable(134, -106, 0.3);
  addPicnicTable(144, -98, -0.2);

  // Park Benches & Blooming Flowerbeds
  const addParkBench = (x: number, z: number, rotY: number) => {
    const b = new THREE.Group();
    b.position.set(x, 0, z);
    b.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.75), bridgeWoodMat);
    seat.position.y = 0.58;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 0.14), bridgeWoodMat);
    back.position.set(0, 0.98, -0.32);
    for (const lx of [-1.05, 1.05]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.58, 0.7), darkMetalMat);
      leg.position.set(lx, 0.29, 0);
      b.add(leg);
    }
    b.add(seat, back);
    parkGroup.add(b);
  };
  addParkBench(104, -70, Math.PI);
  addParkBench(124, -70, Math.PI);
  addParkBench(85, -92, Math.PI / 2);

  const flowerBedSpots: [number, number][] = [
    [82, -67],
    [115, -67],
    [148, -67],
    [100, -84],
    [130, -84],
  ];
  const bloomColors = ['#ff595e', '#ffca3a', '#ff85a1', '#b388eb', '#06d6a0'];
  for (const [fx, fz] of flowerBedSpots) {
    const planter = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.85, 0.35, 12), concreteMat);
    planter.position.set(fx, 0.175, fz);
    parkGroup.add(planter);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = 0.55 + (i % 2) * 0.65;
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 6, 5),
        new THREE.MeshStandardMaterial({
          color: bloomColors[i % bloomColors.length],
          roughness: 0.6,
        })
      );
      fl.position.set(fx + Math.cos(a) * r, 0.5, fz + Math.sin(a) * r);
      parkGroup.add(fl);
    }
  }

  group.add(parkGroup);

  // =========================================================================
  // 8. NEIGHBORHOOD SKATE & JUMP PARK (x: -125..-80, z: -5..+35)
  // =========================================================================
  const skateGroup = new THREE.Group();
  skateGroup.name = 'neighborhood_skate_park';

  const skateSlab = new THREE.Mesh(
    new THREE.BoxGeometry(44, 0.22, 38),
    new THREE.MeshStandardMaterial({ color: '#c8d1dc', roughness: 0.78 })
  );
  skateSlab.position.set(-102, 0.11, 14);
  skateSlab.receiveShadow = true;
  skateGroup.add(skateSlab);
  excludeRect(-126, -78, -6, 34);

  // Curved Half-Pipe Ramp (built with smooth ExtrudeGeometry quarter-pipe walls!)
  const qpShape = new THREE.Shape();
  qpShape.moveTo(0, 0);
  qpShape.lineTo(6.0, 0);
  qpShape.lineTo(6.0, 3.6);
  qpShape.lineTo(4.2, 3.6);
  qpShape.quadraticCurveTo(3.6, 0.25, 0, 0.2);
  qpShape.closePath();

  const qpGeo = new THREE.ExtrudeGeometry(qpShape, { depth: 12, bevelEnabled: false });
  qpGeo.translate(0, 0, -6);
  const rampMat = new THREE.MeshStandardMaterial({ color: '#5c6b7a', roughness: 0.65 });
  const copingMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    metalness: 0.85,
    roughness: 0.2,
  });

  // East & West facing halves of the Half-Pipe
  const hpRight = new THREE.Mesh(qpGeo, rampMat);
  hpRight.position.set(-106, 0.22, 6);
  hpRight.castShadow = true;
  hpRight.receiveShadow = true;

  const hpLeft = new THREE.Mesh(qpGeo, rampMat);
  hpLeft.rotation.y = Math.PI;
  hpLeft.position.set(-116, 0.22, 6);
  hpLeft.castShadow = true;
  hpLeft.receiveShadow = true;

  const hpFlat = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.2, 12), rampMat);
  hpFlat.position.set(-111, 0.32, 6);
  hpFlat.receiveShadow = true;

  // Metal coping rails at top of half-pipe
  for (const cx of [-101.8, -120.2]) {
    const coping = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 12.1, 8), copingMat);
    coping.rotation.x = Math.PI / 2;
    coping.position.set(cx, 3.85, 6);
    skateGroup.add(coping);
  }
  skateGroup.add(hpRight, hpLeft, hpFlat);

  // Colliders for the half-pipe decks
  addBoxCollider(colliders, -100.9, 1.9, 6, 1.8, 3.6, 12);
  addBoxCollider(colliders, -121.1, 1.9, 6, 1.8, 3.6, 12);

  // Central Funbox & Grind Rails
  const funbox = new THREE.Mesh(
    new THREE.BoxGeometry(7.5, 1.3, 6.0),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.7 })
  );
  funbox.position.set(-92, 0.87, 14);
  funbox.castShadow = true;
  funbox.receiveShadow = true;
  skateGroup.add(funbox);
  addBoxCollider(colliders, -92, 0.87, 14, 7.5, 1.3, 6.0);

  // Grind rails
  const railMat = new THREE.MeshStandardMaterial({
    color: '#ffbe0b',
    metalness: 0.7,
    roughness: 0.25,
  });
  for (const [rx, rz, rLen] of [
    [-92, 24, 9.5],
    [-110, 23, 8.5],
  ]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, rLen, 8), railMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(rx, 1.15, rz);
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.0, 6), darkMetalMat);
    p1.position.set(rx - rLen * 0.4, 0.65, rz);
    const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.0, 6), darkMetalMat);
    p2.position.set(rx + rLen * 0.4, 0.65, rz);
    skateGroup.add(bar, p1, p2);
  }

  // Colorful Skate Park Banner Poles & Fluttering Pennant Flags
  const bannerColors = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#9b5de5'];
  const poleCorners: [number, number][] = [
    [-123, -4],
    [-81, -4],
    [-81, 32],
    [-123, 32],
  ];
  for (const [px, pz] of poleCorners) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 6.8, 8), darkMetalMat);
    pole.position.set(px, 3.4, pz);
    skateGroup.add(pole);
  }
  // String of colorful pennant flags across the north & south ends of skate park
  for (const bz of [-4, 32]) {
    for (let i = 0; i < 12; i++) {
      const fx = -121 + i * 3.5;
      const flag = new THREE.Mesh(
        new THREE.ConeGeometry(0.65, 1.35, 3),
        new THREE.MeshStandardMaterial({
          color: bannerColors[i % bannerColors.length],
          roughness: 0.55,
          side: THREE.DoubleSide,
        })
      );
      flag.rotation.x = Math.PI;
      flag.position.set(fx, 6.2 - Math.sin((i / 11) * Math.PI) * 0.7, bz);
      skateGroup.add(flag);
      flutteringBanners.push({ mesh: flag, phase: i * 0.55 + bz });
    }
  }

  group.add(skateGroup);

  // =========================================================================
  // 9. REALISTIC MULTI-TIER LEAFY TREES ACROSS NEIGHBORHOODS & PARK
  // =========================================================================
  const treePlacements: [number, number, number, boolean][] = [
    // Maple Lane yards & roadsides
    [-28, -38, 1.05, false],
    [-68, -42, 1.15, true],
    [-98, -42, 1.0, false],
    [-126, -38, 1.2, false],
    [-32, -8, 1.0, true],
    [-32, 20, 1.1, false],
    [-34, 42, 1.15, false],
    [-70, 52, 1.05, true],
    [-100, 58, 1.15, false],
    [-128, 48, 1.1, false],
    [-74, 14, 1.05, false],
    // Sunnybrook Estates yards & roadsides
    [40, -6, 1.05, false],
    [66, -12, 1.15, true],
    [106, -10, 1.1, false],
    [142, -16, 1.15, false],
    [40, 34, 1.05, false],
    [66, 44, 1.15, false],
    [106, 44, 1.05, true],
    [146, 44, 1.2, false],
    [62, 62, 1.1, false],
    [132, 62, 1.15, true],
    // Oakwood Heights
    [-192, -104, 1.2, false],
    [-162, -110, 1.05, true],
    [-118, -104, 1.1, false],
    [-192, -70, 1.15, false],
    [-118, -70, 1.05, true],
    [-192, -148, 1.2, false],
    [-156, -156, 1.15, false],
    [-118, -148, 1.1, true],
    // Sunnybrook Community Park lush perimeter & shade trees
    [76, -74, 1.2, false],
    [76, -96, 1.25, true],
    [78, -114, 1.15, false],
    [98, -116, 1.2, false],
    [118, -116, 1.25, true],
    [138, -116, 1.2, false],
    [154, -108, 1.2, false],
    [154, -88, 1.15, true],
    [154, -68, 1.1, false],
    [126, -72, 1.0, false],
    // Starter lawn framing trees
    [-22, 14, 1.1, false],
    [22, 14, 1.1, true],
    [-24, -14, 1.0, false],
    [24, -14, 1.05, false],
  ];
  treePlacements.forEach(([tx, tz, sc, aut], idx) => addLeafyTree(tx, tz, sc, aut, idx + 1));

  // =========================================================================
  // 10. REAL 3D GRASS EFFECT (~2,800 INSTANCED MULTI-BLADE TUFTS WITH WIND SWAY)
  // =========================================================================
  const grassCount = 2800;
  const grassGeo = createGrassTuftGeometry();
  const grassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0,
    side: THREE.DoubleSide,
  });

  // GPU wind sway via onBeforeCompile (zero CPU overhead per frame!)
  grassTimeUniform = { value: 0 };
  const timeRef = grassTimeUniform;
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = timeRef;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float worldX = instanceMatrix[3][0];
        float worldZ = instanceMatrix[3][2];
      #else
        float worldX = 0.0;
        float worldZ = 0.0;
      #endif
      float sway = sin(uTime * 2.1 + worldX * 0.14 + worldZ * 0.11) * 0.14
                 + cos(uTime * 1.3 + worldZ * 0.19) * 0.05;
      float bendFactor = clamp(position.y, 0.0, 1.0);
      transformed.x += sway * bendFactor * bendFactor;
      transformed.z += sway * 0.45 * bendFactor * bendFactor;`
    );
  };

  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  grassInst.receiveShadow = true;

  const isExcluded = (x: number, z: number): boolean => {
    for (let i = 0; i < grassExclusions.length; i++) {
      const r = grassExclusions[i];
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return true;
    }
    return false;
  };

  // Weighted zones so grass is lush in starter lawn, all 3 neighborhoods, & Sunnybrook Park
  const grassZones: [number, number, number, number][] = [
    [-42, 42, -38, 42], // Starter lawn
    [-134, -36, -50, 66], // Maple Lane yards
    [38, 156, -42, 70], // Sunnybrook Estates yards
    [74, 158, -120, -62], // Sunnybrook Park meadows
    [-202, -110, -162, -62], // Oakwood Heights yards
  ];

  const randGrass = seededRand(4242);
  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();
  let placedGrass = 0;
  let grassAttempts = 0;

  while (placedGrass < grassCount && grassAttempts < 18000) {
    grassAttempts++;
    const zone = grassZones[placedGrass % grassZones.length];
    const gx = zone[0] + randGrass() * (zone[1] - zone[0]);
    const gz = zone[2] + randGrass() * (zone[3] - zone[2]);
    if (isExcluded(gx, gz)) continue;

    const scaleXZ = 0.85 + randGrass() * 0.8;
    const scaleY = 0.75 + randGrass() * 0.9;
    dummy.position.set(gx, 0.01, gz);
    dummy.rotation.set(0, randGrass() * Math.PI * 2, 0);
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placedGrass, dummy.matrix);

    // Subtle natural lawn shade variation
    const shade = 0.86 + randGrass() * 0.28;
    tintColor.setRGB(shade * (0.94 + randGrass() * 0.12), shade, shade * 0.88);
    grassInst.setColorAt(placedGrass, tintColor);
    placedGrass++;
  }
  grassInst.count = placedGrass;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  group.add(grassInst);

  // =========================================================================
  // 11. LIVELY WANDERING NEIGHBORHOOD RESIDENTS (20 NPCs)
  // =========================================================================
  const skinTones = ['#f5cba7', '#e0ac69', '#c68642', '#8d5524', '#fad7b8'];
  const hairColors = ['#2c1e16', '#5a3825', '#d4a359', '#1b1d24', '#8c3b2b', '#94a3b8'];
  const jacketColors = [
    '#e63946',
    '#3a86ff',
    '#2a9d8f',
    '#f4a261',
    '#8338ec',
    '#457b9d',
    '#fb5607',
    '#06d6a0',
    '#e76f51',
    '#577590',
  ];
  const pantsColors = ['#1e293b', '#334155', '#3d5a80', '#4a4e69', '#5c4b3d'];

  const createResident = (
    path: Waypoint[],
    speed: number,
    seedIdx: number
  ): WalkingResident => {
    const root = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({
      color: skinTones[seedIdx % skinTones.length],
      roughness: 0.72,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: hairColors[(seedIdx * 3) % hairColors.length],
      roughness: 0.8,
    });
    const shirtMat = new THREE.MeshStandardMaterial({
      color: jacketColors[seedIdx % jacketColors.length],
      roughness: 0.68,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: pantsColors[(seedIdx * 2) % pantsColors.length],
      roughness: 0.82,
    });
    const shoeMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.7 });

    // Torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.23, 0.72, 10), shirtMat);
    torso.position.y = 1.12;
    torso.castShadow = true;
    root.add(torso);

    // Head & Hair
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skinMat);
    head.position.y = 1.72;
    head.castShadow = true;
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.255, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hair.position.y = 1.75;
    root.add(head, hair);

    // Arms pivoted at shoulders
    const makeArm = (side: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.34, 1.42, 0);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.58, 8), shirtMat);
      arm.position.y = -0.26;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), skinMat);
      hand.position.y = -0.56;
      pivot.add(arm, hand);
      root.add(pivot);
      return pivot;
    };
    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);

    // Legs pivoted at hips
    const makeLeg = (side: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.13, 0.78, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.68, 8), pantsMat);
      leg.position.y = -0.34;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.28), shoeMat);
      shoe.position.set(0, -0.7, 0.05);
      pivot.add(leg, shoe);
      root.add(pivot);
      return pivot;
    };
    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);

    const startIdx = seedIdx % path.length;
    root.position.set(path[startIdx].x, 0, path[startIdx].z);
    group.add(root);

    return {
      root,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      path,
      segmentIndex: startIdx,
      segmentT: (seedIdx * 0.27) % 1,
      speed,
      phase: seedIdx * 1.3,
    };
  };

  const residentRoutes: { path: Waypoint[]; count: number; speed: number }[] = [
    // Maple Lane sidewalk loop
    {
      path: [
        { x: -16, z: -17 },
        { x: -55, z: -17 },
        { x: -55, z: 33 },
        { x: -124, z: 33 },
        { x: -124, z: 47 },
        { x: -69, z: 47 },
        { x: -69, z: -17 },
        { x: -124, z: -17 },
        { x: -124, z: -31 },
        { x: -16, z: -31 },
      ],
      count: 4,
      speed: 2.35,
    },
    // Sunnybrook Estates sidewalk loop
    {
      path: [
        { x: 18, z: 9 },
        { x: 89, z: 9 },
        { x: 89, z: -42 },
        { x: 103, z: -42 },
        { x: 103, z: 9 },
        { x: 139, z: 9 },
        { x: 139, z: 23 },
        { x: 103, z: 23 },
        { x: 103, z: 62 },
        { x: 89, z: 62 },
        { x: 89, z: 23 },
        { x: 18, z: 23 },
      ],
      count: 5,
      speed: 2.5,
    },
    // Oakwood Heights sidewalk loop
    {
      path: [
        { x: -148, z: -64 },
        { x: -148, z: -81 },
        { x: -120, z: -81 },
        { x: -120, z: -95 },
        { x: -148, z: -95 },
        { x: -148, z: -156 },
        { x: -162, z: -156 },
        { x: -162, z: -95 },
        { x: -192, z: -95 },
        { x: -192, z: -81 },
        { x: -162, z: -81 },
        { x: -162, z: -64 },
      ],
      count: 4,
      speed: 2.25,
    },
    // Sunnybrook Community Park scenic stroll
    {
      path: [
        { x: 82, z: -67 },
        { x: 115, z: -67 },
        { x: 146, z: -67 },
        { x: 146, z: -108 },
        { x: 82, z: -108 },
      ],
      count: 4,
      speed: 2.1,
    },
    // Main Street / Boomtown shoppers
    {
      path: [
        { x: -11, z: -32 },
        { x: -11, z: -160 },
        { x: 11, z: -160 },
        { x: 11, z: -32 },
      ],
      count: 3,
      speed: 2.65,
    },
  ];

  let npcCounter = 0;
  for (const route of residentRoutes) {
    for (let i = 0; i < route.count; i++) {
      residents.push(createResident(route.path, route.speed + (i % 3) * 0.2, npcCounter++));
    }
  }

  // =========================================================================
  // 12. PER-FRAME ANIMATION UPDATE
  // =========================================================================
  const update = (dt: number, time: number) => {
    // 1) Update GPU wind uniform for 2,800+ 3D grass tufts
    if (grassTimeUniform) {
      grassTimeUniform.value = time;
    }

    // 2) Gentle pond water shimmer
    if (pondWaterMesh) {
      pondWaterMesh.position.y = 0.14 + Math.sin(time * 1.9) * 0.02;
    }

    // 3) Bobbing ducks
    for (const d of bobbingDucks) {
      d.mesh.position.y = d.baseY + Math.sin(time * 2.4 + d.phase) * 0.045;
      d.mesh.rotation.y = Math.sin(time * 0.6 + d.phase) * 0.6;
    }

    // 4) Gentle playground swings
    for (let i = 0; i < swingObjects.length; i++) {
      swingObjects[i].rotation.x = Math.sin(time * 1.9 + i * 1.6) * 0.28;
    }

    // 5) Skate park banners fluttering in the breeze
    for (const b of flutteringBanners) {
      b.mesh.rotation.z = Math.sin(time * 3.4 + b.phase) * 0.16;
    }

    // 6) Cycle traffic lights smoothly (12s full cycle)
    const cycle = time % 12;
    for (const sig of trafficSignals) {
      const localCycle = (cycle + sig.axisOffset * 6) % 12;
      const isGreen = localCycle < 4.5;
      const isYellow = localCycle >= 4.5 && localCycle < 6.0;
      const isRed = localCycle >= 6.0;
      sig.greenMat.color.set(isGreen ? '#22ff66' : '#0d3b1e');
      sig.yellowMat.color.set(isYellow ? '#ffd500' : '#3d320c');
      sig.redMat.color.set(isRed ? '#ff2a2a' : '#421010');
    }

    // 7) Animate all 20 wandering neighborhood residents
    const clampedDt = Math.min(dt, 0.08);
    for (const r of residents) {
      const p0 = r.path[r.segmentIndex];
      const nextIdx = (r.segmentIndex + 1) % r.path.length;
      const p1 = r.path[nextIdx];

      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      const segLen = Math.hypot(dx, dz) || 1;
      r.segmentT += (r.speed * clampedDt) / segLen;

      if (r.segmentT >= 1) {
        r.segmentT -= 1;
        r.segmentIndex = nextIdx;
      }

      const curP0 = r.path[r.segmentIndex];
      const curP1 = r.path[(r.segmentIndex + 1) % r.path.length];
      const nx = THREE.MathUtils.lerp(curP0.x, curP1.x, r.segmentT);
      const nz = THREE.MathUtils.lerp(curP0.z, curP1.z, r.segmentT);
      r.root.position.set(nx, Math.abs(Math.sin(time * r.speed * 2.6 + r.phase)) * 0.06, nz);

      // Smoothly face walking direction
      const targetYaw = Math.atan2(curP1.x - curP0.x, curP1.z - curP0.z);
      let diff = targetYaw - r.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      r.root.rotation.y += diff * Math.min(1, clampedDt * 8);

      // Natural arm & leg walking swing
      const swing = Math.sin(time * r.speed * 2.6 + r.phase) * 0.55;
      r.leftLeg.rotation.x = swing;
      r.rightLeg.rotation.x = -swing;
      r.leftArm.rotation.x = -swing * 0.75;
      r.rightArm.rotation.x = swing * 0.75;
    }
  };

  return {
    group,
    colliders,
    update,
  };
}
