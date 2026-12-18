import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameStateManager } from '../src/core/GameStateManager';
import {
  BUSINESS_MAP,
  BUSINESSES,
  CEOS,
  MAX_TOOL_LEVEL,
  SHOP_ITEMS,
  TOOL_MAP,
  TOOLS,
} from '../src/data/gameData';
import type { BusinessId, ToolId } from '../src/types/game';

describe('Shed to Trillionaire — Economy & Core Mechanics', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('Starting state, auto-save, and resetGame()', () => {
    it('starts with $0, all 4 tools at level 1, no owned businesses, and auto-saves to localStorage', () => {
      const game = new GameStateManager();
      const state = game.getState();

      expect(state.money).toBe(0);
      expect(state.lifetimeEarnings).toBe(0);
      expect(state.totalClicks).toBe(0);

      const expectedTools: ToolId[] = ['shovel', 'axe', 'fork', 'spoon'];
      expect(TOOLS.map((t) => t.id)).toEqual(expectedTools);
      for (const toolId of expectedTools) {
        expect(state.toolLevels[toolId]).toBe(1);
      }

      for (const biz of BUSINESSES) {
        expect(state.businessLevels[biz.id]).toBe(0);
      }

      // Earn cash and tick past the 5-second auto-save interval
      game.performWorkClick();
      expect(game.getState().money).toBeGreaterThan(0);
      game.tick(5);

      const savedRaw = localStorage.getItem('shed_to_trillionaire_save_v1');
      expect(savedRaw).not.toBeNull();

      // Reloading a new GameStateManager restores the auto-saved state
      const reloaded = new GameStateManager();
      expect(reloaded.getState().money).toBe(game.getState().money);
      expect(reloaded.getState().totalClicks).toBe(1);
    });

    it('resetGame() wipes progress back to $0 and level 1 tools and persists the reset', () => {
      const game = new GameStateManager();
      game.grantCash(50_000);
      game.upgradeTool('shovel');
      game.buyOrUpgradeBusiness('supermarket');
      game.createCustomBusiness('Rocket Lemonade', 'Orbital citrus stand', '🍋');

      expect(game.getState().money).toBeGreaterThan(0);
      expect(game.getState().toolLevels.shovel).toBe(2);
      expect(game.getState().businessLevels.supermarket).toBe(1);
      expect(game.getState().customBusinesses.length).toBe(1);

      game.resetGame();

      const fresh = game.getState();
      expect(fresh.money).toBe(0);
      expect(fresh.lifetimeEarnings).toBe(0);
      expect(fresh.totalClicks).toBe(0);
      expect(fresh.toolLevels).toEqual({ shovel: 1, axe: 1, fork: 1, spoon: 1 });
      expect(fresh.businessLevels.supermarket).toBe(0);
      expect(fresh.customBusinesses).toEqual([]);

      const reloaded = new GameStateManager();
      expect(reloaded.getState().money).toBe(0);
      expect(reloaded.getState().toolLevels.shovel).toBe(1);
    });
  });

  describe('Clicking/working, combo multiplier scaling, tool selection & upgrades', () => {
    it('scales combo multiplier with rapid clicks up to 3x and decays after inactivity', () => {
      const game = new GameStateManager();
      game.selectTool('spoon'); // baseClickValue = 10

      const baseSpoon = TOOL_MAP.spoon.baseClickValue;

      // First click: comboCount 1 -> comboMultiplier 1.0
      const first = game.performWorkClick();
      expect(first.combo).toBe(1);
      expect(first.earned).toBe(baseSpoon);
      expect(game.getState().comboMultiplier).toBe(1);

      // Click up to 5 -> comboMultiplier 1.25
      for (let i = 0; i < 4; i++) {
        game.performWorkClick();
      }
      expect(game.getState().comboCount).toBe(5);
      expect(game.getState().comboMultiplier).toBe(1.25);

      // Click up to 40 -> capped at 3.0x
      for (let i = 0; i < 35; i++) {
        game.performWorkClick();
      }
      expect(game.getState().comboCount).toBe(40);
      expect(game.getState().comboMultiplier).toBe(3);

      const maxComboClick = game.performWorkClick();
      expect(maxComboClick.earned).toBe(baseSpoon * 3); // baseClickValue * 3

      // Inactivity for >= 3.5 seconds resets combo
      game.tick(4);
      expect(game.getState().comboCount).toBe(0);
      expect(game.getState().comboMultiplier).toBe(1);
    });

    it('supports selecting all 4 tools and upgrading them up to MAX_TOOL_LEVEL', () => {
      const game = new GameStateManager();
      const toolIds: ToolId[] = ['shovel', 'axe', 'fork', 'spoon'];

      // Give plenty of cash to test full upgrades
      game.grantCash(1_000_000_000);

      for (const toolId of toolIds) {
        game.selectTool(toolId);
        expect(game.getState().activeTool).toBe(toolId);

        let prevPower = game.getClickPower();
        for (let lvl = 1; lvl < MAX_TOOL_LEVEL; lvl++) {
          const cost = game.getToolUpgradeCost(toolId);
          expect(Number.isFinite(cost)).toBe(true);
          expect(game.upgradeTool(toolId)).toBe(true);
          expect(game.getState().toolLevels[toolId]).toBe(lvl + 1);

          const newPower = game.getClickPower();
          expect(newPower).toBeGreaterThan(prevPower);
          prevPower = newPower;
        }

        // At max level, cost is Infinity and upgrade returns false
        expect(game.getState().toolLevels[toolId]).toBe(MAX_TOOL_LEVEL);
        expect(game.getToolUpgradeCost(toolId)).toBe(Infinity);
        expect(game.upgradeTool(toolId)).toBe(false);
      }
    });
  });

  describe('All 8 businesses, passive income, and career endings', () => {
    const allBusinessIds: BusinessId[] = [
      'supermarket',
      'lumber',
      'restaurant',
      'mining',
      'art',
      'construction',
      'rocket',
      'megacorp',
    ];

    it('purchases and upgrades all 8 businesses and calculates passive income/sec accurately', () => {
      const game = new GameStateManager();
      expect(BUSINESSES.map((b) => b.id)).toEqual(allBusinessIds);

      // Cannot buy without money
      expect(game.buyOrUpgradeBusiness('supermarket')).toBe(false);

      // Fund player and buy 1 level of each business
      game.grantCash(50_000_000_000);

      let expectedTotalIncome = 0;
      for (const id of allBusinessIds) {
        const def = BUSINESS_MAP[id];
        const costBefore = game.getBusinessCost(id);
        expect(costBefore).toBe(def.baseCost);

        expect(game.buyOrUpgradeBusiness(id)).toBe(true);
        expect(game.getState().businessLevels[id]).toBe(1);

        // Cost increases after upgrade
        expect(game.getBusinessCost(id)).toBeGreaterThan(costBefore);

        // Income at level 1 (all tools lvl 1, no multipliers) equals baseIncomePerSec
        expect(game.getBusinessIncome(id)).toBe(def.baseIncomePerSec);
        expectedTotalIncome += def.baseIncomePerSec;
      }

      expect(game.getPassiveIncomePerSec()).toBe(expectedTotalIncome);

      // Tick 2 seconds and confirm passive income is added
      const moneyBefore = game.getState().money;
      game.tick(2);
      expect(game.getState().money).toBeCloseTo(moneyBefore + expectedTotalIncome * 2, 2);
    });

    it('unlocks master_painter at Art level 10 and master_builder at Construction level 10', () => {
      const game = new GameStateManager();
      game.grantCash(100_000_000_000);

      for (let i = 1; i <= 9; i++) {
        expect(game.buyOrUpgradeBusiness('art')).toBe(true);
      }
      expect(game.getState().unlockedEndings).not.toContain('master_painter');
      expect(game.buyOrUpgradeBusiness('art')).toBe(true);
      expect(game.getState().businessLevels.art).toBe(10);
      expect(game.getState().unlockedEndings).toContain('master_painter');

      for (let i = 1; i <= 9; i++) {
        expect(game.buyOrUpgradeBusiness('construction')).toBe(true);
      }
      expect(game.getState().unlockedEndings).not.toContain('master_builder');
      expect(game.buyOrUpgradeBusiness('construction')).toBe(true);
      expect(game.getState().businessLevels.construction).toBe(10);
      expect(game.getState().unlockedEndings).toContain('master_builder');
    });
  });

  describe('Custom Business Creator & CEO Pitching', () => {
    it('creates a custom business, upgrades it, generates passive income, and credits CEO pitch funding', () => {
      const game = new GameStateManager();
      game.grantCash(50_000);

      // Empty name rejected
      expect(game.createCustomBusiness('   ', 'Empty', '❌')).toBeNull();

      const custom = game.createCustomBusiness(
        'Quantum Pizza Drones',
        'Hot pepperoni delivered in 3 seconds by hovering quadcopters!',
        '🍕'
      );
      expect(custom).not.toBeNull();
      expect(custom!.name).toBe('Quantum Pizza Drones');
      expect(custom!.level).toBe(1);
      expect(custom!.baseIncomePerSec).toBeGreaterThanOrEqual(50);

      const incomeLvl1 = game.getPassiveIncomePerSec();
      expect(incomeLvl1).toBe(custom!.baseIncomePerSec);

      // Upgrade custom business
      const upgradeCost = game.getCustomBusinessUpgradeCost(custom!);
      expect(upgradeCost).toBeGreaterThan(0);
      expect(game.upgradeCustomBusiness(custom!.id)).toBe(true);
      expect(custom!.level).toBe(2);
      expect(game.getPassiveIncomePerSec()).toBeGreaterThan(incomeLvl1);

      // Pitch custom business to Victoria Vance
      const pitchRes = game.pitchToCEO('victoria_vance', 'Quantum Pizza Drones', 0);
      expect(pitchRes.success).toBe(true);
      expect(pitchRes.payout).toBeGreaterThan(0);
      expect(custom!.totalFundingReceived).toBe(pitchRes.payout);
    });

    it('supports pitching to all 4 CEOs with wealth requirements, cooldowns, and huge VC payouts', () => {
      const game = new GameStateManager();
      const expectedCeos = ['victoria_vance', 'marcus_sterling', 'luna_chen', 'rex_diamond'];
      expect(CEOS.map((c) => c.id)).toEqual(expectedCeos);

      // Initially cannot pitch to Victoria Vance ($0 < $500 minWealth)
      const tooPoor = game.pitchToCEO('victoria_vance', 'My Shed', 0);
      expect(tooPoor.success).toBe(false);
      expect(tooPoor.payout).toBe(0);

      // Fund to $1B so all 4 CEOs are unlocked
      game.grantCash(1_000_000_000);

      for (const ceo of CEOS) {
        const beforeMoney = game.getState().money;
        const result = game.pitchToCEO(ceo.id, 'Mega Empire', 0);

        expect(result.success).toBe(true);
        expect(result.payout).toBeGreaterThan(ceo.baseFunding);
        expect(game.getState().money).toBe(beforeMoney + result.payout);

        // Immediately pitching again fails due to cooldown
        const onCooldown = game.pitchToCEO(ceo.id, 'Mega Empire', 0);
        expect(onCooldown.success).toBe(false);
        expect(onCooldown.payout).toBe(0);

        // Advancing time past cooldown allows pitching again
        vi.advanceTimersByTime(ceo.cooldownSec * 1000 + 100);
        const afterCooldown = game.pitchToCEO(ceo.id, 'Mega Empire', 1);
        expect(afterCooldown.success).toBe(true);
        expect(afterCooldown.payout).toBeGreaterThan(0);
      }
    });
  });

  describe('CRITICAL ECONOMY PACING SIMULATION (15-Minute Active Player)', () => {
    it('reaches $1M (< 6 min), $1B (< 11 min), and $1T (< 16 min) smoothly', () => {
      const game = new GameStateManager();
      game.selectTool('spoon');

      const MAX_SIM_SECONDS = 960; // 16 minutes
      let timeTo1M: number | null = null;
      let timeTo1B: number | null = null;
      let timeTo1T: number | null = null;

      // Helper: pick the best affordable purchase using ROI / high-impact multipliers
      const smartBuyLoop = () => {
        for (let guard = 0; guard < 25; guard++) {
          const state = game.getState();
          const money = state.money;
          const currentPassive = game.getPassiveIncomePerSec();

          type Candidate = {
            score: number;
            cost: number;
            action: () => boolean;
          };
          const candidates: Candidate[] = [];

          // 1. Shop items (especially multipliers & helpers)
          for (const item of SHOP_ITEMS) {
            if (game.hasItem(item.id)) continue;
            if (money < item.cost) continue;

            // Estimate added income/sec from purchasing this item
            let estGain = item.flatPassiveBonus ?? 0;
            if (item.passiveMultiplier && item.passiveMultiplier > 1) {
              estGain += Math.max(10, currentPassive) * (item.passiveMultiplier - 1);
            }
            if (item.clickMultiplier && item.clickMultiplier > 1) {
              estGain += game.getClickPower() * 2 * (item.clickMultiplier - 1);
            }
            if (estGain > 0) {
              // Give huge multipliers a slight priority boost
              const priorityBoost = item.passiveMultiplier && item.passiveMultiplier >= 2 ? 2.5 : 1.0;
              candidates.push({
                score: (estGain * priorityBoost) / item.cost,
                cost: item.cost,
                action: () => game.buyShopItem(item.id),
              });
            }
          }

          // 2. Businesses (choose best ROI: deltaIncome / cost)
          for (const biz of BUSINESSES) {
            const cost = game.getBusinessCost(biz.id);
            if (money < cost) continue;

            const currentLvl = state.businessLevels[biz.id] ?? 0;
            const currentIncome = game.getBusinessIncome(biz.id);
            const estDelta =
              currentLvl === 0
                ? biz.baseIncomePerSec
                : Math.max(biz.baseIncomePerSec, currentIncome / currentLvl);

            candidates.push({
              score: estDelta / cost,
              cost,
              action: () => game.buyOrUpgradeBusiness(biz.id),
            });
          }

          // 3. Tool upgrades (active tool up to max level)
          const activeTool = state.activeTool;
          const toolCost = game.getToolUpgradeCost(activeTool);
          if (Number.isFinite(toolCost) && money >= toolCost) {
            const estClickGain = game.getClickPower() * 1.15 * 2; // 2 clicks/sec
            candidates.push({
              score: estClickGain / toolCost,
              cost: toolCost,
              action: () => game.upgradeTool(activeTool),
            });
          }

          if (candidates.length === 0) break;

          // Sort by highest ROI score
          candidates.sort((a, b) => b.score - a.score);
          const best = candidates[0];
          if (!best.action()) break;
        }
      };

      // Simulate second-by-second
      for (let sec = 1; sec <= MAX_SIM_SECONDS; sec++) {
        // Advance wall clock by 1 second so CEO cooldowns tick naturally
        vi.advanceTimersByTime(1000);

        // Active player clicks 2x/sec
        game.performWorkClick();
        game.performWorkClick();

        // Advance game economy 1 second
        game.tick(1);

        // Pitch to any unlocked CEO who is off cooldown (pick best pitch style)
        for (const ceo of CEOS) {
          const state = game.getState();
          if (state.lifetimeEarnings >= ceo.minWealth) {
            const availableAt = state.ceoCooldowns[ceo.id] ?? 0;
            if (availableAt <= Date.now()) {
              let bestPitchIdx = 0;
              let bestMult = 0;
              ceo.pitches.forEach((p, idx) => {
                if (p.successMultiplier > bestMult) {
                  bestMult = p.successMultiplier;
                  bestPitchIdx = idx;
                }
              });
              game.pitchToCEO(ceo.id, 'Empire', bestPitchIdx);
            }
          }
        }

        // Smartly reinvest cash into tools, businesses, and multipliers
        smartBuyLoop();

        const lifetime = game.getState().lifetimeEarnings;
        if (timeTo1M === null && lifetime >= 1_000_000) {
          timeTo1M = sec;
        }
        if (timeTo1B === null && lifetime >= 1_000_000_000) {
          timeTo1B = sec;
        }
        if (timeTo1T === null && lifetime >= 1_000_000_000_000) {
          timeTo1T = sec;
          break;
        }
      }

      console.info(
        `[Economy Pacing Sim] $1M: ${timeTo1M ?? 'N/A'}s (${((timeTo1M ?? 0) / 60).toFixed(2)}m) | ` +
          `$1B: ${timeTo1B ?? 'N/A'}s (${((timeTo1B ?? 0) / 60).toFixed(2)}m) | ` +
          `$1T: ${timeTo1T ?? 'N/A'}s (${((timeTo1T ?? 0) / 60).toFixed(2)}m)`
      );

      expect(timeTo1M).not.toBeNull();
      expect(timeTo1B).not.toBeNull();
      expect(timeTo1T).not.toBeNull();

      expect(timeTo1M!).toBeLessThan(6 * 60); // Under 6 minutes
      expect(timeTo1B!).toBeLessThan(11 * 60); // Under 11 minutes
      expect(timeTo1T!).toBeLessThan(16 * 60); // Under 16 minutes
    });
  });
});
