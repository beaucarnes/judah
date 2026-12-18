import * as THREE from 'three';
import type { WorldInteractable } from '../types/game';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface BackroomsBuildResult {
  group: THREE.Group;
  colliders: BoxCollider[];
  interactables: WorldInteractable[];
  spawnPos: THREE.Vector3;
  fogColor: number;
  update: (dt: number, time: number, playerPos: THREE.Vector3) => void;
}

export const BACKROOMS_FOG_COLOR = 0xc8ba64;

const CELL_SIZE = 6;
const WALL_HEIGHT = 4.2;
const GRID_SIZE = 11;
const HALF_EXTENT = ((GRID_SIZE - 1) * CELL_SIZE) / 2; // 30

/**
 * 11 x 11 Backrooms maze grid:
 * '#' = Yellow wallpapered wall block
 * '.' = Walkable corridor
 * 'S' = Spawn point (center-south)
 * 'E' = Glowing Green EXIT Door (north-east)
 * 'G' = Glitched wall panel hiding the Secret Room (north-west)
 * 'T' = Secret Room with 1-in-1,000,000 Golden Ticket
 */
const MAZE_GRID: string[] = [
  '###########', // row 0 (north, z = -30)
  '#TG...#..E#', // row 1 (z = -24)
  '###.#.#.###', // row 2 (z = -18)
  '#...#.....#', // row 3 (z = -12)
  '#.#####.#.#', // row 4 (z = -6)
  '#.....#.#.#', // row 5 (z = 0)
  '###.#.#.#.#', // row 6 (z = +6)
  '#...#.....#', // row 7 (z = +12)
  '#.###.###.#', // row 8 (z = +18)
  '#....S....#', // row 9 (z = +24)
  '###########', // row 10 (south, z = +30)
];

function gridToWorld(row: number, col: number): { x: number; z: number } {
  return {
    x: col * CELL_SIZE - HALF_EXTENT,
    z: row * CELL_SIZE - HALF_EXTENT,
  };
}

/**
 * Procedural CanvasTexture: iconic eerie yellow patterned Backrooms wallpaper
 * with subtle vertical damask stripes, faint water stains, and dark baseboard.
 */
function createWallpaperTexture(glitched = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Base muted eerie yellow (or slightly off-color greenish-cyan tint for glitched wall)
    ctx.fillStyle = glitched ? '#bec96b' : '#d6c873';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle vertical wallpaper stripes
    ctx.fillStyle = glitched ? 'rgba(130, 175, 110, 0.28)' : 'rgba(182, 165, 86, 0.28)';
    for (let x = 0; x < 256; x += 32) {
      ctx.fillRect(x, 0, 14, 256);
    }

    // Iconic Backrooms chevron/arrow damask motif
    ctx.strokeStyle = glitched ? 'rgba(110, 155, 120, 0.4)' : 'rgba(165, 148, 72, 0.38)';
    ctx.lineWidth = 2;
    for (let x = 16; x < 256; x += 32) {
      for (let y = 16; y < 236; y += 32) {
        ctx.beginPath();
        ctx.moveTo(x - 6, y + 4);
        ctx.lineTo(x, y - 5);
        ctx.lineTo(x + 6, y + 4);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x, y + 8, 2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Damp grime gradient near the bottom
    const stainGrad = ctx.createLinearGradient(0, 185, 0, 240);
    stainGrad.addColorStop(0, 'rgba(90, 78, 38, 0)');
    stainGrad.addColorStop(1, 'rgba(72, 62, 28, 0.42)');
    ctx.fillStyle = stainGrad;
    ctx.fillRect(0, 185, 256, 55);

    // Subtle glitch scanlines on the secret panel
    if (glitched) {
      ctx.fillStyle = 'rgba(0, 255, 220, 0.14)';
      for (let y = 10; y < 230; y += 19) {
        ctx.fillRect(0, y, 256, 2);
      }
      ctx.fillStyle = 'rgba(255, 235, 120, 0.18)';
      ctx.fillRect(28, 64, 96, 5);
      ctx.fillRect(140, 148, 84, 4);
    }

    // Dark brown wooden baseboard trim
    ctx.fillStyle = '#5a4a2a';
    ctx.fillRect(0, 238, 256, 18);
    ctx.fillStyle = '#3d311b';
    ctx.fillRect(0, 238, 256, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural CanvasTexture: damp beige/tan office carpet with speckled fibers and moisture blotches.
 */
function createCarpetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#a89a6c';
    ctx.fillRect(0, 0, 256, 256);

    // Deterministic fibrous carpet speckle
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 3200; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const shade = rand() > 0.5 ? 'rgba(130, 118, 76, 0.45)' : 'rgba(190, 178, 125, 0.35)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle damp darker patches
    for (let i = 0; i < 6; i++) {
      const cx = rand() * 256;
      const cy = rand() * 256;
      const r = 20 + rand() * 32;
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
      grad.addColorStop(0, 'rgba(84, 76, 46, 0.25)');
      grad.addColorStop(1, 'rgba(84, 76, 46, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(GRID_SIZE * 2, GRID_SIZE * 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural CanvasTexture: acoustic drop-ceiling tiles with glowing fluorescent light panels.
 */
function createCeilingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Acoustic tile off-white/yellowish tint
    ctx.fillStyle = '#cbc49a';
    ctx.fillRect(0, 0, 256, 256);

    // Fine acoustic tile dots
    ctx.fillStyle = 'rgba(120, 115, 86, 0.28)';
    for (let x = 4; x < 256; x += 8) {
      for (let y = 4; y < 256; y += 8) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    // Grid bars (2x2 drop ceiling tiles)
    ctx.strokeStyle = '#8b8566';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 252);
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.moveTo(0, 128);
    ctx.lineTo(256, 128);
    ctx.stroke();

    // Glowing fluorescent light panel in top-left quadrant
    const panelGrad = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
    panelGrad.addColorStop(0, '#fffef0');
    panelGrad.addColorStop(0.75, '#f6f0c4');
    panelGrad.addColorStop(1, '#ddd69e');
    ctx.fillStyle = panelGrad;
    ctx.fillRect(10, 10, 108, 108);
    ctx.strokeStyle = '#9c9674';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, 108, 108);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(GRID_SIZE, GRID_SIZE);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural CanvasTexture: Neon green "EXIT" sign.
 */
function createExitSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#071c0e';
    ctx.fillRect(0, 0, 256, 96);

    ctx.strokeStyle = '#22ff66';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 246, 86);

    ctx.shadowColor = '#00ff55';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#6bff99';
    ctx.font = 'bold 58px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXIT', 128, 52);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural CanvasTexture: Golden Ticket emblem surface.
 */
function createGoldenTicketTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 128);
    grad.addColorStop(0, '#fff3a0');
    grad.addColorStop(0.5, '#ffd700');
    grad.addColorStop(1, '#d49b00');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    ctx.strokeStyle = '#7a5200';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 112);

    ctx.fillStyle = '#5c3a00';
    ctx.font = 'bold 26px serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOLDEN TICKET', 128, 56);
    ctx.font = 'bold 18px monospace';
    ctx.fillText('1 IN 1,000,000', 128, 90);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the 3D Backrooms Maze Dimension.
 */
export function buildBackrooms(): BackroomsBuildResult {
  const group = new THREE.Group();
  group.name = 'BackroomsDimension';

  const colliders: BoxCollider[] = [];
  const interactables: WorldInteractable[] = [];
  let spawnPos = new THREE.Vector3(0, 0, 24);

  const wallpaperTex = createWallpaperTexture(false);
  const glitchWallpaperTex = createWallpaperTexture(true);
  const carpetTex = createCarpetTexture();
  const ceilingTex = createCeilingTexture();

  const totalSize = GRID_SIZE * CELL_SIZE;

  // Ambient & hemisphere eerie lighting
  const ambient = new THREE.AmbientLight(0xd9cc82, 0.55);
  group.add(ambient);

  const hemi = new THREE.HemisphereLight(0xf3eab0, 0x7a6e42, 0.4);
  group.add(hemi);

  // Damp beige/tan carpet floor
  const floorMat = new THREE.MeshStandardMaterial({
    map: carpetTex,
    roughness: 0.95,
    metalness: 0.0,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(totalSize, totalSize), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Acoustic drop ceiling with glowing fluorescent panels
  const ceilingMat = new THREE.MeshStandardMaterial({
    map: ceilingTex,
    roughness: 0.85,
    emissive: new THREE.Color(0x555034),
    emissiveIntensity: 0.35,
  });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(totalSize, totalSize), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = WALL_HEIGHT;
  group.add(ceiling);

  // Shared wall geometry & material
  const wallGeo = new THREE.BoxGeometry(CELL_SIZE, WALL_HEIGHT, CELL_SIZE);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallpaperTex,
    roughness: 0.82,
    metalness: 0.04,
  });

  // Glowing fluorescent light panel geometry on corridor ceilings
  const fluorGeo = new THREE.PlaneGeometry(2.4, 1.2);
  const fluorMat = new THREE.MeshBasicMaterial({ color: 0xfffce0 });

  interface FlickerLight {
    light: THREE.PointLight;
    panel: THREE.Mesh;
    baseIntensity: number;
    phase: number;
    flickerSpeed: number;
  }
  const flickerLights: FlickerLight[] = [];

  // Glitched wall panel state
  let glitchPanelMesh: THREE.Mesh | null = null;
  let glitchPanelMat: THREE.MeshStandardMaterial | null = null;
  let glitchPanelPos = new THREE.Vector3(-18, WALL_HEIGHT / 2, -24);
  let glitchCollider: BoxCollider | null = null;
  let glitchOpenProgress = 0;
  let glitchUnlocked = false;

  // Golden ticket animation refs
  let ticketGroup: THREE.Group | null = null;
  let ticketOrbitalGroup: THREE.Group | null = null;
  let secretChamberLight: THREE.PointLight | null = null;
  let exitRingMesh: THREE.Mesh | null = null;
  let exitSpotlight: THREE.PointLight | null = null;

  // Build maze cells
  for (let row = 0; row < GRID_SIZE; row++) {
    const line = MAZE_GRID[row];
    for (let col = 0; col < GRID_SIZE; col++) {
      const ch = line[col];
      const { x, z } = gridToWorld(row, col);

      if (ch === '#') {
        const wall = new THREE.Mesh(wallGeo, wallMat);
        wall.position.set(x, WALL_HEIGHT / 2, z);
        group.add(wall);

        colliders.push({
          minX: x - CELL_SIZE / 2,
          maxX: x + CELL_SIZE / 2,
          minY: 0,
          maxY: WALL_HEIGHT,
          minZ: z - CELL_SIZE / 2,
          maxZ: z + CELL_SIZE / 2,
        });
      } else if (ch === 'G') {
        // Slightly off-color shimmering glitched wall panel blocking the secret room
        // Placed on the east side of the cell so the player walks right up to it from (row 1, col 3)
        const panelThickness = 0.7;
        const panelX = x + CELL_SIZE / 2 - panelThickness / 2;
        glitchPanelPos.set(panelX, WALL_HEIGHT / 2, z);

        glitchPanelMat = new THREE.MeshStandardMaterial({
          map: glitchWallpaperTex,
          roughness: 0.65,
          emissive: new THREE.Color(0x3a6b54),
          emissiveIntensity: 0.25,
          transparent: true,
          opacity: 1.0,
        });

        glitchPanelMesh = new THREE.Mesh(
          new THREE.BoxGeometry(panelThickness, WALL_HEIGHT, CELL_SIZE),
          glitchPanelMat,
        );
        glitchPanelMesh.position.copy(glitchPanelPos);
        group.add(glitchPanelMesh);

        // Subtle shimmering outline strips on the east face so keen explorers spot it
        const shimmerStripMat = new THREE.MeshBasicMaterial({
          color: 0x88ffe8,
          transparent: true,
          opacity: 0.45,
        });
        const stripTop = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.08, CELL_SIZE - 0.2),
          shimmerStripMat,
        );
        stripTop.position.set(panelThickness / 2 + 0.02, WALL_HEIGHT / 2 - 0.15, 0);
        glitchPanelMesh.add(stripTop);

        glitchCollider = {
          minX: panelX - panelThickness / 2,
          maxX: panelX + panelThickness / 2,
          minY: 0,
          maxY: WALL_HEIGHT,
          minZ: z - CELL_SIZE / 2,
          maxZ: z + CELL_SIZE / 2,
        };
        colliders.push(glitchCollider);
      } else {
        // Walkable corridor cell ('.', 'S', 'E', 'T')
        if (ch === 'S') {
          spawnPos = new THREE.Vector3(x, 0, z);
        }

        // Place fluorescent panels and occasional flickering PointLights
        if ((row + col) % 2 === 0 && ch !== 'T' && ch !== 'E') {
          const panel = new THREE.Mesh(fluorGeo, fluorMat);
          panel.rotation.x = Math.PI / 2;
          panel.position.set(x, WALL_HEIGHT - 0.02, z);
          group.add(panel);

          // Distribute point lights sparsely for great performance + moody shadows
          if ((row === 1 || row === 3 || row === 5 || row === 7 || row === 9) && col % 4 === 1) {
            const pLight = new THREE.PointLight(0xfff4c2, 1.35, 18, 1.6);
            pLight.position.set(x, WALL_HEIGHT - 0.35, z);
            group.add(pLight);

            flickerLights.push({
              light: pLight,
              panel,
              baseIntensity: 1.35,
              phase: row * 1.7 + col * 2.3,
              flickerSpeed: 2.5 + ((row * col) % 5) * 0.9,
            });
          }
        }

        // Glowing Green EXIT Door
        if (ch === 'E') {
          const exitGroup = new THREE.Group();
          exitGroup.position.set(x, 0, z);

          // Place door against the east wall of the exit cell
          const doorX = CELL_SIZE / 2 - 0.2;

          // Metal doorframe
          const frameMat = new THREE.MeshStandardMaterial({
            color: 0x26332a,
            metalness: 0.7,
            roughness: 0.35,
          });
          const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.0, 0.22), frameMat);
          leftPost.position.set(doorX, 1.5, -1.1);
          exitGroup.add(leftPost);

          const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.0, 0.22), frameMat);
          rightPost.position.set(doorX, 1.5, 1.1);
          exitGroup.add(rightPost);

          const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 2.42), frameMat);
          topBar.position.set(doorX, 3.02, 0);
          exitGroup.add(topBar);

          // Glowing green exit door surface
          const doorMat = new THREE.MeshStandardMaterial({
            color: 0x16c758,
            emissive: new THREE.Color(0x00ff55),
            emissiveIntensity: 0.85,
            roughness: 0.3,
          });
          const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.9, 2.0), doorMat);
          doorMesh.position.set(doorX + 0.04, 1.45, 0);
          exitGroup.add(doorMesh);

          // Neon EXIT sign above door
          const exitSignTex = createExitSignTexture();
          const signMat = new THREE.MeshBasicMaterial({ map: exitSignTex });
          const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.68), signMat);
          signMesh.position.set(doorX - 0.16, 3.55, 0);
          signMesh.rotation.y = -Math.PI / 2;
          exitGroup.add(signMesh);

          // Pulsing green beacon ring on floor
          const ringMat = new THREE.MeshBasicMaterial({
            color: 0x22ff66,
            transparent: true,
            opacity: 0.65,
            side: THREE.DoubleSide,
          });
          exitRingMesh = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 32), ringMat);
          exitRingMesh.rotation.x = -Math.PI / 2;
          exitRingMesh.position.set(0, 0.04, 0);
          exitGroup.add(exitRingMesh);

          // Bright green spotlight/pointlight
          exitSpotlight = new THREE.PointLight(0x22ff66, 3.2, 22, 1.4);
          exitSpotlight.position.set(doorX - 1.2, 3.2, 0);
          exitGroup.add(exitSpotlight);

          group.add(exitGroup);

          interactables.push({
            id: 'backrooms_exit',
            type: 'backrooms_exit',
            label: 'EXIT DOOR',
            sublabel: 'Escape the Backrooms back to Boomtown!',
            x,
            y: 1.5,
            z,
            radius: 3.2,
          });
        }

        // Hidden Secret Room with Golden Pedestal & 1-in-1,000,000 Golden Ticket
        if (ch === 'T') {
          const chamberGroup = new THREE.Group();
          chamberGroup.position.set(x, 0, z);

          // Warm golden chamber lighting
          secretChamberLight = new THREE.PointLight(0xffd700, 3.5, 18, 1.3);
          secretChamberLight.position.set(0, 3.4, 0);
          chamberGroup.add(secretChamberLight);

          // Golden carpet medallion on the floor
          const medallion = new THREE.Mesh(
            new THREE.CircleGeometry(2.1, 32),
            new THREE.MeshStandardMaterial({
              color: 0xffd700,
              emissive: new THREE.Color(0x996600),
              emissiveIntensity: 0.45,
              metalness: 0.75,
              roughness: 0.25,
            }),
          );
          medallion.rotation.x = -Math.PI / 2;
          medallion.position.y = 0.03;
          chamberGroup.add(medallion);

          // Rotating golden pedestal
          const pedestalMat = new THREE.MeshStandardMaterial({
            color: 0xffd700,
            metalness: 0.85,
            roughness: 0.2,
            emissive: new THREE.Color(0x664400),
            emissiveIntensity: 0.3,
          });
          const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 0.3, 16), pedestalMat);
          pedBase.position.y = 0.15;
          chamberGroup.add(pedBase);

          const pedColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.9, 16), pedestalMat);
          pedColumn.position.y = 0.75;
          chamberGroup.add(pedColumn);

          const pedTop = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.6, 0.18, 16), pedestalMat);
          pedTop.position.y = 1.25;
          chamberGroup.add(pedTop);

          // Floating 1-in-1,000,000 Golden Ticket
          ticketGroup = new THREE.Group();
          ticketGroup.position.set(0, 2.05, 0);

          const ticketTex = createGoldenTicketTexture();
          const ticketMat = new THREE.MeshStandardMaterial({
            map: ticketTex,
            metalness: 0.8,
            roughness: 0.18,
            emissive: new THREE.Color(0xffb700),
            emissiveIntensity: 0.45,
          });
          const ticketMesh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.58, 0.06), ticketMat);
          ticketGroup.add(ticketMesh);

          // Subtle golden halo ring around ticket
          const haloMesh = new THREE.Mesh(
            new THREE.TorusGeometry(0.82, 0.03, 12, 32),
            new THREE.MeshBasicMaterial({ color: 0xffe875 }),
          );
          ticketGroup.add(haloMesh);
          chamberGroup.add(ticketGroup);

          // Orbiting golden sparkle particles
          ticketOrbitalGroup = new THREE.Group();
          ticketOrbitalGroup.position.set(0, 2.05, 0);
          const sparkGeo = new THREE.OctahedronGeometry(0.08, 0);
          const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfff099 });
          for (let i = 0; i < 16; i++) {
            const angle = (i / 16) * Math.PI * 2;
            const radius = 0.95 + (i % 3) * 0.28;
            const spark = new THREE.Mesh(sparkGeo, sparkMat);
            spark.position.set(
              Math.cos(angle) * radius,
              Math.sin(i * 1.4) * 0.55,
              Math.sin(angle) * radius,
            );
            ticketOrbitalGroup.add(spark);
          }
          chamberGroup.add(ticketOrbitalGroup);

          group.add(chamberGroup);

          interactables.push({
            id: 'golden_ticket',
            type: 'golden_ticket',
            label: '1-in-1,000,000 Golden Ticket',
            sublabel: 'Claim the legendary Golden Ticket!',
            x,
            y: 1.8,
            z,
            radius: 3.0,
            pathwayId: 'backrooms_secret_room',
          });
        }
      }
    }
  }

  // Ensure Spawn cell has a steady warm light so player immediately sees the eerie corridors
  const spawnLight = new THREE.PointLight(0xfff2b8, 1.5, 20, 1.5);
  spawnLight.position.set(spawnPos.x, WALL_HEIGHT - 0.4, spawnPos.z);
  group.add(spawnLight);

  const update = (dt: number, time: number, playerPos: THREE.Vector3): void => {
    // 1. Flickering fluorescent lights
    for (let i = 0; i < flickerLights.length; i++) {
      const fl = flickerLights[i];
      const wave = Math.sin(time * fl.flickerSpeed + fl.phase);
      const buzz = Math.sin(time * 37.0 + fl.phase * 4.1);
      // Occasional eerie dip
      const dip = wave > 0.86 && buzz > 0.4 ? 0.25 : 1.0;
      fl.light.intensity = fl.baseIntensity * dip;
      (fl.panel.material as THREE.MeshBasicMaterial).color.setHex(
        dip < 0.5 ? 0x9c966b : 0xfffce0,
      );
    }

    // 2. Glitched wall panel proximity detection & slide/fade reveal
    if (glitchPanelMesh && glitchPanelMat && glitchCollider) {
      const dx = playerPos.x - glitchPanelPos.x;
      const dz = playerPos.z - glitchPanelPos.z;
      const dist = Math.hypot(dx, dz);

      if (!glitchUnlocked && dist <= 3.5) {
        glitchUnlocked = true;
      }

      if (glitchUnlocked) {
        glitchOpenProgress = Math.min(1, glitchOpenProgress + dt * 1.4);
        // Slide upward into ceiling & fade out
        glitchPanelMesh.position.y = glitchPanelPos.y + glitchOpenProgress * (WALL_HEIGHT + 0.5);
        glitchPanelMat.opacity = Math.max(0, 1 - glitchOpenProgress * 1.15);

        if (glitchOpenProgress >= 0.35) {
          // Disable collider in-place so player walks right into the secret chamber
          glitchCollider.minY = 100;
          glitchCollider.maxY = 101;
        }
        if (glitchOpenProgress >= 1) {
          glitchPanelMesh.visible = false;
        }
      } else {
        // Subtle glitched shimmer before discovery
        glitchPanelMat.emissiveIntensity = 0.2 + Math.sin(time * 6.5) * 0.14;
      }
    }

    // 3. Rotating Golden Ticket & orbiting sparkles
    if (ticketGroup) {
      ticketGroup.rotation.y = time * 1.35;
      ticketGroup.position.y = 2.05 + Math.sin(time * 2.4) * 0.14;
    }
    if (ticketOrbitalGroup) {
      ticketOrbitalGroup.rotation.y = -time * 1.1;
      ticketOrbitalGroup.rotation.z = Math.sin(time * 0.9) * 0.15;
    }
    if (secretChamberLight) {
      secretChamberLight.intensity = 3.2 + Math.sin(time * 3.0) * 0.5;
    }

    // 4. Pulsing Green EXIT door beacon
    if (exitRingMesh) {
      const s = 1 + Math.sin(time * 3.5) * 0.12;
      exitRingMesh.scale.set(s, s, 1);
    }
    if (exitSpotlight) {
      exitSpotlight.intensity = 2.9 + Math.sin(time * 4.0) * 0.5;
    }
  };

  return {
    group,
    colliders,
    interactables,
    spawnPos,
    fogColor: BACKROOMS_FOG_COLOR,
    update,
  };
}

/**
 * SkyDropEffect: THREE.Group of rushing vertical wind-streak particles + cloud layers
 * passing by during the 1,000m Sky Drop from Y = 1000 down to Y = 0.
 */
export class SkyDropEffect extends THREE.Group {
  private streakMeshes: THREE.Mesh[] = [];
  private streakSpeeds: number[] = [];
  private cloudLayers: THREE.Group[] = [];
  private readonly streakRangeY = 90;

  constructor() {
    super();
    this.name = 'SkyDropEffect';

    // 1. Vertical rushing wind streaks arranged in a cylinder around the falling player
    const streakGeo = new THREE.BoxGeometry(0.08, 6.5, 0.08);
    const streakMatWhite = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
    });
    const streakMatCyan = new THREE.MeshBasicMaterial({
      color: 0xb8f0ff,
      transparent: true,
      opacity: 0.55,
    });

    for (let i = 0; i < 110; i++) {
      const angle = (i / 110) * Math.PI * 2 * 3.7;
      const radius = 5 + ((i * 19) % 28);
      const mesh = new THREE.Mesh(streakGeo, i % 3 === 0 ? streakMatCyan : streakMatWhite);
      mesh.position.set(
        Math.cos(angle) * radius,
        ((i * 13) % this.streakRangeY) - this.streakRangeY / 2,
        Math.sin(angle) * radius,
      );
      this.add(mesh);
      this.streakMeshes.push(mesh);
      this.streakSpeeds.push(55 + (i % 7) * 14);
    }

    // 2. Passing fluffy cloud layers that rush upward past the falling player
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
    });
    const puffGeo = new THREE.SphereGeometry(6, 10, 8);

    for (let layerIdx = 0; layerIdx < 10; layerIdx++) {
      const cloudLayer = new THREE.Group();
      const puffsInLayer = 5;
      for (let p = 0; p < puffsInLayer; p++) {
        const angle = (p / puffsInLayer) * Math.PI * 2 + layerIdx * 0.7;
        const dist = 14 + (p % 3) * 9;
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.scale.set(1.8 + (p % 2) * 0.6, 0.55, 1.4);
        puff.position.set(Math.cos(angle) * dist, (p % 2) * 2.5, Math.sin(angle) * dist);
        cloudLayer.add(puff);
      }
      cloudLayer.position.y = -layerIdx * 32 - 10;
      this.add(cloudLayer);
      this.cloudLayers.push(cloudLayer);
    }
  }

  /**
   * Call every frame during the 1,000m sky drop.
   * Keeps the effect centered around playerPos (or playerY) while streaks & clouds rush upward.
   */
  public update(dt: number, time: number, playerPos?: THREE.Vector3): void {
    if (playerPos) {
      this.position.set(playerPos.x, playerPos.y, playerPos.z);
    }

    const halfY = this.streakRangeY / 2;
    for (let i = 0; i < this.streakMeshes.length; i++) {
      const streak = this.streakMeshes[i];
      streak.position.y += this.streakSpeeds[i] * dt;
      if (streak.position.y > halfY) {
        streak.position.y -= this.streakRangeY;
      }
    }

    for (let i = 0; i < this.cloudLayers.length; i++) {
      const cloud = this.cloudLayers[i];
      cloud.position.y += 48 * dt;
      cloud.rotation.y = time * 0.08 * (i % 2 === 0 ? 1 : -1);
      if (cloud.position.y > 45) {
        cloud.position.y -= 320;
      }
    }
  }
}
