import * as THREE from 'three';
import type { PlayerTransform, ToolId } from '../types/game';
import type { CollidableBox } from './OverworldBuilder';

export type { CollidableBox };

function getToolHeadMaterial(level: number): THREE.MeshStandardMaterial {
  if (level <= 2) {
    // Wood
    return new THREE.MeshStandardMaterial({
      color: '#b07442',
      roughness: 0.85,
      metalness: 0.05,
    });
  }
  if (level <= 4) {
    // Iron
    return new THREE.MeshStandardMaterial({
      color: '#cfd8e3',
      roughness: 0.35,
      metalness: 0.78,
    });
  }
  if (level <= 6) {
    // Gold
    return new THREE.MeshStandardMaterial({
      color: '#ffd000',
      roughness: 0.22,
      metalness: 0.85,
      emissive: '#996600',
      emissiveIntensity: 0.22,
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
    metalness: 0.5,
    emissive: '#00f5ff',
    emissiveIntensity: 0.85,
  });
}

function buildToolMesh(toolId: ToolId, level: number): THREE.Group {
  const toolGroup = new THREE.Group();
  const handleMat = new THREE.MeshStandardMaterial({
    color: level >= 9 ? '#24144a' : '#8a5228',
    roughness: 0.7,
  });
  const headMat = getToolHeadMaterial(level);

  // Stylized handle pointing upward/forward from hand
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.15, 8), handleMat);
  handle.position.y = 0.48;
  handle.castShadow = true;
  toolGroup.add(handle);

  if (toolId === 'shovel') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.07), headMat);
    blade.position.y = 1.16;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.22, 4), headMat);
    tip.rotation.y = Math.PI / 4;
    tip.position.y = 1.48;
    toolGroup.add(blade, tip);
  } else if (toolId === 'axe') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.12), headMat);
    blade.position.set(0.18, 1.02, 0);
    const edge = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.22, 4), headMat);
    edge.rotation.z = -Math.PI / 2;
    edge.position.set(0.45, 1.02, 0);
    toolGroup.add(blade, edge);
  } else if (toolId === 'fork') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.08), headMat);
    base.position.y = 1.08;
    toolGroup.add(base);
    for (let i = -1; i <= 1; i++) {
      const tine = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.44, 0.065), headMat);
      tine.position.set(i * 0.13, 1.32, 0);
      toolGroup.add(tine);
    }
  } else {
    // Spoon
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), headMat);
    bowl.scale.set(0.95, 1.35, 0.45);
    bowl.position.y = 1.24;
    toolGroup.add(bowl);
  }

  // Cosmic aura ring for max-tier tools
  if (level >= 9) {
    const aura = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.035, 8, 16),
      new THREE.MeshBasicMaterial({ color: '#00f5ff' })
    );
    aura.position.y = 1.15;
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
    // Sporty red & white cap
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#ef233c', roughness: 0.6 })
    );
    const brim = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.08, 0.42),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 })
    );
    brim.position.set(0, 0.04, 0.34);
    hat.add(dome, brim);
  } else if (clamped === 1) {
    // Bright yellow hard hat / visor
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.44, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#ffd000', roughness: 0.35 })
    );
    const ridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.72),
      new THREE.MeshStandardMaterial({ color: '#ffaa00', roughness: 0.35 })
    );
    ridge.position.y = 0.38;
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.5, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: '#ffd000', roughness: 0.35 })
    );
    rim.position.y = 0.02;
    hat.add(shell, ridge, rim);
  } else if (clamped === 2) {
    // Fancy dark fedora with gold band
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.06, 18),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 })
    );
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.38, 0.4, 16),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 })
    );
    crown.position.y = 0.22;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.37, 0.39, 0.1, 16),
      new THREE.MeshStandardMaterial({ color: '#ffd000', metalness: 0.6, roughness: 0.3 })
    );
    band.position.y = 0.1;
    hat.add(brim, crown, band);
  } else if (clamped === 3) {
    // Tall glossy black top hat with crimson/gold ribbon
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.58, 0.06, 18),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.28 })
    );
    const tall = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.34, 0.78, 16),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.28 })
    );
    tall.position.y = 0.42;
    const ribbon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.4 })
    );
    ribbon.position.y = 0.12;
    hat.add(brim, tall, ribbon);
  } else {
    // Tier 4: Glowing golden crown with sparkling gems!
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#ffd700',
      metalness: 0.85,
      roughness: 0.18,
      emissive: '#ffaa00',
      emissiveIntensity: 0.55,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.38, 0.26, 16), goldMat);
    base.position.y = 0.14;
    hat.add(base);
    const gemColors = ['#ff006e', '#00f5ff', '#38b000', '#ffbe0b', '#9b5de5'];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 5), goldMat);
      spike.position.set(Math.sin(a) * 0.34, 0.42, Math.cos(a) * 0.34);
      hat.add(spike);

      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.075, 0),
        new THREE.MeshBasicMaterial({ color: gemColors[i] })
      );
      gem.position.set(Math.sin(a) * 0.41, 0.18, Math.cos(a) * 0.41);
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

    // Build stylized chunky Fortnite-inspired 3D character
    this.mesh = new THREE.Group();
    this.mesh.name = 'player_character';

    const jacketMat = new THREE.MeshStandardMaterial({ color: '#1d9bf0', roughness: 0.55 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#ffe600', roughness: 0.45 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: '#273043', roughness: 0.75 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: '#ff4d6d', roughness: 0.5 });
    const skinMat = new THREE.MeshStandardMaterial({ color: '#ffcca3', roughness: 0.65 });

    // Articulated Legs
    const createLeg = (xOffset: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOffset, 0.85, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.68, 0.34), pantsMat);
      leg.position.y = -0.34;
      leg.castShadow = true;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.48), shoeMat);
      shoe.position.set(0, -0.73, 0.06);
      shoe.castShadow = true;
      pivot.add(leg, shoe);
      return pivot;
    };
    this.leftLegPivot = createLeg(-0.22);
    this.rightLegPivot = createLeg(0.22);
    this.mesh.add(this.leftLegPivot, this.rightLegPivot);

    // Chunky Torso with Hoodie / Jacket
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.92, 0.5), jacketMat);
    torso.position.y = 1.32;
    torso.castShadow = true;
    const zipperStripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.88, 0.53), trimMat);
    zipperStripe.position.y = 1.32;
    const backpack = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.62, 0.24),
      new THREE.MeshStandardMaterial({ color: '#ff9f1c', roughness: 0.6 })
    );
    backpack.position.set(0, 1.36, -0.35);
    backpack.castShadow = true;
    this.mesh.add(torso, zipperStripe, backpack);

    // Articulated Arms
    const createArm = (xOffset: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOffset, 1.66, 0);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.64, 0.28), jacketMat);
      sleeve.position.y = -0.28;
      sleeve.castShadow = true;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), skinMat);
      hand.position.y = -0.66;
      pivot.add(sleeve, hand);
      return pivot;
    };
    this.leftArmPivot = createArm(-0.58);
    this.rightArmPivot = createArm(0.58);
    this.mesh.add(this.leftArmPivot, this.rightArmPivot);

    // Tool anchor attached to right hand
    this.toolAnchor = new THREE.Group();
    this.toolAnchor.position.set(0, -0.66, 0.08);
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
    this.swingTrail.position.set(0.35, 1.35, 0.85);
    this.swingTrail.rotation.set(Math.PI / 2, 0, -Math.PI / 4);
    this.mesh.add(this.swingTrail);

    // Rounded Stylized Head with Expressive Face
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 2.12, 0);
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), skinMat);
    headMesh.castShadow = true;
    this.headGroup.add(headMesh);

    // Expressive eyes (sclera + pupil + sparkle)
    const whiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const pupilMat = new THREE.MeshBasicMaterial({ color: '#111827' });
    const browMat = new THREE.MeshStandardMaterial({ color: '#4a2c16', roughness: 0.8 });

    for (const side of [-1, 1]) {
      const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), whiteMat);
      eyeWhite.position.set(side * 0.14, 0.04, 0.36);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), pupilMat);
      pupil.position.set(side * 0.14, 0.04, 0.42);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.05), browMat);
      brow.position.set(side * 0.14, 0.15, 0.38);
      brow.rotation.z = side * -0.14;
      this.headGroup.add(eyeWhite, pupil, brow);
    }

    // Cheerful stylized smile
    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.025, 6, 12, Math.PI),
      new THREE.MeshBasicMaterial({ color: '#7c2d12' })
    );
    smile.position.set(0, -0.09, 0.37);
    smile.rotation.z = Math.PI;
    this.headGroup.add(smile);

    // Upgradable headwear anchor
    this.headwearAnchor = new THREE.Group();
    this.headwearAnchor.position.y = 0.28;
    this.headGroup.add(this.headwearAnchor);
    this.mesh.add(this.headGroup);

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
      this.cameraDistance = THREE.MathUtils.clamp(this.cameraDistance + e.deltaY * 0.01, 6.5, 24);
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

    // Update character transform & limb animations
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.facingYaw;

    if (this.currentSpeed > 0.7 && this.isGrounded) {
      this.walkCycle += clampedDt * (isSprinting ? 14 : 10);
      const swing = Math.sin(this.walkCycle) * 0.72;
      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.leftArmPivot.rotation.x = -swing * 0.75;
      if (this.swingTimer <= 0) {
        this.rightArmPivot.rotation.x = swing * 0.55 - 0.25;
      }
      this.headGroup.position.y = 2.12 + Math.abs(Math.cos(this.walkCycle)) * 0.06;
    } else {
      const idleLerp = Math.min(1, 10 * clampedDt);
      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, 0, idleLerp);
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, 0, idleLerp);
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, 0, idleLerp);
      if (this.swingTimer <= 0) {
        this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
          this.rightArmPivot.rotation.x,
          -0.22,
          idleLerp
        );
      }
      this.headGroup.position.y = 2.12;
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
