import * as THREE from 'three';
import {
  CUSTOMER_NAMES,
  getRecipesForStand,
  STAND_TEMPLATE_MAP,
} from '../data/standData';
import type {
  CustomerOrder,
  PlacedStand,
  StandStyle,
  WorldInteractable,
} from '../types/game';
import {
  brickTexture,
  paintCanvasTexture,
  woodPlankTexture,
} from './ProceduralTextures';

export interface PlacementTemplate {
  name: string;
  style: StandStyle;
  emoji: string;
  cost: number;
  customBusinessId?: string;
}

export interface PlacementInfo {
  template: PlacementTemplate;
  x: number;
  z: number;
  rotationY: number;
}

interface SteamPuff {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  phase: number;
}

interface StarParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
}

interface StandVisual {
  standId: string;
  style: StandStyle;
  level: number;
  rating: number;
  name: string;
  group: THREE.Group;
  steamPuffs: SteamPuff[];
  ovenFire?: THREE.Mesh;
  holoScreen?: THREE.Mesh;
  registerBadge?: THREE.Sprite;
  signMesh?: THREE.Mesh;
  fairyLights: THREE.Mesh[];
}

type CustomerPhase = 'walking_in' | 'waiting' | 'celebrating' | 'walking_out';

interface CustomerEntity {
  id: string;
  standId: string;
  slotIndex: number; // 0 or 1
  phase: CustomerPhase;
  phaseTimer: number;
  walkCycle: number;
  speed: number;
  group: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  headGroup: THREE.Group;
  bubbleSprite: THREE.Sprite;
  targetPos: THREE.Vector3;
  exitPos: THREE.Vector3;
  lookAtPos: THREE.Vector3;
  order: CustomerOrder;
  lastBubblePatienceBucket: number;
}

const SHIRT_COLORS = [
  0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899, 0x06b6d4, 0xf97316,
  0x14b8a6, 0x6366f1,
];
const PANTS_COLORS = [0x1e293b, 0x334155, 0x1d4ed8, 0x475569, 0x3f3f46, 0x365314];
const SKIN_TONES = [0xffdbac, 0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524];
const HAIR_COLORS = [0x1f1916, 0x4a3123, 0x8c5a2b, 0xd4a359, 0x992b1b, 0x262626];

const awningTextureCache = new Map<string, THREE.CanvasTexture>();

function createStripedAwningTexture(c1: string, c2: string): THREE.CanvasTexture {
  const key = `${c1}_${c2}`;
  const cached = awningTextureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const stripeCount = 8;
  const stripeW = canvas.width / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? c1 : c2;
    ctx.fillRect(i * stripeW, 0, stripeW, canvas.height);
  }
  // Subtle fabric weave shading
  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  for (let y = 0; y < canvas.height; y += 6) {
    ctx.fillRect(0, y, canvas.width, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  awningTextureCache.set(key, tex);
  return tex;
}

function createChalkboardTexture(
  name: string,
  emoji: string,
  level: number,
  rating: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Dark slate chalkboard background
  ctx.fillStyle = '#182026';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Wooden frame border
  ctx.strokeStyle = '#9a6537';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, canvas.width - 14, canvas.height - 14);

  // Inner chalk dashed accent
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);
  ctx.setLineDash([]);

  // Title text
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fef9c3';
  ctx.font = 'bold 38px "Trebuchet MS", system-ui, sans-serif';
  const displayTitle = `${emoji} ${name.slice(0, 22)}`;
  ctx.fillText(displayTitle, canvas.width / 2, 66);

  // Subtitle with level & star rating
  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 24px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(`Lv.${level}  •  ★ ${rating.toFixed(1)}`, canvas.width / 2, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createOrderBubbleTexture(
  emoji: string,
  itemName: string,
  customerName: string,
  patienceRatio: number,
  celebrating = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 148;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Rounded speech bubble
  const x = 12;
  const y = 10;
  const w = 360;
  const h = 104;
  const r = 24;

  ctx.fillStyle = celebrating ? 'rgba(254, 249, 195, 0.97)' : 'rgba(255, 255, 255, 0.96)';
  ctx.strokeStyle = celebrating ? '#f59e0b' : '#1e293b';
  ctx.lineWidth = 6;

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + w / 2 + 18, y + h);
  ctx.lineTo(x + w / 2, y + h + 24);
  ctx.lineTo(x + w / 2 - 18, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (celebrating) {
    ctx.fillStyle = '#b45309';
    ctx.font = 'bold 34px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText('⭐ Yum! Thanks! ⭐', canvas.width / 2, 62);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px "Trebuchet MS", system-ui, sans-serif';
    const shortItem = itemName.length > 18 ? `${itemName.slice(0, 17)}…` : itemName;
    ctx.fillText(`${emoji} ${shortItem}!`, canvas.width / 2, 46);

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 18px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText(`${customerName} • Press E to Serve`, canvas.width / 2, 76);

    // Patience bar
    const barX = 48;
    const barY = 93;
    const barW = 288;
    const barH = 10;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(barX, barY, barW, barH);

    const clamped = Math.max(0, Math.min(1, patienceRatio));
    ctx.fillStyle = clamped > 0.5 ? '#22c55e' : clamped > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(barX, barY, barW * clamped, barH);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCashBadgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#16a34a';
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#fef08a';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', 64, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function localToWorld(
  stand: PlacedStand,
  localX: number,
  localY: number,
  localZ: number
): THREE.Vector3 {
  const cos = Math.cos(stand.rotationY);
  const sin = Math.sin(stand.rotationY);
  return new THREE.Vector3(
    stand.x + localX * cos + localZ * sin,
    localY,
    stand.z - localX * sin + localZ * cos
  );
}

export class StandSystem {
  public readonly group = new THREE.Group();
  private standsGroup = new THREE.Group();
  private customersGroup = new THREE.Group();
  private effectsGroup = new THREE.Group();

  private standVisuals = new Map<string, StandVisual>();
  private customers: CustomerEntity[] = [];
  private starParticles: StarParticle[] = [];
  private spawnCooldowns = new Map<string, number>();

  // Placement Preview Mode
  private placementTemplate: PlacementTemplate | null = null;
  private previewGroup: THREE.Group | null = null;
  private previewRing: THREE.Mesh | null = null;
  private previewX = 0;
  private previewZ = 0;
  private previewRotationY = 0;
  private previewRotationOffset = 0;

  private cashBadgeTexture: THREE.CanvasTexture | null = null;
  private customerCounter = 0;

  constructor(parent?: THREE.Object3D) {
    this.group.name = 'StandSystemRoot';
    this.group.add(this.standsGroup);
    this.group.add(this.customersGroup);
    this.group.add(this.effectsGroup);
    if (parent) {
      parent.add(this.group);
    }
  }

  public getGroup(): THREE.Group {
    return this.group;
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  // =========================================================================
  // PLACEMENT PREVIEW MODE
  // =========================================================================

  public startPlacement(template: PlacementTemplate): void {
    this.cancelPlacement();
    this.placementTemplate = { ...template };
    this.previewRotationOffset = 0;

    const preview = new THREE.Group();
    const ghostMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x10b981,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.45,
      roughness: 0.3,
    });
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    });

    // Ghost counter
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 1.9), ghostMat);
    counter.position.y = 0.58;
    preview.add(counter);

    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.14, 2.15), ghostMat);
    counterTop.position.y = 1.2;
    preview.add(counterTop);

    // 4 Ghost posts
    const postGeo = new THREE.BoxGeometry(0.16, 3.1, 0.16);
    for (const px of [-2.08, 2.08]) {
      for (const pz of [-0.84, 0.84]) {
        const post = new THREE.Mesh(postGeo, ghostMat);
        post.position.set(px, 1.55, pz);
        preview.add(post);
      }
    }

    // Ghost awning canopy
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.25, 2.6), ghostMat);
    canopy.position.set(0, 3.22, 0.12);
    canopy.rotation.x = 0.14;
    preview.add(canopy);

    const canopyWire = new THREE.Mesh(new THREE.BoxGeometry(4.84, 0.28, 2.64), wireMat);
    canopyWire.position.copy(canopy.position);
    canopyWire.rotation.copy(canopy.rotation);
    preview.add(canopyWire);

    // Front-facing arrow indicator on ground so player knows which side customers walk up to
    const arrowMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 3), arrowMat);
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, 0.12, 2.25);
    preview.add(arrow);

    // Glowing ground placement ring
    const ringGeo = new THREE.RingGeometry(2.65, 3.0, 40);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    preview.add(ring);

    this.previewGroup = preview;
    this.previewRing = ring;
    this.group.add(preview);
  }

  public isPlacing(): boolean {
    return this.placementTemplate !== null;
  }

  public rotatePreview(deltaRad: number): void {
    if (!this.placementTemplate) return;
    this.previewRotationOffset += deltaRad;
  }

  public cancelPlacement(): void {
    this.placementTemplate = null;
    if (this.previewGroup) {
      this.group.remove(this.previewGroup);
      this.previewGroup = null;
      this.previewRing = null;
    }
  }

  public getPlacementInfo(): PlacementInfo | null {
    if (!this.placementTemplate) return null;
    return {
      template: this.placementTemplate,
      x: this.previewX,
      z: this.previewZ,
      rotationY: this.previewRotationY,
    };
  }

  // =========================================================================
  // DETAILED 3D STAND MESH BUILDER
  // =========================================================================

  public syncStands(stands: PlacedStand[]): void {
    const activeIds = new Set(stands.map((s) => s.id));

    // Remove deleted stands
    for (const [id, vis] of this.standVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.standsGroup.remove(vis.group);
        this.standVisuals.delete(id);
        // Remove customers belonging to removed stand
        this.customers = this.customers.filter((c) => {
          if (c.standId === id) {
            this.customersGroup.remove(c.group);
            return false;
          }
          return true;
        });
      }
    }

    // Add or update existing stands
    for (const stand of stands) {
      const existing = this.standVisuals.get(stand.id);
      if (!existing) {
        const vis = this.buildStandVisual(stand);
        this.standsGroup.add(vis.group);
        this.standVisuals.set(stand.id, vis);
        // Trigger fast initial customer arrival
        this.spawnCooldowns.set(stand.id, 0.8);
      } else {
        existing.group.position.set(stand.x, 0, stand.z);
        existing.group.rotation.y = stand.rotationY;

        // Refresh chalkboard sign if level, rating, or name changed
        if (
          existing.level !== stand.level ||
          existing.rating !== stand.rating ||
          existing.name !== stand.name
        ) {
          existing.level = stand.level;
          existing.rating = stand.rating;
          existing.name = stand.name;
          if (existing.signMesh) {
            const mat = existing.signMesh.material as THREE.MeshStandardMaterial;
            mat.map?.dispose();
            mat.map = createChalkboardTexture(
              stand.name,
              stand.emoji,
              stand.level,
              stand.rating
            );
            mat.needsUpdate = true;
          }
        }
      }
    }
  }

  private buildStandVisual(stand: PlacedStand): StandVisual {
    const template = STAND_TEMPLATE_MAP[stand.style];
    const group = new THREE.Group();
    group.position.set(stand.x, 0, stand.z);
    group.rotation.y = stand.rotationY;

    const steamPuffs: SteamPuff[] = [];
    const fairyLights: THREE.Mesh[] = [];
    let ovenFire: THREE.Mesh | undefined;
    let holoScreen: THREE.Mesh | undefined;

    const woodTex = woodPlankTexture('#a96c3a');
    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.78,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: 0x5c3a21,
      roughness: 0.82,
    });
    const primaryMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(template.primaryColor),
      roughness: 0.48,
    });
    const counterTopMat = new THREE.MeshStandardMaterial({
      color: stand.style === 'tech' ? 0x1e293b : 0xf5efe6,
      roughness: stand.style === 'tech' ? 0.25 : 0.4,
      metalness: stand.style === 'tech' ? 0.6 : 0.05,
    });

    // Subtle ground floor mat beneath stand
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.9,
    });
    const basePlatform = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.08, 2.7), floorMat);
    basePlatform.position.y = 0.04;
    basePlatform.receiveShadow = true;
    group.add(basePlatform);

    // Main framed counter body
    const counterBody = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 1.12, 1.85),
      stand.style === 'tech' ? counterTopMat : woodMat
    );
    counterBody.position.y = 0.6;
    counterBody.castShadow = true;
    counterBody.receiveShadow = true;
    group.add(counterBody);

    // Front decorative trim panel
    const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.82, 0.08), primaryMat);
    frontPanel.position.set(0, 0.6, 0.94);
    group.add(frontPanel);

    // Side wood trim moldings
    for (const sx of [-2.22, 2.22]) {
      const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.14, 1.92), darkWoodMat);
      sideTrim.position.set(sx, 0.6, 0);
      group.add(sideTrim);
    }

    // Countertop slab with customer overhang
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.14, 2.15), counterTopMat);
    counterTop.position.set(0, 1.21, 0.06);
    counterTop.castShadow = true;
    counterTop.receiveShadow = true;
    group.add(counterTop);

    // 4 Corner awning posts
    const postGeo = new THREE.BoxGeometry(0.15, 3.12, 0.15);
    for (const px of [-2.12, 2.12]) {
      for (const pz of [-0.84, 0.84]) {
        const post = new THREE.Mesh(postGeo, darkWoodMat);
        post.position.set(px, 1.6, pz);
        post.castShadow = true;
        group.add(post);
      }
    }

    // Striped fabric canopy / awning
    const awningTex = createStripedAwningTexture(
      template.primaryColor,
      template.secondaryColor
    );
    const awningMat = new THREE.MeshStandardMaterial({
      map: awningTex,
      roughness: 0.65,
    });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.95, 0.2, 2.75), awningMat);
    canopy.position.set(0, 3.24, 0.18);
    canopy.rotation.x = 0.15;
    canopy.castShadow = true;
    group.add(canopy);

    // Front scalloped valance along awning edge
    const valance = new THREE.Mesh(new THREE.BoxGeometry(4.95, 0.34, 0.08), awningMat);
    valance.position.set(0, 2.94, 1.52);
    group.add(valance);

    // Warm glowing hanging fairy/string lights along awning front
    const wire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 4.7, 6),
      new THREE.MeshBasicMaterial({ color: 0x1e293b })
    );
    wire.rotation.z = Math.PI / 2;
    wire.position.set(0, 2.74, 1.54);
    group.add(wire);

    const bulbGeo = new THREE.SphereGeometry(0.065, 8, 8);
    for (let i = 0; i < 9; i++) {
      const bx = -2.1 + i * 0.525;
      const sag = Math.sin((i / 8) * Math.PI) * 0.08;
      const bulbMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfbbf24,
        emissiveIntensity: 1.35,
        roughness: 0.2,
      });
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(bx, 2.68 - sag, 1.55);
      group.add(bulb);
      fairyLights.push(bulb);
    }

    // Dark chalkboard menu sign mounted above the awning
    const signTex = createChalkboardTexture(
      stand.name,
      stand.emoji,
      stand.level,
      stand.rating
    );
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.55,
    });
    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 0.12), signMat);
    signMesh.position.set(0, 3.92, 0.92);
    signMesh.castShadow = true;
    group.add(signMesh);

    // =========================================================================
    // STYLE-SPECIFIC 3D EQUIPMENT ON THE COUNTER
    // =========================================================================
    const counterY = 1.28;

    if (stand.style === 'burger') {
      const steelMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.78,
        roughness: 0.24,
      });
      const griddleMat = new THREE.MeshStandardMaterial({
        color: 0x27272a,
        metalness: 0.65,
        roughness: 0.4,
      });
      // Stainless steel grill
      const grillBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 0.95), steelMat);
      grillBase.position.set(-0.35, counterY + 0.11, -0.15);
      group.add(grillBase);
      const griddle = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.05, 0.82), griddleMat);
      griddle.position.set(-0.35, counterY + 0.24, -0.15);
      group.add(griddle);

      // Sizzling burger patties
      const pattyMat = new THREE.MeshStandardMaterial({ color: 0x5c2c16, roughness: 0.8 });
      const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
      for (const px of [-0.72, -0.35, 0.02]) {
        const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 12), pattyMat);
        patty.position.set(px, counterY + 0.29, -0.15);
        group.add(patty);
        if (px !== 0.02) {
          const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.22), cheeseMat);
          cheese.position.set(px, counterY + 0.33, -0.15);
          cheese.rotation.y = 0.4;
          group.add(cheese);
        }
      }

      // Spatula
      const spatulaHandle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.38), darkWoodMat);
      spatulaHandle.position.set(0.32, counterY + 0.26, 0.12);
      spatulaHandle.rotation.y = -0.3;
      group.add(spatulaHandle);

      // Ketchup & Mustard bottles
      const ketchup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.07, 0.26, 10),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
      );
      ketchup.position.set(0.68, counterY + 0.13, 0.32);
      group.add(ketchup);

      const mustard = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.07, 0.26, 10),
        new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35 })
      );
      mustard.position.set(0.86, counterY + 0.13, 0.32);
      group.add(mustard);

      // Stack of paper boats
      const boatMat = new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.7 });
      for (let i = 0; i < 4; i++) {
        const boat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.2), boatMat);
        boat.position.set(-1.38, counterY + 0.02 + i * 0.045, 0.38);
        group.add(boat);
      }

      // Rising subtle steam puffs
      const steamGeo = new THREE.SphereGeometry(0.11, 8, 8);
      for (let i = 0; i < 5; i++) {
        const steamMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.38,
        });
        const puff = new THREE.Mesh(steamGeo, steamMat);
        const basePos = new THREE.Vector3(-0.65 + i * 0.17, counterY + 0.42, -0.15);
        puff.position.copy(basePos);
        group.add(puff);
        steamPuffs.push({ mesh: puff, basePos, phase: i * 1.25 });
      }
    } else if (stand.style === 'lemonade') {
      // Crystal glass dispenser filled with bright yellow lemonade
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.45,
        roughness: 0.1,
        metalness: 0.1,
      });
      const liquidMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xfacc15,
        emissiveIntensity: 0.2,
        roughness: 0.2,
      });
      const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.16, 12), darkWoodMat);
      standBase.position.set(-0.35, counterY + 0.08, 0.0);
      group.add(standBase);
      const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.44, 14), liquidMat);
      liquid.position.set(-0.35, counterY + 0.39, 0.0);
      group.add(liquid);
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.58, 14), glassMat);
      jar.position.set(-0.35, counterY + 0.45, 0.0);
      group.add(jar);
      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.31, 0.31, 0.06, 14),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.2 })
      );
      lid.position.set(-0.35, counterY + 0.76, 0.0);
      group.add(lid);

      // Bowl of fresh lemons
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.22, 0.18, 12),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
      );
      bowl.position.set(0.42, counterY + 0.09, 0.22);
      group.add(bowl);
      const lemonMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
      for (const [lx, ly, lz] of [
        [0.34, 0.2, 0.18],
        [0.5, 0.2, 0.2],
        [0.42, 0.2, 0.3],
        [0.42, 0.28, 0.22],
      ]) {
        const lemon = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), lemonMat);
        lemon.scale.set(1.2, 0.9, 0.9);
        lemon.position.set(lx, counterY + ly, lz);
        group.add(lemon);
      }

      // Stacked cups
      const cupMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.5 });
      for (let i = 0; i < 4; i++) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.065, 0.16, 10), cupMat);
        cup.position.set(-1.15, counterY + 0.08 + i * 0.07, 0.28);
        group.add(cup);
      }

      // Ice bucket
      const bucket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.18, 0.28, 12),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.5, roughness: 0.3 })
      );
      bucket.position.set(0.88, counterY + 0.14, -0.22);
      group.add(bucket);
      const iceMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x7dd3fc,
        emissiveIntensity: 0.2,
        roughness: 0.15,
      });
      for (let i = 0; i < 4; i++) {
        const cube = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), iceMat);
        cube.position.set(0.82 + (i % 2) * 0.1, counterY + 0.3, -0.26 + Math.floor(i / 2) * 0.1);
        cube.rotation.set(0.4, i * 0.7, 0.3);
        group.add(cube);
      }
    } else if (stand.style === 'pizza') {
      // Domed brick pizza oven with warm glowing fire inside
      const bTex = brickTexture('#b44830');
      const brickMat = new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.85 });
      const ovenBase = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.22, 1.15), brickMat);
      ovenBase.position.set(-0.55, counterY + 0.11, -0.2);
      group.add(ovenBase);

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.66, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        brickMat
      );
      dome.position.set(-0.55, counterY + 0.22, -0.2);
      group.add(dome);

      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.65, 10), brickMat);
      chimney.position.set(-0.55, counterY + 1.0, -0.35);
      group.add(chimney);

      const fireMat = new THREE.MeshBasicMaterial({ color: 0xff7b00 });
      ovenFire = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.18), fireMat);
      ovenFire.position.set(-0.55, counterY + 0.36, 0.38);
      group.add(ovenFire);

      // Wooden pizza peel
      const peelPaddle = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.44), woodMat);
      peelPaddle.position.set(0.42, counterY + 0.04, 0.18);
      group.add(peelPaddle);
      const peelHandle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.5), woodMat);
      peelHandle.position.set(0.42, counterY + 0.04, 0.62);
      group.add(peelHandle);

      // Stacked pizza boxes
      const boxMat = new THREE.MeshStandardMaterial({ color: 0xe7d3b4, roughness: 0.75 });
      for (let i = 0; i < 4; i++) {
        const pBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.56), boxMat);
        pBox.position.set(0.92, counterY + 0.04 + i * 0.085, -0.12);
        pBox.rotation.y = (i % 2) * 0.08;
        group.add(pBox);
      }
    } else if (stand.style === 'taco') {
      // Stainless warming trays
      const steelMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.7,
        roughness: 0.25,
      });
      const fillings = [0x7c2d12, 0xfacc15, 0x22c55e];
      for (let i = 0; i < 3; i++) {
        const tray = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.66), steelMat);
        tray.position.set(-0.95 + i * 0.56, counterY + 0.07, -0.1);
        group.add(tray);
        const fill = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.05, 0.56),
          new THREE.MeshStandardMaterial({ color: fillings[i], roughness: 0.6 })
        );
        fill.position.set(-0.95 + i * 0.56, counterY + 0.14, -0.1);
        group.add(fill);
      }

      // Salsa & Guac bowls
      const bowlColors = [0xdc2626, 0x65a30d, 0xf97316];
      for (let i = 0; i < 3; i++) {
        const bowl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.11, 0.12, 10),
          new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.6 })
        );
        bowl.position.set(0.7 + (i - 1) * 0.34, counterY + 0.06, 0.35);
        group.add(bowl);
        const dip = new THREE.Mesh(
          new THREE.CylinderGeometry(0.13, 0.13, 0.04, 10),
          new THREE.MeshStandardMaterial({ color: bowlColors[i], roughness: 0.45 })
        );
        dip.position.set(0.7 + (i - 1) * 0.34, counterY + 0.12, 0.35);
        group.add(dip);
      }

      // Colorful fiesta bunting flags along canopy
      const flagColors = [0xef4444, 0xfacc15, 0x22c55e, 0x06b6d4, 0xec4899, 0xf97316];
      for (let i = 0; i < 10; i++) {
        const flag = new THREE.Mesh(
          new THREE.ConeGeometry(0.16, 0.28, 3),
          new THREE.MeshStandardMaterial({
            color: flagColors[i % flagColors.length],
            roughness: 0.5,
          })
        );
        flag.rotation.x = Math.PI;
        flag.position.set(-2.0 + i * 0.44, 2.55, 1.5);
        group.add(flag);
      }
    } else if (stand.style === 'icecream') {
      // Glass-top colorful gelato/ice-cream freezer tubs
      const freezerBody = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.32, 0.92),
        new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.35 })
      );
      freezerBody.position.set(-0.38, counterY + 0.16, -0.05);
      group.add(freezerBody);

      const scoopColors = [0xfef3c7, 0x6b3e26, 0xf9a8d4, 0x86efac];
      for (let i = 0; i < 4; i++) {
        const tub = new THREE.Mesh(
          new THREE.BoxGeometry(0.35, 0.12, 0.62),
          new THREE.MeshStandardMaterial({ color: scoopColors[i], roughness: 0.45 })
        );
        tub.position.set(-1.0 + i * 0.41, counterY + 0.3, -0.05);
        group.add(tub);
      }

      const glassTop = new THREE.Mesh(
        new THREE.BoxGeometry(1.72, 0.04, 0.88),
        new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.38,
          roughness: 0.1,
        })
      );
      glassTop.position.set(-0.38, counterY + 0.42, -0.05);
      glassTop.rotation.x = 0.08;
      group.add(glassTop);

      // Waffle cone holder
      const coneMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });
      for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 8), coneMat);
        cone.rotation.x = Math.PI;
        cone.position.set(0.75 + i * 0.18, counterY + 0.18, 0.24);
        group.add(cone);
      }

      // Giant sculpted ice-cream cone roof topper!
      const giantCone = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.95, 12), coneMat);
      giantCone.rotation.x = Math.PI;
      giantCone.position.set(1.75, 3.85, 0.4);
      group.add(giantCone);

      const giantScoop1 = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 })
      );
      giantScoop1.position.set(1.75, 4.42, 0.4);
      group.add(giantScoop1);

      const cherry = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25 })
      );
      cherry.position.set(1.75, 4.86, 0.4);
      group.add(cherry);
    } else if (stand.style === 'coffee') {
      // Metallic espresso machine
      const chromeMat = new THREE.MeshStandardMaterial({
        color: 0xd4d4d8,
        metalness: 0.85,
        roughness: 0.2,
      });
      const espressoBody = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.62, 0.62), chromeMat);
      espressoBody.position.set(-0.85, counterY + 0.31, -0.15);
      group.add(espressoBody);
      const brewHead = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.18, 0.22),
        new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.4 })
      );
      brewHead.position.set(-0.85, counterY + 0.48, 0.2);
      group.add(brewHead);

      // Glass pastry display case
      const caseGlass = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.56, 0.72),
        new THREE.MeshStandardMaterial({
          color: 0xfef9c3,
          transparent: true,
          opacity: 0.32,
          roughness: 0.1,
        })
      );
      caseGlass.position.set(0.32, counterY + 0.28, 0.05);
      group.add(caseGlass);
      const pastryMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 });
      for (const px of [0.02, 0.32, 0.62]) {
        const pastry = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), pastryMat);
        pastry.scale.set(1.2, 0.7, 1);
        pastry.position.set(px, counterY + 0.12, 0.05);
        group.add(pastry);
      }

      // Stacked coffee mugs
      const mugMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
      for (let i = 0; i < 3; i++) {
        const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 10), mugMat);
        mug.position.set(-0.22, counterY + 0.07 + i * 0.14, 0.42);
        group.add(mug);
      }
    } else if (stand.style === 'art') {
      // Wooden display easel with colorful painting
      const easelBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.3, 0.08), darkWoodMat);
      easelBack.position.set(-0.55, counterY + 0.62, -0.35);
      easelBack.rotation.x = 0.25;
      group.add(easelBack);

      const artTex = paintCanvasTexture(Math.floor(stand.createdAt % 997) + 7);
      const canvasMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.96, 0.76, 0.06),
        new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.5 })
      );
      canvasMesh.position.set(-0.55, counterY + 0.68, -0.1);
      canvasMesh.rotation.x = -0.15;
      group.add(canvasMesh);

      // Jars of paintbrushes
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.1, 0.22, 10),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
      );
      jar.position.set(0.35, counterY + 0.11, 0.22);
      group.add(jar);
      const brushColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15];
      for (let i = 0; i < 4; i++) {
        const brush = new THREE.Mesh(
          new THREE.CylinderGeometry(0.015, 0.015, 0.34, 6),
          new THREE.MeshStandardMaterial({ color: brushColors[i], roughness: 0.5 })
        );
        brush.position.set(0.31 + i * 0.025, counterY + 0.24, 0.22);
        brush.rotation.z = (i - 1.5) * 0.18;
        group.add(brush);
      }

      // Framed canvases leaning on the counter
      const frame2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.52, 0.06),
        new THREE.MeshStandardMaterial({ map: paintCanvasTexture(42), roughness: 0.5 })
      );
      frame2.position.set(0.9, counterY + 0.28, -0.18);
      frame2.rotation.y = -0.3;
      group.add(frame2);
    } else if (stand.style === 'tech') {
      // Neon-accented display strip
      const neonMat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.5,
      });
      const neonTrim = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.07, 0.08), neonMat);
      neonTrim.position.set(0, 1.13, 0.98);
      group.add(neonTrim);

      // Glowing mini-robots
      for (const rx of [-0.92, -0.32]) {
        const botBody = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.34, 0.22),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.25 })
        );
        botBody.position.set(rx, counterY + 0.2, 0.05);
        group.add(botBody);
        const botHead = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.18, 0.2),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.5, roughness: 0.2 })
        );
        botHead.position.set(rx, counterY + 0.46, 0.05);
        group.add(botHead);
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.22), neonMat);
        visor.position.set(rx, counterY + 0.47, 0.05);
        group.add(visor);
      }

      // Holographic tablet screen
      const holoBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.06, 0.42),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.2 })
      );
      holoBase.position.set(0.52, counterY + 0.03, 0.08);
      group.add(holoBase);

      holoScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.72, 0.48),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
        })
      );
      holoScreen.position.set(0.52, counterY + 0.38, 0.08);
      holoScreen.rotation.x = -0.15;
      group.add(holoScreen);
    }

    // =========================================================================
    // 3D CASH REGISTER (Right side of counter)
    // =========================================================================
    const regGroup = new THREE.Group();
    regGroup.position.set(1.62, counterY, 0.25);

    const regMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.45,
      roughness: 0.4,
    });
    const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.52), regMat);
    drawer.position.y = 0.08;
    regGroup.add(drawer);

    const regUpper = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.26, 0.36), regMat);
    regUpper.position.set(0, 0.28, -0.04);
    regGroup.add(regUpper);

    const regScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.12, 0.06),
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x22c55e,
        emissiveIntensity: 0.9,
      })
    );
    regScreen.position.set(0, 0.46, -0.1);
    regGroup.add(regScreen);
    group.add(regGroup);

    // Floating $ badge above register (visible when registerCash >= 1)
    if (!this.cashBadgeTexture) {
      this.cashBadgeTexture = createCashBadgeTexture();
    }
    const registerBadge = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.cashBadgeTexture, transparent: true })
    );
    registerBadge.position.set(1.62, counterY + 0.98, 0.25);
    registerBadge.scale.set(0.52, 0.52, 1);
    registerBadge.visible = stand.registerCash >= 1;
    group.add(registerBadge);

    // =========================================================================
    // STACKED INGREDIENT CRATES (Left side of stand)
    // =========================================================================
    const crateMat = new THREE.MeshStandardMaterial({
      map: woodPlankTexture('#b77b42'),
      roughness: 0.85,
    });
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.56, 0.78), crateMat);
    crate1.position.set(-2.78, 0.28, 0.2);
    crate1.castShadow = true;
    group.add(crate1);

    const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.52, 0.72), crateMat);
    crate2.position.set(-2.76, 0.82, 0.18);
    crate2.rotation.y = 0.22;
    crate2.castShadow = true;
    group.add(crate2);

    const crate3 = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.54, 0.74), crateMat);
    crate3.position.set(-2.74, 0.27, -0.62);
    crate3.rotation.y = -0.15;
    crate3.castShadow = true;
    group.add(crate3);

    // Colorful produce peeking out of top crate
    const produceColors = [0xef4444, 0xfacc15, 0x22c55e, 0xf97316];
    for (let i = 0; i < 4; i++) {
      const item = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshStandardMaterial({ color: produceColors[i], roughness: 0.5 })
      );
      item.position.set(
        -2.9 + (i % 2) * 0.24,
        1.12,
        0.06 + Math.floor(i / 2) * 0.24
      );
      group.add(item);
    }

    return {
      standId: stand.id,
      style: stand.style,
      level: stand.level,
      rating: stand.rating,
      name: stand.name,
      group,
      steamPuffs,
      ovenFire,
      holoScreen,
      registerBadge,
      signMesh,
      fairyLights,
    };
  }

  // =========================================================================
  // LIVE NEIGHBORHOOD CUSTOMERS
  // =========================================================================

  private createCustomerMesh(): {
    group: THREE.Group;
    leftArm: THREE.Mesh;
    rightArm: THREE.Mesh;
    leftLeg: THREE.Mesh;
    rightLeg: THREE.Mesh;
    headGroup: THREE.Group;
  } {
    const group = new THREE.Group();

    const shirtColor = SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)];
    const pantsColor = PANTS_COLORS[Math.floor(Math.random() * PANTS_COLORS.length)];
    const skinColor = SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)];
    const hairColor = HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)];

    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.65 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.75 });
    const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.6 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.8 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

    // Legs
    const legGeo = new THREE.BoxGeometry(0.22, 0.72, 0.24);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.15, 0.42, 0);
    leftLeg.castShadow = true;
    group.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.15, 0.42, 0);
    rightLeg.castShadow = true;
    group.add(rightLeg);

    // Shoes attached to legs
    const shoeGeo = new THREE.BoxGeometry(0.23, 0.14, 0.32);
    const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
    leftShoe.position.set(0, -0.34, 0.04);
    leftLeg.add(leftShoe);
    const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
    rightShoe.position.set(0, -0.34, 0.04);
    rightLeg.add(rightShoe);

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.78, 0.34), shirtMat);
    torso.position.y = 1.18;
    torso.castShadow = true;
    group.add(torso);

    // Arms
    const armGeo = new THREE.BoxGeometry(0.18, 0.66, 0.2);
    const leftArm = new THREE.Mesh(armGeo, shirtMat);
    leftArm.position.set(-0.4, 1.18, 0);
    leftArm.castShadow = true;
    group.add(leftArm);

    const rightArm = new THREE.Mesh(armGeo, shirtMat);
    rightArm.position.set(0.4, 1.18, 0);
    rightArm.castShadow = true;
    group.add(rightArm);

    // Head + hair + eyes
    const headGroup = new THREE.Group();
    headGroup.position.y = 1.82;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), skinMat);
    head.castShadow = true;
    headGroup.add(head);

    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.15, 0.47), hairMat);
    hairTop.position.y = 0.21;
    headGroup.add(hairTop);

    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.12), hairMat);
    hairBack.position.set(0, 0.06, -0.2);
    headGroup.add(hairBack);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.04), eyeMat);
    leftEye.position.set(-0.1, 0.03, 0.22);
    headGroup.add(leftEye);
    const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.04), eyeMat);
    rightEye.position.set(0.1, 0.03, 0.22);
    headGroup.add(rightEye);

    group.add(headGroup);

    return { group, leftArm, rightArm, leftLeg, rightLeg, headGroup };
  }

  private spawnCustomerForStand(stand: PlacedStand, slotIndex: number): void {
    const recipes = getRecipesForStand(stand.style);
    if (recipes.length === 0) return;

    const recipe = recipes[Math.floor(Math.random() * recipes.length)];
    const customerName =
      CUSTOMER_NAMES[Math.floor(Math.random() * CUSTOMER_NAMES.length)];

    this.customerCounter += 1;
    const orderId = `order_${Date.now()}_${this.customerCounter}`;
    const maxPatienceSec = 75;

    const order: CustomerOrder = {
      id: orderId,
      standId: stand.id,
      customerName,
      recipeId: recipe.id,
      itemName: recipe.name,
      emoji: recipe.emoji,
      requiredIngredients: [...recipe.ingredients],
      reward: recipe.baseReward,
      patienceSec: maxPatienceSec,
      maxPatienceSec,
    };

    const rig = this.createCustomerMesh();

    // Spawn ~18m away in front/sides of the stand
    const approachAngle = (Math.random() - 0.5) * 1.4;
    const spawnLocalX = Math.sin(approachAngle) * 18;
    const spawnLocalZ = Math.cos(approachAngle) * 18;
    const spawnPos = localToWorld(stand, spawnLocalX, 0, spawnLocalZ);

    const slotLocalX = slotIndex === 0 ? -0.82 : 0.82;
    const targetPos = localToWorld(stand, slotLocalX, 0, 2.35);
    const lookAtPos = localToWorld(stand, slotLocalX, 0, 0.4);

    // Exit destination ~20m away on opposite side
    const exitSide = Math.random() > 0.5 ? 1 : -1;
    const exitPos = localToWorld(stand, exitSide * 14, 0, 15);

    rig.group.position.copy(spawnPos);

    // Floating Order Bubble sprite (hidden until customer arrives & waits)
    const bubbleTex = createOrderBubbleTexture(
      order.emoji,
      order.itemName,
      order.customerName,
      1.0
    );
    const bubbleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: bubbleTex, transparent: true })
    );
    bubbleSprite.position.set(0, 2.95, 0);
    bubbleSprite.scale.set(2.55, 0.98, 1);
    bubbleSprite.visible = false;
    rig.group.add(bubbleSprite);

    this.customersGroup.add(rig.group);

    this.customers.push({
      id: orderId,
      standId: stand.id,
      slotIndex,
      phase: 'walking_in',
      phaseTimer: 0,
      walkCycle: Math.random() * Math.PI * 2,
      speed: 3.8 + Math.random() * 1.0,
      group: rig.group,
      leftArm: rig.leftArm,
      rightArm: rig.rightArm,
      leftLeg: rig.leftLeg,
      rightLeg: rig.rightLeg,
      headGroup: rig.headGroup,
      bubbleSprite,
      targetPos,
      exitPos,
      lookAtPos,
      order,
      lastBubblePatienceBucket: 10,
    });
  }

  private spawnCelebrationStars(origin: THREE.Vector3): void {
    const starGeo = new THREE.OctahedronGeometry(0.14, 0);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xfacc15 : 0xfef08a,
      });
      const mesh = new THREE.Mesh(starGeo, mat);
      mesh.position.set(origin.x, origin.y + 1.85, origin.z);
      this.effectsGroup.add(mesh);

      const angle = (i / 10) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 1.6 + Math.random() * 2.2;
      this.starParticles.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(angle) * speed,
          2.6 + Math.random() * 2.2,
          Math.sin(angle) * speed
        ),
        age: 0,
        maxAge: 0.9 + Math.random() * 0.45,
      });
    }
  }

  public markOrderServed(orderId: string): boolean {
    const customer = this.customers.find((c) => c.id === orderId);
    if (!customer || customer.phase !== 'waiting') return false;

    customer.phase = 'celebrating';
    customer.phaseTimer = 0;

    // Update bubble to happy celebration message
    const mat = customer.bubbleSprite.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.map = createOrderBubbleTexture(
      customer.order.emoji,
      customer.order.itemName,
      customer.order.customerName,
      1,
      true
    );
    mat.needsUpdate = true;
    customer.bubbleSprite.visible = true;

    this.spawnCelebrationStars(customer.group.position);
    return true;
  }

  public getActiveOrders(): CustomerOrder[] {
    return this.customers
      .filter((c) => c.phase === 'waiting')
      .map((c) => c.order);
  }

  public getOrderById(id: string): CustomerOrder | undefined {
    const found = this.customers.find((c) => c.id === id && c.phase === 'waiting');
    return found?.order;
  }

  // =========================================================================
  // INTERACTABLES
  // =========================================================================

  public getInteractables(stands: PlacedStand[]): WorldInteractable[] {
    const result: WorldInteractable[] = [];

    // 1. Waiting customers
    for (const c of this.customers) {
      if (c.phase !== 'waiting') continue;
      result.push({
        id: `serve_${c.id}`,
        type: 'serve_customer',
        label: `Serve ${c.order.customerName}`,
        sublabel: `${c.order.emoji} ${c.order.itemName}`,
        x: c.group.position.x,
        y: c.group.position.y + 1.2,
        z: c.group.position.z,
        radius: 3.4,
        standId: c.standId,
        orderId: c.order.id,
      });
    }

    // 2. Stand cash registers & ingredient crates
    for (const stand of stands) {
      const regPos = localToWorld(stand, 1.62, 1.2, 0.55);
      const cashWhole = Math.floor(stand.registerCash);
      result.push({
        id: `register_${stand.id}`,
        type: 'stand_register',
        label: `${stand.name} Register`,
        sublabel:
          cashWhole >= 1
            ? `Collect $${cashWhole.toLocaleString()} & Upgrade`
            : `Lv.${stand.level} • Upgrade Stand`,
        x: regPos.x,
        y: regPos.y,
        z: regPos.z,
        radius: 3.2,
        standId: stand.id,
      });

      const cratePos = localToWorld(stand, -2.75, 0.8, 0.15);
      result.push({
        id: `restock_${stand.id}`,
        type: 'stand_restock',
        label: `Restock ${stand.name}`,
        sublabel: 'Buy Ingredients',
        x: cratePos.x,
        y: cratePos.y,
        z: cratePos.z,
        radius: 3.2,
        standId: stand.id,
      });
    }

    return result;
  }

  // =========================================================================
  // PER-FRAME UPDATE
  // =========================================================================

  public update(
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    stands: PlacedStand[]
  ): void {
    const clampedDt = Math.min(Math.max(dt, 0), 0.1);

    // 1. Update live placement preview ghost stand
    if (this.placementTemplate && this.previewGroup) {
      this.previewX = playerPos.x + Math.sin(playerYaw) * 7;
      this.previewZ = playerPos.z + Math.cos(playerYaw) * 7;
      this.previewRotationY = playerYaw + Math.PI + this.previewRotationOffset;

      this.previewGroup.position.set(
        this.previewX,
        0.08 + Math.sin(time * 4.5) * 0.06,
        this.previewZ
      );
      this.previewGroup.rotation.y = this.previewRotationY;

      if (this.previewRing) {
        const pulse = 1 + Math.sin(time * 5.0) * 0.04;
        this.previewRing.scale.set(pulse, pulse, 1);
      }
    }

    // 2. Animate stand details (steam, oven fire, holo screen, fairy lights, register badge)
    const standMap = new Map<string, PlacedStand>();
    for (const s of stands) {
      standMap.set(s.id, s);
    }

    for (const vis of this.standVisuals.values()) {
      const stand = standMap.get(vis.standId);

      // Steam puffs on burger grill
      for (const puff of vis.steamPuffs) {
        const t = (time * 0.85 + puff.phase) % 1;
        puff.mesh.position.set(
          puff.basePos.x + Math.sin(time * 2 + puff.phase) * 0.06,
          puff.basePos.y + t * 0.72,
          puff.basePos.z
        );
        const s = 0.65 + t * 0.9;
        puff.mesh.scale.set(s, s, s);
        const mat = puff.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - t) * 0.36;
      }

      // Pizza oven glowing fire flicker
      if (vis.ovenFire) {
        const flicker = 0.88 + Math.sin(time * 13 + vis.group.position.x) * 0.12;
        vis.ovenFire.scale.set(1, flicker, 1);
      }

      // Tech holographic screen pulse
      if (vis.holoScreen) {
        vis.holoScreen.position.y = 1.66 + Math.sin(time * 3.2) * 0.04;
      }

      // Subtle fairy light twinkle
      for (let i = 0; i < vis.fairyLights.length; i++) {
        const mat = vis.fairyLights[i].material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 1.05 + Math.sin(time * 3.5 + i * 0.8) * 0.35;
      }

      // Register cash badge bob & visibility
      if (vis.registerBadge && stand) {
        vis.registerBadge.visible = stand.registerCash >= 1;
        if (vis.registerBadge.visible) {
          vis.registerBadge.position.y = 2.24 + Math.sin(time * 4.2) * 0.08;
        }
      }
    }

    // 3. Manage customer spawning (1–2 customers per placed stand)
    for (const stand of stands) {
      const standCustomers = this.customers.filter(
        (c) => c.standId === stand.id && c.phase !== 'walking_out'
      );
      const maxCustomers = stand.level >= 2 || stand.rating >= 4.2 ? 2 : 1;
      // Ensure every stand can draw up to 2 customers nicely (let's allow 2 slots once 1 is served or 60% of the time)
      const desiredSlots = Math.max(maxCustomers, Math.min(2, 1 + (stand.ordersServed > 0 ? 1 : 0)));

      if (standCustomers.length < desiredSlots) {
        const cd = (this.spawnCooldowns.get(stand.id) ?? 2.5) - clampedDt;
        if (cd <= 0) {
          const usedSlots = new Set(standCustomers.map((c) => c.slotIndex));
          const freeSlot = !usedSlots.has(0) ? 0 : !usedSlots.has(1) ? 1 : -1;
          if (freeSlot !== -1) {
            this.spawnCustomerForStand(stand, freeSlot);
            this.spawnCooldowns.set(stand.id, 3.0 + Math.random() * 2.5);
          }
        } else {
          this.spawnCooldowns.set(stand.id, cd);
        }
      }
    }

    // 4. Update all active customers
    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      c.phaseTimer += clampedDt;

      if (c.phase === 'walking_in') {
        const dx = c.targetPos.x - c.group.position.x;
        const dz = c.targetPos.z - c.group.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist <= 0.2) {
          c.group.position.x = c.targetPos.x;
          c.group.position.z = c.targetPos.z;
          c.phase = 'waiting';
          c.phaseTimer = 0;
          c.bubbleSprite.visible = true;
          // Face the stand counter
          const lookDx = c.lookAtPos.x - c.group.position.x;
          const lookDz = c.lookAtPos.z - c.group.position.z;
          c.group.rotation.y = Math.atan2(lookDx, lookDz);
          c.leftLeg.rotation.x = 0;
          c.rightLeg.rotation.x = 0;
          c.leftArm.rotation.x = 0;
          c.rightArm.rotation.x = 0;
        } else {
          const step = Math.min(dist, c.speed * clampedDt);
          c.group.position.x += (dx / dist) * step;
          c.group.position.z += (dz / dist) * step;
          c.group.rotation.y = Math.atan2(dx, dz);

          // Walking animation
          c.walkCycle += clampedDt * 9.5;
          const swing = Math.sin(c.walkCycle) * 0.55;
          c.leftLeg.rotation.x = swing;
          c.rightLeg.rotation.x = -swing;
          c.leftArm.rotation.x = -swing * 0.7;
          c.rightArm.rotation.x = swing * 0.7;
          c.group.position.y = Math.abs(Math.sin(c.walkCycle)) * 0.05;
        }
      } else if (c.phase === 'waiting') {
        // Gentle idle wave + bob
        c.group.position.y = 0;
        c.rightArm.rotation.x = -2.2 + Math.sin(time * 5.2 + c.slotIndex) * 0.25;
        c.rightArm.rotation.z = -0.25 + Math.sin(time * 5.2) * 0.12;
        c.leftArm.rotation.x = Math.sin(time * 2.0) * 0.08;
        c.bubbleSprite.position.y = 2.95 + Math.sin(time * 3.4 + c.slotIndex) * 0.06;

        // Tick patience gently
        c.order.patienceSec = Math.max(0, c.order.patienceSec - clampedDt);
        const ratio = c.order.patienceSec / Math.max(1, c.order.maxPatienceSec);
        const bucket = Math.ceil(ratio * 10);
        if (bucket !== c.lastBubblePatienceBucket) {
          c.lastBubblePatienceBucket = bucket;
          const mat = c.bubbleSprite.material as THREE.SpriteMaterial;
          mat.map?.dispose();
          mat.map = createOrderBubbleTexture(
            c.order.emoji,
            c.order.itemName,
            c.order.customerName,
            ratio,
            false
          );
          mat.needsUpdate = true;
        }

        if (c.order.patienceSec <= 0) {
          c.phase = 'walking_out';
          c.phaseTimer = 0;
          c.bubbleSprite.visible = false;
          c.rightArm.rotation.z = 0;
        }
      } else if (c.phase === 'celebrating') {
        // Happy hop & cheering arms!
        const hop = Math.abs(Math.sin(c.phaseTimer * 10)) * 0.42;
        c.group.position.y = hop;
        c.leftArm.rotation.x = -2.7;
        c.rightArm.rotation.x = -2.7;
        c.leftArm.rotation.z = 0.25;
        c.rightArm.rotation.z = -0.25;

        if (c.phaseTimer >= 1.5) {
          c.phase = 'walking_out';
          c.phaseTimer = 0;
          c.group.position.y = 0;
          c.leftArm.rotation.z = 0;
          c.rightArm.rotation.z = 0;
          c.bubbleSprite.visible = false;
        }
      } else if (c.phase === 'walking_out') {
        const dx = c.exitPos.x - c.group.position.x;
        const dz = c.exitPos.z - c.group.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist <= 0.4 || c.phaseTimer > 12) {
          const mat = c.bubbleSprite.material as THREE.SpriteMaterial;
          mat.map?.dispose();
          this.customersGroup.remove(c.group);
          this.customers.splice(i, 1);
          continue;
        }

        const step = Math.min(dist, c.speed * clampedDt);
        c.group.position.x += (dx / dist) * step;
        c.group.position.z += (dz / dist) * step;
        c.group.rotation.y = Math.atan2(dx, dz);

        c.walkCycle += clampedDt * 9.5;
        const swing = Math.sin(c.walkCycle) * 0.55;
        c.leftLeg.rotation.x = swing;
        c.rightLeg.rotation.x = -swing;
        c.leftArm.rotation.x = -swing * 0.7;
        c.rightArm.rotation.x = swing * 0.7;
        c.group.position.y = Math.abs(Math.sin(c.walkCycle)) * 0.05;
      }
    }

    // 5. Update golden celebration star particles
    for (let i = this.starParticles.length - 1; i >= 0; i--) {
      const p = this.starParticles[i];
      p.age += clampedDt;
      if (p.age >= p.maxAge) {
        this.effectsGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.starParticles.splice(i, 1);
        continue;
      }
      p.vel.y -= 7.5 * clampedDt;
      p.mesh.position.addScaledVector(p.vel, clampedDt);
      p.mesh.rotation.x += 5 * clampedDt;
      p.mesh.rotation.y += 6 * clampedDt;
      const scale = Math.max(0.01, 1 - p.age / p.maxAge);
      p.mesh.scale.setScalar(scale);
    }
  }
}
