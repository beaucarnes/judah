import * as THREE from 'three';
import type { SyndicateState, WorldInteractable } from '../types/game';
import type { BoxCollider } from './BackroomsBuilder';

export interface SyndicateHQBuildResult {
  group: THREE.Group;
  colliders: BoxCollider[];
  interactables: WorldInteractable[];
  spawnPos: THREE.Vector3;
  update: (dt: number, time: number, playerPos?: THREE.Vector3) => void;
}

interface PatrolUnit {
  id: string;
  name: string;
  kind: 'agent' | 'drone';
  mesh: THREE.Group;
  visorMat: THREE.MeshBasicMaterial;
  coneMat: THREE.MeshBasicMaterial;
  leftArm?: THREE.Mesh;
  rightArm?: THREE.Mesh;
  leftLeg?: THREE.Mesh;
  rightLeg?: THREE.Mesh;
  rotors?: THREE.Mesh[];
  waypoints: THREE.Vector3[];
  waypointIndex: number;
  baseSpeed: number;
  stunTimer: number;
  baseY: number;
}

interface EmpRingEffect {
  ring: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
}

const CRIMSON_HEX = 0xff1a3c;
const FRIENDLY_GOLD_HEX = 0xffd700;
const STUN_CYAN_HEX = 0x00f5ff;
const AMBUSH_COOLDOWN_SEC = 25;
const DETECTION_RADIUS = 6.5;
const EMP_RADIUS = 18;

/**
 * Builds a sleek 3D Shadow Syndicate Agent in a dark suit with a glowing crimson visor
 * and a visible red translucent detection cone on the ground.
 */
function createAgentMesh(): {
  group: THREE.Group;
  visorMat: THREE.MeshBasicMaterial;
  coneMat: THREE.MeshBasicMaterial;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
} {
  const group = new THREE.Group();

  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x11121a,
    roughness: 0.45,
    metalness: 0.35,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0x1d1f2b,
    roughness: 0.6,
  });
  const visorMat = new THREE.MeshBasicMaterial({ color: CRIMSON_HEX });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.0, 0.42), suitMat);
  torso.position.y = 1.4;
  group.add(torso);

  // Crimson tie / chest insignia
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.44), visorMat);
  tie.position.set(0, 1.38, 0.01);
  group.add(tie);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), shirtMat);
  head.position.y = 2.18;
  group.add(head);

  // Sleek dark fedora / tactical brim
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.06, 12), suitMat);
  brim.position.y = 2.42;
  group.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.22, 12), suitMat);
  crown.position.y = 2.54;
  group.add(crown);

  // Glowing crimson visor
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.1), visorMat);
  visor.position.set(0, 2.2, 0.22);
  group.add(visor);

  // Arms
  const armGeo = new THREE.BoxGeometry(0.22, 0.85, 0.24);
  const leftArm = new THREE.Mesh(armGeo, suitMat);
  leftArm.position.set(-0.5, 1.35, 0);
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, suitMat);
  rightArm.position.set(0.5, 1.35, 0);
  group.add(rightArm);

  // Legs
  const legGeo = new THREE.BoxGeometry(0.26, 0.9, 0.28);
  const leftLeg = new THREE.Mesh(legGeo, suitMat);
  leftLeg.position.set(-0.2, 0.45, 0);
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, suitMat);
  rightLeg.position.set(0.2, 0.45, 0);
  group.add(rightLeg);

  // Visible red translucent detection cone on the ground in front of the agent (+Z forward)
  const coneMat = new THREE.MeshBasicMaterial({
    color: CRIMSON_HEX,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coneGeo = new THREE.CircleGeometry(DETECTION_RADIUS, 20, Math.PI / 2 - 0.55, 1.1);
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.rotation.x = -Math.PI / 2;
  cone.position.y = 0.06;
  group.add(cone);

  return { group, visorMat, coneMat, leftArm, rightArm, leftLeg, rightLeg };
}

/**
 * Builds a sleek 3D Shadow Syndicate Hover Drone with 4 spinning rotors,
 * glowing crimson scanner eye, and ground detection cone.
 */
function createDroneMesh(): {
  group: THREE.Group;
  visorMat: THREE.MeshBasicMaterial;
  coneMat: THREE.MeshBasicMaterial;
  rotors: THREE.Mesh[];
} {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x161822,
    metalness: 0.8,
    roughness: 0.25,
  });
  const visorMat = new THREE.MeshBasicMaterial({ color: CRIMSON_HEX });

  // Central octagonal hover hull
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.48, 0.34, 8), bodyMat);
  group.add(hull);

  // Glowing crimson eye / lens
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), visorMat);
  eye.position.set(0, -0.02, 0.48);
  group.add(eye);

  // 4 Rotor arms + spinning blades
  const rotors: THREE.Mesh[] = [];
  const bladeGeo = new THREE.BoxGeometry(0.62, 0.03, 0.09);
  const bladeMat = new THREE.MeshBasicMaterial({ color: 0x8899aa });
  const armGeo = new THREE.BoxGeometry(0.8, 0.07, 0.09);

  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const arm = new THREE.Mesh(armGeo, bodyMat);
    arm.position.set(Math.cos(angle) * 0.65, 0.08, Math.sin(angle) * 0.65);
    arm.rotation.y = -angle;
    group.add(arm);

    const rotor = new THREE.Mesh(bladeGeo, bladeMat);
    rotor.position.set(Math.cos(angle) * 0.98, 0.16, Math.sin(angle) * 0.98);
    group.add(rotor);
    rotors.push(rotor);
  }

  // Translucent ground detection circle/cone directly beneath the drone
  const coneMat = new THREE.MeshBasicMaterial({
    color: CRIMSON_HEX,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const scannerCone = new THREE.Mesh(
    new THREE.ConeGeometry(DETECTION_RADIUS * 0.65, 2.7, 18, 1, true),
    coneMat,
  );
  scannerCone.position.y = -1.35;
  group.add(scannerCone);

  return { group, visorMat, coneMat, rotors };
}

/**
 * The Shadow Syndicate System: manages patrolling 3D Agents & Hover Drones in Boomtown City,
 * threat scaling, detection/ambush cooldowns, friendly-gold takeover mode, and EMP zapping.
 */
export class SyndicateSystem {
  public readonly group: THREE.Group;
  private units: PatrolUnit[] = [];
  private empRings: EmpRingEffect[] = [];
  private sparks: SparkParticle[] = [];
  private ambushCooldown = 0;
  private sparkGeo = new THREE.OctahedronGeometry(0.14, 0);

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'ShadowSyndicateSystem';
    this.initPatrolUnits();
  }

  private initPatrolUnits(): void {
    const routes: Array<{
      name: string;
      kind: 'agent' | 'drone';
      speed: number;
      waypoints: [number, number][];
    }> = [
      {
        name: 'Shadow Agent Vance',
        kind: 'agent',
        speed: 4.8,
        waypoints: [
          [-35, -75],
          [35, -75],
          [35, -135],
          [-35, -135],
        ],
      },
      {
        name: 'Syndicate Recon Drone α',
        kind: 'drone',
        speed: 6.4,
        waypoints: [
          [-75, -110],
          [-15, -110],
          [-15, -180],
          [-75, -180],
        ],
      },
      {
        name: 'Shadow Agent Cipher',
        kind: 'agent',
        speed: 5.2,
        waypoints: [
          [45, -120],
          [110, -120],
          [110, -210],
          [45, -210],
        ],
      },
      {
        name: 'Syndicate Hunter Drone β',
        kind: 'drone',
        speed: 7.0,
        waypoints: [
          [-110, -190],
          [-40, -190],
          [-40, -250],
          [-110, -250],
        ],
      },
      {
        name: 'Shadow Agent Nyx',
        kind: 'agent',
        speed: 5.5,
        waypoints: [
          [-95, -55],
          [-25, -55],
          [-25, -105],
          [-95, -105],
        ],
      },
      {
        name: 'Syndicate Enforcer Drone γ',
        kind: 'drone',
        speed: 7.2,
        waypoints: [
          [20, -170],
          [95, -170],
          [95, -245],
          [20, -245],
        ],
      },
      {
        name: 'Shadow Agent Obsidian',
        kind: 'agent',
        speed: 5.6,
        waypoints: [
          [-145, -145],
          [-85, -145],
          [-85, -230],
          [-145, -230],
        ],
      },
      {
        name: 'Syndicate Phantom Drone δ',
        kind: 'drone',
        speed: 7.6,
        waypoints: [
          [-60, -220],
          [60, -220],
          [60, -275],
          [-60, -275],
        ],
      },
      {
        name: 'Shadow Agent Eclipse',
        kind: 'agent',
        speed: 5.8,
        waypoints: [
          [80, -60],
          [145, -60],
          [145, -145],
          [80, -145],
        ],
      },
      {
        name: 'Syndicate Apex Drone Ω',
        kind: 'drone',
        speed: 8.0,
        waypoints: [
          [-130, -240],
          [120, -240],
          [120, -160],
          [-130, -160],
        ],
      },
    ];

    routes.forEach((r, idx) => {
      const baseY = r.kind === 'drone' ? 2.7 : 0;
      const waypoints = r.waypoints.map(([wx, wz]) => new THREE.Vector3(wx, baseY, wz));

      if (r.kind === 'agent') {
        const built = createAgentMesh();
        built.group.position.copy(waypoints[0]);
        built.group.visible = false;
        this.group.add(built.group);

        this.units.push({
          id: `syndicate_unit_${idx}`,
          name: r.name,
          kind: 'agent',
          mesh: built.group,
          visorMat: built.visorMat,
          coneMat: built.coneMat,
          leftArm: built.leftArm,
          rightArm: built.rightArm,
          leftLeg: built.leftLeg,
          rightLeg: built.rightLeg,
          waypoints,
          waypointIndex: 1 % waypoints.length,
          baseSpeed: r.speed,
          stunTimer: 0,
          baseY,
        });
      } else {
        const built = createDroneMesh();
        built.group.position.copy(waypoints[0]);
        built.group.visible = false;
        this.group.add(built.group);

        this.units.push({
          id: `syndicate_unit_${idx}`,
          name: r.name,
          kind: 'drone',
          mesh: built.group,
          visorMat: built.visorMat,
          coneMat: built.coneMat,
          rotors: built.rotors,
          waypoints,
          waypointIndex: 1 % waypoints.length,
          baseSpeed: r.speed,
          stunTimer: 0,
          baseY,
        });
      }
    });
  }

  public getActiveAgentPositions(): { x: number; z: number }[] {
    const out: { x: number; z: number }[] = [];
    for (const unit of this.units) {
      if (unit.mesh.visible) {
        out.push({ x: unit.mesh.position.x, z: unit.mesh.position.z });
      }
    }
    return out;
  }

  /**
   * Fires a bright cyan EMP shockwave ring from playerPos, stunning/defeating nearby
   * Syndicate agents & hover drones with electric cyan spark particles.
   * Returns the number of Syndicate units zapped.
   */
  public zapNearestAgent(playerPos: THREE.Vector3): number {
    // Spawn expanding cyan EMP shockwave ring
    const ringMat = new THREE.MeshBasicMaterial({
      color: STUN_CYAN_HEX,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.35, 36), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(playerPos.x, Math.max(0.2, playerPos.y + 0.25), playerPos.z);
    this.group.add(ring);
    this.empRings.push({ ring, mat: ringMat, age: 0, maxAge: 0.75 });

    // Spawn burst of cyan EMP sparks around player
    this.spawnSparks(new THREE.Vector3(playerPos.x, playerPos.y + 1.0, playerPos.z), 14, STUN_CYAN_HEX);

    let zappedCount = 0;
    for (const unit of this.units) {
      if (!unit.mesh.visible || unit.stunTimer > 0) continue;
      const dist = Math.hypot(
        unit.mesh.position.x - playerPos.x,
        unit.mesh.position.z - playerPos.z,
      );
      if (dist <= EMP_RADIUS) {
        unit.stunTimer = 15;
        zappedCount++;
        this.spawnSparks(
          new THREE.Vector3(unit.mesh.position.x, unit.mesh.position.y + 1.2, unit.mesh.position.z),
          12,
          STUN_CYAN_HEX,
        );
      }
    }

    return zappedCount;
  }

  private spawnSparks(origin: THREE.Vector3, count: number, colorHex: number): void {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const spark = new THREE.Mesh(this.sparkGeo, mat);
      spark.position.copy(origin);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 4 + Math.random() * 6;
      const vel = new THREE.Vector3(
        Math.cos(angle) * speed,
        2.5 + Math.random() * 5,
        Math.sin(angle) * speed,
      );
      this.group.add(spark);
      this.sparks.push({ mesh: spark, vel, age: 0, maxAge: 0.65 + Math.random() * 0.35 });
    }
  }

  /**
   * Updates all patrolling Syndicate agents, drones, EMP shockwaves, and ambush detection.
   */
  public update(
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    syndicate: SyndicateState,
    onAmbush?: (attackerName: string) => void,
  ): void {
    if (this.ambushCooldown > 0) {
      this.ambushCooldown = Math.max(0, this.ambushCooldown - dt);
    }

    const threat = Math.max(0, Math.min(5, Math.floor(syndicate.threatLevel)));
    const takenOver = syndicate.takenOver;

    // Active count: 2 units per threat level (0 when threat === 0, unless takenOver -> 4 friendly gold patrols)
    const activeCount = takenOver ? 4 : threat * 2;
    const speedMultiplier = takenOver ? 0.85 : 0.8 + threat * 0.16;

    for (let i = 0; i < this.units.length; i++) {
      const unit = this.units[i];
      const shouldShow = i < activeCount;
      unit.mesh.visible = shouldShow;
      if (!shouldShow) continue;

      // Update stun state
      if (unit.stunTimer > 0) {
        unit.stunTimer = Math.max(0, unit.stunTimer - dt);
        unit.visorMat.color.setHex(STUN_CYAN_HEX);
        unit.coneMat.opacity = 0.04;
        // Dramatic spin/tilt while stunned
        unit.mesh.rotation.y += dt * 7.5;
        unit.mesh.position.y = unit.baseY + Math.sin(time * 24) * 0.08;
        continue;
      }

      // Color theme: friendly gold if taken over, otherwise hostile crimson
      if (takenOver) {
        unit.visorMat.color.setHex(FRIENDLY_GOLD_HEX);
        unit.coneMat.color.setHex(FRIENDLY_GOLD_HEX);
        unit.coneMat.opacity = 0.14;
      } else {
        unit.visorMat.color.setHex(CRIMSON_HEX);
        unit.coneMat.color.setHex(CRIMSON_HEX);
        unit.coneMat.opacity = unit.kind === 'agent' ? 0.26 : 0.22;
      }

      // Patrol movement toward current waypoint
      const target = unit.waypoints[unit.waypointIndex];
      const dx = target.x - unit.mesh.position.x;
      const dz = target.z - unit.mesh.position.z;
      const distToTarget = Math.hypot(dx, dz);

      if (distToTarget < 1.2) {
        unit.waypointIndex = (unit.waypointIndex + 1) % unit.waypoints.length;
      } else {
        const step = Math.min(distToTarget, unit.baseSpeed * speedMultiplier * dt);
        unit.mesh.position.x += (dx / distToTarget) * step;
        unit.mesh.position.z += (dz / distToTarget) * step;
        unit.mesh.rotation.y = Math.atan2(dx, dz);
      }

      // Unit-specific idle/walk animation
      if (unit.kind === 'agent') {
        const walkSwing = Math.sin(time * 7.5 + i) * 0.45;
        if (unit.leftArm) unit.leftArm.rotation.x = walkSwing;
        if (unit.rightArm) unit.rightArm.rotation.x = -walkSwing;
        if (unit.leftLeg) unit.leftLeg.rotation.x = -walkSwing;
        if (unit.rightLeg) unit.rightLeg.rotation.x = walkSwing;
      } else {
        unit.mesh.position.y = unit.baseY + Math.sin(time * 3.2 + i) * 0.28;
        if (unit.rotors) {
          for (const rotor of unit.rotors) {
            rotor.rotation.y += dt * 28;
          }
        }
      }

      // Hostile detection & ambush check (with generous 25-second cooldown)
      if (!takenOver && threat >= 1 && this.ambushCooldown <= 0 && onAmbush) {
        const distToPlayer = Math.hypot(
          playerPos.x - unit.mesh.position.x,
          playerPos.z - unit.mesh.position.z,
        );
        if (distToPlayer <= DETECTION_RADIUS && playerPos.y < 5.0) {
          this.ambushCooldown = AMBUSH_COOLDOWN_SEC;
          onAmbush(unit.name);
        }
      }
    }

    // Update expanding cyan EMP shockwave rings
    for (let i = this.empRings.length - 1; i >= 0; i--) {
      const eff = this.empRings[i];
      eff.age += dt;
      const t = eff.age / eff.maxAge;
      if (t >= 1) {
        this.group.remove(eff.ring);
        eff.ring.geometry.dispose();
        eff.mat.dispose();
        this.empRings.splice(i, 1);
      } else {
        const scale = 1 + t * EMP_RADIUS;
        eff.ring.scale.set(scale, scale, 1);
        eff.mat.opacity = 0.9 * (1 - t);
      }
    }

    // Update spark particles
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.age += dt;
      if (sp.age >= sp.maxAge) {
        this.group.remove(sp.mesh);
        this.sparks.splice(i, 1);
      } else {
        sp.vel.y -= 14 * dt;
        sp.mesh.position.addScaledVector(sp.vel, dt);
        sp.mesh.rotation.x += dt * 8;
        sp.mesh.rotation.y += dt * 6;
        const s = 1 - sp.age / sp.maxAge;
        sp.mesh.scale.setScalar(s);
      }
    }
  }
}

/**
 * Procedural CanvasTexture for Syndicate HQ surveillance screens.
 */
function createSurveillanceScreenTexture(title: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#070910';
    ctx.fillRect(0, 0, 256, 160);

    // Subtle radar grid
    ctx.strokeStyle = 'rgba(255, 40, 80, 0.22)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 256; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 160);
      ctx.stroke();
    }
    for (let y = 0; y < 160; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }

    // Header bar
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 256, 26);
    ctx.fillStyle = '#050508';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(title, 10, 18);

    // Target radar blip & waveform
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(64, 96, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(64, 96, 16, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#00f5ff';
    ctx.beginPath();
    ctx.arc(76, 86, 4, 0, Math.PI * 2);
    ctx.fill();

    // Status lines
    ctx.fillStyle = '#d8e4ff';
    ctx.font = '12px monospace';
    ctx.fillText('TARGET: SHED TYCOON', 112, 62);
    ctx.fillText('BOOMTOWN SECTOR 01', 112, 84);
    ctx.fillStyle = accent;
    ctx.fillText('STATUS: MONITORING', 112, 108);
    ctx.fillText('THREAT: CRITICAL', 112, 130);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the enterable Shadow Syndicate Secret HQ (`syndicate_hq` dimension):
 * sleek dark obsidian chamber with glowing red/purple laser beams, holographic
 * world-domination globe, surveillance screens, guarded corridor, and the
 * Syndicate Mainframe Core interactable (`type: 'syndicate_core'`).
 */
export function buildSyndicateHQ(): SyndicateHQBuildResult {
  const group = new THREE.Group();
  group.name = 'SyndicateHQDimension';

  const colliders: BoxCollider[] = [];
  const interactables: WorldInteractable[] = [];
  const spawnPos = new THREE.Vector3(0, 0, 14);

  const roomW = 28;
  const roomH = 8.5;
  const roomD = 36;

  // Moody dark obsidian lighting
  const ambient = new THREE.AmbientLight(0x2b1838, 0.75);
  group.add(ambient);

  const mainCrimsonLight = new THREE.PointLight(0xff1e4d, 3.2, 34, 1.4);
  mainCrimsonLight.position.set(0, 6.5, -10);
  group.add(mainCrimsonLight);

  const purpleLight = new THREE.PointLight(0x9b2eff, 2.8, 30, 1.4);
  purpleLight.position.set(0, 5.5, 4);
  group.add(purpleLight);

  const cyanGlobeLight = new THREE.PointLight(0x00f0ff, 2.2, 18, 1.5);
  cyanGlobeLight.position.set(0, 3.8, -1);
  group.add(cyanGlobeLight);

  // Polished dark obsidian floor
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x0b0c12,
    metalness: 0.75,
    roughness: 0.22,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  // Glowing crimson walkway strip down the center
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xff1e4d });
  const leftStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.14, roomD - 4), stripMat);
  leftStrip.rotation.x = -Math.PI / 2;
  leftStrip.position.set(-2.4, 0.02, 0);
  group.add(leftStrip);

  const rightStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.14, roomD - 4), stripMat);
  rightStrip.rotation.x = -Math.PI / 2;
  rightStrip.position.set(2.4, 0.02, 0);
  group.add(rightStrip);

  // Dark obsidian walls & ceiling
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x11121c,
    metalness: 0.55,
    roughness: 0.35,
  });

  const addWall = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y - h / 2,
      maxY: y + h / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
  };

  // Outer perimeter walls
  addWall(0, roomH / 2, -roomD / 2, roomW, roomH, 1.0); // North
  addWall(0, roomH / 2, roomD / 2, roomW, roomH, 1.0); // South
  addWall(-roomW / 2, roomH / 2, 0, 1.0, roomH, roomD); // West
  addWall(roomW / 2, roomH / 2, 0, 1.0, roomH, roomD); // East

  // Ceiling
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), wallMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = roomH;
  group.add(ceiling);

  // Guarded corridor pillars & stationary Syndicate Sentries flanking the walkway
  const sentryPositions: [number, number][] = [
    [-5.2, 9],
    [5.2, 9],
    [-5.2, 3],
    [5.2, 3],
    [-7.5, -7],
    [7.5, -7],
  ];
  const pillarGeo = new THREE.BoxGeometry(1.4, roomH, 1.4);
  for (const [px, pz] of sentryPositions) {
    const pillar = new THREE.Mesh(pillarGeo, wallMat);
    pillar.position.set(px, roomH / 2, pz);
    group.add(pillar);
    colliders.push({
      minX: px - 0.7,
      maxX: px + 0.7,
      minY: 0,
      maxY: roomH,
      minZ: pz - 0.7,
      maxZ: pz + 0.7,
    });

    // Stationary crimson-visored Syndicate guard standing beside inner pillars
    if (Math.abs(px) < 6) {
      const guard = createAgentMesh();
      guard.coneMat.opacity = 0.08;
      guard.group.position.set(px > 0 ? px - 1.3 : px + 1.3, 0, pz);
      guard.group.rotation.y = px > 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(guard.group);
    }
  }

  // Glowing Red & Purple Laser Beams crisscrossing the guarded corridor (high & decorative)
  const laserBeams: THREE.Mesh[] = [];
  const laserRedMat = new THREE.MeshBasicMaterial({
    color: 0xff1a44,
    transparent: true,
    opacity: 0.75,
  });
  const laserPurpleMat = new THREE.MeshBasicMaterial({
    color: 0xb43cff,
    transparent: true,
    opacity: 0.75,
  });

  const laserConfigs: Array<{ z: number; y: number; tilt: number; purple: boolean }> = [
    { z: 10.5, y: 3.4, tilt: 0.14, purple: false },
    { z: 8.0, y: 4.1, tilt: -0.16, purple: true },
    { z: 5.5, y: 3.5, tilt: 0.12, purple: false },
    { z: 3.0, y: 4.3, tilt: -0.12, purple: true },
  ];
  for (const cfg of laserConfigs) {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 10.5, 8),
      cfg.purple ? laserPurpleMat : laserRedMat,
    );
    beam.rotation.z = Math.PI / 2 + cfg.tilt;
    beam.position.set(0, cfg.y, cfg.z);
    group.add(beam);
    laserBeams.push(beam);
  }

  // Holographic World-Domination Globe in the center of the HQ
  const globePedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 2.3, 0.9, 16),
    new THREE.MeshStandardMaterial({ color: 0x181a28, metalness: 0.8, roughness: 0.25 }),
  );
  globePedestal.position.set(0, 0.45, -1);
  group.add(globePedestal);
  colliders.push({
    minX: -2.1,
    maxX: 2.1,
    minY: 0,
    maxY: 1.0,
    minZ: -3.1,
    maxZ: 1.1,
  });

  const globeGroup = new THREE.Group();
  globeGroup.position.set(0, 3.0, -1);

  const globeWire = new THREE.Mesh(
    new THREE.SphereGeometry(1.65, 20, 14),
    new THREE.MeshBasicMaterial({
      color: 0x00eaff,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    }),
  );
  globeGroup.add(globeWire);

  const globeCore = new THREE.Mesh(
    new THREE.SphereGeometry(1.35, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0xff1e4d,
      transparent: true,
      opacity: 0.22,
    }),
  );
  globeGroup.add(globeCore);

  const orbitRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.035, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0xff1e4d }),
  );
  orbitRing1.rotation.x = Math.PI / 3;
  globeGroup.add(orbitRing1);

  const orbitRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.03, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0xa838ff }),
  );
  orbitRing2.rotation.y = Math.PI / 4;
  orbitRing2.rotation.x = -Math.PI / 4;
  globeGroup.add(orbitRing2);

  group.add(globeGroup);

  // Surveillance Screens along the West & East walls
  const screenTitles: Array<{ title: string; accent: string; x: number; z: number; rotY: number }> =
    [
      { title: 'CAM 01 // BOOMTOWN PLAZA', accent: '#ff244c', x: -13.3, z: 6, rotY: Math.PI / 2 },
      { title: 'CAM 02 // SHED PERIMETER', accent: '#b43cff', x: -13.3, z: -2, rotY: Math.PI / 2 },
      { title: 'CAM 03 // ROCKET PAD', accent: '#00eaff', x: -13.3, z: -10, rotY: Math.PI / 2 },
      { title: 'INTEL // STOCK MANIPULATION', accent: '#ff244c', x: 13.3, z: 6, rotY: -Math.PI / 2 },
      { title: 'INTEL // DRONE TELEMETRY', accent: '#00eaff', x: 13.3, z: -2, rotY: -Math.PI / 2 },
      { title: 'INTEL // MAINFRAME STATUS', accent: '#b43cff', x: 13.3, z: -10, rotY: -Math.PI / 2 },
    ];

  for (const sc of screenTitles) {
    const tex = createSurveillanceScreenTexture(sc.title, sc.accent);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 3.0),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    screen.position.set(sc.x, 3.6, sc.z);
    screen.rotation.y = sc.rotY;
    group.add(screen);
  }

  // Syndicate Mainframe Core at the North end (z = -13)
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 0, -13);

  const coreBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.0, 0.7, 16),
    new THREE.MeshStandardMaterial({ color: 0x161824, metalness: 0.85, roughness: 0.2 }),
  );
  coreBase.position.y = 0.35;
  coreGroup.add(coreBase);

  const coreMonolith = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.45, 1),
    new THREE.MeshStandardMaterial({
      color: 0xff1e4d,
      emissive: new THREE.Color(0xb01040),
      emissiveIntensity: 0.9,
      metalness: 0.6,
      roughness: 0.15,
    }),
  );
  coreMonolith.position.y = 2.9;
  coreGroup.add(coreMonolith);

  const coreRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.08, 12, 40),
    new THREE.MeshBasicMaterial({ color: 0xb43cff }),
  );
  coreRing.position.y = 2.9;
  coreGroup.add(coreRing);

  group.add(coreGroup);

  interactables.push({
    id: 'syndicate_core',
    type: 'syndicate_core',
    label: 'Syndicate Mainframe Core',
    sublabel: 'Override the Mainframe & Take Over the Shadow Syndicate!',
    x: 0,
    y: 2.2,
    z: -13,
    radius: 4.2,
    endingId: 'shadow_syndicate',
  });

  // Exit Blast Door at South wall (z = +17.2)
  const exitDoor = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 3.6, 0.25),
    new THREE.MeshStandardMaterial({
      color: 0x1f2836,
      emissive: new THREE.Color(0x00aaff),
      emissiveIntensity: 0.35,
      metalness: 0.8,
      roughness: 0.3,
    }),
  );
  exitDoor.position.set(0, 1.8, 17.3);
  group.add(exitDoor);

  interactables.push({
    id: 'exit_syndicate_hq',
    type: 'exit_building',
    label: 'Exit Syndicate HQ',
    sublabel: 'Return to Boomtown Overworld',
    x: 0,
    y: 1.5,
    z: 16.2,
    radius: 3.2,
  });

  const update = (_dt: number, time: number): void => {
    // Rotate holographic world-domination globe
    globeGroup.rotation.y = time * 0.45;
    orbitRing1.rotation.z = time * 0.9;
    orbitRing2.rotation.z = -time * 0.7;

    // Animate Mainframe Core crystal & energy ring
    coreMonolith.rotation.y = time * 0.9;
    coreMonolith.position.y = 2.9 + Math.sin(time * 2.2) * 0.2;
    coreRing.rotation.x = Math.PI / 2 + Math.sin(time * 1.4) * 0.45;
    coreRing.rotation.y = time * 1.1;

    // Pulse red/purple corridor lasers
    laserRedMat.opacity = 0.55 + Math.sin(time * 5.0) * 0.25;
    laserPurpleMat.opacity = 0.55 + Math.cos(time * 4.5) * 0.25;
    for (let i = 0; i < laserBeams.length; i++) {
      laserBeams[i].position.y = 3.5 + (i % 2) * 0.65 + Math.sin(time * 2.2 + i) * 0.25;
    }

    mainCrimsonLight.intensity = 2.9 + Math.sin(time * 3.0) * 0.45;
  };

  return {
    group,
    colliders,
    interactables,
    spawnPos,
    update,
  };
}
