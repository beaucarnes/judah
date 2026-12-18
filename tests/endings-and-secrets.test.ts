import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GameStateManager } from '../src/core/GameStateManager';
import { ENDINGS, SECRET_PATHWAYS } from '../src/data/gameData';
import type { EndingId, SecretPathwayId } from '../src/types/game';

describe('Shed to Trillionaire — Endings, Secret Pathways & Shadow Syndicate', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('has all 15 endings in ENDINGS and unlocks & persists every single one to localStorage', () => {
    expect(ENDINGS).toHaveLength(15);

    const expectedEndingIds: EndingId[] = [
      'millionaire',
      'billionaire',
      'master_painter',
      'master_builder',
      'trillionaire_ultimate',
      'willy_wonka_rocket',
      'santa_claus',
      'robber',
      'elon_musk',
      'shadow_syndicate',
      'mole_king',
      'time_traveler',
      'alien_overlord',
      'chef_supreme',
      'pirate_treasure',
    ];
    expect(ENDINGS.map((e) => e.id)).toEqual(expectedEndingIds);

    const game = new GameStateManager();
    const unlockedCallback = vi.fn();
    game.onEndingUnlocked(unlockedCallback);

    for (const ending of ENDINGS) {
      expect(game.unlockEnding(ending.id)).toBe(true);
      // Unlocking same ending twice returns false and does not duplicate
      expect(game.unlockEnding(ending.id)).toBe(false);
    }

    expect(game.getState().unlockedEndings).toHaveLength(15);
    expect(unlockedCallback).toHaveBeenCalledTimes(15);

    // Reload from localStorage and verify all 15 persist
    const reloaded = new GameStateManager();
    expect(reloaded.getState().unlockedEndings).toHaveLength(15);
    for (const id of expectedEndingIds) {
      expect(reloaded.getState().unlockedEndings).toContain(id);
    }
  });

  it('has all 12 secret pathways in SECRET_PATHWAYS and awards discovery cash bonuses', () => {
    expect(SECRET_PATHWAYS).toHaveLength(12);

    const expectedPathwayIds: SecretPathwayId[] = [
      'shed_trapdoor',
      'world_edge_drop',
      'backrooms_secret_room',
      'syndicate_hq_gate',
      'alley_glitch_portal',
      'ufo_crop_circle',
      'kitchen_secret_vault',
      'pirate_cove_dock',
      'north_pole_chimney',
      'bank_heist_alley',
      'launchpad_console',
      'rooftop_jumppad_chain',
    ];
    expect(SECRET_PATHWAYS.map((p) => p.id)).toEqual(expectedPathwayIds);

    const game = new GameStateManager();
    for (const pathway of SECRET_PATHWAYS) {
      const moneyBefore = game.getState().money;
      expect(game.discoverPathway(pathway.id)).toBe(true);
      expect(game.getState().money).toBeGreaterThanOrEqual(moneyBefore + pathway.rewardCash);

      // Re-discovering same pathway returns false and awards no extra cash
      const moneyAfterFirst = game.getState().money;
      expect(game.discoverPathway(pathway.id)).toBe(false);
      expect(game.getState().money).toBe(moneyAfterFirst);
    }

    expect(game.getState().discoveredPathways).toHaveLength(12);

    // Persists in localStorage
    const reloaded = new GameStateManager();
    expect(reloaded.getState().discoveredPathways).toHaveLength(12);
  });

  it('collectGoldenTicket() marks hasGoldenTicket, awards cash bonus, and unlocks willy_wonka_rocket', () => {
    const game = new GameStateManager();
    const onEnding = vi.fn();
    game.onEndingUnlocked(onEnding);

    expect(game.getState().hasGoldenTicket).toBe(false);
    expect(game.getState().unlockedEndings).not.toContain('willy_wonka_rocket');

    game.collectGoldenTicket();

    expect(game.getState().hasGoldenTicket).toBe(true);
    expect(game.getState().money).toBeGreaterThanOrEqual(25_000);
    expect(game.getState().unlockedEndings).toContain('willy_wonka_rocket');
    expect(onEnding).toHaveBeenCalledWith(expect.objectContaining({ id: 'willy_wonka_rocket' }));

    // Collecting again is a no-op
    const moneyAfter = game.getState().money;
    game.collectGoldenTicket();
    expect(game.getState().money).toBe(moneyAfter);
  });

  it('escalates Shadow Syndicate threat (0 -> 5), awards EMP defeat bounty, and takeoverSyndicate() unlocks shadow_syndicate', () => {
    const game = new GameStateManager();

    // Threat 0 at $0
    expect(game.getState().syndicate.threatLevel).toBe(0);

    // Threat 1 at >= $2,000
    game.grantCash(2_000);
    expect(game.getState().syndicate.threatLevel).toBe(1);

    // Threat 2 at >= $25,000
    game.grantCash(23_000);
    expect(game.getState().syndicate.threatLevel).toBe(2);

    // Threat 3 at >= $250,000
    game.grantCash(225_000);
    expect(game.getState().syndicate.threatLevel).toBe(3);

    // Threat 4 at >= $5,000,000
    game.grantCash(4_750_000);
    expect(game.getState().syndicate.threatLevel).toBe(4);

    // Threat 5 at >= $100,000,000
    game.grantCash(95_000_000);
    expect(game.getState().syndicate.threatLevel).toBe(5);

    // Defeating a Syndicate agent via EMP awards bounty and increments defeatedCount
    const moneyBeforeZap = game.getState().money;
    const bounty = game.defeatSyndicateAgent();
    expect(bounty).toBeGreaterThanOrEqual(500 + 5 * 1_500);
    expect(game.getState().money).toBe(moneyBeforeZap + bounty);
    expect(game.getState().syndicate.defeatedCount).toBe(1);

    // Takeover Syndicate unlocks shadow_syndicate, resets threat to 0, and doubles passive income
    game.buyOrUpgradeBusiness('supermarket');
    const passiveBeforeTakeover = game.getPassiveIncomePerSec();
    const moneyBeforeTakeover = game.getState().money;

    game.takeoverSyndicate();

    expect(game.getState().syndicate.takenOver).toBe(true);
    expect(game.getState().syndicate.threatLevel).toBe(0);
    expect(game.getState().unlockedEndings).toContain('shadow_syndicate');
    expect(game.getState().money).toBeGreaterThanOrEqual(moneyBeforeTakeover + 1_000_000);
    expect(game.getPassiveIncomePerSec()).toBeCloseTo(passiveBeforeTakeover * 2, 2);

    // After takeover, syndicate penalty steals $0
    expect(game.applySyndicatePenalty()).toBe(0);
  });

  it('automatically unlocks millionaire, billionaire, and trillionaire_ultimate at $1M, $1B, and $1T', () => {
    const game = new GameStateManager();

    game.grantCash(999_999);
    expect(game.getState().unlockedEndings).not.toContain('millionaire');

    game.grantCash(1);
    expect(game.getState().unlockedEndings).toContain('millionaire');
    expect(game.getState().unlockedEndings).not.toContain('billionaire');

    game.grantCash(999_000_000);
    expect(game.getState().unlockedEndings).toContain('billionaire');
    expect(game.getState().unlockedEndings).not.toContain('trillionaire_ultimate');

    game.grantCash(999_000_000_000);
    expect(game.getState().unlockedEndings).toContain('trillionaire_ultimate');
  });
});
