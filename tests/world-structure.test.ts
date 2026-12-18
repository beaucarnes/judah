import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CEOS } from '../src/data/gameData';
import type { BuildingId, SecretPathwayId } from '../src/types/game';
import { buildBackrooms } from '../src/world/BackroomsBuilder';
import { buildInterior } from '../src/world/InteriorBuilder';
import { buildSecretPathways } from '../src/world/SecretPathways';
import { buildSyndicateHQ } from '../src/world/SyndicateSystem';

function createMock2DContext(): CanvasRenderingContext2D {
  const gradient = { addColorStop: vi.fn() };
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    shadowColor: '',
    shadowBlur: 0,
    globalAlpha: 1,
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    quadraticCurveTo: vi.fn(),
    bezierCurveTo: vi.fn(),
    rect: vi.fn(),
    roundRect: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn(),
    strokeText: vi.fn(),
    measureText: vi.fn(() => ({ width: 50 })),
    createLinearGradient: vi.fn(() => gradient),
    createRadialGradient: vi.fn(() => gradient),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    setLineDash: vi.fn(),
    clip: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
}

describe('Shed to Trillionaire — 3D World & Dimension Structure', () => {
  beforeAll(() => {
    // Provide a lightweight 2D canvas context mock for procedural textures in jsdom
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () => createMock2DContext() as unknown as RenderingContext
    );
  });

  it('BackroomsBuilder maze has valid spawnPos, backrooms_exit, and golden_ticket in the Secret Room', () => {
    const result = buildBackrooms();

    expect(result.group).toBeDefined();
    expect(result.colliders.length).toBeGreaterThan(0);

    // Valid finite spawnPos
    expect(Number.isFinite(result.spawnPos.x)).toBe(true);
    expect(Number.isFinite(result.spawnPos.y)).toBe(true);
    expect(Number.isFinite(result.spawnPos.z)).toBe(true);

    const exitInteractable = result.interactables.find((i) => i.type === 'backrooms_exit');
    expect(exitInteractable).toBeDefined();
    expect(exitInteractable!.id).toBe('backrooms_exit');

    const ticketInteractable = result.interactables.find((i) => i.type === 'golden_ticket');
    expect(ticketInteractable).toBeDefined();
    expect(ticketInteractable!.id).toBe('golden_ticket');
    expect(ticketInteractable!.pathwayId).toBe('backrooms_secret_room');

    // Update loop executes cleanly without throwing
    expect(() => result.update(0.016, 1.0, result.spawnPos)).not.toThrow();
  });

  it('buildSyndicateHQ() has valid spawnPos, syndicate_core, and exit_building interactables', () => {
    const hq = buildSyndicateHQ();

    expect(hq.group).toBeDefined();
    expect(hq.colliders.length).toBeGreaterThan(0);

    expect(Number.isFinite(hq.spawnPos.x)).toBe(true);
    expect(Number.isFinite(hq.spawnPos.y)).toBe(true);
    expect(Number.isFinite(hq.spawnPos.z)).toBe(true);

    const core = hq.interactables.find((i) => i.type === 'syndicate_core');
    expect(core).toBeDefined();

    const exit = hq.interactables.find((i) => i.type === 'exit_building');
    expect(exit).toBeDefined();

    expect(() => hq.update(0.016, 1.0, hq.spawnPos)).not.toThrow();
  });

  it('buildSecretPathways() includes all 8 overworld secret pathway interactables', () => {
    const pathways = buildSecretPathways();

    const expectedOverworldPathways: SecretPathwayId[] = [
      'syndicate_hq_gate',
      'alley_glitch_portal',
      'ufo_crop_circle',
      'pirate_cove_dock',
      'north_pole_chimney',
      'bank_heist_alley',
      'launchpad_console',
      'rooftop_jumppad_chain',
    ];

    expect(pathways.interactables).toHaveLength(expectedOverworldPathways.length);

    for (const id of expectedOverworldPathways) {
      const found = pathways.interactables.find(
        (i) => i.type === 'secret_pathway' && i.pathwayId === id
      );
      expect(found, `Missing overworld secret pathway: ${id}`).toBeDefined();
    }

    expect(() => pathways.update(0.016, 1.0)).not.toThrow();
  });

  it('buildInterior(id) works cleanly for ALL 12 BuildingIds with exit_building and special interactables', () => {
    const allBuildings: BuildingId[] = [
      'shed',
      'tool_shop',
      'supermarket',
      'mining',
      'art',
      'lumber',
      'restaurant',
      'construction',
      'rocket',
      'megacorp',
      'office_tower',
      'city_hall',
    ];

    expect(allBuildings).toHaveLength(12);

    for (const buildingId of allBuildings) {
      const interior = buildInterior(buildingId);

      expect(interior.group).toBeDefined();
      expect(interior.colliders.length).toBeGreaterThan(0);
      expect(Number.isFinite(interior.spawnPos.x)).toBe(true);
      expect(Number.isFinite(interior.spawnPos.y)).toBe(true);
      expect(Number.isFinite(interior.spawnPos.z)).toBe(true);

      const exitDoor = interior.interactables.find((i) => i.type === 'exit_building');
      expect(exitDoor, `Interior ${buildingId} is missing exit_building interactable`).toBeDefined();

      // Update tick works without error
      expect(() => interior.update(0.016, 1.0)).not.toThrow();

      if (buildingId === 'shed') {
        const trapdoor = interior.interactables.find((i) => i.pathwayId === 'shed_trapdoor');
        expect(trapdoor, 'Shed interior is missing shed_trapdoor').toBeDefined();
      }

      if (buildingId === 'restaurant') {
        const vault = interior.interactables.find((i) => i.pathwayId === 'kitchen_secret_vault');
        expect(vault, 'Restaurant interior is missing kitchen_secret_vault').toBeDefined();
      }

      if (buildingId === 'office_tower') {
        const ceoInteractables = interior.interactables.filter((i) => i.type === 'npc_ceo');
        expect(ceoInteractables).toHaveLength(CEOS.length);
        for (const ceo of CEOS) {
          expect(
            ceoInteractables.find((i) => i.ceoId === ceo.id),
            `Office Tower is missing CEO ${ceo.id}`
          ).toBeDefined();
        }
      }
    }
  });
});
