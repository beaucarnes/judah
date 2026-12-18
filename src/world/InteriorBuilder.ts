import * as THREE from 'three';
import { CEOS } from '../data/gameData';
import type { BuildingId, WorldInteractable } from '../types/game';
import type { CollidableBox } from './OverworldBuilder';
import {
  brickTexture,
  checkerFloorTexture,
  nameplateTexture,
  neonSignTexture,
  paintCanvasTexture,
  skyscraperGlassTexture,
  woodPlankTexture,
} from './ProceduralTextures';

export interface InteriorResult {
  group: THREE.Group;
  colliders: CollidableBox[];
  interactables: WorldInteractable[];
  spawnPos: { x: number; y: number; z: number };
  update(dt: number, time: number): void;
}

interface AnimatedNPC {
  group: THREE.Group;
  baseY: number;
  phase: number;
}

function addCollider(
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

function cloneRepeated(base: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture {
  const tex = base.clone();
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStylizedNPC(
  name: string,
  subtitle: string,
  shirtColor: string,
  badgeColor: string,
  x: number,
  z: number,
  facingYaw = 0
): THREE.Group {
  const npc = new THREE.Group();
  npc.position.set(x, 0, z);
  npc.rotation.y = facingYaw;

  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#ffd1a9', roughness: 0.65 });

  // Legs
  for (const lx of [-0.2, 0.2]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.78, 0.3), pantsMat);
    leg.position.set(lx, 0.39, 0);
    leg.castShadow = true;
    npc.add(leg);
  }

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.92, 0.48), shirtMat);
  torso.position.y = 1.24;
  torso.castShadow = true;
  npc.add(torso);

  // Arms
  for (const ax of [-0.55, 0.55]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.24), shirtMat);
    arm.position.set(ax, 1.26, 0);
    arm.castShadow = true;
    npc.add(arm);
  }

  // Head + expressive eyes
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 12), skinMat);
  head.position.y = 2.04;
  head.castShadow = true;
  npc.add(head);

  const eyeMat = new THREE.MeshBasicMaterial({ color: '#111827' });
  for (const ex of [-0.13, 0.13]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
    eye.position.set(ex, 2.08, 0.36);
    npc.add(eye);
  }

  // Stylized tie / lapel accent
  const tie = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.46, 0.08),
    new THREE.MeshStandardMaterial({ color: badgeColor, roughness: 0.4 })
  );
  tie.position.set(0, 1.32, 0.26);
  npc.add(tie);

  // Floating nameplate sprite
  const plateTex = nameplateTexture(name, subtitle, badgeColor);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: plateTex, transparent: true, depthTest: false })
  );
  sprite.position.set(0, 3.05, 0);
  sprite.scale.set(3.4, 0.85, 1);
  npc.add(sprite);

  return npc;
}

function addWallBanner(
  group: THREE.Group,
  text: string,
  bgColor: string,
  textColor: string,
  accentColor: string,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  width = 10
): void {
  const tex = neonSignTexture(text, bgColor, textColor, accentColor);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width * 0.31),
    new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: '#ffffff',
      emissiveIntensity: 0.45,
      roughness: 0.3,
    })
  );
  sign.position.set(x, y, z);
  sign.rotation.y = rotY;
  group.add(sign);
}

export function buildInterior(buildingId: BuildingId): InteriorResult {
  const group = new THREE.Group();
  group.name = `interior_${buildingId}`;

  const colliders: CollidableBox[] = [];
  const interactables: WorldInteractable[] = [];
  const npcs: AnimatedNPC[] = [];
  const spinProps: { mesh: THREE.Object3D; speed: number; bobAmp?: number; baseY?: number }[] = [];

  const roomW = 26;
  const roomH = 10;
  const roomD = 26;

  // =========================================================================
  // ROOM THEME PER BUILDING
  // =========================================================================
  let floorMat: THREE.Material;
  let wallMat: THREE.Material;
  let ceilingColor = '#f4f7fb';
  let bannerTitle = 'INTERIOR';
  let bannerBg = '#1d3557';
  let bannerAccent = '#ffbe0b';

  switch (buildingId) {
    case 'shed':
      floorMat = new THREE.MeshStandardMaterial({
        map: cloneRepeated(woodPlankTexture('#8c5327'), 6, 6),
        roughness: 0.88,
      });
      wallMat = new THREE.MeshStandardMaterial({
        map: cloneRepeated(woodPlankTexture('#a86939'), 6, 3),
        roughness: 0.85,
      });
      ceilingColor = '#6f4120';
      bannerTitle = 'MY HUMBLE SHED';
      bannerBg = '#472713';
      bannerAccent = '#ffbe0b';
      break;

    case 'tool_shop':
      floorMat = new THREE.MeshStandardMaterial({
        map: cloneRepeated(checkerFloorTexture('#f8fafc', '#264653'), 6, 6),
        roughness: 0.55,
      });
      wallMat = new THREE.MeshStandardMaterial({
        map: cloneRepeated(brickTexture('#d4603a'), 5, 2.5),
        roughness: 0.78,
      });
      bannerTitle = 'TOOLS & SECRET SHOP';
      bannerBg = '#1d3557';
      bannerAccent = '#ffbe0b';
      break;

    case 'supermarket':
      floorMat = new THREE.MeshStandardMaterial({
        map: cloneRepeated(checkerFloorTexture('#ffffff', '#c7f9cc'), 6, 6),
        roughness: 0.4,
      });
      wallMat = new THREE.MeshStandardMaterial({ color: '#ecfdf5', roughness: 0.65 });
      bannerTitle = 'FRESH SUPERMARKET';
      bannerBg = '#1b6b59';
      bannerAccent = '#52ff9b';
      break;

    case 'lumber':
      floorMat = new THREE.MeshStandardMaterial({
        map: cloneRepeated(woodPlankTexture('#9c6334'), 6, 6),
        roughness: 0.9,
      });
      wallMat = new THREE.MeshStandardMaterial({
        map: cloneRepeated(woodPlankTexture('#7c4a21'), 6, 3),
        roughness: 0.88,
      });
      ceilingColor = '#5e3718';
      bannerTitle = 'LUMBER MILL WORKSHOP';
      bannerBg = '#3c2411';
      bannerAccent = '#80ed99';
      break;

    case 'restaurant':
      floorMat = new THREE.MeshStandardMaterial({
        map: cloneRepeated(checkerFloorTexture('#ffffff', '#1f242d'), 7, 7),
        roughness: 0.35,
      });
      wallMat = new THREE.MeshStandardMaterial({
        map: cloneRepeated(brickTexture('#b83343'), 5, 2.5),
        roughness: 0.72,
      });
      bannerTitle = '5-STAR RESTAURANT';
      bannerBg = '#3b0d18';
      bannerAccent = '#ff5e7e';
      break;

    case 'mining':
      floorMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.92 });
      wallMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.95 });
      ceilingColor = '#1e293b';
      bannerTitle = 'MINING CO. HQ';
      bannerBg = '#1e293b';
      bannerAccent = '#00f5d4';
      break;

    case 'art':
      floorMat = new THREE.MeshStandardMaterial({
        map: cloneRepeated(woodPlankTexture('#d4a373'), 6, 6),
        roughness: 0.45,
      });
      wallMat = new THREE.MeshStandardMaterial({ color: '#fff8f0', roughness: 0.6 });
      bannerTitle = 'FINE ART STUDIO';
      bannerBg = '#3a0ca3';
      bannerAccent = '#f72585';
      break;

    case 'construction':
      floorMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 });
      wallMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.75 });
      bannerTitle = 'BUILDERS HQ';
      bannerBg = '#264653';
      bannerAccent = '#ffd500';
      break;

    case 'office_tower':
      floorMat = new THREE.MeshStandardMaterial({
        map: cloneRepeated(checkerFloorTexture('#eef6ff', '#cbd5e1'), 5, 5),
        roughness: 0.25,
        metalness: 0.15,
      });
      wallMat = new THREE.MeshStandardMaterial({
        map: cloneRepeated(skyscraperGlassTexture('#1c99c9'), 6, 2),
        roughness: 0.25,
      });
      ceilingColor = '#e2e8f0';
      bannerTitle = 'CEO EXECUTIVE TOWER';
      bannerBg = '#0b1d3a';
      bannerAccent = '#00f5d4';
      break;

    case 'city_hall':
      floorMat = new THREE.MeshStandardMaterial({
        map: cloneRepeated(checkerFloorTexture('#f8fafc', '#e2e8f0'), 5, 5),
        roughness: 0.3,
      });
      wallMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.6 });
      bannerTitle = 'BUSINESS REGISTRY & CITY HALL';
      bannerBg = '#1d3557';
      bannerAccent = '#ffd166';
      break;

    case 'rocket':
      floorMat = new THREE.MeshStandardMaterial({
        map: cloneRepeated(checkerFloorTexture('#0f172a', '#1e293b'), 6, 6),
        roughness: 0.3,
        metalness: 0.35,
      });
      wallMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45 });
      ceilingColor = '#0b1120';
      bannerTitle = 'ROCKET & ROVER LAB';
      bannerBg = '#0d1b2a';
      bannerAccent = '#00e5ff';
      break;

    case 'megacorp':
      floorMat = new THREE.MeshStandardMaterial({
        map: cloneRepeated(checkerFloorTexture('#111827', '#292524'), 5, 5),
        roughness: 0.2,
        metalness: 0.4,
      });
      wallMat = new THREE.MeshStandardMaterial({ color: '#1e1b2e', roughness: 0.35 });
      ceilingColor = '#111827';
      bannerTitle = 'MEGA-CORP PENTHOUSE';
      bannerBg = '#12131c';
      bannerAccent = '#ffd700';
      break;
  }

  // =========================================================================
  // ROOM SHELL (26 x 10 x 26) & LIGHTING
  // =========================================================================
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(roomW, roomD),
    new THREE.MeshStandardMaterial({ color: ceilingColor, roughness: 0.85 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = roomH;
  group.add(ceiling);

  // 4 Perimeter Walls
  const wallThick = 0.8;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW, roomH, wallThick), wallMat);
  backWall.position.set(0, roomH / 2, -roomD / 2);
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(roomW, roomH, wallThick), wallMat);
  frontWall.position.set(0, roomH / 2, roomD / 2);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, roomH, roomD), wallMat);
  leftWall.position.set(-roomW / 2, roomH / 2, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, roomH, roomD), wallMat);
  rightWall.position.set(roomW / 2, roomH / 2, 0);
  group.add(backWall, frontWall, leftWall, rightWall);

  // Wall colliders
  addCollider(colliders, 0, roomH / 2, -roomD / 2, roomW, roomH, wallThick + 0.4);
  addCollider(colliders, 0, roomH / 2, roomD / 2, roomW, roomH, wallThick + 0.4);
  addCollider(colliders, -roomW / 2, roomH / 2, 0, wallThick + 0.4, roomH, roomD);
  addCollider(colliders, roomW / 2, roomH / 2, 0, wallThick + 0.4, roomH, roomD);

  // Bright Interior Lighting + Stylish Ceiling Fixtures
  const hemi = new THREE.HemisphereLight('#ffffff', '#94a3b8', 1.15);
  group.add(hemi);

  const fixturePositions: [number, number][] = [
    [-6, -6],
    [6, -6],
    [-6, 6],
    [6, 6],
  ];
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff8db' });
  for (const [fx, fz] of fixturePositions) {
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, 1.2), bulbMat);
    fixture.position.set(fx, roomH - 0.18, fz);
    group.add(fixture);
  }
  const mainPoint = new THREE.PointLight('#fff8e8', 1.4, 42);
  mainPoint.position.set(0, roomH - 1.5, 0);
  group.add(mainPoint);

  // Back wall title banner
  addWallBanner(group, bannerTitle, bannerBg, '#ffffff', bannerAccent, 0, 7.2, -roomD / 2 + 0.55, 0, 12);

  // =========================================================================
  // GLOWING EXIT DOOR BACK TO OVERWORLD (z = +11.6)
  // =========================================================================
  const exitFrame = new THREE.Mesh(
    new THREE.BoxGeometry(4.0, 4.8, 0.5),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 })
  );
  exitFrame.position.set(0, 2.4, roomD / 2 - 0.5);
  const exitGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 4.2),
    new THREE.MeshBasicMaterial({ color: '#22ff88', transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  exitGlow.position.set(0, 2.3, roomD / 2 - 0.8);
  const exitPad = new THREE.Mesh(
    new THREE.CylinderGeometry(2.0, 2.2, 0.14, 20),
    new THREE.MeshStandardMaterial({
      color: '#22ff88',
      emissive: '#00d966',
      emissiveIntensity: 0.75,
    })
  );
  exitPad.position.set(0, 0.07, 10.9);
  group.add(exitFrame, exitGlow, exitPad);
  addWallBanner(group, 'EXIT TO TOWN', '#0b3d24', '#ffffff', '#22ff88', 0, 5.8, roomD / 2 - 0.6, Math.PI, 6.2);

  interactables.push({
    id: `exit_${buildingId}`,
    type: 'exit_building',
    label: 'Exit Building',
    sublabel: 'Press E to Return Outside',
    x: 0,
    y: 0,
    z: 10.9,
    radius: 3.0,
    buildingId,
  });

  // Helper to register NPC
  const spawnNPC = (
    name: string,
    subtitle: string,
    shirtColor: string,
    badgeColor: string,
    x: number,
    z: number,
    facingYaw = 0
  ) => {
    const npc = createStylizedNPC(name, subtitle, shirtColor, badgeColor, x, z, facingYaw);
    group.add(npc);
    npcs.push({ group: npc, baseY: 0, phase: npcs.length * 1.4 });
  };

  // =========================================================================
  // BUILDING-SPECIFIC FURNITURE, PROPS, NPCS & INTERACTABLES
  // =========================================================================
  if (buildingId === 'shed') {
    // Sturdy workbench
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(6.5, 1.6, 2.2),
      new THREE.MeshStandardMaterial({ map: woodPlankTexture('#7f4f24'), roughness: 0.85 })
    );
    bench.position.set(-5.5, 0.8, -8.5);
    group.add(bench);
    addCollider(colliders, -5.5, 0.8, -8.5, 6.5, 1.6, 2.2);

    // Cozy stacked wooden crates
    const crateMat = new THREE.MeshStandardMaterial({ map: woodPlankTexture('#b07442') });
    for (const [cx, cy, cz] of [
      [8.5, 0.9, -9],
      [10.4, 0.9, -9],
      [9.4, 2.6, -9],
    ]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 1.8), crateMat);
      c.position.set(cx, cy, cz);
      group.add(c);
    }

    // Glowing Floor Trapdoor (Secret Pathway!)
    const trapFrame = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.2, 3.4),
      new THREE.MeshStandardMaterial({ color: '#472713', roughness: 0.8 })
    );
    trapFrame.position.set(5.5, 0.1, -2.5);
    const trapGlow = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.24, 2.6),
      new THREE.MeshStandardMaterial({
        color: '#a855f7',
        emissive: '#9333ea',
        emissiveIntensity: 0.85,
      })
    );
    trapGlow.position.set(5.5, 0.12, -2.5);
    group.add(trapFrame, trapGlow);

    interactables.push({
      id: 'secret_shed_trapdoor',
      type: 'secret_pathway',
      label: 'Glowing Shed Trapdoor',
      sublabel: 'Press E to Open Mysterious Trapdoor',
      x: 5.5,
      y: 0,
      z: -2.5,
      radius: 3.0,
      pathwayId: 'shed_trapdoor',
    });

    // Workbench crafting / earning spot
    interactables.push({
      id: 'work_shed_bench',
      type: 'work_spot',
      label: 'Shed Workbench',
      sublabel: 'Click / Press E to Craft & Earn!',
      x: -5.5,
      y: 0,
      z: -6.2,
      radius: 3.4,
      toolId: 'shovel',
    });
  } else if (buildingId === 'tool_shop') {
    // Sales counter
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(10, 1.5, 2.2),
      new THREE.MeshStandardMaterial({ color: '#1d3557', roughness: 0.5 })
    );
    counter.position.set(0, 0.75, -6.5);
    group.add(counter);
    addCollider(colliders, 0, 0.75, -6.5, 10, 1.5, 2.2);

    // Oversized colorful 3D display props on left & right pedestals
    const displayColors = ['#00f5d4', '#ffbe0b', '#ff595e', '#9b5de5'];
    displayColors.forEach((col, i) => {
      const px = -9 + i * 6;
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.2, 1.4, 12),
        new THREE.MeshStandardMaterial({ color: '#334155' })
      );
      ped.position.set(px, 0.7, -1.5);
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.45 })
      );
      orb.position.set(px, 2.2, -1.5);
      group.add(ped, orb);
      spinProps.push({ mesh: orb, speed: 1.8, bobAmp: 0.16, baseY: 2.2 });
    });

    spawnNPC('Bucky Bolts', 'Tool & Secret Shopkeeper', '#f97316', '#ffbe0b', 0, -8.5, 0);
    interactables.push({
      id: 'npc_tool_shopkeeper',
      type: 'npc_shop',
      label: 'Tools & Secret Shop',
      sublabel: 'Press E to Upgrade Tools & Buy Gear',
      x: 0,
      y: 0,
      z: -4.2,
      radius: 4.0,
    });
  } else if (buildingId === 'supermarket') {
    // 3 colorful stocked grocery aisles
    const shelfMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.5 });
    const boxColors = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#ff924c'];
    for (const sx of [-7.5, 0, 7.5]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.8, 10.5), shelfMat);
      shelf.position.set(sx, 1.9, -1.5);
      group.add(shelf);
      addCollider(colliders, sx, 1.9, -1.5, 2.2, 3.8, 10.5);

      for (let b = 0; b < 5; b++) {
        const prod = new THREE.Mesh(
          new THREE.BoxGeometry(2.45, 0.6, 1.3),
          new THREE.MeshStandardMaterial({ color: boxColors[Math.floor(b + Math.abs(sx)) % boxColors.length] })
        );
        prod.position.set(sx, 1.2 + (b % 3) * 1.0, -5.0 + b * 2.1);
        group.add(prod);
      }
    }

    spawnNPC('Gina Grocer', 'Supermarket Manager', '#10b981', '#52ff9b', 0, -9.8, 0);
    interactables.push({
      id: 'mgr_supermarket',
      type: 'npc_manager',
      label: 'Manage Supermarket',
      sublabel: 'Press E to Buy / Upgrade Business',
      x: 0,
      y: 0,
      z: -8.2,
      radius: 3.8,
      businessId: 'supermarket',
    });
    interactables.push({
      id: 'work_supermarket',
      type: 'work_spot',
      label: 'Taste-Test Counter',
      sublabel: 'Use Fork to Earn Bonus Cash!',
      x: -7.5,
      y: 0,
      z: 6.0,
      radius: 3.4,
      toolId: 'fork',
    });
  } else if (buildingId === 'lumber') {
    // Giant spinning circular saw table
    const sawTable = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 1.4, 3.2),
      new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.4 })
    );
    sawTable.position.set(-5.5, 0.7, -3.0);
    const sawBlade = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.2, 0.1, 20),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.85, roughness: 0.2 })
    );
    sawBlade.rotation.x = Math.PI / 2;
    sawBlade.position.set(-5.5, 1.65, -3.0);
    group.add(sawTable, sawBlade);
    addCollider(colliders, -5.5, 0.7, -3.0, 6.2, 1.4, 3.2);
    spinProps.push({ mesh: sawBlade, speed: 6.5 });

    // Stacked timber logs
    const logMat = new THREE.MeshStandardMaterial({ color: '#7f4f24', roughness: 0.9 });
    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 6.5, 10), logMat);
      log.rotation.z = Math.PI / 2;
      log.position.set(6.5, 0.65 + (i >= 3 ? 1.1 : 0), -5.5 + (i % 3) * 1.4);
      group.add(log);
    }

    spawnNPC('Paul Timber', 'Lumber Mill Foreman', '#dc2626', '#80ed99', 0, -9.2, 0);
    interactables.push({
      id: 'mgr_lumber',
      type: 'npc_manager',
      label: 'Manage Lumber Mill',
      sublabel: 'Press E to Buy / Upgrade Business',
      x: 0,
      y: 0,
      z: -7.4,
      radius: 3.8,
      businessId: 'lumber',
    });
    interactables.push({
      id: 'work_lumber',
      type: 'work_spot',
      label: 'Log Splitting Block',
      sublabel: 'Swing Axe for Bonus Timber Cash!',
      x: 6.5,
      y: 0,
      z: 2.5,
      radius: 3.5,
      toolId: 'axe',
    });
  } else if (buildingId === 'restaurant') {
    // Red vinyl diner booths along left & right walls
    const boothMat = new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.45 });
    const tableMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 });
    for (const side of [-1, 1]) {
      for (const bz of [-4, 2.5]) {
        const table = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 2.2), tableMat);
        table.position.set(side * 8.8, 0.55, bz);
        const seat1 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.3, 0.8), boothMat);
        seat1.position.set(side * 8.8, 0.65, bz - 1.6);
        const seat2 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.3, 0.8), boothMat);
        seat2.position.set(side * 8.8, 0.65, bz + 1.6);
        group.add(table, seat1, seat2);
        addCollider(colliders, side * 8.8, 0.8, bz, 3.2, 1.6, 4.0);
      }
    }

    // Gleaming stainless kitchen counter
    const kitchenCounter = new THREE.Mesh(
      new THREE.BoxGeometry(10, 1.5, 2.0),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.65, roughness: 0.25 })
    );
    kitchenCounter.position.set(0, 0.75, -6.5);
    group.add(kitchenCounter);
    addCollider(colliders, 0, 0.75, -6.5, 10, 1.5, 2.0);

    // Hidden Golden Kitchen Vault Door on back-right wall!
    const vaultDoor = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 1.8, 0.45, 20),
      new THREE.MeshStandardMaterial({
        color: '#ffd000',
        metalness: 0.85,
        roughness: 0.2,
        emissive: '#b57800',
        emissiveIntensity: 0.35,
      })
    );
    vaultDoor.rotation.x = Math.PI / 2;
    vaultDoor.position.set(9.2, 2.2, -roomD / 2 + 0.6);
    group.add(vaultDoor);

    interactables.push({
      id: 'secret_kitchen_vault',
      type: 'secret_pathway',
      label: 'Hidden Golden Kitchen Vault',
      sublabel: 'Press E to Unlock Secret Recipe Vault!',
      x: 9.2,
      y: 0,
      z: -10.5,
      radius: 3.4,
      pathwayId: 'kitchen_secret_vault',
    });

    spawnNPC('Chef Gusteau', '5-Star Head Chef', '#ffffff', '#ff5e7e', 0, -8.5, 0);
    interactables.push({
      id: 'mgr_restaurant',
      type: 'npc_manager',
      label: 'Manage 5-Star Restaurant',
      sublabel: 'Press E to Buy / Upgrade Business',
      x: 0,
      y: 0,
      z: -4.4,
      radius: 3.8,
      businessId: 'restaurant',
    });
    interactables.push({
      id: 'work_restaurant',
      type: 'work_spot',
      label: 'Gourmet Soup Station',
      sublabel: 'Use Spoon to Serve Gourmet Dishes!',
      x: -4.2,
      y: 0,
      z: -4.4,
      radius: 3.2,
      toolId: 'spoon',
    });
  } else if (buildingId === 'mining') {
    // Glowing cyan & gold crystal veins jutting from walls
    const crystalColors = ['#00f5d4', '#ffd000', '#38bdf8', '#c084fc'];
    for (let i = 0; i < 8; i++) {
      const col = crystalColors[i % crystalColors.length];
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.95, 0),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.65 })
      );
      const side = i % 2 === 0 ? -1 : 1;
      crystal.position.set(side * 11.4, 2.2 + (i % 3) * 1.4, -8 + Math.floor(i / 2) * 5);
      group.add(crystal);
      spinProps.push({ mesh: crystal, speed: 1.1 });
    }

    // Minecart full of gold ore
    const cart = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.5, 4.4),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6 })
    );
    cart.position.set(-5.5, 0.9, -2.0);
    const goldPile = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.2, 0),
      new THREE.MeshStandardMaterial({ color: '#ffd000', metalness: 0.85, roughness: 0.2 })
    );
    goldPile.position.set(-5.5, 1.9, -2.0);
    group.add(cart, goldPile);
    addCollider(colliders, -5.5, 1.0, -2.0, 3.4, 2.0, 4.6);

    spawnNPC('Rocky Diggs', 'Chief Mining Engineer', '#eab308', '#00f5d4', 0, -9.2, 0);
    interactables.push({
      id: 'mgr_mining',
      type: 'npc_manager',
      label: 'Manage Mining Co.',
      sublabel: 'Press E to Buy / Upgrade Business',
      x: 0,
      y: 0,
      z: -7.5,
      radius: 3.8,
      businessId: 'mining',
    });
    interactables.push({
      id: 'work_mining',
      type: 'work_spot',
      label: 'Crystal Ore Vein',
      sublabel: 'Swing Shovel to Mine Gems!',
      x: 6.8,
      y: 0,
      z: -2.0,
      radius: 3.6,
      toolId: 'shovel',
    });
  } else if (buildingId === 'art') {
    // 6 wooden easels holding vibrant procedural abstract paintings!
    const easelMat = new THREE.MeshStandardMaterial({ color: '#8d5524', roughness: 0.8 });
    const easelPositions: [number, number, number][] = [
      [-8.5, -5.5, 0.35],
      [0, -6.5, 0],
      [8.5, -5.5, -0.35],
      [-8.5, 2.5, 0.45],
      [8.5, 2.5, -0.45],
      [0, 1.5, 0],
    ];
    easelPositions.forEach(([ex, ez, rot], idx) => {
      const eg = new THREE.Group();
      eg.position.set(ex, 0, ez);
      eg.rotation.y = rot;
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.2, 0.22), easelMat);
      stand.position.y = 1.6;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 0.14), easelMat);
      frame.position.set(0, 2.1, 0.18);
      const canvasMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 2.2),
        new THREE.MeshStandardMaterial({ map: paintCanvasTexture(idx + 1), roughness: 0.5 })
      );
      canvasMesh.position.set(0, 2.1, 0.27);
      eg.add(stand, frame, canvasMesh);
      group.add(eg);
    });

    // Giant framed masterpieces on side walls
    for (let i = 0; i < 2; i++) {
      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(5.2, 5.2),
        new THREE.MeshStandardMaterial({ map: paintCanvasTexture(20 + i) })
      );
      art.position.set(i === 0 ? -roomW / 2 + 0.5 : roomW / 2 - 0.5, 4.8, -1);
      art.rotation.y = i === 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(art);
    }

    spawnNPC('Bella Brush', 'Master Painter', '#a855f7', '#f72585', 0, -9.8, 0);
    interactables.push({
      id: 'mgr_art',
      type: 'npc_manager',
      label: 'Manage Art Studio',
      sublabel: 'Press E to Buy / Upgrade Business',
      x: 0,
      y: 0,
      z: -8.0,
      radius: 3.8,
      businessId: 'art',
    });
  } else if (buildingId === 'construction') {
    // Blueprint drafting table + miniature city model on pedestal
    const modelBase = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 1.4, 5.6),
      new THREE.MeshStandardMaterial({ color: '#334155' })
    );
    modelBase.position.set(0, 0.7, -1.5);
    group.add(modelBase);
    addCollider(colliders, 0, 0.7, -1.5, 5.6, 1.4, 5.6);

    const miniColors = ['#38bdf8', '#fbbf24', '#f87171', '#34d399', '#a78bfa'];
    for (let i = 0; i < 7; i++) {
      const mh = 0.8 + (i % 4) * 0.7;
      const mini = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, mh, 0.85),
        new THREE.MeshStandardMaterial({ color: miniColors[i % miniColors.length] })
      );
      mini.position.set(-1.8 + (i % 3) * 1.7, 1.4 + mh / 2, -2.6 + Math.floor(i / 3) * 1.5);
      group.add(mini);
    }

    // Steel I-beams
    const beamMat = new THREE.MeshStandardMaterial({ color: '#f97316', metalness: 0.55 });
    for (const bx of [-9.5, 9.5]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9.6, 0.9), beamMat);
      beam.position.set(bx, 4.8, -4);
      group.add(beam);
    }

    spawnNPC('Bob Beam', 'Master Builder', '#f59e0b', '#ffd500', 0, -9.5, 0);
    interactables.push({
      id: 'mgr_construction',
      type: 'npc_manager',
      label: 'Manage Builders HQ',
      sublabel: 'Press E to Buy / Upgrade Business',
      x: 0,
      y: 0,
      z: -7.8,
      radius: 3.8,
      businessId: 'construction',
    });
  } else if (buildingId === 'office_tower') {
    // Grand sleek conference table in center
    const confTable = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.2, 1.2, 24),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.25, metalness: 0.3 })
    );
    confTable.scale.set(1.35, 1, 0.75);
    confTable.position.set(0, 0.6, 0.5);
    group.add(confTable);
    addCollider(colliders, 0, 0.6, 0.5, 10.2, 1.2, 6.0);

    // ALL 4 animated 3D CEOs standing at executive podiums ready to hear your pitches!
    const ceoStations: [number, number, number][] = [
      [-8.5, -6.5, 0.35],
      [-2.8, -8.8, 0.1],
      [2.8, -8.8, -0.1],
      [8.5, -6.5, -0.35],
    ];

    CEOS.slice(0, 4).forEach((ceo, idx) => {
      const [cx, cz, yaw] = ceoStations[idx];
      const podium = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05, 1.15, 1.1, 14),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35 })
      );
      podium.position.set(cx, 0.55, cz + 1.4);
      group.add(podium);

      spawnNPC(ceo.name, ceo.title, ceo.shirtColor, '#00f5d4', cx, cz, yaw);

      interactables.push({
        id: `npc_ceo_${ceo.id}`,
        type: 'npc_ceo',
        label: `Pitch to ${ceo.name}`,
        sublabel: `${ceo.title} — Press E to Pitch!`,
        x: cx,
        y: 0,
        z: cz + 1.8,
        radius: 3.4,
        ceoId: ceo.id,
      });
    });
  } else if (buildingId === 'city_hall') {
    // Velvet red carpet runner down the center
    const carpet = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 20),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.85 })
    );
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0.03, 0);
    group.add(carpet);

    // Golden ceremonial columns
    const goldColMat = new THREE.MeshStandardMaterial({
      color: '#ffd166',
      metalness: 0.6,
      roughness: 0.3,
    });
    for (const cx of [-8.5, 8.5]) {
      for (const cz of [-6.5, 1.5]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 9.8, 12), goldColMat);
        col.position.set(cx, 4.9, cz);
        group.add(col);
      }
    }

    // Custom Business Registry Desk
    const regDesk = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 1.5, 2.2),
      new THREE.MeshStandardMaterial({ color: '#1d3557', roughness: 0.45 })
    );
    regDesk.position.set(0, 0.75, -6.5);
    group.add(regDesk);
    addCollider(colliders, 0, 0.75, -6.5, 8.5, 1.5, 2.2);

    spawnNPC('Mayor Sterling', 'Business Registry Official', '#2563eb', '#ffd166', 0, -8.5, 0);
    interactables.push({
      id: 'npc_city_registry',
      type: 'npc_registry',
      label: 'Custom Business Registry',
      sublabel: 'Press E to Register Your Own Custom Business!',
      x: 0,
      y: 0,
      z: -4.4,
      radius: 4.0,
    });
  } else if (buildingId === 'rocket') {
    // Central glowing cyan hologram of planet & orbiting ring
    const holoBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.0, 0.8, 18),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7 })
    );
    holoBase.position.set(0, 0.4, -1.0);
    const holoPlanet = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#00f5ff', wireframe: true })
    );
    holoPlanet.position.set(0, 3.1, -1.0);
    const holoRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.08, 8, 28),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    holoRing.position.set(0, 3.1, -1.0);
    holoRing.rotation.x = 1.1;
    group.add(holoBase, holoPlanet, holoRing);
    addCollider(colliders, 0, 0.4, -1.0, 5.2, 0.8, 5.2);
    spinProps.push({ mesh: holoPlanet, speed: 1.2 }, { mesh: holoRing, speed: -1.6 });

    // Chunky miniature Mars Rover display model on right
    const roverModel = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.1, 3.4),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 })
    );
    roverModel.position.set(8.2, 1.2, -3.5);
    group.add(roverModel);

    // Golden Ticket Pedestal on left!
    const ticketPed = new THREE.Mesh(
      new THREE.CylinderGeometry(1.0, 1.2, 1.4, 12),
      new THREE.MeshStandardMaterial({ color: '#1e293b' })
    );
    ticketPed.position.set(-8.2, 0.7, -3.5);
    const goldenTicket = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.65, 0.12),
      new THREE.MeshStandardMaterial({
        color: '#ffd700',
        metalness: 0.9,
        roughness: 0.15,
        emissive: '#ffaa00',
        emissiveIntensity: 0.6,
      })
    );
    goldenTicket.position.set(-8.2, 2.1, -3.5);
    group.add(ticketPed, goldenTicket);
    spinProps.push({ mesh: goldenTicket, speed: 2.0, bobAmp: 0.18, baseY: 2.1 });

    interactables.push({
      id: 'rocket_golden_ticket',
      type: 'golden_ticket',
      label: 'Golden Rocket Ticket',
      sublabel: 'Press E to Claim the Golden Ticket!',
      x: -8.2,
      y: 0,
      z: -3.5,
      radius: 3.2,
    });

    spawnNPC('Commander Nova', 'Rocket & Rover Director', '#0ea5e9', '#00e5ff', 0, -9.2, 0);
    interactables.push({
      id: 'mgr_rocket',
      type: 'npc_manager',
      label: 'Manage Rocket & Rover Spaceport',
      sublabel: 'Press E to Buy / Upgrade Business',
      x: 0,
      y: 0,
      z: -7.5,
      radius: 3.8,
      businessId: 'rocket',
    });
  } else if (buildingId === 'megacorp') {
    // Opulent Golden Pillars & Spinning Giant Golden Diamond/Crown Monument
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#ffd700',
      metalness: 0.88,
      roughness: 0.18,
      emissive: '#996600',
      emissiveIntensity: 0.35,
    });
    for (const px of [-9, 9]) {
      for (const pz of [-7, 2]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 9.8, 14), goldMat);
        pillar.position.set(px, 4.9, pz);
        group.add(pillar);
      }
    }

    const monumentPed = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 3.2, 1.2, 16),
      new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.5 })
    );
    monumentPed.position.set(0, 0.6, -1.0);
    const goldenCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.9, 0), goldMat);
    goldenCrystal.position.set(0, 3.6, -1.0);
    group.add(monumentPed, goldenCrystal);
    addCollider(colliders, 0, 0.6, -1.0, 5.6, 1.2, 5.6);
    spinProps.push({ mesh: goldenCrystal, speed: 1.4, bobAmp: 0.25, baseY: 3.6 });

    spawnNPC('Chairman Gold', 'Mega-Corp Executive', '#eab308', '#ffd700', 0, -9.5, 0);
    interactables.push({
      id: 'mgr_megacorp',
      type: 'npc_manager',
      label: 'Manage Mega-Corp Empire',
      sublabel: 'Press E to Buy / Upgrade Business',
      x: 0,
      y: 0,
      z: -7.8,
      radius: 4.0,
      businessId: 'megacorp',
    });
  }

  // =========================================================================
  // PER-FRAME ANIMATION UPDATE
  // =========================================================================
  const update = (dt: number, time: number) => {
    for (const npc of npcs) {
      npc.group.position.y = npc.baseY + Math.sin(time * 2.4 + npc.phase) * 0.08;
      npc.group.rotation.z = Math.sin(time * 1.6 + npc.phase) * 0.03;
    }

    for (const sp of spinProps) {
      sp.mesh.rotation.y += sp.speed * dt;
      if (sp.bobAmp !== undefined && sp.baseY !== undefined) {
        sp.mesh.position.y = sp.baseY + Math.sin(time * 2.8) * sp.bobAmp;
      }
    }
  };

  return {
    group,
    colliders,
    interactables,
    spawnPos: { x: 0, y: 0, z: 8.5 },
    update,
  };
}
