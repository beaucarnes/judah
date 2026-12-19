import * as THREE from 'three';
import type { BuildingId, WorldInteractable } from '../types/game';
import {
  brickTexture,
  grassTexture,
  neonSignTexture,
  roadTexture,
  sidewalkTexture,
  skyscraperGlassTexture,
  warningSignTexture,
  woodPlankTexture,
} from './ProceduralTextures';
import { buildNeighborhoodsAndLandmarks } from './NeighborhoodBuilder';

export interface CollidableBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface JumpPad {
  x: number;
  y: number;
  z: number;
  radius: number;
  launchVy: number;
}

export interface SpeedPad {
  x: number;
  y: number;
  z: number;
  radius: number;
  boostMultiplier: number;
}

export interface BuildingMeta {
  id: BuildingId;
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  doorX: number;
  doorZ: number;
  accentColor: string;
}

export interface OverworldResult {
  group: THREE.Group;
  colliders: CollidableBox[];
  interactables: WorldInteractable[];
  jumpPads: JumpPad[];
  speedPads: SpeedPad[];
  buildings: BuildingMeta[];
  update(dt: number, time: number): void;
}

export function createOverworldFog(): THREE.Fog {
  return new THREE.Fog('#aee4ff', 240, 820);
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

function cloneRepeatedTexture(base: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture {
  const cloned = base.clone();
  cloned.wrapS = THREE.RepeatWrapping;
  cloned.wrapT = THREE.RepeatWrapping;
  cloned.repeat.set(rx, ry);
  cloned.colorSpace = THREE.SRGBColorSpace;
  cloned.needsUpdate = true;
  return cloned;
}

export function buildOverworld(): OverworldResult {
  const group = new THREE.Group();
  group.name = 'overworld';

  const colliders: CollidableBox[] = [];
  const interactables: WorldInteractable[] = [];
  const jumpPads: JumpPad[] = [];
  const speedPads: SpeedPad[] = [];
  const buildings: BuildingMeta[] = [];

  const clouds: { mesh: THREE.Group; speed: number; baseZ: number }[] = [];
  const portalRings: THREE.Mesh[] = [];
  const jumpPadRings: THREE.Mesh[] = [];
  const spinningProps: { mesh: THREE.Object3D; speed: number; bobAmp?: number; baseY?: number }[] = [];
  const fountainRings: THREE.Mesh[] = [];
  const mainTrafficLights: {
    redMat: THREE.MeshBasicMaterial;
    yellowMat: THREE.MeshBasicMaterial;
    greenMat: THREE.MeshBasicMaterial;
    axisOffset: number;
  }[] = [];
  let ufoGroup: THREE.Group | null = null;
  let rocketExhaust: THREE.Mesh | null = null;

  // =========================================================================
  // 1. VIBRANT SKY DOME, SUN, CLOUDS & LIGHTING
  // =========================================================================
  const skyGeo = new THREE.SphereGeometry(860, 32, 20);
  const skyPos = skyGeo.attributes.position;
  const skyColors = new Float32Array(skyPos.count * 3);
  const zenith = new THREE.Color('#1982ff');
  const midSky = new THREE.Color('#57c7ff');
  const horizon = new THREE.Color('#b6f5ff');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < skyPos.count; i++) {
    const y = skyPos.getY(i);
    const t = THREE.MathUtils.clamp((y + 80) / 760, 0, 1);
    if (t < 0.45) {
      tmpColor.lerpColors(horizon, midSky, t / 0.45);
    } else {
      tmpColor.lerpColors(midSky, zenith, (t - 0.45) / 0.55);
    }
    skyColors[i * 3] = tmpColor.r;
    skyColors[i * 3 + 1] = tmpColor.g;
    skyColors[i * 3 + 2] = tmpColor.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(skyColors, 3));
  const skyMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // Glowing sun disc + halo
  const sunGroup = new THREE.Group();
  sunGroup.position.set(280, 360, -340);
  const sunCore = new THREE.Mesh(
    new THREE.SphereGeometry(32, 20, 20),
    new THREE.MeshBasicMaterial({ color: '#fff8c4', fog: false })
  );
  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(48, 20, 20),
    new THREE.MeshBasicMaterial({
      color: '#ffe066',
      transparent: true,
      opacity: 0.28,
      fog: false,
    })
  );
  sunGroup.add(sunCore, sunHalo);
  group.add(sunGroup);

  // Stylized drifting puffy 3D clouds
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.9,
    metalness: 0,
    emissive: '#d8f3ff',
    emissiveIntensity: 0.18,
  });
  const randCloud = seededRand(777);
  for (let i = 0; i < 28; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + Math.floor(randCloud() * 3);
    for (let p = 0; p < puffs; p++) {
      const r = 10 + randCloud() * 11;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
      puff.position.set((p - puffs / 2) * 11, (randCloud() - 0.5) * 4, (randCloud() - 0.5) * 9);
      puff.scale.set(1.25, 0.72, 1.0);
      cg.add(puff);
    }
    const cx = (randCloud() - 0.5) * 1150;
    const cy = 115 + randCloud() * 75;
    const cz = (randCloud() - 0.5) * 1150;
    cg.position.set(cx, cy, cz);
    group.add(cg);
    clouds.push({ mesh: cg, speed: 3.5 + randCloud() * 5.5, baseZ: cz });
  }

  // Lighting — warm golden sunlight, soft bounce hemisphere, crisp high-res shadows
  const hemiLight = new THREE.HemisphereLight('#c8eaff', '#538d3e', 1.0);
  hemiLight.position.set(0, 200, 0);
  group.add(hemiLight);

  const dirLight = new THREE.DirectionalLight('#fff0cc', 1.55);
  dirLight.position.set(145, 220, 85);
  dirLight.target.position.set(0, 0, -110);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(4096, 4096);
  dirLight.shadow.camera.near = 20;
  dirLight.shadow.camera.far = 680;
  const shadowSize = 270;
  dirLight.shadow.camera.left = -shadowSize;
  dirLight.shadow.camera.right = shadowSize;
  dirLight.shadow.camera.top = shadowSize;
  dirLight.shadow.camera.bottom = -shadowSize;
  dirLight.shadow.bias = -0.0004;
  dirLight.shadow.normalBias = 0.04;
  group.add(dirLight, dirLight.target);

  // =========================================================================
  // 2. MASSIVE 1200 x 1200 GROUND & CLIFF SKIRT
  // =========================================================================
  const worldSize = 1200;
  const grassTex = cloneRepeatedTexture(grassTexture(), 120, 120);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(worldSize, worldSize),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Dramatic rocky cliff walls around the 1200x1200 perimeter dropping into the abyss
  const cliffMat = new THREE.MeshStandardMaterial({ color: '#5c4b3d', roughness: 0.95 });
  const cliffHeight = 140;
  const half = worldSize / 2;
  const cliffSides: [number, number, number, number][] = [
    [0, -half, worldSize, 4],
    [0, half, worldSize, 4],
    [-half, 0, 4, worldSize],
    [half, 0, 4, worldSize],
  ];
  for (const [cx, cz, cw, cd] of cliffSides) {
    const cliff = new THREE.Mesh(new THREE.BoxGeometry(cw, cliffHeight, cd), cliffMat);
    cliff.position.set(cx, -cliffHeight / 2 - 0.1, cz);
    group.add(cliff);
  }

  // =========================================================================
  // 3. ROADS, RAISED CURBS, SIDEWALKS, CROSSWALKS, TRAFFIC LIGHTS & FOUNTAIN
  // =========================================================================
  const roadCurbMat = new THREE.MeshStandardMaterial({ color: '#d5dde6', roughness: 0.84 });
  const addRoadSegment = (
    x: number,
    z: number,
    width: number,
    length: number,
    vertical: boolean,
    withCurbs = false
  ) => {
    const tex = cloneRepeatedTexture(roadTexture(), 1, Math.max(1, Math.round(length / 18)));
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })
    );
    mesh.rotation.x = -Math.PI / 2;
    if (!vertical) mesh.rotation.z = Math.PI / 2;
    mesh.position.set(x, 0.04, z);
    mesh.receiveShadow = true;
    group.add(mesh);

    if (withCurbs) {
      const curbW = 0.5;
      for (const side of [-1, 1]) {
        const offset = side * (width / 2 + curbW / 2);
        const curb = new THREE.Mesh(
          new THREE.BoxGeometry(vertical ? curbW : length, 0.24, vertical ? length : curbW),
          roadCurbMat
        );
        curb.position.set(vertical ? x + offset : x, 0.12, vertical ? z : z + offset);
        curb.receiveShadow = true;
        group.add(curb);
      }
    }
  };

  // Main North-South Boulevard from Starter Zone through Boomtown to Megacorp & North Pole
  addRoadSegment(0, -145, 16, 360, true, true);
  // East-West Cross Boulevards
  addRoadSegment(0, -55, 14, 240, false, true);
  addRoadSegment(0, -125, 14, 240, false, true);
  addRoadSegment(0, -195, 14, 260, false, true);
  addRoadSegment(0, -265, 14, 300, false, true);
  // Outer Exploration Highways (East, West, South)
  addRoadSegment(270, -55, 12, 300, false, false);
  addRoadSegment(-250, -125, 12, 280, false, false);
  addRoadSegment(0, 260, 12, 460, true, false);

  // Crosswalk stripes & traffic lights at major Boomtown intersections
  const crosswalkMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 });
  const tlPoleMat = new THREE.MeshStandardMaterial({
    color: '#262c38',
    metalness: 0.55,
    roughness: 0.4,
  });
  const tlBoxMat = new THREE.MeshStandardMaterial({ color: '#1a1e26', roughness: 0.5 });

  const addMainCrosswalk = (cx: number, cz: number, roadW: number, verticalRoad: boolean) => {
    const stripes = 6;
    const spacing = (roadW - 1.6) / stripes;
    for (let i = 0; i < stripes; i++) {
      const off = -((stripes - 1) * spacing) / 2 + i * spacing;
      const stripe = new THREE.Mesh(
        new THREE.PlaneGeometry(verticalRoad ? spacing * 0.56 : 3.2, verticalRoad ? 3.2 : spacing * 0.56),
        crosswalkMat
      );
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(verticalRoad ? cx + off : cx, 0.058, verticalRoad ? cz : cz + off);
      group.add(stripe);
    }
  };

  const addMainTrafficLight = (x: number, z: number, rotY: number, axisOffset: number) => {
    const tl = new THREE.Group();
    tl.position.set(x, 0, z);
    tl.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.8, 8), tlPoleMat);
    pole.position.y = 3.4;
    pole.castShadow = true;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5.2, 8), tlPoleMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(2.5, 6.5, 0);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.8, 0.56), tlBoxMat);
    box.position.set(4.1, 5.85, 0);

    const redMat = new THREE.MeshBasicMaterial({ color: '#ff2a2a' });
    const yellowMat = new THREE.MeshBasicMaterial({ color: '#3d320c' });
    const greenMat = new THREE.MeshBasicMaterial({ color: '#0d3b1e' });

    const r = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 8), redMat);
    r.position.set(4.1, 6.32, 0.25);
    const y = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 8), yellowMat);
    y.position.set(4.1, 5.85, 0.25);
    const g = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 8), greenMat);
    g.position.set(4.1, 5.38, 0.25);

    tl.add(pole, arm, box, r, y, g);
    group.add(tl);
    mainTrafficLights.push({ redMat, yellowMat, greenMat, axisOffset });
  };

  for (const iz of [-55, -125, -195, -265]) {
    addMainCrosswalk(0, iz - 9.5, 16, true);
    addMainCrosswalk(0, iz + 9.5, 16, true);
    addMainCrosswalk(-10.5, iz, 14, false);
    addMainCrosswalk(10.5, iz, 14, false);
    addMainTrafficLight(-9.5, iz + 8.5, 0, 0);
    addMainTrafficLight(9.5, iz - 8.5, Math.PI, 0);
    addMainTrafficLight(9.5, iz + 8.5, Math.PI / 2, 1);
  }

  // Sidewalk blocks around Boomtown
  const sidewalkTex = cloneRepeatedTexture(sidewalkTexture(), 44, 44);
  const cityPlaza = new THREE.Mesh(
    new THREE.BoxGeometry(260, 0.16, 250),
    new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.82 })
  );
  cityPlaza.position.set(0, -0.05, -160);
  cityPlaza.receiveShadow = true;
  group.add(cityPlaza);

  // Starter Zone warm dirt/stone patio around Shed
  const starterPad = new THREE.Mesh(
    new THREE.CylinderGeometry(20, 21, 0.12, 24),
    new THREE.MeshStandardMaterial({ color: '#d8c59e', roughness: 0.95 })
  );
  starterPad.position.set(0, 0.01, -4);
  starterPad.receiveShadow = true;
  group.add(starterPad);

  // Central Fountain Plaza (at 0, 0, -78)
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(0, 0, -78);
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#e6edf5', roughness: 0.7 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#20d6ff',
    emissive: '#0899cc',
    emissiveIntensity: 0.35,
    roughness: 0.18,
    metalness: 0.1,
  });

  const basin = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.8, 1.1, 20), stoneMat);
  basin.position.y = 0.55;
  basin.castShadow = true;
  basin.receiveShadow = true;
  const basinWater = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 0.25, 20), waterMat);
  basinWater.position.y = 1.02;
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 2.8, 12), stoneMat);
  tier1.position.y = 2.0;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 1.2, 0.8, 16), stoneMat);
  bowl.position.y = 3.5;
  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 1.6, 12), stoneMat);
  tier2.position.y = 4.4;
  fountainGroup.add(basin, basinWater, tier1, bowl, tier2);

  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.9 + i * 0.65, 0.14, 8, 20),
      new THREE.MeshBasicMaterial({ color: '#9cf4ff', transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 5.2 - i * 1.0;
    fountainGroup.add(ring);
    fountainRings.push(ring);
  }
  group.add(fountainGroup);
  addBoxCollider(colliders, 0, 1.5, -78, 13, 3, 13);

  // =========================================================================
  // 4. HELPER FOR STYLIZED BUILDINGS & ENTERABLE PORTALS
  // =========================================================================
  const addEntrancePortal = (
    id: BuildingId,
    name: string,
    x: number,
    z: number,
    accentColor: string,
    facingYaw = 0
  ) => {
    const portalGroup = new THREE.Group();
    portalGroup.position.set(x, 0, z);
    portalGroup.rotation.y = facingYaw;

    // Glowing floor pad
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.3, 0.16, 20),
      new THREE.MeshStandardMaterial({
        color: '#22ff88',
        emissive: '#00d966',
        emissiveIntensity: 0.65,
        roughness: 0.3,
      })
    );
    pad.position.y = 0.08;
    portalGroup.add(pad);

    // Floating animated ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.85, 0.12, 10, 24),
      new THREE.MeshBasicMaterial({ color: '#ffe64d' })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.45;
    portalGroup.add(ring);
    portalRings.push(ring);

    // Glowing doorway panel
    const doorGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 3.8),
      new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
    );
    doorGlow.position.set(0, 2.0, -0.35);
    portalGroup.add(doorGlow);

    group.add(portalGroup);

    interactables.push({
      id: `enter_${id}`,
      type: 'enter_building',
      label: `Enter ${name}`,
      sublabel: 'Press E to Go Inside',
      x,
      y: 0,
      z,
      radius: 3.4,
      buildingId: id,
    });
  };

  interface BuildingConfig {
    id: BuildingId;
    name: string;
    signText: string;
    x: number;
    z: number;
    width: number;
    depth: number;
    height: number;
    wallMat: THREE.Material;
    roofColor: string;
    signBg: string;
    signTextColor: string;
    accentColor: string;
    pitchedRoof?: boolean;
    pillars?: boolean;
    awningColor?: string;
    goldTrim?: boolean;
  }

  const createBuilding = (cfg: BuildingConfig) => {
    const bg = new THREE.Group();
    bg.position.set(cfg.x, 0, cfg.z);

    // Main body
    const body = new THREE.Mesh(new THREE.BoxGeometry(cfg.width, cfg.height, cfg.depth), cfg.wallMat);
    body.position.y = cfg.height / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    bg.add(body);

    // Roof
    if (cfg.pitchedRoof) {
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(cfg.width, cfg.depth) * 0.78, cfg.height * 0.65, 4),
        new THREE.MeshStandardMaterial({ color: cfg.roofColor, roughness: 0.75 })
      );
      roof.position.y = cfg.height + cfg.height * 0.32;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      bg.add(roof);
    } else {
      const roofTrim = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.width + 0.9, 1.0, cfg.depth + 0.9),
        new THREE.MeshStandardMaterial({
          color: cfg.roofColor,
          roughness: 0.5,
          metalness: cfg.goldTrim ? 0.65 : 0.15,
        })
      );
      roofTrim.position.y = cfg.height + 0.5;
      roofTrim.castShadow = true;
      bg.add(roofTrim);
    }

    // Optional gold trim bands (Megacorp)
    if (cfg.goldTrim) {
      const goldMat = new THREE.MeshStandardMaterial({
        color: '#ffd000',
        metalness: 0.8,
        roughness: 0.2,
        emissive: '#aa7700',
        emissiveIntensity: 0.25,
      });
      for (let h = 10; h < cfg.height; h += 10) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(cfg.width + 0.6, 0.8, cfg.depth + 0.6), goldMat);
        band.position.y = h;
        bg.add(band);
      }
      // Crown spire on top
      const spire = new THREE.Mesh(new THREE.ConeGeometry(4.5, 11, 6), goldMat);
      spire.position.y = cfg.height + 6.5;
      bg.add(spire);
    }

    // Optional classical pillars (City Hall)
    if (cfg.pillars) {
      const pillarMat = new THREE.MeshStandardMaterial({ color: '#f6f8fc', roughness: 0.55 });
      const frontZ = cfg.depth / 2 + 1.2;
      for (let px = -cfg.width * 0.38; px <= cfg.width * 0.38; px += cfg.width * 0.25) {
        if (Math.abs(px) < 1.8) continue;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, cfg.height * 0.85, 12), pillarMat);
        pillar.position.set(px, cfg.height * 0.425, frontZ);
        pillar.castShadow = true;
        bg.add(pillar);
      }
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(cfg.width * 0.28, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: '#ffd23f', metalness: 0.65, roughness: 0.28 })
      );
      dome.position.y = cfg.height + 0.8;
      bg.add(dome);
    }

    // Stylized front windows
    if (cfg.height >= 7 && !cfg.goldTrim) {
      const winMat = new THREE.MeshStandardMaterial({
        color: '#8cecff',
        emissive: '#2da4d4',
        emissiveIntensity: 0.28,
        roughness: 0.2,
      });
      const winRows = Math.min(3, Math.floor((cfg.height - 4) / 3.5));
      for (let r = 0; r < winRows; r++) {
        for (const side of [-1, 1]) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.8, 0.25), winMat);
          win.position.set(side * (cfg.width * 0.29), 3.2 + r * 3.4, cfg.depth / 2 + 0.12);
          bg.add(win);
        }
      }
    }

    // Optional striped awning above doorway
    if (cfg.awningColor) {
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 0.6, 2.2),
        new THREE.MeshStandardMaterial({ color: cfg.awningColor, roughness: 0.6 })
      );
      awning.position.set(0, 4.4, cfg.depth / 2 + 1.1);
      awning.rotation.x = 0.22;
      bg.add(awning);
    }

    // Dark recessed doorway frame
    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 4.2, 0.4),
      new THREE.MeshStandardMaterial({ color: '#1b202c', roughness: 0.5 })
    );
    doorFrame.position.set(0, 2.1, cfg.depth / 2 + 0.15);
    bg.add(doorFrame);

    // Bold readable Neon Sign on front facade
    const signW = Math.min(cfg.width - 1, 13);
    const signH = signW * 0.31;
    const signTex = neonSignTexture(cfg.signText, cfg.signBg, cfg.signTextColor, cfg.accentColor);
    const signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(signW, signH, 0.45),
      [
        new THREE.MeshStandardMaterial({ color: '#1c2230' }),
        new THREE.MeshStandardMaterial({ color: '#1c2230' }),
        new THREE.MeshStandardMaterial({ color: '#1c2230' }),
        new THREE.MeshStandardMaterial({ color: '#1c2230' }),
        new THREE.MeshStandardMaterial({
          map: signTex,
          emissiveMap: signTex,
          emissive: '#ffffff',
          emissiveIntensity: 0.45,
          roughness: 0.3,
        }),
        new THREE.MeshStandardMaterial({ color: '#1c2230' }),
      ]
    );
    signMesh.position.set(0, Math.min(cfg.height - 1.2, 7.2), cfg.depth / 2 + 0.35);
    bg.add(signMesh);

    group.add(bg);

    // Building AABB collider (allows landing on rooftops with Jump Pads!)
    addBoxCollider(colliders, cfg.x, cfg.height / 2, cfg.z, cfg.width, cfg.height, cfg.depth);

    const doorX = cfg.x;
    const doorZ = cfg.z + cfg.depth / 2 + 2.2;
    addEntrancePortal(cfg.id, cfg.name, doorX, doorZ, cfg.accentColor, 0);

    buildings.push({
      id: cfg.id,
      name: cfg.name,
      x: cfg.x,
      z: cfg.z,
      width: cfg.width,
      depth: cfg.depth,
      height: cfg.height,
      doorX,
      doorZ,
      accentColor: cfg.accentColor,
    });
  };

  // =========================================================================
  // 5. ALL 12 ENTERABLE STYLIZED 3D BUILDINGS
  // =========================================================================
  // 1) Starter Wooden Shed (0, 0, -18)
  createBuilding({
    id: 'shed',
    name: 'My Wooden Shed',
    signText: 'MY SHED',
    x: 0,
    z: -18,
    width: 10,
    depth: 9,
    height: 5.5,
    wallMat: new THREE.MeshStandardMaterial({
      map: cloneRepeatedTexture(woodPlankTexture('#a86939'), 2, 1.5),
      roughness: 0.85,
    }),
    roofColor: '#9e3828',
    signBg: '#472713',
    signTextColor: '#fff5cc',
    accentColor: '#ffbe0b',
    pitchedRoof: true,
  });
  // Warm lantern next to Shed doorway
  const lanternPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.18, 3.2, 8),
    new THREE.MeshStandardMaterial({ color: '#3b2414' })
  );
  lanternPost.position.set(3.4, 1.6, -12.6);
  const lanternBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 10, 10),
    new THREE.MeshBasicMaterial({ color: '#ffe66d' })
  );
  lanternBulb.position.set(3.4, 3.3, -12.6);
  const lanternLight = new THREE.PointLight('#ffcf66', 2.2, 18);
  lanternLight.position.set(3.4, 3.3, -12.6);
  group.add(lanternPost, lanternBulb, lanternLight);

  // 2) Tool & Secret Shop (32, 0, -45)
  createBuilding({
    id: 'tool_shop',
    name: 'Tools & Secret Shop',
    signText: 'TOOLS & SECRET SHOP',
    x: 32,
    z: -45,
    width: 16,
    depth: 13,
    height: 9,
    wallMat: new THREE.MeshStandardMaterial({
      map: cloneRepeatedTexture(brickTexture('#d4603a'), 3, 2),
      roughness: 0.8,
    }),
    roofColor: '#264653',
    signBg: '#1d3557',
    signTextColor: '#ffffff',
    accentColor: '#ffbe0b',
    awningColor: '#e63946',
  });

  // 3) Supermarket (-45, 0, -85)
  createBuilding({
    id: 'supermarket',
    name: 'Supermarket',
    signText: 'SUPERMARKET',
    x: -45,
    z: -85,
    width: 22,
    depth: 16,
    height: 10,
    wallMat: new THREE.MeshStandardMaterial({ color: '#f1faee', roughness: 0.7 }),
    roofColor: '#2a9d8f',
    signBg: '#1b6b59',
    signTextColor: '#ffffff',
    accentColor: '#52ff9b',
    awningColor: '#2ec4b6',
  });

  // 4) Lumber Mill (55, 0, -95)
  createBuilding({
    id: 'lumber',
    name: 'Lumber Mill',
    signText: 'LUMBER MILL',
    x: 55,
    z: -95,
    width: 18,
    depth: 15,
    height: 9,
    wallMat: new THREE.MeshStandardMaterial({
      map: cloneRepeatedTexture(woodPlankTexture('#8c5327'), 3, 2),
      roughness: 0.88,
    }),
    roofColor: '#4f772d',
    signBg: '#3c2411',
    signTextColor: '#ffe8a3',
    accentColor: '#80ed99',
    pitchedRoof: true,
  });

  // 5) 5-Star Restaurant (-50, 0, -145)
  createBuilding({
    id: 'restaurant',
    name: '5-Star Restaurant',
    signText: '5-STAR RESTAURANT',
    x: -50,
    z: -145,
    width: 20,
    depth: 16,
    height: 10,
    wallMat: new THREE.MeshStandardMaterial({
      map: cloneRepeatedTexture(brickTexture('#b83343'), 3, 2),
      roughness: 0.75,
    }),
    roofColor: '#2b2d42',
    signBg: '#3b0d18',
    signTextColor: '#fff0d4',
    accentColor: '#ff5e7e',
    awningColor: '#ffbe0b',
  });

  // 6) Mining Co. (65, 0, -155)
  createBuilding({
    id: 'mining',
    name: 'Mining Co.',
    signText: 'MINING CO.',
    x: 65,
    z: -155,
    width: 20,
    depth: 16,
    height: 10,
    wallMat: new THREE.MeshStandardMaterial({ color: '#5c677d', roughness: 0.88 }),
    roofColor: '#ff9f1c',
    signBg: '#222831',
    signTextColor: '#ffd166',
    accentColor: '#00f5d4',
  });

  // 7) Art Studio (-65, 0, -205)
  createBuilding({
    id: 'art',
    name: 'Art Studio',
    signText: 'ART STUDIO',
    x: -65,
    z: -205,
    width: 18,
    depth: 15,
    height: 10,
    wallMat: new THREE.MeshStandardMaterial({ color: '#fff4e6', roughness: 0.6 }),
    roofColor: '#9b5de5',
    signBg: '#3a0ca3',
    signTextColor: '#ffffff',
    accentColor: '#f72585',
    awningColor: '#f15bb5',
  });

  // 8) Builders HQ (70, 0, -215)
  createBuilding({
    id: 'construction',
    name: 'Builders HQ',
    signText: 'BUILDERS HQ',
    x: 70,
    z: -215,
    width: 20,
    depth: 16,
    height: 12,
    wallMat: new THREE.MeshStandardMaterial({ color: '#e9c46a', roughness: 0.75 }),
    roofColor: '#f4a261',
    signBg: '#264653',
    signTextColor: '#ffd500',
    accentColor: '#ff9f1c',
  });

  // 9) CEO Office Tower (0, 0, -170) — tall glossy glass skyscraper
  createBuilding({
    id: 'office_tower',
    name: 'CEO Office Tower',
    signText: 'CEO OFFICE TOWER',
    x: 0,
    z: -170,
    width: 22,
    depth: 20,
    height: 44,
    wallMat: new THREE.MeshStandardMaterial({
      map: cloneRepeatedTexture(skyscraperGlassTexture('#1c99c9'), 3, 6),
      roughness: 0.22,
      metalness: 0.45,
    }),
    roofColor: '#14213d',
    signBg: '#0b1d3a',
    signTextColor: '#7ce8ff',
    accentColor: '#00f5d4',
  });

  // 10) Business Registry & City Hall (0, 0, -110)
  createBuilding({
    id: 'city_hall',
    name: 'Business Registry & City Hall',
    signText: 'CITY HALL & REGISTRY',
    x: 0,
    z: -110,
    width: 24,
    depth: 16,
    height: 13,
    wallMat: new THREE.MeshStandardMaterial({ color: '#eef2f7', roughness: 0.65 }),
    roofColor: '#3d5a80',
    signBg: '#1d3557',
    signTextColor: '#ffffff',
    accentColor: '#ffd166',
    pillars: true,
  });

  // 11) Rocket & Rover Spaceport (115, 0, -260)
  createBuilding({
    id: 'rocket',
    name: 'Rocket & Rover Spaceport',
    signText: 'ROCKET & ROVER SPACEPORT',
    x: 115,
    z: -260,
    width: 24,
    depth: 18,
    height: 13,
    wallMat: new THREE.MeshStandardMaterial({ color: '#dbe4ee', roughness: 0.45, metalness: 0.25 }),
    roofColor: '#1b263b',
    signBg: '#0d1b2a',
    signTextColor: '#ffffff',
    accentColor: '#00e5ff',
  });

  // Tall 3D Rocket on Launchpad + Mars Rover right beside the Spaceport!
  const launchpad = new THREE.Group();
  launchpad.position.set(142, 0, -260);
  const padBase = new THREE.Mesh(
    new THREE.CylinderGeometry(11, 12.5, 1.2, 16),
    new THREE.MeshStandardMaterial({ color: '#4a5568', roughness: 0.85 })
  );
  padBase.position.y = 0.6;
  launchpad.add(padBase);

  const rocketBody = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.0, 22, 18),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3, metalness: 0.2 })
  );
  rocketBody.position.y = 14;
  rocketBody.castShadow = true;
  const rocketNose = new THREE.Mesh(
    new THREE.ConeGeometry(2.6, 6.5, 18),
    new THREE.MeshStandardMaterial({ color: '#ef233c', roughness: 0.35 })
  );
  rocketNose.position.y = 28.2;
  const rocketStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(2.72, 2.72, 2.6, 18),
    new THREE.MeshStandardMaterial({ color: '#ef233c', roughness: 0.35 })
  );
  rocketStripe.position.y = 20;
  const rocketWindow = new THREE.Mesh(
    new THREE.SphereGeometry(1.1, 12, 12),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.4 })
  );
  rocketWindow.position.set(0, 17, 2.3);
  launchpad.add(rocketBody, rocketNose, rocketStripe, rocketWindow);

  // Rocket fins
  const finMat = new THREE.MeshStandardMaterial({ color: '#ef233c', roughness: 0.4 });
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.5, 3.2), finMat);
    const angle = (i * Math.PI) / 2;
    fin.position.set(Math.sin(angle) * 3.2, 5.2, Math.cos(angle) * 3.2);
    fin.rotation.y = angle;
    launchpad.add(fin);
  }

  // Glowing rocket thruster exhaust
  rocketExhaust = new THREE.Mesh(
    new THREE.ConeGeometry(2.2, 4.2, 12),
    new THREE.MeshBasicMaterial({ color: '#ff9500', transparent: true, opacity: 0.85 })
  );
  rocketExhaust.rotation.x = Math.PI;
  rocketExhaust.position.y = 2.0;
  launchpad.add(rocketExhaust);

  // Launch gantry tower
  const gantry = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 26, 2.2),
    new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.6 })
  );
  gantry.position.set(-7.5, 13, 0);
  gantry.castShadow = true;
  launchpad.add(gantry);
  group.add(launchpad);
  addBoxCollider(colliders, 142, 14, -260, 7, 28, 7);

  // Mars Rover parked beside Spaceport
  const rover = new THREE.Group();
  rover.position.set(130, 0, -242);
  const roverBody = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 1.8, 5.5),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 })
  );
  roverBody.position.y = 1.9;
  const roverSolar = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.2, 2.6),
    new THREE.MeshStandardMaterial({ color: '#1d4ed8', metalness: 0.6, roughness: 0.2 })
  );
  roverSolar.position.y = 3.0;
  const roverCamMast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 2.0, 8),
    new THREE.MeshStandardMaterial({ color: '#94a3b8' })
  );
  roverCamMast.position.set(0, 3.6, 1.8);
  rover.add(roverBody, roverSolar, roverCamMast);
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });
  for (const wx of [-2.4, 2.4]) {
    for (const wz of [-2.0, 0, 2.0]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.6, 12), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.85, wz);
      rover.add(w);
    }
  }
  group.add(rover);

  // Launchpad secret console interactable
  interactables.push({
    id: 'secret_launchpad_console',
    type: 'secret_pathway',
    label: 'Rocket Launch Console',
    sublabel: 'Press E to Inspect Launch Sequence',
    x: 134,
    y: 0,
    z: -254,
    radius: 3.5,
    pathwayId: 'launchpad_console',
  });

  // 12) Mega-Corp Skyscraper (0, 0, -280)
  createBuilding({
    id: 'megacorp',
    name: 'Mega-Corp Skyscraper',
    signText: 'MEGA-CORP SKYSCRAPER',
    x: 0,
    z: -280,
    width: 28,
    depth: 24,
    height: 62,
    wallMat: new THREE.MeshStandardMaterial({
      map: cloneRepeatedTexture(skyscraperGlassTexture('#132a4f'), 4, 8),
      roughness: 0.2,
      metalness: 0.6,
    }),
    roofColor: '#ffd000',
    signBg: '#12131c',
    signTextColor: '#ffd700',
    accentColor: '#ffbe0b',
    goldTrim: true,
  });

  // =========================================================================
  // 6. STARTER ZONE INTERACTIVE WORK SPOTS (RIGHT OUTSIDE THE SHED!)
  // =========================================================================
  // Shovel spot: Dirt & Sparkling Gem Digging Mound
  const moundGroup = new THREE.Group();
  moundGroup.position.set(-10, 0, -6);
  const dirtMound = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#7f4f24', roughness: 0.95 })
  );
  moundGroup.add(dirtMound);
  const gemMat = new THREE.MeshStandardMaterial({
    color: '#00f5d4',
    emissive: '#00b4d8',
    emissiveIntensity: 0.6,
    roughness: 0.15,
  });
  for (let i = 0; i < 4; i++) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), gemMat);
    gem.position.set(Math.cos(i * 1.6) * 1.1, 1.5 + (i % 2) * 0.4, Math.sin(i * 1.6) * 1.1);
    moundGroup.add(gem);
    spinningProps.push({ mesh: gem, speed: 1.8 });
  }
  group.add(moundGroup);
  interactables.push({
    id: 'work_starter_shovel',
    type: 'work_spot',
    label: 'Gem Digging Mound',
    sublabel: 'Swing Shovel (Click / E) for Cash!',
    x: -10,
    y: 0,
    z: -6,
    radius: 3.8,
    toolId: 'shovel',
  });

  // Axe spot: Stylized Pine Tree Stump & Chopping Grove
  const stumpGroup = new THREE.Group();
  stumpGroup.position.set(10, 0, -6);
  const stump = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.4, 1.4, 10),
    new THREE.MeshStandardMaterial({ color: '#8d5524', roughness: 0.9 })
  );
  stump.position.y = 0.7;
  const stumpTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.05, 0.1, 10),
    new THREE.MeshStandardMaterial({ color: '#e6be8a', roughness: 0.85 })
  );
  stumpTop.position.y = 1.42;
  stumpGroup.add(stump, stumpTop);
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 2.2, 8),
      new THREE.MeshStandardMaterial({ color: '#7f4f24', roughness: 0.9 })
    );
    log.rotation.z = Math.PI / 2;
    log.position.set(2.0, 0.35 + (i === 2 ? 0.55 : 0), (i === 2 ? 0 : (i - 0.5) * 0.75));
    stumpGroup.add(log);
  }
  group.add(stumpGroup);
  interactables.push({
    id: 'work_starter_axe',
    type: 'work_spot',
    label: 'Timber Chopping Stump',
    sublabel: 'Swing Axe (Click / E) for Cash!',
    x: 10,
    y: 0,
    z: -6,
    radius: 3.8,
    toolId: 'axe',
  });

  // Fork spot: Starter Food Cart
  const foodCart = new THREE.Group();
  foodCart.position.set(-10, 0, 6);
  const cartBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.6, 2.0),
    new THREE.MeshStandardMaterial({ color: '#ff595e', roughness: 0.5 })
  );
  cartBase.position.y = 1.1;
  const cartTop = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.35, 2.4),
    new THREE.MeshStandardMaterial({ color: '#ffca3a', roughness: 0.5 })
  );
  cartTop.position.y = 3.2;
  for (const px of [-1.4, 1.4]) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 1.6, 8),
      new THREE.MeshStandardMaterial({ color: '#f8fafc' })
    );
    pole.position.set(px, 2.4, 0.8);
    foodCart.add(pole);
  }
  foodCart.add(cartBase, cartTop);
  group.add(foodCart);
  interactables.push({
    id: 'work_starter_fork',
    type: 'work_spot',
    label: 'Starter Food Cart',
    sublabel: 'Use Fork (Click / E) to Serve & Earn!',
    x: -10,
    y: 0,
    z: 6,
    radius: 3.8,
    toolId: 'fork',
  });

  // Spoon spot: Golden Soup Kettle Stand
  const soupStand = new THREE.Group();
  soupStand.position.set(10, 0, 6);
  const kettle = new THREE.Mesh(
    new THREE.SphereGeometry(1.25, 14, 12),
    new THREE.MeshStandardMaterial({ color: '#2b2d42', metalness: 0.55, roughness: 0.4 })
  );
  kettle.position.y = 1.2;
  const soupSurface = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.05, 0.15, 14),
    new THREE.MeshStandardMaterial({ color: '#ffb703', emissive: '#fb8500', emissiveIntensity: 0.35 })
  );
  soupSurface.position.y = 1.9;
  soupStand.add(kettle, soupSurface);
  group.add(soupStand);
  interactables.push({
    id: 'work_starter_spoon',
    type: 'work_spot',
    label: 'Golden Soup Kettle',
    sublabel: 'Use Spoon (Click / E) to Scoop & Earn!',
    x: 10,
    y: 0,
    z: 6,
    radius: 3.8,
    toolId: 'spoon',
  });

  // =========================================================================
  // 7. JUMP PADS, SPEED BOOST PADS & GOLDEN CASH CRATES
  // =========================================================================
  const addJumpPad = (x: number, y: number, z: number, launchVy = 28) => {
    const jp = new THREE.Group();
    jp.position.set(x, y, z);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.4, 0.38, 16),
      new THREE.MeshStandardMaterial({ color: '#1b263b', roughness: 0.5 })
    );
    base.position.y = 0.19;
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.55, 0.42, 16),
      new THREE.MeshStandardMaterial({
        color: '#00f5ff',
        emissive: '#00d9ff',
        emissiveIntensity: 0.9,
      })
    );
    core.position.y = 0.24;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.65, 0.12, 8, 20),
      new THREE.MeshBasicMaterial({ color: '#9cf6ff' })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.65;
    jp.add(base, core, ring);
    group.add(jp);
    jumpPadRings.push(ring);
    jumpPads.push({ x, y, z, radius: 2.3, launchVy });
  };

  // Ground jump pads & rooftop chain!
  addJumpPad(15, 0, -24, 28);
  addJumpPad(-16, 0, -78, 30);
  addJumpPad(16, 0, -142, 34);
  addJumpPad(95, 0, -248, 32);
  addJumpPad(-20, 0, -250, 36);
  // Rooftop Jump Pad Chain on Supermarket -> Office Tower -> Megacorp!
  addJumpPad(-45, 10, -85, 36);
  addJumpPad(0, 44, -170, 38);

  interactables.push({
    id: 'secret_rooftop_chain',
    type: 'secret_pathway',
    label: 'Skyline Jump-Pad Crown',
    sublabel: 'Press E to Claim Rooftop Secret!',
    x: 0,
    y: 62,
    z: -280,
    radius: 5.5,
    pathwayId: 'rooftop_jumppad_chain',
  });

  // Glowing Yellow Speed Boost Pads along roads & outer highways
  const addSpeedPad = (x: number, z: number, rotY = 0) => {
    const sp = new THREE.Group();
    sp.position.set(x, 0.08, z);
    sp.rotation.y = rotY;
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.12, 6.0),
      new THREE.MeshStandardMaterial({
        color: '#ffe600',
        emissive: '#ffaa00',
        emissiveIntensity: 0.7,
      })
    );
    sp.add(pad);
    const arrowMat = new THREE.MeshBasicMaterial({ color: '#111111' });
    for (let i = -1; i <= 1; i++) {
      const chev = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.45), arrowMat);
      chev.position.z = i * 1.6;
      sp.add(chev);
    }
    group.add(sp);
    speedPads.push({ x, y: 0, z, radius: 3.4, boostMultiplier: 2.15 });
  };

  addSpeedPad(0, -40, 0);
  addSpeedPad(0, -230, 0);
  addSpeedPad(180, -55, Math.PI / 2);
  addSpeedPad(320, -55, Math.PI / 2);
  addSpeedPad(-180, -125, Math.PI / 2);
  addSpeedPad(-310, -125, Math.PI / 2);
  addSpeedPad(0, 140, 0);
  addSpeedPad(0, 340, 0);
  addSpeedPad(0, -360, 0);

  // Golden Cash Crates scattered for exploration rewards
  const cratePositions: [number, number, number][] = [
    [-26, 0, -28],
    [48, 0, -68],
    [-78, 0, -168],
    [94, 0, -185],
    [0, 13, -110], // City Hall roof!
    [-120, 0, -245],
    [260, 0, -90],
    [-250, 0, -40],
    [60, 0, 180],
    [-190, 0, 210],
  ];
  const crateMat = new THREE.MeshStandardMaterial({
    color: '#ffd000',
    metalness: 0.72,
    roughness: 0.25,
    emissive: '#b57800',
    emissiveIntensity: 0.35,
  });
  cratePositions.forEach(([cx, cy, cz], idx) => {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.7), crateMat);
    crate.position.set(cx, cy + 1.1, cz);
    crate.castShadow = true;
    group.add(crate);
    spinningProps.push({ mesh: crate, speed: 1.4, bobAmp: 0.25, baseY: cy + 1.1 });

    interactables.push({
      id: `cash_crate_${idx}`,
      type: 'cash_crate',
      label: 'Golden Cash Crate',
      sublabel: 'Press E to Collect Bonus Cash!',
      x: cx,
      y: cy,
      z: cz,
      radius: 3.0,
    });
  });

  // =========================================================================
  // 8. CITY DETAILS: STREET LAMPS, BENCHES, PARKED CARS & STYLIZED TREES
  // =========================================================================
  // Street lamps along main boulevard
  const lampPostMat = new THREE.MeshStandardMaterial({ color: '#2b3240', metalness: 0.5, roughness: 0.4 });
  const lampGlobeMat = new THREE.MeshBasicMaterial({ color: '#fff4b8' });
  for (let z = -35; z >= -255; z -= 36) {
    for (const side of [-10.5, 10.5]) {
      const lamp = new THREE.Group();
      lamp.position.set(side, 0, z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.2, 8), lampPostMat);
      pole.position.y = 3.1;
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 10), lampGlobeMat);
      globe.position.y = 6.4;
      lamp.add(pole, globe);
      group.add(lamp);
    }
  }

  // Park benches around Fountain Plaza
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: '#a86432', roughness: 0.8 });
  const benchOffsets: [number, number, number][] = [
    [-11, -78, Math.PI / 2],
    [11, -78, -Math.PI / 2],
    [0, -67, 0],
    [0, -89, Math.PI],
  ];
  for (const [bx, bz, rot] of benchOffsets) {
    const bench = new THREE.Group();
    bench.position.set(bx, 0, bz);
    bench.rotation.y = rot;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 1.0), benchWoodMat);
    seat.position.y = 0.7;
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 0.18), benchWoodMat);
    back.position.set(0, 1.2, -0.45);
    bench.add(seat, back);
    group.add(bench);
  }

  // Stylized parked cars around Boomtown
  const carColors = ['#ff4d6d', '#3a86ff', '#ffbe0b', '#06d6a0', '#9b5de5', '#fb5607'];
  const carSpots: [number, number, number][] = [
    [-22, -50, Math.PI / 2],
    [22, -62, -Math.PI / 2],
    [-28, -118, Math.PI / 2],
    [32, -132, -Math.PI / 2],
    [-35, -188, Math.PI / 2],
    [40, -202, -Math.PI / 2],
  ];
  carSpots.forEach(([cx, cz, rot], i) => {
    const car = new THREE.Group();
    car.position.set(cx, 0, cz);
    car.rotation.y = rot;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: carColors[i % carColors.length],
      roughness: 0.35,
      metalness: 0.25,
    });
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 5.0), bodyMat);
    lower.position.y = 0.9;
    lower.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 2.5), bodyMat);
    cabin.position.set(0, 1.75, -0.2);
    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 0.65, 2.6),
      new THREE.MeshStandardMaterial({ color: '#9be7ff', roughness: 0.15 })
    );
    windshield.position.set(0, 1.75, -0.2);
    car.add(lower, cabin, windshield);
    for (const wx of [-1.3, 1.3]) {
      for (const wz of [-1.5, 1.5]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.35, 10), wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.45, wz);
        car.add(wheel);
      }
    }
    group.add(car);
    addBoxCollider(colliders, cx, 1.1, cz, 4.8, 2.2, 2.8);
  });

  // =========================================================================
  // 9. OUTER WILDERNESS: INSTANCED PINE & OAK FORESTS, HILLS & CANYONS
  // =========================================================================
  const randWild = seededRand(2026);
  const treeCount = 260;
  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.7, 3.6, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#7a4924', roughness: 0.9 });
  const cone1Geo = new THREE.ConeGeometry(2.8, 5.2, 7);
  const cone2Geo = new THREE.ConeGeometry(2.1, 4.4, 7);
  const pineMat = new THREE.MeshStandardMaterial({ color: '#279948', roughness: 0.85 });
  const pineLightMat = new THREE.MeshStandardMaterial({ color: '#3bc45b', roughness: 0.85 });

  const instTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const instCone1 = new THREE.InstancedMesh(cone1Geo, pineMat, treeCount);
  const instCone2 = new THREE.InstancedMesh(cone2Geo, pineLightMat, treeCount);
  const dummy = new THREE.Object3D();

  let placed = 0;
  let attempts = 0;
  while (placed < treeCount && attempts < 2000) {
    attempts++;
    const tx = (randWild() - 0.5) * 1100;
    const tz = (randWild() - 0.5) * 1100;
    // Keep Starter Zone, Boomtown core, suburban neighborhoods, parks, and main highways clear
    if (tx > -205 && tx < 165 && tz < 75 && tz > -310) continue;
    if (Math.abs(tx) < 22) continue;
    if (Math.abs(tz + 55) < 18 || Math.abs(tz + 125) < 18) continue;
    // Keep special landmarks clear
    if (Math.hypot(tx - 420, tz + 40) < 75) continue;
    if (Math.hypot(tx + 380, tz + 120) < 70) continue;
    if (Math.hypot(tx, tz + 440) < 70) continue;

    const scale = 0.85 + randWild() * 1.15;
    dummy.position.set(tx, 1.8 * scale, tz);
    dummy.scale.setScalar(scale);
    dummy.rotation.y = randWild() * Math.PI * 2;
    dummy.updateMatrix();
    instTrunks.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(tx, 5.2 * scale, tz);
    dummy.updateMatrix();
    instCone1.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(tx, 8.2 * scale, tz);
    dummy.updateMatrix();
    instCone2.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  instTrunks.count = placed;
  instCone1.count = placed;
  instCone2.count = placed;
  group.add(instTrunks, instCone1, instCone2);

  // Scenic Rolling Hills & Terracotta Rocky Canyons in outer wilderness
  const hillMat = new THREE.MeshStandardMaterial({ color: '#3eb84c', roughness: 0.92 });
  const canyonMat = new THREE.MeshStandardMaterial({ color: '#d47448', roughness: 0.9 });
  const hillCoords: [number, number, number, number, boolean][] = [
    [-260, 180, 48, 22, false],
    [280, 210, 56, 26, false],
    [-340, -340, 52, 28, false],
    [340, -330, 58, 30, false],
    [-260, 380, 46, 32, true],
    [-180, 430, 40, 28, true],
    [220, 410, 44, 30, true],
    [380, 300, 50, 26, true],
  ];
  for (const [hx, hz, r, h, isCanyon] of hillCoords) {
    const mesh = isCanyon
      ? new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r, h, 7), canyonMat)
      : new THREE.Mesh(
          new THREE.SphereGeometry(r, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          hillMat
        );
    mesh.position.set(hx, isCanyon ? h / 2 : 0, hz);
    if (!isCanyon) mesh.scale.set(1, h / r, 1);
    group.add(mesh);
  }

  // =========================================================================
  // 10. SPECIAL LANDMARKS & SECRET PATHWAYS
  // =========================================================================
  // A) Harbor / Pirate Dock on far East coast (x ~ 420, z ~ -40)
  const pirateGroup = new THREE.Group();
  pirateGroup.position.set(420, 0, -40);
  const lagoon = new THREE.Mesh(
    new THREE.CylinderGeometry(52, 52, 0.2, 24),
    new THREE.MeshStandardMaterial({ color: '#00b4d8', roughness: 0.2, metalness: 0.15 })
  );
  lagoon.position.set(22, 0.05, 0);
  const pier = new THREE.Mesh(
    new THREE.BoxGeometry(34, 1.0, 9),
    new THREE.MeshStandardMaterial({ map: woodPlankTexture('#8c5327'), roughness: 0.85 })
  );
  pier.position.set(0, 0.6, 0);
  const shipHull = new THREE.Mesh(
    new THREE.BoxGeometry(18, 4.5, 8),
    new THREE.MeshStandardMaterial({ color: '#5c3317', roughness: 0.85 })
  );
  shipHull.position.set(28, 2.2, 0);
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.45, 16, 8),
    new THREE.MeshStandardMaterial({ color: '#7f4f24' })
  );
  mast.position.set(28, 10, 0);
  const sail = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 9, 10),
    new THREE.MeshStandardMaterial({ color: '#1b1d24' })
  );
  sail.position.set(27, 11, 0);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 1.5), crateMat);
  chest.position.set(13, 1.85, 0);
  pirateGroup.add(lagoon, pier, shipHull, mast, sail, chest);
  group.add(pirateGroup);

  interactables.push({
    id: 'secret_pirate_dock',
    type: 'secret_pathway',
    label: 'Pirate Cove Treasure Dock',
    sublabel: 'Press E to Claim Pirate Secret!',
    x: 433,
    y: 1,
    z: -40,
    radius: 4.5,
    pathwayId: 'pirate_cove_dock',
  });

  // B) UFO Crop Circle on far West (x ~ -380, z ~ -120)
  const ufoZone = new THREE.Group();
  ufoZone.position.set(-380, 0, -120);
  const cropMat = new THREE.MeshBasicMaterial({ color: '#80ff00', side: THREE.DoubleSide });
  for (const rad of [10, 18, 26]) {
    const cRing = new THREE.Mesh(new THREE.RingGeometry(rad - 1.2, rad, 32), cropMat);
    cRing.rotation.x = -Math.PI / 2;
    cRing.position.y = 0.08;
    ufoZone.add(cRing);
  }
  ufoGroup = new THREE.Group();
  ufoGroup.position.set(0, 16, 0);
  const saucer = new THREE.Mesh(
    new THREE.CylinderGeometry(5, 11, 2.6, 24),
    new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.75, roughness: 0.2 })
  );
  const ufoDome = new THREE.Mesh(
    new THREE.SphereGeometry(4.8, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#00f5d4', emissive: '#00f5d4', emissiveIntensity: 0.6 })
  );
  ufoDome.position.y = 1.2;
  const tractorBeam = new THREE.Mesh(
    new THREE.ConeGeometry(8.5, 16, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#52ff9b',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
    })
  );
  tractorBeam.position.y = -8;
  ufoGroup.add(saucer, ufoDome, tractorBeam);
  ufoZone.add(ufoGroup);
  group.add(ufoZone);

  interactables.push({
    id: 'secret_ufo_crop',
    type: 'secret_pathway',
    label: 'UFO Crop Circle Beam',
    sublabel: 'Press E to Signal the Aliens!',
    x: -380,
    y: 0,
    z: -120,
    radius: 6.0,
    pathwayId: 'ufo_crop_circle',
  });

  // C) North Pole Snowy Patch (x ~ 0, z ~ -440)
  const northPole = new THREE.Group();
  northPole.position.set(0, 0, -440);
  const snowPatch = new THREE.Mesh(
    new THREE.CylinderGeometry(56, 58, 0.25, 24),
    new THREE.MeshStandardMaterial({ color: '#f4faff', roughness: 0.7 })
  );
  snowPatch.position.y = 0.06;
  const cottage = new THREE.Mesh(
    new THREE.BoxGeometry(12, 7, 10),
    new THREE.MeshStandardMaterial({ color: '#d62828', roughness: 0.7 })
  );
  cottage.position.set(0, 3.5, 0);
  const snowRoof = new THREE.Mesh(
    new THREE.ConeGeometry(9.6, 5.2, 4),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 })
  );
  snowRoof.position.set(0, 9.6, 0);
  snowRoof.rotation.y = Math.PI / 4;
  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 6.5, 2.4),
    new THREE.MeshStandardMaterial({ map: brickTexture('#b5382c') })
  );
  chimney.position.set(4.5, 5.5, 2);
  northPole.add(snowPatch, cottage, snowRoof, chimney);
  group.add(northPole);

  interactables.push({
    id: 'secret_north_pole',
    type: 'secret_pathway',
    label: 'North Pole Santa Chimney',
    sublabel: 'Press E to Peek Down the Chimney!',
    x: 4.5,
    y: 0,
    z: -435,
    radius: 5.5,
    pathwayId: 'north_pole_chimney',
  });

  // D) City Secret Alleys (Alley Glitch Portal, Bank Heist Alley, Syndicate HQ Gate)
  const addSecretBeacon = (
    id: string,
    pathwayId: WorldInteractable['pathwayId'],
    label: string,
    x: number,
    z: number,
    color: string
  ) => {
    const beacon = new THREE.Mesh(
      new THREE.TorusGeometry(1.7, 0.22, 10, 20),
      new THREE.MeshBasicMaterial({ color })
    );
    beacon.position.set(x, 2.0, z);
    group.add(beacon);
    spinningProps.push({ mesh: beacon, speed: 2.2 });

    interactables.push({
      id,
      type: 'secret_pathway',
      label,
      sublabel: 'Press E to Enter Secret Pathway',
      x,
      y: 0,
      z,
      radius: 3.4,
      pathwayId,
    });
  };

  addSecretBeacon(
    'secret_alley_glitch',
    'alley_glitch_portal',
    'Glitching Back-Alley Portal',
    -82,
    -118,
    '#d946ef'
  );
  addSecretBeacon(
    'secret_bank_heist',
    'bank_heist_alley',
    'Shady Bank Heist Alley',
    34,
    -175,
    '#facc15'
  );
  addSecretBeacon(
    'secret_syndicate_gate',
    'syndicate_hq_gate',
    'Shadow Syndicate Secret Gate',
    -140,
    -290,
    '#ef4444'
  );

  // =========================================================================
  // 11. WORLD EDGE CLIFF HAZARD SIGNS (|x| >= 575 or |z| >= 575)
  // =========================================================================
  const warnTex = warningSignTexture('DANGER: WORLD EDGE — JUMP OFF FOR 1,000m DROP!');
  const warnFrontMat = new THREE.MeshStandardMaterial({
    map: warnTex,
    emissiveMap: warnTex,
    emissive: '#ffffff',
    emissiveIntensity: 0.25,
    roughness: 0.4,
  });
  const warnBackMat = new THREE.MeshStandardMaterial({ color: '#1c1f26', roughness: 0.7 });
  const signPostMat = new THREE.MeshStandardMaterial({ color: '#333a45', metalness: 0.4 });

  const addWarningBillboard = (x: number, z: number, rotY: number) => {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    sg.rotation.y = rotY;
    const board = new THREE.Mesh(new THREE.BoxGeometry(14, 6.2, 0.5), [
      warnBackMat,
      warnBackMat,
      warnBackMat,
      warnBackMat,
      warnFrontMat,
      warnBackMat,
    ]);
    board.position.y = 5.4;
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 4.5, 8), signPostMat);
    p1.position.set(-4.8, 2.25, 0);
    const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 4.5, 8), signPostMat);
    p2.position.set(4.8, 2.25, 0);
    sg.add(board, p1, p2);
    group.add(sg);
  };

  for (let offset = -450; offset <= 450; offset += 225) {
    addWarningBillboard(offset, -582, 0);
    addWarningBillboard(offset, 582, Math.PI);
    addWarningBillboard(-582, offset, Math.PI / 2);
    addWarningBillboard(582, offset, -Math.PI / 2);
  }

  // =========================================================================
  // 11B. SUBURBAN NEIGHBORHOODS, 3D GRASS, PARKS, SKATE PARK & RESIDENTS
  // =========================================================================
  const neighborhoods = buildNeighborhoodsAndLandmarks();
  group.add(neighborhoods.group);
  colliders.push(...neighborhoods.colliders);

  // =========================================================================
  // 12. PER-FRAME ANIMATION UPDATE
  // =========================================================================
  const update = (dt: number, time: number) => {
    // Update suburban neighborhoods, 3D wind-swaying grass, park animations & wandering NPCs
    neighborhoods.update(dt, time);

    // Cycle Boomtown main boulevard traffic lights
    const tlCycle = time % 12;
    for (const tl of mainTrafficLights) {
      const local = (tlCycle + tl.axisOffset * 6) % 12;
      tl.greenMat.color.set(local < 4.5 ? '#22ff66' : '#0d3b1e');
      tl.yellowMat.color.set(local >= 4.5 && local < 6.0 ? '#ffd500' : '#3d320c');
      tl.redMat.color.set(local >= 6.0 ? '#ff2a2a' : '#421010');
    }
    // Drift clouds gently across the sky
    for (const c of clouds) {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 620) c.mesh.position.x = -620;
    }

    // Pulse entrance portal rings
    for (let i = 0; i < portalRings.length; i++) {
      const r = portalRings[i];
      r.position.y = 0.45 + Math.sin(time * 3.0 + i) * 0.18;
      const s = 1 + Math.sin(time * 3.0 + i) * 0.06;
      r.scale.set(s, s, 1);
    }

    // Pulse jump pad rings upward
    for (let i = 0; i < jumpPadRings.length; i++) {
      const r = jumpPadRings[i];
      const phase = (time * 1.8 + i * 0.35) % 1;
      r.position.y = 0.35 + phase * 1.15;
      const s = 0.85 + phase * 0.35;
      r.scale.set(s, s, 1);
    }

    // Spin & bob gems, crates, and secret beacons
    for (const sp of spinningProps) {
      sp.mesh.rotation.y += sp.speed * dt;
      if (sp.bobAmp !== undefined && sp.baseY !== undefined) {
        sp.mesh.position.y = sp.baseY + Math.sin(time * 2.8) * sp.bobAmp;
      }
    }

    // Animate fountain spray rings
    for (let i = 0; i < fountainRings.length; i++) {
      const ring = fountainRings[i];
      const phase = (time * 1.2 + i * 0.33) % 1;
      ring.position.y = 5.2 - phase * 3.8;
      const s = 0.45 + phase * 1.6;
      ring.scale.set(s, s, 1);
    }

    // Hover & spin UFO saucer
    if (ufoGroup) {
      ufoGroup.rotation.y += dt * 0.9;
      ufoGroup.position.y = 16 + Math.sin(time * 1.8) * 1.4;
    }

    // Flicker rocket thruster flame
    if (rocketExhaust) {
      const flick = 0.85 + Math.sin(time * 24) * 0.18;
      rocketExhaust.scale.set(flick, 0.9 + Math.cos(time * 18) * 0.2, flick);
    }
  };

  return {
    group,
    colliders,
    interactables,
    jumpPads,
    speedPads,
    buildings,
    update,
  };
}
