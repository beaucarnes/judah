import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameStateManager } from '../src/core/GameStateManager';
import { INGREDIENT_MAP, STAND_TEMPLATE_MAP } from '../src/data/standData';
import type { IngredientId, StandStyle } from '../src/types/game';

describe('Shed to Trillionaire — Placed Stands & Interactive Cooking', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-01T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('placeStand()', () => {
    it('places a stand at world coordinates, deducts cost, sets defaults, and persists to localStorage', () => {
      const game = new GameStateManager();
      game.grantCash(500);

      const stand = game.placeStand(
        "  Judah's Burger Stand  ",
        'burger',
        '🍔',
        -62,
        19,
        Math.PI / 4,
        75
      );

      expect(stand).not.toBeNull();
      expect(stand!.name).toBe("Judah's Burger Stand");
      expect(stand!.style).toBe('burger');
      expect(stand!.emoji).toBe('🍔');
      expect(stand!.x).toBe(-62);
      expect(stand!.z).toBe(19);
      expect(stand!.rotationY).toBeCloseTo(Math.PI / 4);
      expect(stand!.level).toBe(1);
      expect(stand!.rating).toBe(4.0);
      expect(stand!.ordersServed).toBe(0);
      expect(stand!.registerCash).toBe(0);
      expect(game.getState().money).toBe(425);
      expect(game.getState().placedStands).toHaveLength(1);

      // Persists across reload
      const reloaded = new GameStateManager();
      expect(reloaded.getState().placedStands).toHaveLength(1);
      expect(reloaded.getState().placedStands[0].name).toBe("Judah's Burger Stand");
    });

    it('allows a free first stand (cost 0) and rejects when player lacks cash or style is invalid', () => {
      const game = new GameStateManager();
      expect(game.getState().money).toBe(0);

      const freeStand = game.placeStand('', 'lemonade', '', 10, 20, 0, 0);
      expect(freeStand).not.toBeNull();
      expect(freeStand!.name).toBe(STAND_TEMPLATE_MAP.lemonade.defaultName);
      expect(freeStand!.emoji).toBe(STAND_TEMPLATE_MAP.lemonade.emoji);

      // Paid stand with $0 fails
      const tooExpensive = game.placeStand('Pricey Pizza', 'pizza', '🍕', 15, 25, 0, 400);
      expect(tooExpensive).toBeNull();
      expect(game.getState().placedStands).toHaveLength(1);

      // Invalid style fails even with plenty of cash
      game.grantCash(10_000);
      const badStyle = game.placeStand('Ghost', 'invalid_style' as StandStyle, '👻', 0, 0, 0, 10);
      expect(badStyle).toBeNull();
    });
  });

  describe('buyIngredientPack() & buyMissingIngredientsForStand()', () => {
    it('buys an ingredient pack, deducts costPerPack, and adds packSize to pantry', () => {
      const game = new GameStateManager();
      const bunDef = INGREDIENT_MAP.bun;
      const startStock = game.getState().ingredients.bun ?? 0;

      // Fails when broke
      expect(game.buyIngredientPack('bun')).toBe(false);
      expect(game.getState().ingredients.bun ?? 0).toBe(startStock);

      // Succeeds with enough cash
      game.grantCash(bunDef.costPerPack);
      expect(game.buyIngredientPack('bun')).toBe(true);
      expect(game.getState().money).toBe(0);
      expect(game.getState().ingredients.bun).toBe(startStock + bunDef.packSize);

      // Invalid ingredient id returns false
      expect(game.buyIngredientPack('unicorn_dust' as IngredientId)).toBe(false);
    });

    it('buyMissingIngredientsForStand() restocks low recommended ingredients within budget', () => {
      const game = new GameStateManager();
      const rec = STAND_TEMPLATE_MAP.pizza.recommendedIngredients;
      // Simulate depleted pantry (< 5 units) for pizza ingredients
      for (const id of rec) {
        game.getState().ingredients[id] = 2;
      }

      game.grantCash(1_000);
      const expectedCost = rec.reduce((sum, id) => sum + INGREDIENT_MAP[id].costPerPack, 0);
      const expectedUnits = rec.reduce((sum, id) => sum + INGREDIENT_MAP[id].packSize, 0);

      const res = game.buyMissingIngredientsForStand('pizza');
      expect(res.boughtCount).toBe(expectedUnits);
      expect(res.totalCost).toBe(expectedCost);
      expect(game.getState().money).toBe(1_000 - expectedCost);

      for (const id of rec) {
        expect(game.getState().ingredients[id]).toBe(7);
      }

      // Calling again when all are between 5 and 9 tops up items < 10
      const res2 = game.buyMissingIngredientsForStand('pizza');
      expect(res2.boughtCount).toBe(expectedUnits);

      // Calling with $0 buys nothing
      localStorage.clear();
      const brokeGame = new GameStateManager();
      brokeGame.getState().ingredients.bun = 0;
      const emptyRes = brokeGame.buyMissingIngredientsForStand('burger');
      expect(emptyRes).toEqual({ boughtCount: 0, totalCost: 0 });
    });
  });

  describe('completeCustomerOrder()', () => {
    it('awards full reward + speed tip, consumes ingredients, and raises rating on a perfect order', () => {
      const game = new GameStateManager();
      game.grantCash(500);
      const stand = game.placeStand('Burger Boss', 'burger', '🍔', 0, 0, 0, 75)!;
      game.buyMissingIngredientsForStand('burger');

      const beforeMoney = game.getState().money;
      const beforeBun = game.getState().ingredients.bun;
      const beforePatty = game.getState().ingredients.patty;
      const beforeCheese = game.getState().ingredients.cheese;

      const result = game.completeCustomerOrder(
        stand.id,
        ['bun', 'patty', 'cheese'],
        ['bun', 'patty', 'cheese'],
        65,
        0.9
      );

      expect(result.accuracy).toBe(1);
      expect(result.earned).toBeGreaterThan(0);
      expect(result.tip).toBeGreaterThan(0);
      expect(result.newRating).toBeGreaterThan(4.0);

      expect(game.getState().money).toBe(beforeMoney + result.earned + result.tip);
      expect(game.getState().ingredients.bun).toBe(beforeBun - 1);
      expect(game.getState().ingredients.patty).toBe(beforePatty - 1);
      expect(game.getState().ingredients.cheese).toBe(beforeCheese - 1);

      const updatedStand = game.getState().placedStands.find((s) => s.id === stand.id)!;
      expect(updatedStand.ordersServed).toBe(1);
      expect(updatedStand.rating).toBe(result.newRating);
      expect(game.getState().totalOrdersServed).toBe(1);
    });

    it('penalizes accuracy, tip, and rating when serving wrong or missing ingredients', () => {
      const game = new GameStateManager();
      game.grantCash(500);
      const stand = game.placeStand('Burger Boss', 'burger', '🍔', 0, 0, 0, 75)!;
      game.buyMissingIngredientsForStand('burger');

      const messy = game.completeCustomerOrder(
        stand.id,
        ['lemon', 'ice'],
        ['bun', 'patty', 'cheese'],
        65,
        0.8
      );

      expect(messy.accuracy).toBe(0);
      expect(messy.tip).toBe(0);
      expect(messy.newRating).toBeLessThan(4.0);
      expect(messy.newRating).toBeGreaterThanOrEqual(1.0);
      expect(messy.earned).toBeGreaterThanOrEqual(5);
    });
  });

  describe('upgradeStand()', () => {
    it('upgrades stand level, deducts escalating cost, and boosts rating up to 5.0', () => {
      const game = new GameStateManager();
      game.grantCash(1_000);
      const stand = game.placeStand('Taco Fiesta', 'taco', '🌮', 5, 5, 0, 150)!;

      const lv1Cost = game.getStandUpgradeCost(stand);
      expect(lv1Cost).toBeGreaterThan(0);

      expect(game.upgradeStand(stand.id)).toBe(true);
      const afterLv2 = game.getState().placedStands.find((s) => s.id === stand.id)!;
      expect(afterLv2.level).toBe(2);
      expect(afterLv2.rating).toBeCloseTo(4.1);
      expect(game.getState().money).toBe(1_000 - 150 - lv1Cost);

      const lv2Cost = game.getStandUpgradeCost(afterLv2);
      expect(lv2Cost).toBeGreaterThan(lv1Cost);

      // Unknown stand returns false
      expect(game.upgradeStand('nonexistent_stand')).toBe(false);

      // Fails when broke
      localStorage.clear();
      const brokeGame = new GameStateManager();
      const freeStand = brokeGame.placeStand('Free Lemonade', 'lemonade', '🍋', 0, 0, 0, 0)!;
      expect(brokeGame.upgradeStand(freeStand.id)).toBe(false);
    });
  });

  describe('collectStandRegister()', () => {
    it('collects accumulated passive registerCash into wallet & lifetimeEarnings and zeroes register', () => {
      const game = new GameStateManager();
      const stand = game.placeStand('Sunny Lemonade', 'lemonade', '🍋', 0, 0, 0, 0)!;

      // Empty register returns 0
      expect(game.collectStandRegister(stand.id)).toBe(0);
      expect(game.collectStandRegister('unknown_id')).toBe(0);

      // Simulate register tip accumulation via game.tick() or direct state
      game.tick(10);
      const liveStand = game.getState().placedStands.find((s) => s.id === stand.id)!;
      liveStand.registerCash = 245.75;

      const moneyBefore = game.getState().money;
      const lifetimeBefore = game.getState().lifetimeEarnings;

      const collected = game.collectStandRegister(stand.id);
      expect(collected).toBe(245);
      expect(game.getState().money).toBe(moneyBefore + 245);
      expect(game.getState().lifetimeEarnings).toBe(lifetimeBefore + 245);
      expect(liveStand.registerCash).toBeCloseTo(0.75);

      // Subsequent collect returns 0 since < $1 remains
      expect(game.collectStandRegister(stand.id)).toBe(0);
    });
  });
});
