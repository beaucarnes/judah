import * as THREE from 'three';
import type { PlayerTransform, ToolId } from '../types/game';
import type { CollidableBox } from './OverworldBuilder';

export type { CollidableBox };

function getToolHeadMaterial(level: number): THREE.MeshStandardMaterial {
  if (level <= 2) {
    // Wood
    return new THREE.MeshStandardMaterial({
      color: '#b07442',
      roughness: 0.82,
      metalness: 0.05,
    });
  }
  if (level <= 4) {
    // Iron
    return new THREE.MeshStandardMaterial({
      color: '#cfd8e3',
      roughness: 0.32,
      metalness: 0.82,
    });
  }
  if (level <= 6) {
    // Gold
    return new THREE.MeshStandardMaterial({
      color: '#ffd000',
      roughness: 0.2,
      metalness: 0.88,
      emissive: '#996600',
      emissiveIntensity: 0.24,
    });
  }
  if (level <= 8) {
    // Diamond
    return new THREE.MeshStandardMaterial({
      color: '#38f6ff',
      roughness: 0.14,
      metalness: 0.45,
      emissive: '#00b4d8',
      emissiveIntensity: 0.55,
    });
  }
  // Cosmic Purple/Cyan (lvl 9-10+)
  return new THREE.MeshStandardMaterial({
    color: '#c04dff',
    roughness: 0.12,
    metalness: 0.55,
    emissive: '#00f5ff',
    emissiveIntensity: 0.85,
  });
}

function buildToolMesh(toolId: ToolId, level: number): THREE.Group {
  const toolGroup = new THREE.Group();
  const handleMat = new THREE.MeshStandardMaterial({
    color: level >= 9 ? '#24144a' : '#854d27',
    roughness: 0.68,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: level >= 9 ? '#4c1d95' : '#3b2416',
    roughness: 0.85,
  });
  const ferruleMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    metalness: 0.8,
    roughness: 0.28,
  });
  const headMat = getToolHeadMaterial(level);

  // Smooth tapered handle with grip wrap & metallic collar ferrule
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 1.12, 12), handleMat);
  handle.position.y = 0.46;
  handle.castShadow = true;
  toolGroup.add(handle);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.06, 0.34, 12), gripMat);
  grip.position.y = 0.1;
  toolGroup.add(grip);

  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.056, 0.1, 12), ferruleMat);
  ferrule.position.y = 0.98;
  toolGroup.add(ferrule);

  if (toolId === 'shovel') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.06), headMat);
    blade.position.y = 1.18;
    blade.castShadow = true;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.22, 4), headMat);
    tip.rotation.y = Math.PI / 4;
    tip.position.y = 1.49;
    toolGroup.add(blade, tip);
  } else if (toolId === 'axe') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.34, 0.1), headMat);
    blade.position.set(0.18, 1.02, 0);
    blade.castShadow = true;
    const edge = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.22, 4), headMat);
    edge.rotation.z = -Math.PI / 2;
    edge.position.set(0.44, 1.02, 0);
    const poll = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.12), headMat);
    poll.position.set(-0.08, 1.02, 0);
    toolGroup.add(blade, edge, poll);
  } else if (toolId === 'fork') {
    const base = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.28, 6, 10), headMat);
    base.rotation.z = Math.PI / 2;
    base.position.y = 1.06;
    toolGroup.add(base);
    for (let i = -1; i <= 1; i++) {
      const tine = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.38, 6, 10), headMat);
      tine.position.set(i * 0.13, 1.28, 0);
      tine.castShadow = true;
      toolGroup.add(tine);
    }
  } else {
    // Spoon
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 12), headMat);
    bowl.scale.set(0.92, 1.35, 0.44);
    bowl.position.y = 1.24;
    bowl.castShadow = true;
    toolGroup.add(bowl);
  }

  // Cosmic aura ring for max-tier tools
  if (level >= 9) {
    const aura = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.032, 10, 22),
      new THREE.MeshBasicMaterial({ color: '#00f5ff' })
    );
    aura.position.y = 1.16;
    toolGroup.add(aura);
  }

  // Tilt slightly forward in hand
  toolGroup.rotation.x = Math.PI / 2.6;
  return toolGroup;
}

function buildHeadwearMesh(tier: number): THREE.Group {
  const hat = new THREE.Group();
  const clamped = Math.max(0, Math.min(4, Math.floor(tier)));

  if (clamped === 0) {
    // Sporty curved red & white cap
    const capRed = new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.62 });
    const capWhite = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.58 });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.385, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      capRed
    );
    dome.scale.set(0.98, 0.92, 1.02);
    dome.position.y = -0.02;
    dome.castShadow = true;

    const topButton = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), capWhite);
    topButton.position.y = 0.33;

    const frontPatch = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      capWhite
    );
    frontPatch.scale.set(1.1, 0.78, 0.3);
    frontPatch.position.set(0, 0.14, 0.34);

    // Curved baseball brim
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.36, 0.045, 18, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
      capWhite
    );
    brim.position.set(0, 0.02, 0.16);
    brim.scale.set(1.02, 1, 1.38);
    brim.rotation.x = 0.08;
    brim.castShadow = true;

    hat.add(dome, topButton, frontPatch, brim);
  } else if (clamped === 1) {
    // Bright yellow safety hard hat
    const yellowMat = new THREE.MeshStandardMaterial({ color: '#ffd000', roughness: 0.3, metalness: 0.08 });
    const ridgeMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.3 });
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.405, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      yellowMat
    );
    shell.scale.set(1.0, 0.95, 1.05);
    shell.position.y = -0.01;
    shell.castShadow = true;

    const ridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.42, 6, 10), ridgeMat);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.y = 0.35;

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.055, 20), yellowMat);
    rim.scale.set(1.0, 1, 1.12);
    rim.position.set(0, 0.01, 0.04);
    rim.castShadow = true;

    hat.add(shell, ridge, rim);
  } else if (clamped === 2) {
    // Stylish charcoal fedora with gold satin band
    const feltMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.62 });
    const goldBandMat = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.55, roughness: 0.28 });

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.045, 24), feltMat);
    brim.scale.set(1.0, 1, 1.1);
    brim.position.y = 0.02;
    brim.castShadow = true;

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.36, 0.36, 20), feltMat);
    crown.scale.set(0.98, 1, 1.08);
    crown.position.y = 0.21;
    crown.castShadow = true;

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.352, 0.368, 0.085, 20), goldBandMat);
    band.scale.set(0.98, 1, 1.08);
    band.position.y = 0.095;

    hat.add(brim, crown, band);
  } else if (clamped === 3) {
    // Tall glossy black top hat with crimson silk ribbon
    const silkMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.24, metalness: 0.12 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.38 });

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.55, 0.048, 24), silkMat);
    brim.position.y = 0.02;
    brim.castShadow = true;

    const tall = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.32, 0.72, 22), silkMat);
    tall.position.y = 0.39;
    tall.castShadow = true;

    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.33, 0.13, 22), ribbonMat);
    ribbon.position.y = 0.11;

    hat.add(brim, tall, ribbon);
  } else {
    // Tier 4: Glowing golden crown with sparkling gems!
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#ffd700',
      metalness: 0.88,
      roughness: 0.16,
      emissive: '#ffaa00',
      emissiveIntensity: 0.52,
    });
    const velvetMat = new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.75 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.35, 0.24, 22), goldMat);
    base.position.y = 0.12;
    base.castShadow = true;
    hat.add(base);

    const cushion = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      velvetMat
    );
    cushion.position.y = 0.15;
    hat.add(cushion);

    const gemColors = ['#ff006e', '#00f5ff', '#38b000', '#ffbe0b', '#9b5de5'];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 6), goldMat);
      spike.position.set(Math.sin(a) * 0.33, 0.38, Math.cos(a) * 0.33);
      hat.add(spike);

      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), goldMat);
      orb.position.set(Math.sin(a) * 0.33, 0.54, Math.cos(a) * 0.33);
      hat.add(orb);

      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.068, 0),
        new THREE.MeshBasicMaterial({ color: gemColors[i] })
      );
      gem.position.set(Math.sin(a) * 0.385, 0.14, Math.cos(a) * 0.385);
      hat.add(gem);
    }
  }

  return hat;
}

export class PlayerController {
  public readonly mesh: THREE.Group;

  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement | Window;

  // Articulated character parts
  private readonly torsoGroup: THREE.Group;
  private readonly leftLegPivot: THREE.Group;
  private readonly rightLegPivot: THREE.Group;
  private readonly leftArmPivot: THREE.Group;
  private readonly rightArmPivot: THREE.Group;
  private readonly headGroup: THREE.Group;
  private readonly headwearAnchor: THREE.Group;
  private readonly toolAnchor: THREE.Group;
  private readonly swingTrail: THREE.Mesh;

  // State
  private position = new THREE.Vector3(0, 0, 4);
  private velocity = new THREE.Vector3(0, 0, 0);
  private facingYaw = Math.PI;
  private isGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private groundHeight = 0;
  private walkCycle = 0;
  private idleTime = 0;
  private swingTimer = 0;
  private currentSpeed = 0;

  // Input state
  private keys = new Set<string>();
  private externalMoveX = 0;
  private externalMoveZ = 0;
  private externalSprint = false;

  // Camera orbit state
  private cameraYaw = 0;
  private cameraPitch = 0.34;
  private cameraDistance = 12.5;
  private cameraMinDistance = 5.5;
  private cameraMaxDistance = 24;
  private cameraHeightOffset = 2.2;
  private cameraMaxY: number | null = null;
  private isPointerDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private smoothCamPos = new THREE.Vector3(0, 7, 16);
  private smoothLookAt = new THREE.Vector3(0, 2, 4);

  // Bound event listeners
  private readonly onKeyDown: (e: KeyboardEvent) => void;
  private readonly onKeyUp: (e: KeyboardEvent) => void;
  private readonly onPointerDown: (e: PointerEvent) => void;
  private readonly onPointerMove: (e: PointerEvent) => void;
  private readonly onPointerUp: () => void;
  private readonly onWheel: (e: WheelEvent) => void;
  private readonly onContextMenu: (e: MouseEvent) => void;

  constructor(camera: THREE.PerspectiveCamera, domElement?: HTMLElement) {
    this.camera = camera;
    this.domElement = domElement ?? window;

    // Build smooth, expressive, sculpted 3D character
    this.mesh = new THREE.Group();
    this.mesh.name = 'player_character';

    const jacketMat = new THREE.MeshStandardMaterial({ color: '#1d84e8', roughness: 0.56, metalness: 0.04 });
    const jacketDarkMat = new THREE.MeshStandardMaterial({ color: '#14589e', roughness: 0.62 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#ffd60a', roughness: 0.42 });
    const shirtWhiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: '#26344a', roughness: 0.78 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: '#1d2738', roughness: 0.8 });
    const beltMat = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.55 });
    const buckleMat = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.82, roughness: 0.25 });
    const metalZipMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.22 });
    const shoeRedMat = new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.48 });
    const soleWhiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.52 });
    const skinMat = new THREE.MeshStandardMaterial({ color: '#f5be96', roughness: 0.6 });
    const cheekMat = new THREE.MeshStandardMaterial({ color: '#f08b7d', roughness: 0.7 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#4a2c18', roughness: 0.76 });
    const backpackMat = new THREE.MeshStandardMaterial({ color: '#f48c06', roughness: 0.58 });
    const backpackPocketMat = new THREE.MeshStandardMaterial({ color: '#d96b06', roughness: 0.64 });
    const strapMat = new THREE.MeshStandardMaterial({ color: '#293241', roughness: 0.72 });

    // ─── 1. Smooth Rounded Articulated Legs + Sculpted Athletic Sneakers ───
    const createLeg = (xOffset: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOffset, 0.88, 0);

      // Upper thigh (smooth tapered denim capsule)
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.138, 0.24, 8, 14), pantsMat);
      thigh.position.y = -0.18;
      thigh.castShadow = true;

      // Lower leg / calf
      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.118, 0.24, 8, 14), pantsMat);
      calf.position.y = -0.49;
      calf.castShadow = true;

      // Rolled denim ankle cuff
      const ankleCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.13, 0.075, 14), cuffMat);
      ankleCuff.position.y = -0.66;

      // Sculpted Athletic Sneaker (sole bottom rests cleanly at y = -0.88 => world y = 0)
      const sneaker = new THREE.Group();
      sneaker.position.set(0, -0.78, 0);

      // White rubber outsole (mid + rounded heel + rounded toe)
      const soleMid = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.075, 0.32), soleWhiteMat);
      soleMid.position.set(0, -0.062, 0.04);
      soleMid.castShadow = true;

      const soleHeel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.132, 0.075, 14), soleWhiteMat);
      soleHeel.position.set(0, -0.062, -0.12);

      const soleToe = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.132, 0.075, 14), soleWhiteMat);
      soleToe.position.set(0, -0.062, 0.20);

      // Crimson athletic sneaker upper
      const heelUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.128, 0.135, 14), shoeRedMat);
      heelUpper.position.set(0, 0.025, -0.08);
      heelUpper.castShadow = true;

      const midUpper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.125, 0.2), shoeRedMat);
      midUpper.position.set(0, 0.02, 0.02);
      midUpper.castShadow = true;

      const toeVamp = new THREE.Mesh(new THREE.SphereGeometry(0.128, 14, 10), shoeRedMat);
      toeVamp.scale.set(0.94, 0.64, 1.28);
      toeVamp.position.set(0, 0.008, 0.145);
      toeVamp.castShadow = true;

      // White rubber toe cap
      const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.112, 12, 10), soleWhiteMat);
      toeCap.scale.set(0.95, 0.48, 0.85);
      toeCap.position.set(0, -0.008, 0.22);

      // Padded ankle collar & tongue
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.03, 8, 14), soleWhiteMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.095, -0.045);

      const tongue = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.06, 6, 10), shoeRedMat);
      tongue.rotation.x = -0.35;
      tongue.position.set(0, 0.09, 0.06);

      // White sneaker laces (3 crisp bars across instep)
      for (let i = 0; i < 3; i++) {
        const lace = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.11, 4, 6), soleWhiteMat);
        lace.rotation.z = Math.PI / 2;
        lace.position.set(0, 0.072 - i * 0.014, 0.085 + i * 0.038);
        sneaker.add(lace);
      }

      // White side accent stripes on outer & inner sides
      for (const side of [-1, 1]) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.032, 0.17), soleWhiteMat);
        stripe.position.set(side * 0.122, 0.015, 0.02);
        stripe.rotation.x = 0.14;
        sneaker.add(stripe);
      }

      sneaker.add(soleMid, soleHeel, soleToe, heelUpper, midUpper, toeVamp, toeCap, collar, tongue);
      pivot.add(thigh, calf, ankleCuff, sneaker);
      return pivot;
    };

    this.leftLegPivot = createLeg(-0.185);
    this.rightLegPivot = createLeg(0.185);
    this.mesh.add(this.leftLegPivot, this.rightLegPivot);

    // ─── 2. Contoured Torso Group (pivoted at hips for sprint lean & breathing) ───
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.set(0, 0.88, 0);
    this.mesh.add(this.torsoGroup);

    // Rounded denim pelvis connecting hips to torso
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 12), pantsMat);
    pelvis.scale.set(1.06, 0.5, 0.78);
    pelvis.position.set(0, 0.02, 0);
    this.torsoGroup.add(pelvis);

    // Stylish leather belt + metallic brass buckle
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.328, 0.334, 0.088, 22), beltMat);
    belt.scale.set(1.08, 1, 0.77);
    belt.position.set(0, 0.11, 0);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.102, 0.048), buckleMat);
    buckle.position.set(0, 0.11, 0.248);
    const buckleInner = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.055, 0.054), beltMat);
    buckleInner.position.set(0, 0.11, 0.248);
    this.torsoGroup.add(belt, buckle, buckleInner);

    // Contoured beveled hoodie/jacket torso
    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.315, 0.35, 12, 22), jacketMat);
    chest.scale.set(1.16, 1.0, 0.78);
    chest.position.set(0, 0.44, 0);
    chest.castShadow = true;
    this.torsoGroup.add(chest);

    // Ribbed bottom hoodie waistband hem
    const waistHem = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.046, 10, 22), jacketDarkMat);
    waistHem.rotation.x = Math.PI / 2;
    waistHem.scale.set(1.14, 0.79, 1);
    waistHem.position.set(0, 0.175, 0);
    this.torsoGroup.add(waistHem);

    // Crisp white inner tee at collar + rolled hoodie collar
    const innerShirt = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.17, 0.12, 16), shirtWhiteMat);
    innerShirt.position.set(0, 0.75, 0.035);
    const hoodieCollar = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.058, 10, 20), jacketDarkMat);
    hoodieCollar.rotation.x = Math.PI / 2;
    hoodieCollar.position.set(0, 0.77, -0.01);
    hoodieCollar.castShadow = true;
    this.torsoGroup.add(innerShirt, hoodieCollar);

    // Zippered jacket front: central dark seam, yellow trim piping, silver pull, hoodie drawstrings
    const zipperTrack = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.56, 0.035), jacketDarkMat);
    zipperTrack.position.set(0, 0.44, 0.24);
    const zipperPull = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.06, 0.045), metalZipMat);
    zipperPull.position.set(0, 0.67, 0.252);
    this.torsoGroup.add(zipperTrack, zipperPull);

    for (const side of [-1, 1]) {
      // Golden accent piping beside zipper
      const piping = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.52, 6, 8), trimMat);
      piping.position.set(side * 0.046, 0.44, 0.242);
      this.torsoGroup.add(piping);

      // Hoodie drawstring
      const string = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.14, 5, 8), shirtWhiteMat);
      string.position.set(side * 0.085, 0.66, 0.235);
      string.rotation.z = side * 0.08;
      this.torsoGroup.add(string);

      // Angled front jacket pocket welt
      const pocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.14, 5, 8), jacketDarkMat);
      pocket.position.set(side * 0.21, 0.30, 0.225);
      pocket.rotation.z = side * 0.35;
      pocket.rotation.y = side * 0.3;
      this.torsoGroup.add(pocket);
    }

    // Detailed Rounded Backpack with Front Pouch, Haul Loop & Shoulder Straps
    const packBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.24, 10, 18), backpackMat);
    packBody.scale.set(1.12, 1.0, 0.66);
    packBody.position.set(0, 0.46, -0.29);
    packBody.castShadow = true;

    const packPocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.08, 8, 14), backpackPocketMat);
    packPocket.scale.set(1.22, 0.9, 0.52);
    packPocket.position.set(0, 0.35, -0.42);
    packPocket.castShadow = true;

    const packZipper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.03), metalZipMat);
    packZipper.position.set(0, 0.44, -0.455);

    const haulLoop = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.018, 8, 14, Math.PI), strapMat);
    haulLoop.position.set(0, 0.71, -0.28);

    this.torsoGroup.add(packBody, packPocket, packZipper, haulLoop);

    for (const side of [-1, 1]) {
      // Contoured backpack shoulder strap hugging front & back of shoulder
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(0.245, 0.034, 8, 18, Math.PI * 1.15),
        strapMat
      );
      strap.rotation.y = Math.PI / 2;
      strap.rotation.z = -0.1;
      strap.position.set(side * 0.225, 0.56, -0.01);
      this.torsoGroup.add(strap);

      // Strap buckle clip on chest
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.048, 0.03), buckleMat);
      clip.position.set(side * 0.225, 0.42, 0.235);
      this.torsoGroup.add(clip);
    }

    // ─── 3. Smooth Articulated Arms + Rounded Hands with Thumbs ───
    const createArm = (xOffset: number, side: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOffset, 0.68, 0);

      // Rounded deltoid shoulder cap
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.132, 14, 12), jacketMat);
      shoulder.castShadow = true;

      // Upper arm sleeve
      const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.106, 0.18, 8, 14), jacketMat);
      upperArm.position.set(0, -0.15, 0);
      upperArm.castShadow = true;

      // Forearm sleeve (slight natural bend)
      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.19, 8, 14), jacketMat);
      forearm.position.set(0, -0.37, 0.02);
      forearm.rotation.x = -0.1;
      forearm.castShadow = true;

      // Ribbed dark sleeve cuff
      const sleeveCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.092, 0.055, 14), jacketDarkMat);
      sleeveCuff.position.set(0, -0.50, 0.032);
      sleeveCuff.rotation.x = -0.1;

      // Smooth rounded hand + sculpted thumb
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.096, 14, 12), skinMat);
      palm.scale.set(0.92, 1.05, 0.85);
      palm.position.set(0, -0.59, 0.042);
      palm.castShadow = true;

      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.052, 6, 8), skinMat);
      thumb.position.set(-side * 0.072, -0.565, 0.088);
      thumb.rotation.set(0.55, 0, side * 0.45);

      pivot.add(shoulder, upperArm, forearm, sleeveCuff, palm, thumb);
      return pivot;
    };

    this.leftArmPivot = createArm(-0.445, -1);
    this.rightArmPivot = createArm(0.445, 1);
    this.torsoGroup.add(this.leftArmPivot, this.rightArmPivot);

    // Tool anchor cleanly aligned to right hand
    this.toolAnchor = new THREE.Group();
    this.toolAnchor.position.set(0, -0.59, 0.09);
    this.rightArmPivot.add(this.toolAnchor);

    // Brief swing slash/flash trail
    this.swingTrail = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.12, 8, 18, Math.PI * 0.75),
      new THREE.MeshBasicMaterial({
        color: '#fff066',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      })
    );
    this.swingTrail.position.set(0.35, 0.47, 0.85);
    this.swingTrail.rotation.set(Math.PI / 2, 0, -Math.PI / 4);
    this.torsoGroup.add(this.swingTrail);

    // ─── 4. Smooth Sculpted Head, Neck, Hair & Expressive Face ───
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.90, 0);
    this.torsoGroup.add(this.headGroup);

    // Distinct neck cylinder
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.142, 0.22, 16), skinMat);
    neck.position.set(0, 0.04, 0);
    neck.castShadow = true;
    this.headGroup.add(neck);

    // Smooth oval sculpted head
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.355, 24, 20), skinMat);
    headMesh.scale.set(0.95, 1.06, 0.99);
    headMesh.position.set(0, 0.32, 0);
    headMesh.castShadow = true;
    this.headGroup.add(headMesh);

    // Sculpted ears
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), skinMat);
      ear.scale.set(0.46, 1.0, 0.76);
      ear.position.set(side * 0.33, 0.31, -0.015);
      ear.castShadow = true;
      this.headGroup.add(ear);
    }

    // Sculpted layered hair cap (cranial dome + back fullness + swept front bangs + sideburns)
    const hairDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.372, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    hairDome.scale.set(0.97, 1.06, 1.02);
    hairDome.position.set(0, 0.34, -0.02);
    hairDome.rotation.x = -0.18;
    hairDome.castShadow = true;
    this.headGroup.add(hairDome);

    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 14), hairMat);
    hairBack.scale.set(0.95, 0.88, 0.82);
    hairBack.position.set(0, 0.28, -0.085);
    this.headGroup.add(hairBack);

    // Layered swept front bangs framing forehead cleanly under hats
    const bangSpecs: Array<[number, number, number, number, number]> = [
      [-0.14, 0.54, 0.25, 0.35, 0.14],
      [-0.03, 0.555, 0.285, 0.18, 0.16],
      [0.09, 0.545, 0.275, -0.22, 0.15],
      [0.19, 0.51, 0.22, -0.48, 0.13],
    ];
    for (const [bx, by, bz, rz, len] of bangSpecs) {
      const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, len, 6, 10), hairMat);
      lock.position.set(bx, by, bz);
      lock.rotation.set(0.42, 0, rz);
      this.headGroup.add(lock);
    }

    for (const side of [-1, 1]) {
      const sideburn = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.11, 6, 8), hairMat);
      sideburn.position.set(side * 0.305, 0.34, 0.065);
      this.headGroup.add(sideburn);
    }

    // Expressive eyes (white sclera + ocean-blue iris + dark pupil + white catchlight sparkle!)
    const whiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const irisMat = new THREE.MeshStandardMaterial({ color: '#1d78b8', roughness: 0.22, metalness: 0.1 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
    const lashMat = new THREE.MeshStandardMaterial({ color: '#2e1a0e', roughness: 0.7 });

    for (const side of [-1, 1]) {
      const ex = side * 0.122;
      const ey = 0.35;
      const ez = 0.305;

      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 12), whiteMat);
      sclera.scale.set(1.05, 1.12, 0.55);
      sclera.position.set(ex, ey, ez);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.043, 12, 10), irisMat);
      iris.scale.set(1.0, 1.08, 0.45);
      iris.position.set(ex, ey, ez + 0.024);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), pupilMat);
      pupil.scale.set(1.0, 1.05, 0.4);
      pupil.position.set(ex, ey, ez + 0.035);

      // Crisp upper-right white catchlight sparkle
      const sparkleMain = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), whiteMat);
      sparkleMain.position.set(ex + 0.017, ey + 0.02, ez + 0.044);

      const sparkleSub = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 6, 6), whiteMat);
      sparkleSub.position.set(ex - 0.013, ey - 0.015, ez + 0.042);

      // Subtle upper lash line
      const lid = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.009, 6, 12, Math.PI * 0.8), lashMat);
      lid.position.set(ex, ey + 0.015, ez + 0.025);
      lid.rotation.z = 0.3;

      // Sculpted rounded eyebrow
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.088, 6, 10), hairMat);
      brow.position.set(ex, ey + 0.105, ez + 0.01);
      brow.rotation.z = Math.PI / 2 + side * -0.14;

      // Subtle warm rosy cheek
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), cheekMat);
      cheek.scale.set(1.1, 0.65, 0.25);
      cheek.position.set(side * 0.20, 0.255, 0.28);

      this.headGroup.add(sclera, iris, pupil, sparkleMain, sparkleSub, lid, brow, cheek);
    }

    // Small sculpted nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), skinMat);
    nose.scale.set(0.85, 0.95, 1.15);
    nose.position.set(0, 0.285, 0.356);
    this.headGroup.add(nose);

    // Friendly warm smile
    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.08, 0.016, 8, 18, Math.PI * 0.8),
      new THREE.MeshBasicMaterial({ color: '#7c2d12' })
    );
    smile.position.set(0, 0.218, 0.322);
    smile.rotation.z = Math.PI + 0.31;
    this.headGroup.add(smile);

    // Upgradable headwear anchor cleanly aligned on crown
    this.headwearAnchor = new THREE.Group();
    this.headwearAnchor.position.y = 0.58;
    this.headGroup.add(this.headwearAnchor);

    // Default cap & level-1 shovel
    this.setWealthTier(0);
    this.setEquippedTool('shovel', 1);

    this.mesh.position.copy(this.position);

    // Input listeners
    this.onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const code = e.code;
      this.keys.add(code);
      if (code === 'Space') {
        this.jumpBufferTimer = 0.16;
      }
    };

    this.onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    this.onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      // Only start orbit drag on the canvas itself so HUD clicks never conflict
      if (target && target.tagName !== 'CANVAS') return;
      if (e.button === 0 || e.button === 2) {
        this.isPointerDragging = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    };

    this.onPointerMove = (e: PointerEvent) => {
      if (!this.isPointerDragging) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      this.cameraYaw -= dx * 0.0065;
      this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * 0.005, 0.08, 1.12);
    };

    this.onPointerUp = () => {
      this.isPointerDragging = false;
    };

    this.onWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.tagName !== 'CANVAS') return;
      this.cameraDistance = THREE.MathUtils.clamp(
        this.cameraDistance + e.deltaY * 0.01,
        this.cameraMinDistance,
        this.cameraMaxDistance
      );
    };

    this.onContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.tagName === 'CANVAS') {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.domElement.addEventListener('pointerdown', this.onPointerDown as EventListener);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.domElement.addEventListener('wheel', this.onWheel as EventListener, { passive: true });
    this.domElement.addEventListener('contextmenu', this.onContextMenu as EventListener);
  }

  public getGroup(): THREE.Group {
    return this.mesh;
  }

  public setWealthTier(tier: number): void {
    while (this.headwearAnchor.children.length > 0) {
      this.headwearAnchor.remove(this.headwearAnchor.children[0]);
    }
    this.headwearAnchor.add(buildHeadwearMesh(tier));
  }

  public setEquippedTool(toolId: ToolId, level: number): void {
    while (this.toolAnchor.children.length > 0) {
      this.toolAnchor.remove(this.toolAnchor.children[0]);
    }
    this.toolAnchor.add(buildToolMesh(toolId, level));
  }

  public triggerSwingAnimation(): void {
    this.swingTimer = 0.26;
  }

  public setMoveInput(moveX: number, moveZ: number): void {
    this.externalMoveX = THREE.MathUtils.clamp(moveX, -1, 1);
    this.externalMoveZ = THREE.MathUtils.clamp(moveZ, -1, 1);
  }

  public setSprinting(sprinting: boolean): void {
    this.externalSprint = sprinting;
  }

  public triggerJump(): void {
    this.jumpBufferTimer = 0.16;
  }

  public launch(vy: number): void {
    this.velocity.y = vy;
    this.isGrounded = false;
    this.coyoteTimer = 0;
  }

  public setVelocityY(vy: number): void {
    this.velocity.y = vy;
    if (vy > 0) {
      this.isGrounded = false;
    }
  }

  public setGroundHeight(y: number): void {
    this.groundHeight = y;
  }

  public setCameraProfile(profile: 'overworld' | 'interior' | 'backrooms' | 'syndicate_hq'): void {
    if (profile === 'overworld') {
      this.cameraDistance = 12.5;
      this.cameraPitch = 0.34;
      this.cameraMinDistance = 5.5;
      this.cameraMaxDistance = 24;
      this.cameraHeightOffset = 2.2;
      this.cameraMaxY = null;
    } else if (profile === 'interior') {
      this.cameraDistance = 5.6;
      this.cameraPitch = 0.24;
      this.cameraMinDistance = 3.2;
      this.cameraMaxDistance = 9.5;
      this.cameraHeightOffset = 1.85;
      this.cameraMaxY = 6.2;
    } else if (profile === 'backrooms') {
      this.cameraDistance = 3.8;
      this.cameraPitch = 0.12;
      this.cameraMinDistance = 2.2;
      this.cameraMaxDistance = 5.0;
      this.cameraHeightOffset = 1.65;
      this.cameraMaxY = 3.5;
    } else {
      // syndicate_hq
      this.cameraDistance = 6.0;
      this.cameraPitch = 0.22;
      this.cameraMinDistance = 3.2;
      this.cameraMaxDistance = 10.0;
      this.cameraHeightOffset = 1.85;
      this.cameraMaxY = 6.8;
    }
    this.snapCamera();
  }

  private snapCamera(): void {
    const camOffset = new THREE.Vector3(
      Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDistance,
      Math.sin(this.cameraPitch) * this.cameraDistance + this.cameraHeightOffset,
      Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDistance
    );
    this.smoothCamPos.copy(this.position).add(camOffset);
    if (this.cameraMaxY !== null && this.smoothCamPos.y > this.cameraMaxY) {
      this.smoothCamPos.y = this.cameraMaxY;
    }
    this.smoothLookAt.set(this.position.x, this.position.y + 1.8, this.position.z);
  }

  public setPosition(x: number, y: number, z: number): void {
    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
    this.mesh.position.copy(this.position);
    // Snap camera near player immediately on teleport/transition
    this.snapCamera();
  }

  public setCameraYaw(yaw: number): void {
    this.cameraYaw = yaw;
  }

  public getCameraYaw(): number {
    return this.cameraYaw;
  }

  public getTransform(): PlayerTransform {
    const isSprinting =
      this.externalSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    return {
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
      rotationY: this.facingYaw,
      speed: this.currentSpeed,
      isGrounded: this.isGrounded,
      isSprinting,
    };
  }

  public update(dt: number, colliders: CollidableBox[], speedMultiplier = 1): void {
    const clampedDt = Math.min(dt, 0.05);
    this.idleTime += clampedDt;

    // Q / R keys smoothly rotate camera (E is reserved for Interact!)
    if (this.keys.has('KeyQ')) this.cameraYaw += 2.1 * clampedDt;
    if (this.keys.has('KeyR')) this.cameraYaw -= 2.1 * clampedDt;

    // Combine keyboard + mobile joystick movement input
    let inX = this.externalMoveX;
    let inZ = this.externalMoveZ;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inZ += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inX += 1;

    const inputLen = Math.hypot(inX, inZ);
    if (inputLen > 1) {
      inX /= inputLen;
      inZ /= inputLen;
    }

    const isSprinting =
      this.externalSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const baseSpeed = isSprinting ? 22 : 14;
    const moveSpeed = baseSpeed * speedMultiplier;

    // Transform input relative to camera yaw
    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);
    const worldDirX = inX * cosY + inZ * sinY;
    const worldDirZ = -inX * sinY + inZ * cosY;

    const targetVx = worldDirX * moveSpeed;
    const targetVz = worldDirZ * moveSpeed;
    const accel = this.isGrounded ? 16 : 7;
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, targetVx, Math.min(1, accel * clampedDt));
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, targetVz, Math.min(1, accel * clampedDt));

    this.currentSpeed = Math.hypot(this.velocity.x, this.velocity.z);

    // Rotate character smoothly toward movement direction
    if (this.currentSpeed > 0.6) {
      const targetYaw = Math.atan2(this.velocity.x, this.velocity.z);
      let diff = targetYaw - this.facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facingYaw += diff * Math.min(1, 14 * clampedDt);
    }

    // Jump with generous coyote time & jump buffering
    if (this.isGrounded) {
      this.coyoteTimer = 0.16;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - clampedDt);
    }
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - clampedDt);
      if (this.coyoteTimer > 0) {
        this.velocity.y = 16.5;
        this.isGrounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
      }
    }

    // Gravity
    this.velocity.y -= 38 * clampedDt;
    this.velocity.y = Math.max(this.velocity.y, -75);

    const playerRadius = 0.52;
    const playerHeight = 2.4;

    // Horizontal move & AABB slide collision (X then Z)
    this.position.x += this.velocity.x * clampedDt;
    for (const box of colliders) {
      if (
        this.position.y + playerHeight > box.minY + 0.08 &&
        this.position.y < box.maxY - 0.15 &&
        this.position.z + playerRadius > box.minZ &&
        this.position.z - playerRadius < box.maxZ &&
        this.position.x + playerRadius > box.minX &&
        this.position.x - playerRadius < box.maxX
      ) {
        if (this.velocity.x > 0) this.position.x = box.minX - playerRadius;
        else if (this.velocity.x < 0) this.position.x = box.maxX + playerRadius;
        this.velocity.x = 0;
      }
    }

    this.position.z += this.velocity.z * clampedDt;
    for (const box of colliders) {
      if (
        this.position.y + playerHeight > box.minY + 0.08 &&
        this.position.y < box.maxY - 0.15 &&
        this.position.x + playerRadius > box.minX &&
        this.position.x - playerRadius < box.maxX &&
        this.position.z + playerRadius > box.minZ &&
        this.position.z - playerRadius < box.maxZ
      ) {
        if (this.velocity.z > 0) this.position.z = box.minZ - playerRadius;
        else if (this.velocity.z < 0) this.position.z = box.maxZ + playerRadius;
        this.velocity.z = 0;
      }
    }

    // Vertical move & landing on ground / rooftops / platforms
    const prevY = this.position.y;
    this.position.y += this.velocity.y * clampedDt;
    let landed = false;

    for (const box of colliders) {
      if (
        this.position.x + playerRadius > box.minX &&
        this.position.x - playerRadius < box.maxX &&
        this.position.z + playerRadius > box.minZ &&
        this.position.z - playerRadius < box.maxZ
      ) {
        // Landing on top of collider (building roofs, crates, platforms)
        if (this.velocity.y <= 0 && prevY >= box.maxY - 0.35 && this.position.y <= box.maxY) {
          this.position.y = box.maxY;
          this.velocity.y = 0;
          landed = true;
        } else if (
          this.velocity.y > 0 &&
          prevY + playerHeight <= box.minY + 0.25 &&
          this.position.y + playerHeight >= box.minY
        ) {
          this.position.y = box.minY - playerHeight;
          this.velocity.y = 0;
        }
      }
    }

    // Base ground height check (only inside overworld bounds [-600, 600] so player can jump off World Edge Cliff!)
    const overGround =
      Math.abs(this.position.x) <= 600.5 && Math.abs(this.position.z) <= 600.5;
    if (!landed && overGround && this.position.y <= this.groundHeight && prevY >= this.groundHeight - 1.5) {
      this.position.y = this.groundHeight;
      this.velocity.y = 0;
      landed = true;
    }
    this.isGrounded = landed;

    // Update character transform & smooth articulated animations
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.facingYaw;

    const animLerp = Math.min(1, 12 * clampedDt);

    if (this.currentSpeed > 0.7 && this.isGrounded) {
      const speedNorm = Math.min(1.4, this.currentSpeed / 14);
      this.walkCycle += clampedDt * (isSprinting ? 14.5 : 10.5);
      const swingAmp = isSprinting ? 0.82 : 0.64;
      const swing = Math.sin(this.walkCycle) * swingAmp;
      const bounce = Math.abs(Math.cos(this.walkCycle)) * (isSprinting ? 0.065 : 0.042);

      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, swing, animLerp);
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, -swing, animLerp);
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, -swing * 0.78, animLerp);
      if (this.swingTimer <= 0) {
        this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
          this.rightArmPivot.rotation.x,
          swing * 0.56 - 0.24,
          animLerp
        );
      }

      // Natural forward sprint lean & subtle athletic torso counter-twist
      const targetLean = isSprinting ? 0.16 * speedNorm : 0.055 * speedNorm;
      this.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.torsoGroup.rotation.x, targetLean, animLerp);
      this.torsoGroup.rotation.y = THREE.MathUtils.lerp(this.torsoGroup.rotation.y, -swing * 0.08, animLerp);
      this.torsoGroup.position.y = THREE.MathUtils.lerp(this.torsoGroup.position.y, 0.88 + bounce, animLerp);
      this.torsoGroup.scale.y = THREE.MathUtils.lerp(this.torsoGroup.scale.y, 1, animLerp);
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, -targetLean * 0.65, animLerp);
    } else if (!this.isGrounded) {
      // Dynamic mid-air athletic jump pose
      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, -0.32, animLerp);
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, 0.28, animLerp);
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, -0.45, animLerp);
      if (this.swingTimer <= 0) {
        this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, -0.48, animLerp);
      }
      this.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.torsoGroup.rotation.x, 0.08, animLerp);
      this.torsoGroup.rotation.y = THREE.MathUtils.lerp(this.torsoGroup.rotation.y, 0, animLerp);
      this.torsoGroup.position.y = THREE.MathUtils.lerp(this.torsoGroup.position.y, 0.90, animLerp);
      this.torsoGroup.scale.y = THREE.MathUtils.lerp(this.torsoGroup.scale.y, 1, animLerp);
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, -0.04, animLerp);
    } else {
      // Subtle breathing idle bob & relaxed joint settle
      const breath = Math.sin(this.idleTime * 2.5);
      const idleLerp = Math.min(1, 10 * clampedDt);
      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, 0, idleLerp);
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, 0, idleLerp);
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
        this.leftArmPivot.rotation.x,
        breath * 0.045,
        idleLerp
      );
      if (this.swingTimer <= 0) {
        this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
          this.rightArmPivot.rotation.x,
          -0.22 - breath * 0.035,
          idleLerp
        );
      }
      this.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.torsoGroup.rotation.x, 0, idleLerp);
      this.torsoGroup.rotation.y = THREE.MathUtils.lerp(this.torsoGroup.rotation.y, 0, idleLerp);
      this.torsoGroup.position.y = THREE.MathUtils.lerp(
        this.torsoGroup.position.y,
        0.88 + breath * 0.016,
        idleLerp
      );
      this.torsoGroup.scale.y = THREE.MathUtils.lerp(
        this.torsoGroup.scale.y,
        1 + breath * 0.012,
        idleLerp
      );
      this.headGroup.rotation.x = THREE.MathUtils.lerp(
        this.headGroup.rotation.x,
        breath * 0.02,
        idleLerp
      );
    }

    // Juicy tool swing animation + slash flash
    const trailMat = this.swingTrail.material as THREE.MeshBasicMaterial;
    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - clampedDt);
      const t = 1 - this.swingTimer / 0.26; // 0 -> 1
      // Fast windup then snappy downward chop
      if (t < 0.3) {
        this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(-0.22, -2.2, t / 0.3);
        trailMat.opacity = 0;
      } else {
        const chopT = (t - 0.3) / 0.7;
        this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(-2.2, 0.95, chopT);
        trailMat.opacity = Math.sin(chopT * Math.PI) * 0.85;
        this.swingTrail.rotation.z = -Math.PI / 4 + chopT * 1.4;
      }
    } else {
      trailMat.opacity = 0;
    }

    // Smooth 3rd-person orbit camera follow with wall/ceiling collision clamping
    const desiredLook = new THREE.Vector3(this.position.x, this.position.y + 1.85, this.position.z);
    const desiredCamPos = new THREE.Vector3(
      this.position.x + Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDistance,
      this.position.y + Math.sin(this.cameraPitch) * this.cameraDistance + this.cameraHeightOffset,
      this.position.z + Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDistance
    );

    if (this.cameraMaxY !== null && desiredCamPos.y > this.cameraMaxY) {
      desiredCamPos.y = this.cameraMaxY;
    }

    // Clamp camera in front of any solid wall/box collider between player head and camera
    if (colliders.length > 0) {
      const segDir = desiredCamPos.clone().sub(desiredLook);
      const segLen = segDir.length();
      if (segLen > 0.2) {
        let minT = 1.0;
        const pad = 0.32;
        for (const box of colliders) {
          // Skip low floor/furniture boxes that are below eye-level
          if (box.maxY < desiredLook.y - 0.1) continue;
          const minX = box.minX - pad;
          const maxX = box.maxX + pad;
          const minY = box.minY - pad;
          const maxY = box.maxY + pad;
          const minZ = box.minZ - pad;
          const maxZ = box.maxZ + pad;

          let tNear = 0;
          let tFar = minT;
          let hit = true;

          const axes: Array<[number, number, number, number]> = [
            [desiredLook.x, segDir.x, minX, maxX],
            [desiredLook.y, segDir.y, minY, maxY],
            [desiredLook.z, segDir.z, minZ, maxZ],
          ];
          for (const [origin, dir, bMin, bMax] of axes) {
            if (Math.abs(dir) < 1e-6) {
              if (origin < bMin || origin > bMax) {
                hit = false;
                break;
              }
            } else {
              let t1 = (bMin - origin) / dir;
              let t2 = (bMax - origin) / dir;
              if (t1 > t2) {
                const tmp = t1;
                t1 = t2;
                t2 = tmp;
              }
              tNear = Math.max(tNear, t1);
              tFar = Math.min(tFar, t2);
              if (tNear > tFar) {
                hit = false;
                break;
              }
            }
          }
          if (hit && tNear > 0.02 && tNear < minT) {
            minT = tNear;
          }
        }
        if (minT < 1.0) {
          const safeT = Math.max(0.18, minT - 0.04);
          desiredCamPos.copy(desiredLook).addScaledVector(segDir, safeT);
        }
      }
    }

    const camSmooth = Math.min(1, 14 * clampedDt);
    this.smoothCamPos.lerp(desiredCamPos, camSmooth);
    if (this.cameraMaxY !== null && this.smoothCamPos.y > this.cameraMaxY) {
      this.smoothCamPos.y = this.cameraMaxY;
    }
    this.smoothLookAt.lerp(desiredLook, camSmooth);

    this.camera.position.copy(this.smoothCamPos);
    this.camera.lookAt(this.smoothLookAt);
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.domElement.removeEventListener('pointerdown', this.onPointerDown as EventListener);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.domElement.removeEventListener('wheel', this.onWheel as EventListener);
    this.domElement.removeEventListener('contextmenu', this.onContextMenu as EventListener);
  }
}
