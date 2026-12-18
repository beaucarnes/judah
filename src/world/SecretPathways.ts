import * as THREE from 'three';
import type { WorldInteractable } from '../types/game';

export interface SecretPathwaysResult {
  group: THREE.Group;
  interactables: WorldInteractable[];
  update: (dt: number, time: number) => void;
}

export interface JumpPadDef {
  x: number;
  y: number;
  z: number;
  radius: number;
  boostY: number;
}

/**
 * Jump pads ascending toward the Supermarket / City Hall skyline golden trophy button.
 */
export const ROOFTOP_JUMP_PADS: JumpPadDef[] = [
  { x: 26, y: 0, z: -64, radius: 2.2, boostY: 16 },
  { x: 26, y: 5.5, z: -72, radius: 2.2, boostY: 16 },
  { x: 26, y: 11.0, z: -80, radius: 2.2, boostY: 15 },
];

/**
 * Procedural CanvasTexture: Shadow Syndicate glowing crimson triangle/eye emblem.
 */
function createSyndicateEmblemTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#090910';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#ff1a3c';
    ctx.lineWidth = 8;
    ctx.shadowColor = '#ff1a3c';
    ctx.shadowBlur = 18;

    // Outer triangle
    ctx.beginPath();
    ctx.moveTo(128, 28);
    ctx.lineTo(228, 212);
    ctx.lineTo(28, 212);
    ctx.closePath();
    ctx.stroke();

    // Inner eye
    ctx.beginPath();
    ctx.ellipse(128, 148, 48, 24, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ff3355';
    ctx.beginPath();
    ctx.arc(128, 148, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural CanvasTexture: Jolly Roger Pirate Flag.
 */
function createPirateFlagTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#111116';
    ctx.fillRect(0, 0, 256, 160);

    // Crossbones
    ctx.strokeStyle = '#f2f2f2';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(78, 128);
    ctx.lineTo(178, 72);
    ctx.moveTo(178, 128);
    ctx.lineTo(78, 72);
    ctx.stroke();

    // Skull
    ctx.fillStyle = '#f5f5f5';
    ctx.beginPath();
    ctx.arc(128, 64, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(110, 82, 36, 20);

    // Eye sockets
    ctx.fillStyle = '#111116';
    ctx.beginPath();
    ctx.arc(116, 62, 8, 0, Math.PI * 2);
    ctx.arc(140, 62, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural CanvasTexture: Mars Launchpad Command Console screen.
 */
function createMarsConsoleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#08121f';
    ctx.fillRect(0, 0, 256, 160);

    ctx.strokeStyle = '#ff6a2b';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 152);

    ctx.fillStyle = '#ff7b3a';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('MARS MISSION CTRL', 20, 34);

    ctx.fillStyle = '#00f0ff';
    ctx.font = '14px monospace';
    ctx.fillText('TRAJECTORY: LOCKED', 20, 68);
    ctx.fillText('BOOSTER:    READY', 20, 92);
    ctx.fillText('KEYCARD:    REQUIRED', 20, 116);
    ctx.fillStyle = '#ffdf66';
    ctx.fillText('>>> PRESS [E] TO LAUNCH', 20, 142);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates all 8 overworld Secret Pathway 3D landmarks & WorldInteractables.
 */
export function buildSecretPathways(): SecretPathwaysResult {
  const group = new THREE.Group();
  group.name = 'SecretPathways';

  const interactables: WorldInteractable[] = [];
  const updaters: Array<(dt: number, time: number) => void> = [];

  // =========================================================================
  // 1. SHADOW SYNDICATE HQ ENTRANCE GATE (-145, 0, -255)
  // =========================================================================
  {
    const bunker = new THREE.Group();
    bunker.position.set(-145, 0, -255);

    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x14151f,
      metalness: 0.6,
      roughness: 0.4,
    });
    const blastDoorMat = new THREE.MeshStandardMaterial({
      color: 0x1e202c,
      metalness: 0.85,
      roughness: 0.25,
    });

    // Concrete/obsidian canyon bunker shell
    const shell = new THREE.Mesh(new THREE.BoxGeometry(10, 6.2, 6), obsidianMat);
    shell.position.set(0, 3.1, -1.5);
    bunker.add(shell);

    // Sloped armored bunker roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.8, 7.2), obsidianMat);
    roof.position.set(0, 6.4, -1.5);
    bunker.add(roof);

    // Armored blast door
    const door = new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.4, 0.5), blastDoorMat);
    door.position.set(0, 2.2, 1.5);
    bunker.add(door);

    // Pulsing red neon Syndicate emblem above the blast door
    const emblemTex = createSyndicateEmblemTexture();
    const emblemMat = new THREE.MeshBasicMaterial({ map: emblemTex });
    const emblem = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), emblemMat);
    emblem.position.set(0, 4.9, 1.82);
    bunker.add(emblem);

    // Pulsing red neon strips flanking the door
    const neonMat = new THREE.MeshBasicMaterial({ color: 0xff1a3c });
    const leftNeon = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.4, 0.16), neonMat);
    leftNeon.position.set(-2.4, 2.2, 1.75);
    bunker.add(leftNeon);
    const rightNeon = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.4, 0.16), neonMat);
    rightNeon.position.set(2.4, 2.2, 1.75);
    bunker.add(rightNeon);

    // Ground warning ring
    const groundRingMat = new THREE.MeshBasicMaterial({
      color: 0xff1a3c,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const groundRing = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.6, 28), groundRingMat);
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.set(0, 0.05, 3.4);
    bunker.add(groundRing);

    group.add(bunker);

    updaters.push((_dt, time) => {
      const pulse = 0.35 + Math.sin(time * 4.0) * 0.25;
      groundRingMat.opacity = pulse;
      const s = 1 + Math.sin(time * 3.0) * 0.06;
      emblem.scale.set(s, s, 1);
    });

    interactables.push({
      id: 'syndicate_hq_gate',
      type: 'secret_pathway',
      pathwayId: 'syndicate_hq_gate',
      endingId: 'shadow_syndicate',
      label: 'Shadow Syndicate HQ',
      sublabel: 'Infiltrate the secret obsidian bunker',
      x: -145,
      y: 1.8,
      z: -251.5,
      radius: 4.5,
    });
  }

  // =========================================================================
  // 2. ALLEY GLITCH PORTAL (-82, 0, -242) -> time_traveler
  // =========================================================================
  {
    const rift = new THREE.Group();
    rift.position.set(-82, 0, -242);

    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.0, 0.12, 12, 36),
      new THREE.MeshBasicMaterial({ color: 0xaa2bff }),
    );
    outerRing.position.y = 2.4;
    rift.add(outerRing);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.08, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x00f5ff }),
    );
    innerRing.position.y = 2.4;
    rift.add(innerRing);

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x6b18ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const coreDisc = new THREE.Mesh(new THREE.CircleGeometry(1.42, 24), coreMat);
    coreDisc.position.y = 2.4;
    rift.add(coreDisc);

    // Floating matrix glitch cubes
    const glitchCubes: THREE.Mesh[] = [];
    const cubeGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    for (let i = 0; i < 10; i++) {
      const c = new THREE.Mesh(
        cubeGeo,
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x00f5ff : 0xd946ff }),
      );
      const a = (i / 10) * Math.PI * 2;
      c.position.set(Math.cos(a) * 2.1, 2.4 + Math.sin(a * 2) * 0.9, Math.sin(a) * 0.7);
      rift.add(c);
      glitchCubes.push(c);
    }

    group.add(rift);

    updaters.push((_dt, time) => {
      outerRing.rotation.z = time * 1.4;
      innerRing.rotation.z = -time * 2.1;
      innerRing.rotation.y = Math.sin(time * 1.8) * 0.5;
      coreMat.opacity = 0.45 + Math.sin(time * 6.0) * 0.2;
      for (let i = 0; i < glitchCubes.length; i++) {
        const a = time * 1.6 + (i / glitchCubes.length) * Math.PI * 2;
        glitchCubes[i].position.set(
          Math.cos(a) * 2.05,
          2.4 + Math.sin(a * 2.0) * 1.1,
          Math.sin(a) * 0.65,
        );
        glitchCubes[i].rotation.x = time * 2.5 + i;
        glitchCubes[i].rotation.y = time * 2.0;
      }
    });

    interactables.push({
      id: 'alley_glitch_portal',
      type: 'secret_pathway',
      pathwayId: 'alley_glitch_portal',
      endingId: 'time_traveler',
      label: 'Alley Glitch Portal',
      sublabel: 'Step through the shimmering temporal rift',
      x: -82,
      y: 2.0,
      z: -242,
      radius: 3.8,
    });
  }

  // =========================================================================
  // 3. UFO CROP CIRCLE & ALIEN LAUNCHPAD (-240, 0, -120) -> alien_overlord
  // =========================================================================
  {
    const ufoSite = new THREE.Group();
    ufoSite.position.set(-240, 0, -120);

    // Concentric glowing crop circle rings on the ground
    const cropRingMat = new THREE.MeshBasicMaterial({
      color: 0x39ff14,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    for (const [innerR, outerR] of [
      [2.5, 3.1],
      [5.0, 5.7],
      [7.8, 8.4],
    ]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(innerR, outerR, 40), cropRingMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      ufoSite.add(ring);
    }

    // Translucent green tractor beam shining down
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x39ff14,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.ConeGeometry(3.4, 8.2, 24, 1, true), beamMat);
    beam.position.y = 4.1;
    ufoSite.add(beam);

    // Hovering Flying Saucer
    const saucer = new THREE.Group();
    saucer.position.y = 8.4;

    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x8ea0b5,
      metalness: 0.85,
      roughness: 0.2,
    });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 1.1, 24), hullMat);
    saucer.add(disc);

    const underDisc = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 2.0, 0.7, 24), hullMat);
    underDisc.position.y = -0.9;
    saucer.add(underDisc);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: 0x44ff77,
        emissive: new THREE.Color(0x22cc55),
        emissiveIntensity: 0.7,
        transparent: true,
        opacity: 0.78,
      }),
    );
    dome.position.y = 0.45;
    saucer.add(dome);

    // Glowing green rim lights around saucer
    const rimLightMat = new THREE.MeshBasicMaterial({ color: 0x66ff66 });
    const rimLightGeo = new THREE.SphereGeometry(0.24, 8, 8);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const bulb = new THREE.Mesh(rimLightGeo, rimLightMat);
      bulb.position.set(Math.cos(a) * 4.1, -0.25, Math.sin(a) * 4.1);
      saucer.add(bulb);
    }

    ufoSite.add(saucer);
    group.add(ufoSite);

    updaters.push((_dt, time) => {
      saucer.rotation.y = time * 0.9;
      saucer.position.y = 8.4 + Math.sin(time * 2.1) * 0.55;
      beamMat.opacity = 0.16 + Math.sin(time * 3.5) * 0.08;
    });

    interactables.push({
      id: 'ufo_crop_circle',
      type: 'secret_pathway',
      pathwayId: 'ufo_crop_circle',
      endingId: 'alien_overlord',
      label: 'UFO Crop Circle',
      sublabel: 'Step into the tractor beam & board the saucer',
      x: -240,
      y: 1.5,
      z: -120,
      radius: 5.5,
    });
  }

  // =========================================================================
  // 4. PIRATE COVE & SECRET DOCK (250, 0, -110) -> pirate_treasure
  // =========================================================================
  {
    const cove = new THREE.Group();
    cove.position.set(250, 0, -110);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4726, roughness: 0.9 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x452b15, roughness: 0.92 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      metalness: 0.85,
      roughness: 0.2,
      emissive: new THREE.Color(0x885500),
      emissiveIntensity: 0.4,
    });

    // Wooden pier deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(10, 0.45, 5.2), woodMat);
    deck.position.set(0, 0.65, 0);
    cove.add(deck);

    // Pier pilings
    const postGeo = new THREE.CylinderGeometry(0.24, 0.28, 2.2, 8);
    for (const [px, pz] of [
      [-4.4, -2.2],
      [-4.4, 2.2],
      [0, -2.2],
      [0, 2.2],
      [4.4, -2.2],
      [4.4, 2.2],
    ]) {
      const post = new THREE.Mesh(postGeo, darkWoodMat);
      post.position.set(px, 0.7, pz);
      cove.add(post);
    }

    // Tall wooden mast with Pirate Flag
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 8.5, 10), darkWoodMat);
    mast.position.set(-3.2, 4.5, -1.6);
    cove.add(mast);

    const flagTex = createPirateFlagTexture();
    const flagMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 2.0),
      new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide }),
    );
    flagMesh.position.set(-1.6, 7.6, -1.6);
    cove.add(flagMesh);

    // Glowing Open Pirate Treasure Chest
    const chestGroup = new THREE.Group();
    chestGroup.position.set(2.4, 0.9, 0);

    const chestBase = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 1.3), darkWoodMat);
    chestBase.position.y = 0.55;
    chestGroup.add(chestBase);

    const chestLid = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.4, 1.3), darkWoodMat);
    chestLid.position.set(0, 1.35, -0.55);
    chestLid.rotation.x = -0.85;
    chestGroup.add(chestLid);

    // Overflowing gold mound
    const goldMound = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 10), goldMat);
    goldMound.scale.set(1.15, 0.55, 0.72);
    goldMound.position.y = 1.05;
    chestGroup.add(goldMound);

    // Floating golden coin sparkles above chest
    const coinSparkles = new THREE.Group();
    coinSparkles.position.y = 1.8;
    const coinGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.05, 12);
    for (let i = 0; i < 6; i++) {
      const coin = new THREE.Mesh(coinGeo, goldMat);
      const a = (i / 6) * Math.PI * 2;
      coin.position.set(Math.cos(a) * 0.75, (i % 2) * 0.3, Math.sin(a) * 0.5);
      coin.rotation.x = Math.PI / 2;
      coinSparkles.add(coin);
    }
    chestGroup.add(coinSparkles);

    cove.add(chestGroup);
    group.add(cove);

    updaters.push((_dt, time) => {
      flagMesh.rotation.y = Math.sin(time * 2.8) * 0.2;
      coinSparkles.rotation.y = time * 1.5;
      coinSparkles.position.y = 1.75 + Math.sin(time * 3.0) * 0.18;
    });

    interactables.push({
      id: 'pirate_cove_dock',
      type: 'secret_pathway',
      pathwayId: 'pirate_cove_dock',
      endingId: 'pirate_treasure',
      label: 'Pirate Cove Secret Dock',
      sublabel: 'Claim the legendary Pirate Treasure!',
      x: 252,
      y: 1.5,
      z: -110,
      radius: 4.5,
    });
  }

  // =========================================================================
  // 5. NORTH POLE SECRET CHIMNEY (120, 0, -340) -> santa_claus
  // =========================================================================
  {
    const northPole = new THREE.Group();
    northPole.position.set(120, 0, -340);

    // Festive snowy patch
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.9 });
    const snowPatch = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 0.25, 24), snowMat);
    snowPatch.position.y = 0.12;
    northPole.add(snowPatch);

    // Red sleigh landing pad ring
    const sleighPad = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 5.0, 32),
      new THREE.MeshBasicMaterial({ color: 0xe61c2e, side: THREE.DoubleSide }),
    );
    sleighPad.rotation.x = -Math.PI / 2;
    sleighPad.position.y = 0.28;
    northPole.add(sleighPad);

    // Glowing Red Brick Chimney
    const brickMat = new THREE.MeshStandardMaterial({ color: 0xb32626, roughness: 0.85 });
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.4, 2.6), brickMat);
    chimney.position.set(0, 2.3, 0);
    northPole.add(chimney);

    // Snow-topped chimney rim
    const chimneyRim = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.45, 3.0), snowMat);
    chimneyRim.position.set(0, 4.55, 0);
    northPole.add(chimneyRim);

    // Warm golden magical firelight inside top of chimney
    const chimneyGlow = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.2, 1.9),
      new THREE.MeshBasicMaterial({ color: 0xffd044 }),
    );
    chimneyGlow.position.set(0, 4.78, 0);
    northPole.add(chimneyGlow);

    // Giant festive Candy Canes flanking the chimney
    const redMat = new THREE.MeshStandardMaterial({ color: 0xe61c2e, roughness: 0.35 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
    for (const cx of [-4.2, 4.2]) {
      const cane = new THREE.Group();
      cane.position.set(cx, 0.2, 2.2);
      for (let seg = 0; seg < 6; seg++) {
        const piece = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 0.7, 10),
          seg % 2 === 0 ? redMat : whiteMat,
        );
        piece.position.y = 0.35 + seg * 0.7;
        cane.add(piece);
      }
      const hook = new THREE.Mesh(
        new THREE.TorusGeometry(0.6, 0.24, 10, 18, Math.PI),
        redMat,
      );
      hook.position.set(cx > 0 ? -0.6 : 0.6, 4.4, 0);
      cane.add(hook);
      northPole.add(cane);
    }

    // Rising chimney snow/magic puffs
    const puffs: THREE.Mesh[] = [];
    const puffGeo = new THREE.SphereGeometry(0.45, 8, 8);
    const puffMat = new THREE.MeshBasicMaterial({
      color: 0xfff3cc,
      transparent: true,
      opacity: 0.65,
    });
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(puffGeo, puffMat);
      p.position.set(0, 5.2 + i * 1.1, 0);
      northPole.add(p);
      puffs.push(p);
    }

    group.add(northPole);

    updaters.push((_dt, time) => {
      for (let i = 0; i < puffs.length; i++) {
        const cycle = (time * 0.6 + i * 0.2) % 1;
        puffs[i].position.y = 5.0 + cycle * 4.8;
        puffs[i].position.x = Math.sin(time * 2 + i) * 0.45;
        const s = 0.5 + cycle * 1.1;
        puffs[i].scale.setScalar(s);
      }
    });

    interactables.push({
      id: 'north_pole_chimney',
      type: 'secret_pathway',
      pathwayId: 'north_pole_chimney',
      endingId: 'santa_claus',
      label: 'North Pole Secret Chimney',
      sublabel: 'Hop down the festive chimney & become Santa!',
      x: 120,
      y: 1.5,
      z: -337,
      radius: 4.8,
    });
  }

  // =========================================================================
  // 6. MIDNIGHT BANK VAULT ALLEY (24, 0, -190) -> robber
  // =========================================================================
  {
    const vault = new THREE.Group();
    vault.position.set(24, 0, -190);

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x2d3038, roughness: 0.85 });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x677282,
      metalness: 0.85,
      roughness: 0.25,
    });

    // Concrete alcove wall
    const alcove = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.8, 1.8), concreteMat);
    alcove.position.set(0, 2.4, -0.8);
    vault.add(alcove);

    // Circular steel bank vault door
    const doorDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 0.36, 24), steelMat);
    doorDisc.rotation.x = Math.PI / 2;
    doorDisc.position.set(0, 2.1, 0.2);
    vault.add(doorDisc);

    // Spoked vault wheel
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0, 2.1, 0.44);
    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.08, 10, 20), steelMat);
    wheelGroup.add(wheelRim);
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.08), steelMat);
      spoke.rotation.z = (i / 4) * Math.PI;
      wheelGroup.add(spoke);
    }
    vault.add(wheelGroup);

    // Blinking red security LED
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xff1e3c });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), ledMat);
    led.position.set(1.9, 2.6, 0.16);
    vault.add(led);

    group.add(vault);

    updaters.push((_dt, time) => {
      wheelGroup.rotation.z = Math.sin(time * 0.8) * 0.45;
      ledMat.color.setHex(Math.sin(time * 6.0) > 0 ? 0xff1e3c : 0x440811);
    });

    interactables.push({
      id: 'bank_heist_alley',
      type: 'secret_pathway',
      pathwayId: 'bank_heist_alley',
      endingId: 'robber',
      label: 'Midnight Bank Vault',
      sublabel: 'Crack the secret vault (Needs Crowbar & Mask)',
      x: 24,
      y: 1.8,
      z: -188.5,
      radius: 3.8,
    });
  }

  // =========================================================================
  // 7. LAUNCHPAD COMMAND CONSOLE (115, 0, -238) -> elon_musk
  // =========================================================================
  {
    const consoleGroup = new THREE.Group();
    consoleGroup.position.set(115, 0, -238);

    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x222a38,
      metalness: 0.75,
      roughness: 0.3,
    });

    // Console pedestal
    const ped = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 1.4), metalMat);
    ped.position.y = 0.7;
    consoleGroup.add(ped);

    // Glowing Mars screen
    const screenTex = createMarsConsoleTexture();
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 1.35),
      new THREE.MeshBasicMaterial({ map: screenTex }),
    );
    screen.position.set(0, 1.75, 0.42);
    screen.rotation.x = -0.4;
    consoleGroup.add(screen);

    // Holographic rotating Red Planet Mars above console
    const marsHolo = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 18, 14),
      new THREE.MeshStandardMaterial({
        color: 0xff5a2c,
        emissive: new THREE.Color(0xc43210),
        emissiveIntensity: 0.75,
        roughness: 0.55,
      }),
    );
    marsHolo.position.set(0, 3.2, 0);
    consoleGroup.add(marsHolo);

    const marsOrbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.03, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
    );
    marsOrbitRing.position.set(0, 3.2, 0);
    marsOrbitRing.rotation.x = Math.PI / 2.6;
    consoleGroup.add(marsOrbitRing);

    group.add(consoleGroup);

    updaters.push((_dt, time) => {
      marsHolo.rotation.y = time * 0.8;
      marsHolo.position.y = 3.2 + Math.sin(time * 2.2) * 0.14;
      marsOrbitRing.rotation.z = time * 1.4;
    });

    interactables.push({
      id: 'launchpad_console',
      type: 'secret_pathway',
      pathwayId: 'launchpad_console',
      endingId: 'elon_musk',
      label: 'Mars Launchpad Console',
      sublabel: 'Launch Mars Mission (Rocket Lv.5 + Mars Keycard)',
      x: 115,
      y: 1.6,
      z: -236.5,
      radius: 4.0,
    });
  }

  // =========================================================================
  // 8. ROOFTOP JUMP-PAD CHAIN (Skyline Golden Trophy Button)
  // =========================================================================
  {
    const chainGroup = new THREE.Group();

    const padGlowMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
    const padBaseMat = new THREE.MeshStandardMaterial({
      color: 0x1e2538,
      metalness: 0.7,
      roughness: 0.3,
    });
    const padRings: THREE.Mesh[] = [];

    for (const pad of ROOFTOP_JUMP_PADS) {
      const pGroup = new THREE.Group();
      pGroup.position.set(pad.x, pad.y, pad.z);

      // Floating platform base for elevated jump pads
      if (pad.y > 0.5) {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.5, 5.5), padBaseMat);
        deck.position.y = -0.25;
        pGroup.add(deck);
      }

      const padDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 0.25, 20), padBaseMat);
      padDisc.position.y = 0.12;
      pGroup.add(padDisc);

      const glowRing = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.1, 10, 28), padGlowMat);
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.y = 0.28;
      pGroup.add(glowRing);
      padRings.push(glowRing);

      chainGroup.add(pGroup);
    }

    // Skyline Golden Trophy Platform & Secret Button at the top of the Jump-Pad Chain
    const trophyPos = new THREE.Vector3(26, 15.5, -89);
    const trophyGroup = new THREE.Group();
    trophyGroup.position.copy(trophyPos);

    const skyDeck = new THREE.Mesh(
      new THREE.BoxGeometry(7.0, 0.6, 7.0),
      new THREE.MeshStandardMaterial({
        color: 0x262d42,
        metalness: 0.65,
        roughness: 0.3,
      }),
    );
    skyDeck.position.y = -0.3;
    trophyGroup.add(skyDeck);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      metalness: 0.88,
      roughness: 0.18,
      emissive: new THREE.Color(0x996600),
      emissiveIntensity: 0.45,
    });

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 1.0, 16), goldMat);
    ped.position.y = 0.5;
    trophyGroup.add(ped);

    // Big gleaming Golden Trophy Cup / Button
    const trophyCup = new THREE.Group();
    trophyCup.position.y = 1.9;
    const cupBody = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.42, 1.1, 16), goldMat);
    trophyCup.add(cupBody);
    const cupHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.06, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xffe875 }),
    );
    trophyCup.add(cupHalo);
    trophyGroup.add(trophyCup);

    chainGroup.add(trophyGroup);
    group.add(chainGroup);

    updaters.push((_dt, time) => {
      for (let i = 0; i < padRings.length; i++) {
        padRings[i].position.y = 0.28 + Math.sin(time * 4.5 + i) * 0.1;
      }
      trophyCup.rotation.y = time * 1.5;
      trophyCup.position.y = 1.9 + Math.sin(time * 2.5) * 0.16;
    });

    interactables.push({
      id: 'rooftop_jumppad_chain',
      type: 'secret_pathway',
      pathwayId: 'rooftop_jumppad_chain',
      label: 'Skyline Golden Trophy Button',
      sublabel: 'Claim the hidden Rooftop Skyline Secret!',
      x: trophyPos.x,
      y: trophyPos.y + 1.5,
      z: trophyPos.z,
      radius: 4.5,
    });
  }

  const update = (dt: number, time: number): void => {
    for (let i = 0; i < updaters.length; i++) {
      updaters[i](dt, time);
    }
  };

  return { group, interactables, update };
}
