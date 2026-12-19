import * as THREE from 'three';
import type {
  BuildingId,
  Dimension,
  GameState,
  ToolId,
  WorldInteractable,
} from '../types/game';
import {
  buildOverworld,
  createOverworldFog,
  type BuildingMeta,
  type CollidableBox,
  type JumpPad,
  type OverworldResult,
} from './OverworldBuilder';
import { buildInterior, type InteriorResult } from './InteriorBuilder';
import {
  BACKROOMS_FOG_COLOR,
  buildBackrooms,
  SkyDropEffect,
  type BackroomsBuildResult,
} from './BackroomsBuilder';
import {
  buildSyndicateHQ,
  SyndicateSystem,
  type SyndicateHQBuildResult,
} from './SyndicateSystem';
import {
  buildSecretPathways,
  ROOFTOP_JUMP_PADS,
  type SecretPathwaysResult,
} from './SecretPathways';
import { StandSystem } from './StandSystem';
import { PlayerController } from './PlayerController';
import type { MinimapData } from '../ui/HUDManager';

export interface WorldCallbacks {
  onDimensionChange?: (dim: Dimension, buildingId?: BuildingId) => void;
  onJumpPad?: () => void;
  onWorldEdgeDrop?: () => void;
  onEnterBackrooms?: () => void;
  onSyndicateAmbush?: (attackerName: string) => void;
  onCanvasClick?: () => void;
}

const WORLD_EDGE_LIMIT = 576;

export class WorldManager {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly player: PlayerController;
  public readonly stands: StandSystem;

  private readonly container: HTMLElement;
  private readonly callbacks: WorldCallbacks;

  // Dimensions & Scenes
  private dimension: Dimension = 'overworld';
  private activeBuildingId: BuildingId | null = null;
  private returnOverworldPos = new THREE.Vector3(0, 0, 4);

  private overworld: OverworldResult;
  private secretPathways: SecretPathwaysResult;
  private syndicate: SyndicateSystem;
  private overworldJumpPads: JumpPad[] = [];

  private interiors = new Map<BuildingId, InteriorResult>();
  private activeInterior: InteriorResult | null = null;

  private backrooms: BackroomsBuildResult | null = null;
  private syndicateHQ: SyndicateHQBuildResult | null = null;
  private skyDropEffect: SkyDropEffect;

  private collectedCrateIds = new Set<string>();
  private speedBoostTimer = 0;
  private jumpPadCooldown = 0;
  private skyDropAltitude = 1000;
  private skyDropFallSpeed = 120;

  private currentNearestInteractable: WorldInteractable | null = null;
  private elapsedTime = 0;

  // Pointer click vs drag detection for world-click tool swinging
  private downX = 0;
  private downY = 0;
  private readonly onResizeBound: () => void;

  constructor(container: HTMLElement, callbacks: WorldCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#77d8ff');
    this.scene.fog = createOverworldFog();

    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.2, 1600);

    // Build Overworld + Secret Pathways + Shadow Syndicate + Placeable Stands
    this.overworld = buildOverworld();
    this.secretPathways = buildSecretPathways();
    this.syndicate = new SyndicateSystem();
    this.stands = new StandSystem();

    this.overworld.group.add(this.secretPathways.group);
    this.overworld.group.add(this.syndicate.group);
    this.overworld.group.add(this.stands.group);
    this.scene.add(this.overworld.group);

    // Combine overworld jump pads + rooftop secret pathway jump pads
    this.overworldJumpPads = [
      ...this.overworld.jumpPads,
      ...ROOFTOP_JUMP_PADS.map((p) => ({
        x: p.x,
        y: p.y,
        z: p.z,
        radius: p.radius,
        launchVy: p.boostY,
      })),
    ];

    // SkyDrop wind/cloud visual effect
    this.skyDropEffect = new SkyDropEffect();
    this.skyDropEffect.visible = false;
    this.scene.add(this.skyDropEffect);

    // Playable 3D character
    this.player = new PlayerController(this.camera, this.renderer.domElement);
    this.player.setPosition(0, 0, -4);
    this.scene.add(this.player.mesh);

    // Short click on canvas triggers tool swing (distinct from drag-orbit)
    this.renderer.domElement.addEventListener('pointerdown', (e) => {
      this.downX = e.clientX;
      this.downY = e.clientY;
    });
    this.renderer.domElement.addEventListener('pointerup', (e) => {
      if (e.button !== 0) return;
      const dist = Math.hypot(e.clientX - this.downX, e.clientY - this.downY);
      if (dist < 6) {
        this.callbacks.onCanvasClick?.();
      }
    });

    this.onResizeBound = () => this.handleResize();
    window.addEventListener('resize', this.onResizeBound);
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public getDimension(): Dimension {
    return this.dimension;
  }

  public getActiveBuildingId(): BuildingId | null {
    return this.activeBuildingId;
  }

  public getSkyDropAltitude(): number {
    return this.skyDropAltitude;
  }

  public getNearestInteractable(): WorldInteractable | null {
    return this.currentNearestInteractable;
  }

  public getBuildingsMeta(): BuildingMeta[] {
    return this.overworld.buildings;
  }

  public syncPlayerVisuals(toolId: ToolId, toolLevel: number, lifetimeEarnings: number): void {
    this.player.setEquippedTool(toolId, toolLevel);
    let tier = 0;
    if (lifetimeEarnings >= 1_000_000_000_000) tier = 4;
    else if (lifetimeEarnings >= 1_000_000_000) tier = 4;
    else if (lifetimeEarnings >= 1_000_000) tier = 3;
    else if (lifetimeEarnings >= 50_000) tier = 2;
    else if (lifetimeEarnings >= 2_500) tier = 1;
    this.player.setWealthTier(tier);
  }

  public triggerToolSwing(): void {
    this.player.triggerSwingAnimation();
  }

  public markCrateCollected(crateId: string): void {
    this.collectedCrateIds.add(crateId);
  }

  public zapSyndicate(): number {
    if (this.dimension !== 'overworld') return 0;
    const t = this.player.getTransform();
    return this.syndicate.zapNearestAgent(new THREE.Vector3(t.x, t.y, t.z));
  }

  private hideAllDimensionGroups(): void {
    this.overworld.group.visible = false;
    this.skyDropEffect.visible = false;
    if (this.activeInterior) {
      this.activeInterior.group.visible = false;
    }
    if (this.backrooms) {
      this.backrooms.group.visible = false;
    }
    if (this.syndicateHQ) {
      this.syndicateHQ.group.visible = false;
    }
  }

  public enterBuilding(buildingId: BuildingId): void {
    if (this.dimension === 'overworld') {
      const t = this.player.getTransform();
      this.returnOverworldPos.set(t.x, 0, t.z);
    }

    let interior = this.interiors.get(buildingId);
    if (!interior) {
      interior = buildInterior(buildingId);
      this.interiors.set(buildingId, interior);
      this.scene.add(interior.group);
    }

    this.hideAllDimensionGroups();
    this.activeInterior = interior;
    this.activeBuildingId = buildingId;
    this.dimension = 'interior';

    interior.group.visible = true;
    this.scene.background = new THREE.Color('#1d2438');
    this.scene.fog = new THREE.Fog('#1d2438', 35, 90);

    this.player.setGroundHeight(0);
    this.player.setCameraYaw(0);
    this.player.setPosition(interior.spawnPos.x, interior.spawnPos.y, interior.spawnPos.z);
    this.player.setCameraProfile('interior');

    this.callbacks.onDimensionChange?.('interior', buildingId);
  }

  public exitToOverworld(customPos?: { x: number; y: number; z: number }): void {
    this.hideAllDimensionGroups();
    this.activeInterior = null;
    this.activeBuildingId = null;
    this.dimension = 'overworld';

    this.overworld.group.visible = true;
    this.scene.background = new THREE.Color('#77d8ff');
    this.scene.fog = createOverworldFog();

    this.player.setGroundHeight(0);
    if (customPos) {
      this.player.setPosition(customPos.x, customPos.y, customPos.z);
    } else {
      // Step slightly away from doorway so player doesn't immediately re-trigger
      this.player.setPosition(
        this.returnOverworldPos.x,
        0,
        this.returnOverworldPos.z + 2.5
      );
    }
    this.player.setCameraProfile('overworld');
    this.callbacks.onDimensionChange?.('overworld');
  }

  public teleportToShed(): void {
    this.exitToOverworld({ x: 0, y: 0, z: -4 });
    this.player.setCameraYaw(0);
  }

  public startSkyDrop(): void {
    if (this.dimension === 'skydrop') return;

    this.hideAllDimensionGroups();
    this.activeInterior = null;
    this.activeBuildingId = null;
    this.dimension = 'skydrop';
    this.skyDropAltitude = 1000;
    this.skyDropFallSpeed = 140;

    // Keep overworld visible far below for epic scale!
    this.overworld.group.visible = true;
    this.skyDropEffect.visible = true;
    this.scene.background = new THREE.Color('#4ab8ff');
    this.scene.fog = new THREE.Fog('#7dd3fc', 120, 1250);

    this.player.setGroundHeight(-20);
    this.player.setPosition(0, 1000, -100);
    this.player.setVelocityY(-120);

    this.callbacks.onWorldEdgeDrop?.();
    this.callbacks.onDimensionChange?.('skydrop');
  }

  public enterBackrooms(): void {
    if (!this.backrooms) {
      this.backrooms = buildBackrooms();
      this.scene.add(this.backrooms.group);
    }

    this.hideAllDimensionGroups();
    this.activeInterior = null;
    this.activeBuildingId = null;
    this.dimension = 'backrooms';

    this.backrooms.group.visible = true;
    this.scene.background = new THREE.Color(BACKROOMS_FOG_COLOR);
    this.scene.fog = new THREE.Fog(BACKROOMS_FOG_COLOR, 8, 34);

    this.player.setGroundHeight(0);
    this.player.setCameraYaw(0);
    this.player.setPosition(
      this.backrooms.spawnPos.x,
      this.backrooms.spawnPos.y,
      this.backrooms.spawnPos.z
    );
    this.player.setCameraProfile('backrooms');

    this.callbacks.onEnterBackrooms?.();
    this.callbacks.onDimensionChange?.('backrooms');
  }

  public enterSyndicateHQ(): void {
    if (this.dimension === 'overworld') {
      const t = this.player.getTransform();
      this.returnOverworldPos.set(t.x, 0, t.z + 3);
    }

    if (!this.syndicateHQ) {
      this.syndicateHQ = buildSyndicateHQ();
      this.scene.add(this.syndicateHQ.group);
    }

    this.hideAllDimensionGroups();
    this.activeInterior = null;
    this.activeBuildingId = null;
    this.dimension = 'syndicate_hq';

    this.syndicateHQ.group.visible = true;
    this.scene.background = new THREE.Color('#090912');
    this.scene.fog = new THREE.Fog('#090912', 14, 52);

    this.player.setGroundHeight(0);
    this.player.setCameraYaw(0);
    this.player.setPosition(
      this.syndicateHQ.spawnPos.x,
      this.syndicateHQ.spawnPos.y,
      this.syndicateHQ.spawnPos.z
    );
    this.player.setCameraProfile('syndicate_hq');

    this.callbacks.onDimensionChange?.('syndicate_hq');
  }

  private getActiveColliders(): CollidableBox[] {
    if (this.dimension === 'overworld') return this.overworld.colliders;
    if (this.dimension === 'interior' && this.activeInterior) return this.activeInterior.colliders;
    if (this.dimension === 'backrooms' && this.backrooms) return this.backrooms.colliders;
    if (this.dimension === 'syndicate_hq' && this.syndicateHQ) return this.syndicateHQ.colliders;
    return [];
  }

  private getActiveInteractables(state?: GameState): WorldInteractable[] {
    if (this.dimension === 'overworld') {
      return [
        ...this.overworld.interactables.filter((i) => !this.collectedCrateIds.has(i.id)),
        ...this.secretPathways.interactables,
        ...(state ? this.stands.getInteractables(state.placedStands) : []),
      ];
    }
    if (this.dimension === 'interior' && this.activeInterior) {
      return this.activeInterior.interactables;
    }
    if (this.dimension === 'backrooms' && this.backrooms) {
      return this.backrooms.interactables;
    }
    if (this.dimension === 'syndicate_hq' && this.syndicateHQ) {
      return this.syndicateHQ.interactables;
    }
    return [];
  }

  public update(
    dt: number,
    state: GameState,
    speedMultiplier: number,
    paused: boolean
  ): void {
    const clampedDt = Math.min(dt, 0.05);
    this.elapsedTime += clampedDt;

    if (this.jumpPadCooldown > 0) this.jumpPadCooldown -= clampedDt;
    if (this.speedBoostTimer > 0) this.speedBoostTimer -= clampedDt;

    const totalSpeedMult = speedMultiplier * (this.speedBoostTimer > 0 ? 1.85 : 1);

    if (this.dimension === 'skydrop') {
      // Dramatic 1,000m freefall!
      this.skyDropFallSpeed = Math.min(340, this.skyDropFallSpeed + 115 * clampedDt);
      this.skyDropAltitude -= this.skyDropFallSpeed * clampedDt;

      const t = this.player.getTransform();
      this.player.setPosition(t.x, Math.max(-5, this.skyDropAltitude), t.z);
      // Tumble character for fun skydiving visual!
      this.player.mesh.rotation.x = Math.sin(this.elapsedTime * 6) * 0.45;
      this.player.mesh.rotation.z = Math.cos(this.elapsedTime * 5) * 0.35;
      this.skyDropEffect.update(
        clampedDt,
        this.elapsedTime,
        new THREE.Vector3(t.x, this.skyDropAltitude, t.z)
      );

      // Update camera looking down slightly during drop
      this.camera.position.set(t.x, this.skyDropAltitude + 10, t.z + 11);
      this.camera.lookAt(t.x, this.skyDropAltitude - 4, t.z);

      if (this.skyDropAltitude <= 0) {
        this.player.mesh.rotation.x = 0;
        this.player.mesh.rotation.z = 0;
        this.enterBackrooms();
      }

      this.currentNearestInteractable = null;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (!paused) {
      this.player.update(clampedDt, this.getActiveColliders(), totalSpeedMult);
    }

    const pt = this.player.getTransform();
    const playerVec = new THREE.Vector3(pt.x, pt.y, pt.z);

    if (this.dimension === 'overworld') {
      this.overworld.update(clampedDt, this.elapsedTime);
      this.secretPathways.update(clampedDt, this.elapsedTime);
      this.stands.syncStands(state.placedStands);
      this.stands.update(
        clampedDt,
        this.elapsedTime,
        playerVec,
        this.player.getCameraYaw(),
        state.placedStands
      );

      if (!paused) {
        this.syndicate.update(
          clampedDt,
          this.elapsedTime,
          playerVec,
          state.syndicate,
          this.callbacks.onSyndicateAmbush
        );
      }

      // Check Jump Pads
      if (this.jumpPadCooldown <= 0) {
        for (const pad of this.overworldJumpPads) {
          const dx = pt.x - pad.x;
          const dz = pt.z - pad.z;
          const dy = Math.abs(pt.y - pad.y);
          if (dx * dx + dz * dz <= pad.radius * pad.radius && dy < 2.2) {
            this.player.launch(pad.launchVy);
            this.jumpPadCooldown = 0.45;
            this.callbacks.onJumpPad?.();
            break;
          }
        }
      }

      // Check Speed Boost Pads
      for (const pad of this.overworld.speedPads) {
        const dx = pt.x - pad.x;
        const dz = pt.z - pad.z;
        if (dx * dx + dz * dz <= pad.radius * pad.radius && Math.abs(pt.y - pad.y) < 2) {
          this.speedBoostTimer = 3.5;
        }
      }

      // Check World Edge Cliff -> 1,000m Sky Drop -> Backrooms!
      if (Math.abs(pt.x) >= WORLD_EDGE_LIMIT || Math.abs(pt.z) >= WORLD_EDGE_LIMIT) {
        this.startSkyDrop();
        return;
      }
    } else if (this.dimension === 'interior' && this.activeInterior) {
      this.activeInterior.update(clampedDt, this.elapsedTime);
    } else if (this.dimension === 'backrooms' && this.backrooms) {
      this.backrooms.update(clampedDt, this.elapsedTime, playerVec);
    } else if (this.dimension === 'syndicate_hq' && this.syndicateHQ) {
      this.syndicateHQ.update(clampedDt, this.elapsedTime, playerVec);
    }

    // Find nearest interactable within radius
    let nearest: WorldInteractable | null = null;
    let bestDist = Infinity;
    for (const item of this.getActiveInteractables(state)) {
      const dist = Math.hypot(pt.x - item.x, pt.y - item.y, pt.z - item.z);
      if (dist <= item.radius && dist < bestDist) {
        bestDist = dist;
        nearest = item;
      }
    }
    this.currentNearestInteractable = nearest;

    this.renderer.render(this.scene, this.camera);
  }

  public getMinimapData(state?: GameState): MinimapData {
    const pt = this.player.getTransform();
    if (this.dimension === 'backrooms') {
      return {
        playerX: pt.x,
        playerZ: pt.z,
        playerRotY: pt.rotationY,
        worldRadius: 34,
        buildings: [
          { id: 'exit', x: 18, z: -24, color: '#22c55e', label: 'EXIT' },
        ],
        agents: [],
        goldenTicket: { x: -24, z: -24 },
      };
    }

    const standMarkers = (state?.placedStands ?? []).map((s) => ({
      id: s.id,
      x: s.x,
      z: s.z,
      color: '#f97316',
      label: s.name,
    }));

    return {
      playerX: pt.x,
      playerZ: pt.z,
      playerRotY: pt.rotationY,
      worldRadius: 600,
      buildings: [
        ...this.overworld.buildings.map((b) => ({
          id: b.id,
          x: b.x,
          z: b.z,
          color: b.accentColor,
          label: b.name,
          isShed: b.id === 'shed',
        })),
        ...standMarkers,
      ],
      agents: this.dimension === 'overworld' ? this.syndicate.getActiveAgentPositions() : [],
      goldenTicket: null,
    };
  }

  public dispose(): void {
    window.removeEventListener('resize', this.onResizeBound);
    this.player.dispose();
    this.renderer.dispose();
  }
}
