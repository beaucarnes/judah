import {
  BUSINESS_MAP,
  BUSINESS_MILESTONES,
  BUSINESSES,
  CEO_MAP,
  ENDING_MAP,
  MAX_TOOL_LEVEL,
  SECRET_PATHWAY_MAP,
  SHOP_ITEM_MAP,
  TOOL_MAP,
} from '../data/gameData';
import {
  INGREDIENT_MAP,
  INGREDIENTS,
  STAND_TEMPLATE_MAP,
} from '../data/standData';
import type {
  BuildingId,
  BusinessId,
  CustomBusiness,
  EndingDef,
  EndingId,
  GameState,
  IngredientId,
  PlacedStand,
  SecretPathwayId,
  StandStyle,
  ToolId,
} from '../types/game';
import { clamp, formatMoney } from '../utils/format';

const SAVE_KEY = 'shed_to_trillionaire_save_v1';
const SAVE_VERSION = 1;
const COMBO_DECAY_SEC = 3.5;
const AUTO_SAVE_INTERVAL_SEC = 5;

type StateListener = (state: GameState) => void;
type EndingListener = (ending: EndingDef) => void;
type ToastListener = (message: string, emoji?: string) => void;

function createDefaultIngredients(): Record<IngredientId, number> {
  const stock = {} as Record<IngredientId, number>;
  for (const ing of INGREDIENTS) {
    stock[ing.id] = 10;
  }
  return stock;
}

function createDefaultState(): GameState {
  return {
    version: SAVE_VERSION,
    money: 0,
    lifetimeEarnings: 0,
    totalClicks: 0,
    comboCount: 0,
    comboMultiplier: 1,
    activeTool: 'spoon',
    toolLevels: {
      shovel: 1,
      axe: 1,
      fork: 1,
      spoon: 1,
    },
    businessLevels: {
      supermarket: 0,
      lumber: 0,
      restaurant: 0,
      mining: 0,
      art: 0,
      construction: 0,
      rocket: 0,
      megacorp: 0,
    },
    customBusinesses: [],
    purchasedItems: [],
    unlockedEndings: [],
    discoveredPathways: [],
    ceoCooldowns: {},
    syndicate: {
      threatLevel: 0,
      defeatedCount: 0,
      takenOver: false,
      activeAlert: false,
      lastAmbushTime: 0,
    },
    hasGoldenTicket: false,
    backroomsEscapes: 0,
    buildingsVisited: ['shed'],
    placedStands: [],
    ingredients: createDefaultIngredients(),
    totalOrdersServed: 0,
    soundEnabled: true,
    playTimeSec: 0,
    lastSavedAt: Date.now(),
  };
}

export class GameStateManager {
  private state: GameState;
  private listeners = new Set<StateListener>();
  private endingListeners = new Set<EndingListener>();
  private toastListeners = new Set<ToastListener>();
  private timeSinceLastClick = 0;
  private timeSinceLastSave = 0;

  constructor() {
    this.state = this.load();
  }

  private load(): GameState {
    const defaults = createDefaultState();
    try {
      if (typeof localStorage === 'undefined') return defaults;
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<GameState>;
      if (!parsed || typeof parsed !== 'object') return defaults;

      return {
        ...defaults,
        ...parsed,
        version: SAVE_VERSION,
        toolLevels: { ...defaults.toolLevels, ...(parsed.toolLevels ?? {}) },
        businessLevels: { ...defaults.businessLevels, ...(parsed.businessLevels ?? {}) },
        customBusinesses: Array.isArray(parsed.customBusinesses) ? parsed.customBusinesses : [],
        purchasedItems: Array.isArray(parsed.purchasedItems) ? parsed.purchasedItems : [],
        unlockedEndings: Array.isArray(parsed.unlockedEndings) ? parsed.unlockedEndings : [],
        discoveredPathways: Array.isArray(parsed.discoveredPathways)
          ? parsed.discoveredPathways
          : [],
        ceoCooldowns: parsed.ceoCooldowns ? { ...parsed.ceoCooldowns } : {},
        syndicate: { ...defaults.syndicate, ...(parsed.syndicate ?? {}) },
        buildingsVisited: Array.isArray(parsed.buildingsVisited)
          ? parsed.buildingsVisited
          : defaults.buildingsVisited,
        placedStands: Array.isArray(parsed.placedStands) ? parsed.placedStands : [],
        ingredients: {
          ...defaults.ingredients,
          ...(parsed.ingredients ?? {}),
        },
        totalOrdersServed:
          typeof parsed.totalOrdersServed === 'number' && Number.isFinite(parsed.totalOrdersServed)
            ? parsed.totalOrdersServed
            : 0,
      };
    } catch {
      return defaults;
    }
  }

  public getState(): GameState {
    return this.state;
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public onEndingUnlocked(listener: EndingListener): () => void {
    this.endingListeners.add(listener);
    return () => {
      this.endingListeners.delete(listener);
    };
  }

  public onToast(listener: ToastListener): () => void {
    this.toastListeners.add(listener);
    return () => {
      this.toastListeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  private emitToast(message: string, emoji?: string): void {
    for (const listener of this.toastListeners) {
      listener(message, emoji);
    }
  }

  private emitEnding(ending: EndingDef): void {
    for (const listener of this.endingListeners) {
      listener(ending);
    }
  }

  public save(): void {
    this.state.lastSavedAt = Date.now();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
      }
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  public resetGame(): void {
    this.state = createDefaultState();
    this.timeSinceLastClick = 0;
    this.timeSinceLastSave = 0;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(SAVE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
    this.save();
    this.notify();
    this.emitToast('Fresh start! Back to the wooden shed!', '🏠');
  }

  public setSoundEnabled(enabled: boolean): void {
    this.state.soundEnabled = enabled;
    this.save();
    this.notify();
  }

  public tick(dtSec: number): void {
    if (!Number.isFinite(dtSec) || dtSec <= 0) return;
    const clampedDt = clamp(dtSec, 0, 5);

    this.state.playTimeSec += clampedDt;

    // Add passive income
    const passivePerSec = this.getPassiveIncomePerSec();
    if (passivePerSec > 0) {
      const gained = passivePerSec * clampedDt;
      this.state.money += gained;
      this.state.lifetimeEarnings += gained;
    }

    // Trickle small tip cash into each placed stand's register
    for (const stand of this.state.placedStands) {
      const standRate = this.getStandPassiveIncome(stand);
      stand.registerCash += Math.max(0.5, standRate * 0.35) * clampedDt;
    }

    // Decay combo after inactivity
    if (this.state.comboCount > 0) {
      this.timeSinceLastClick += clampedDt;
      if (this.timeSinceLastClick >= COMBO_DECAY_SEC) {
        this.state.comboCount = 0;
        this.state.comboMultiplier = 1;
      }
    }

    // Update Shadow Syndicate threat level (0-5)
    this.updateSyndicateThreatLevel();

    // Check wealth milestone endings
    this.checkWealthMilestoneEndings();

    // Periodic auto-save
    this.timeSinceLastSave += clampedDt;
    if (this.timeSinceLastSave >= AUTO_SAVE_INTERVAL_SEC) {
      this.timeSinceLastSave = 0;
      this.save();
    }

    this.notify();
  }

  private updateSyndicateThreatLevel(): void {
    if (this.state.syndicate.takenOver) {
      this.state.syndicate.threatLevel = 0;
      this.state.syndicate.activeAlert = false;
      return;
    }

    const wealth = this.state.lifetimeEarnings;
    let level = 0;
    if (wealth >= 100_000_000) level = 5;
    else if (wealth >= 5_000_000) level = 4;
    else if (wealth >= 250_000) level = 3;
    else if (wealth >= 25_000) level = 2;
    else if (wealth >= 2_000) level = 1;

    this.state.syndicate.threatLevel = level;
  }

  private checkWealthMilestoneEndings(): void {
    const earnings = this.state.lifetimeEarnings;
    if (earnings >= 1_000_000) {
      this.unlockEnding('millionaire');
    }
    if (earnings >= 1_000_000_000) {
      this.unlockEnding('billionaire');
    }
    if (earnings >= 1_000_000_000_000) {
      this.unlockEnding('trillionaire_ultimate');
    }
  }

  private getGlobalPassiveMultiplier(): number {
    let mult = 1;
    for (const itemId of this.state.purchasedItems) {
      const item = SHOP_ITEM_MAP[itemId];
      if (item?.passiveMultiplier) {
        mult *= item.passiveMultiplier;
      }
    }
    if (this.state.syndicate.takenOver) {
      mult *= 2;
    }
    return mult;
  }

  private getGlobalClickMultiplier(): number {
    let mult = 1;
    for (const itemId of this.state.purchasedItems) {
      const item = SHOP_ITEM_MAP[itemId];
      if (item?.clickMultiplier) {
        mult *= item.clickMultiplier;
      }
    }
    return mult;
  }

  public getClickPower(): number {
    const tool = TOOL_MAP[this.state.activeTool];
    const toolLevel = this.state.toolLevels[this.state.activeTool] ?? 1;
    const levelMult = Math.pow(2.15, toolLevel - 1);

    const synergyBizLevel = this.state.businessLevels[tool.synergyBusiness] ?? 0;
    const synergyMult = 1 + synergyBizLevel * 0.25;

    const baseToolClick =
      tool.baseClickValue * levelMult * synergyMult * this.getGlobalClickMultiplier();

    // Keep clicking rewarding into the billions and trillions by adding 2% of passive income
    const passiveBonus = this.getPassiveIncomePerSec() * 0.02;

    return Math.max(1, Math.floor(baseToolClick + passiveBonus));
  }

  public performWorkClick(bonusMultiplier = 1): { earned: number; combo: number } {
    this.timeSinceLastClick = 0;
    this.state.totalClicks += 1;
    this.state.comboCount += 1;
    this.state.comboMultiplier = Math.min(3, 1 + Math.floor(this.state.comboCount / 5) * 0.25);

    const safeBonus = Number.isFinite(bonusMultiplier) && bonusMultiplier > 0 ? bonusMultiplier : 1;
    const earned = Math.max(
      1,
      Math.floor(this.getClickPower() * this.state.comboMultiplier * safeBonus)
    );

    this.state.money += earned;
    this.state.lifetimeEarnings += earned;
    this.updateSyndicateThreatLevel();
    this.checkWealthMilestoneEndings();
    this.notify();

    return { earned, combo: this.state.comboCount };
  }

  public selectTool(toolId: ToolId): void {
    if (!TOOL_MAP[toolId]) return;
    this.state.activeTool = toolId;
    this.notify();
  }

  public getToolUpgradeCost(toolId: ToolId): number {
    const tool = TOOL_MAP[toolId];
    const currentLevel = this.state.toolLevels[toolId] ?? 1;
    if (currentLevel >= MAX_TOOL_LEVEL) return Infinity;
    return Math.floor(tool.baseUpgradeCost * Math.pow(2.8, currentLevel - 1));
  }

  public upgradeTool(toolId: ToolId): boolean {
    const currentLevel = this.state.toolLevels[toolId] ?? 1;
    if (currentLevel >= MAX_TOOL_LEVEL) return false;

    const cost = this.getToolUpgradeCost(toolId);
    if (this.state.money < cost) return false;

    this.state.money -= cost;
    this.state.toolLevels[toolId] = currentLevel + 1;
    this.save();
    this.notify();

    const tool = TOOL_MAP[toolId];
    this.emitToast(`${tool.name} upgraded to Level ${currentLevel + 1}!`, tool.emoji);
    return true;
  }

  public getBusinessCost(id: BusinessId): number {
    const def = BUSINESS_MAP[id];
    const level = this.state.businessLevels[id] ?? 0;
    return Math.floor(def.baseCost * Math.pow(def.costMultiplier, level));
  }

  public getBusinessIncome(id: BusinessId): number {
    const def = BUSINESS_MAP[id];
    const level = this.state.businessLevels[id] ?? 0;
    if (level <= 0) return 0;

    let milestoneMult = 1;
    for (const milestone of BUSINESS_MILESTONES) {
      if (level >= milestone.level) {
        milestoneMult *= milestone.multiplier;
      }
    }

    let toolSynergyMult = 1;
    if (def.synergyTool) {
      const toolLvl = this.state.toolLevels[def.synergyTool] ?? 1;
      toolSynergyMult = 1 + (toolLvl - 1) * 0.2;
    }

    return (
      def.baseIncomePerSec *
      level *
      milestoneMult *
      toolSynergyMult *
      this.getGlobalPassiveMultiplier()
    );
  }

  private getCustomBusinessIncome(biz: CustomBusiness): number {
    const milestoneMult = Math.pow(1.6, Math.floor(biz.level / 5));
    return biz.baseIncomePerSec * biz.level * milestoneMult * this.getGlobalPassiveMultiplier();
  }

  public getStandPassiveIncome(stand: PlacedStand): number {
    const template = STAND_TEMPLATE_MAP[stand.style];
    const baseRate = Math.max(4, Math.round((template?.cost ?? 50) * 0.12));
    const ratingMult = 0.6 + clamp(stand.rating, 1, 5) * 0.25;
    const milestoneMult = Math.pow(1.4, Math.floor(stand.level / 5));
    return baseRate * stand.level * ratingMult * milestoneMult * this.getGlobalPassiveMultiplier();
  }

  public getPassiveIncomePerSec(): number {
    let total = 0;

    for (const def of BUSINESSES) {
      total += this.getBusinessIncome(def.id);
    }

    for (const custom of this.state.customBusinesses) {
      total += this.getCustomBusinessIncome(custom);
    }

    for (const stand of this.state.placedStands) {
      total += this.getStandPassiveIncome(stand);
    }

    const globalMult = this.getGlobalPassiveMultiplier();
    for (const itemId of this.state.purchasedItems) {
      const item = SHOP_ITEM_MAP[itemId];
      if (item?.flatPassiveBonus) {
        total += item.flatPassiveBonus * globalMult;
      }
    }

    return total;
  }

  public buyOrUpgradeBusiness(id: BusinessId): boolean {
    const def = BUSINESS_MAP[id];
    if (!def) return false;

    const cost = this.getBusinessCost(id);
    if (this.state.money < cost) return false;

    this.state.money -= cost;
    const newLevel = (this.state.businessLevels[id] ?? 0) + 1;
    this.state.businessLevels[id] = newLevel;

    // Check milestone toast
    const hitMilestone = BUSINESS_MILESTONES.find((m) => m.level === newLevel);
    if (newLevel === 1) {
      this.emitToast(`Opened ${def.name}!`, def.emoji);
    } else if (hitMilestone) {
      this.emitToast(
        `${def.name} Lv.${newLevel} Milestone! ${hitMilestone.multiplier}x Income!`,
        '🔥'
      );
    }

    // Check career endings (Master Painter / Master Builder)
    if (def.careerEnding && newLevel >= (def.careerEndingLevel ?? 10)) {
      this.unlockEnding(def.careerEnding);
    }

    this.save();
    this.notify();
    return true;
  }

  public createCustomBusiness(name: string, idea: string, emoji: string): CustomBusiness | null {
    const cleanName = name.trim();
    if (!cleanName) return null;

    const cleanIdea = idea.trim() || 'A totally original world-changing startup!';
    const cleanEmoji = emoji.trim() || '🌟';

    const scaledBase = Math.max(
      50,
      Math.floor(Math.max(this.getPassiveIncomePerSec() * 0.12, this.state.lifetimeEarnings * 0.002))
    );

    const newBiz: CustomBusiness = {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName.slice(0, 36),
      idea: cleanIdea.slice(0, 120),
      emoji: cleanEmoji,
      level: 1,
      baseIncomePerSec: scaledBase,
      totalFundingReceived: 0,
      createdAt: Date.now(),
    };

    this.state.customBusinesses.push(newBiz);
    this.save();
    this.notify();
    this.emitToast(`Launched your startup: ${newBiz.name}!`, newBiz.emoji);
    return newBiz;
  }

  public getCustomBusinessUpgradeCost(biz: CustomBusiness): number {
    const baseCost = Math.max(250, biz.baseIncomePerSec * 8);
    return Math.floor(baseCost * Math.pow(1.5, biz.level - 1));
  }

  public upgradeCustomBusiness(customId: string): boolean {
    const biz = this.state.customBusinesses.find((b) => b.id === customId);
    if (!biz) return false;

    const cost = this.getCustomBusinessUpgradeCost(biz);
    if (this.state.money < cost) return false;

    this.state.money -= cost;
    biz.level += 1;
    this.save();
    this.notify();
    this.emitToast(`${biz.name} upgraded to Level ${biz.level}!`, biz.emoji);
    return true;
  }

  public hasItem(itemId: string): boolean {
    return this.state.purchasedItems.includes(itemId);
  }

  public buyShopItem(itemId: string): boolean {
    const item = SHOP_ITEM_MAP[itemId];
    if (!item) return false;
    if (this.hasItem(itemId)) return false;
    if (this.state.money < item.cost) return false;

    this.state.money -= item.cost;
    this.state.purchasedItems.push(itemId);
    this.save();
    this.notify();
    this.emitToast(`Purchased ${item.name}!`, item.emoji);
    return true;
  }

  public pitchToCEO(
    ceoId: string,
    businessName: string,
    pitchIndex: number
  ): { success: boolean; payout: number; message: string } {
    const ceo = CEO_MAP[ceoId];
    if (!ceo) {
      return { success: false, payout: 0, message: 'CEO not found.' };
    }

    if (this.state.lifetimeEarnings < ceo.minWealth) {
      return {
        success: false,
        payout: 0,
        message: `${ceo.name} requires at least ${formatMoney(ceo.minWealth)} in lifetime earnings to pitch!`,
      };
    }

    const now = Date.now();
    const availableAt = this.state.ceoCooldowns[ceoId] ?? 0;
    if (availableAt > now) {
      const waitSec = Math.ceil((availableAt - now) / 1000);
      return {
        success: false,
        payout: 0,
        message: `${ceo.name} is reviewing contracts. Come back in ${waitSec}s!`,
      };
    }

    const safeIndex = clamp(pitchIndex, 0, Math.max(0, ceo.pitches.length - 1));
    const pitch = ceo.pitches[safeIndex] ?? ceo.pitches[0];

    const dynamicScale = Math.max(
      this.state.lifetimeEarnings * ceo.fundingMultiplier * 0.15,
      this.getPassiveIncomePerSec() * 15
    );
    const payout = Math.floor((ceo.baseFunding + dynamicScale) * pitch.successMultiplier);

    this.state.money += payout;
    this.state.lifetimeEarnings += payout;
    this.state.ceoCooldowns[ceoId] = now + ceo.cooldownSec * 1000;

    // Credit matching custom business if one was pitched
    const cleanTarget = businessName.trim().toLowerCase();
    if (cleanTarget) {
      const custom = this.state.customBusinesses.find(
        (b) => b.name.toLowerCase() === cleanTarget
      );
      if (custom) {
        custom.totalFundingReceived += payout;
      }
    }

    this.updateSyndicateThreatLevel();
    this.checkWealthMilestoneEndings();
    this.save();
    this.notify();
    this.emitToast(`${ceo.name} funded you ${formatMoney(payout)}!`, ceo.emoji);

    return {
      success: true,
      payout,
      message: `${pitch.response} (+${formatMoney(payout)})`,
    };
  }

  public discoverPathway(id: SecretPathwayId): boolean {
    const def = SECRET_PATHWAY_MAP[id];
    if (!def) return false;
    if (this.state.discoveredPathways.includes(id)) return false;

    this.state.discoveredPathways.push(id);
    const reward = Math.floor(Math.max(def.rewardCash, this.getPassiveIncomePerSec() * 8));
    this.state.money += reward;
    this.state.lifetimeEarnings += reward;

    this.updateSyndicateThreatLevel();
    this.checkWealthMilestoneEndings();
    this.save();
    this.notify();
    this.emitToast(`Secret Pathway Found: ${def.name}! (+${formatMoney(reward)})`, def.emoji);
    return true;
  }

  public unlockEnding(id: EndingId): boolean {
    const def = ENDING_MAP[id];
    if (!def) return false;
    if (this.state.unlockedEndings.includes(id)) return false;

    this.state.unlockedEndings.push(id);
    this.save();
    this.notify();
    this.emitEnding(def);
    this.emitToast(`Ending Unlocked: ${def.title}!`, def.emoji);
    return true;
  }

  public collectGoldenTicket(): void {
    if (this.state.hasGoldenTicket) return;
    this.state.hasGoldenTicket = true;
    const bonus = Math.floor(Math.max(25_000, this.getPassiveIncomePerSec() * 12));
    this.state.money += bonus;
    this.state.lifetimeEarnings += bonus;
    this.unlockEnding('willy_wonka_rocket');
    this.checkWealthMilestoneEndings();
    this.save();
    this.notify();
    this.emitToast(`You found the GOLDEN TICKET! (+${formatMoney(bonus)})`, '🎫');
  }

  public recordBackroomsEscape(): number {
    this.state.backroomsEscapes += 1;
    const reward = Math.floor(
      Math.max(15_000 * this.state.backroomsEscapes, this.getPassiveIncomePerSec() * 20)
    );
    this.state.money += reward;
    this.state.lifetimeEarnings += reward;
    this.checkWealthMilestoneEndings();
    this.save();
    this.notify();
    this.emitToast(`Escaped the Backrooms! (+${formatMoney(reward)})`, '🚪');
    return reward;
  }

  public recordBuildingVisited(id: BuildingId): void {
    if (this.state.buildingsVisited.includes(id)) return;
    this.state.buildingsVisited.push(id);
    this.save();
    this.notify();
  }

  public defeatSyndicateAgent(): number {
    this.state.syndicate.defeatedCount += 1;
    const bounty = Math.floor(
      Math.max(
        500 + this.state.syndicate.threatLevel * 1_500,
        this.getPassiveIncomePerSec() * 10
      )
    );
    this.state.money += bounty;
    this.state.lifetimeEarnings += bounty;
    this.checkWealthMilestoneEndings();
    this.save();
    this.notify();
    this.emitToast(`Zapped a Shadow Syndicate agent! (+${formatMoney(bounty)})`, '⚡');
    return bounty;
  }

  public takeoverSyndicate(): void {
    if (this.state.syndicate.takenOver) return;
    this.state.syndicate.takenOver = true;
    this.state.syndicate.threatLevel = 0;
    this.state.syndicate.activeAlert = false;

    const jackpot = Math.floor(Math.max(1_000_000, this.getPassiveIncomePerSec() * 45));
    this.state.money += jackpot;
    this.state.lifetimeEarnings += jackpot;

    this.unlockEnding('shadow_syndicate');
    this.checkWealthMilestoneEndings();
    this.save();
    this.notify();
    this.emitToast(
      `Shadow Syndicate Taken Over! 2x Passive Income + ${formatMoney(jackpot)}!`,
      '🕶️'
    );
  }

  public applySyndicatePenalty(): number {
    if (this.state.syndicate.takenOver) return 0;

    const defense = this.getDefensePower();
    // Base 6% steal rate, mitigated smoothly by defense items, capped nicely so it's fun & fair
    const stealRate = clamp(0.06 * (100 / (100 + defense)), 0.005, 0.05);
    const stolen = this.state.money < 100 ? 0 : Math.floor(this.state.money * stealRate);

    this.state.money = Math.max(0, this.state.money - stolen);
    this.state.syndicate.lastAmbushTime = Date.now();
    this.save();
    this.notify();

    if (stolen > 0) {
      this.emitToast(`Shadow Syndicate ambushed you for ${formatMoney(stolen)}!`, '🚨');
    } else {
      this.emitToast('Shadow Syndicate tried to ambush you, but your defenses held!', '🛡️');
    }

    return stolen;
  }

  public getDefensePower(): number {
    let power = 0;
    for (const itemId of this.state.purchasedItems) {
      const item = SHOP_ITEM_MAP[itemId];
      if (item?.defensePower) {
        power += item.defensePower;
      }
    }
    return power;
  }

  public getMoveSpeedMultiplier(): number {
    let bonus = 0;
    for (const itemId of this.state.purchasedItems) {
      const item = SHOP_ITEM_MAP[itemId];
      if (item?.speedBonus) {
        bonus += item.speedBonus;
      }
    }
    return 1 + bonus;
  }

  public grantCash(amount: number, reason?: string): void {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const rounded = Math.floor(amount);
    this.state.money += rounded;
    this.state.lifetimeEarnings += rounded;
    this.updateSyndicateThreatLevel();
    this.checkWealthMilestoneEndings();
    this.save();
    this.notify();

    if (reason) {
      this.emitToast(`${reason} (+${formatMoney(rounded)})`, '💰');
    }
  }

  public placeStand(
    name: string,
    style: StandStyle,
    emoji: string,
    x: number,
    z: number,
    rotationY: number,
    cost: number,
    customBusinessId?: string
  ): PlacedStand | null {
    const template = STAND_TEMPLATE_MAP[style];
    if (!template) return null;

    const safeCost = Math.max(0, Math.floor(Number.isFinite(cost) ? cost : template.cost));
    if (this.state.money < safeCost) return null;

    this.state.money -= safeCost;

    const cleanName = name.trim().slice(0, 32) || template.defaultName;
    const cleanEmoji = emoji.trim() || template.emoji;

    const stand: PlacedStand = {
      id: `stand_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName,
      style,
      emoji: cleanEmoji,
      x,
      z,
      rotationY,
      level: 1,
      rating: 4.0,
      ordersServed: 0,
      registerCash: 0,
      createdAt: Date.now(),
      ...(customBusinessId ? { customBusinessId } : {}),
    };

    this.state.placedStands.push(stand);
    this.save();
    this.notify();
    this.emitToast(`Opened ${stand.name}! Customers are on the way!`, stand.emoji);
    return stand;
  }

  public getStandUpgradeCost(stand: PlacedStand): number {
    const template = STAND_TEMPLATE_MAP[stand.style];
    const baseCost = Math.max(40, Math.floor((template?.cost ?? 60) * 0.85));
    return Math.floor(baseCost * Math.pow(1.65, Math.max(0, stand.level - 1)));
  }

  public upgradeStand(standId: string): boolean {
    const stand = this.state.placedStands.find((s) => s.id === standId);
    if (!stand) return false;

    const cost = this.getStandUpgradeCost(stand);
    if (this.state.money < cost) return false;

    this.state.money -= cost;
    stand.level += 1;
    stand.rating = Math.min(5.0, Math.round((stand.rating + 0.1) * 10) / 10);

    this.save();
    this.notify();
    this.emitToast(`${stand.name} upgraded to Level ${stand.level}!`, stand.emoji);
    return true;
  }

  public buyIngredientPack(id: IngredientId): boolean {
    const def = INGREDIENT_MAP[id];
    if (!def) return false;
    if (this.state.money < def.costPerPack) return false;

    this.state.money -= def.costPerPack;
    this.state.ingredients[id] = (this.state.ingredients[id] ?? 0) + def.packSize;

    this.save();
    this.notify();
    this.emitToast(`Restocked +${def.packSize} ${def.name}!`, def.emoji);
    return true;
  }

  public buyMissingIngredientsForStand(
    style: StandStyle
  ): { boughtCount: number; totalCost: number } {
    const template = STAND_TEMPLATE_MAP[style];
    if (!template) return { boughtCount: 0, totalCost: 0 };

    const rec = template.recommendedIngredients;
    let boughtCount = 0;
    let totalCost = 0;

    // First restock any recommended ingredient that is low (< 5 units)
    const lowIds = rec.filter((id) => (this.state.ingredients[id] ?? 0) < 5);
    const targetIds =
      lowIds.length > 0
        ? lowIds
        : rec.filter((id) => (this.state.ingredients[id] ?? 0) < 10);

    for (const id of targetIds) {
      const def = INGREDIENT_MAP[id];
      if (!def) continue;
      if (this.state.money >= def.costPerPack) {
        this.state.money -= def.costPerPack;
        this.state.ingredients[id] = (this.state.ingredients[id] ?? 0) + def.packSize;
        boughtCount += def.packSize;
        totalCost += def.costPerPack;
      }
    }

    if (boughtCount > 0) {
      this.save();
      this.notify();
      this.emitToast(
        `Restocked +${boughtCount} ingredients for ${formatMoney(totalCost)}!`,
        '📦'
      );
    }

    return { boughtCount, totalCost };
  }

  public completeCustomerOrder(
    standId: string,
    usedIngredients: IngredientId[],
    requiredIngredients: IngredientId[],
    baseReward: number,
    patienceRatio: number
  ): { accuracy: number; earned: number; tip: number; newRating: number } {
    const stand = this.state.placedStands.find((s) => s.id === standId);

    // Consume used ingredients from pantry stock
    for (const id of usedIngredients) {
      const current = this.state.ingredients[id] ?? 0;
      this.state.ingredients[id] = Math.max(0, current - 1);
    }

    // Calculate multiset accuracy between used and required ingredients
    const reqCounts = new Map<IngredientId, number>();
    for (const id of requiredIngredients) {
      reqCounts.set(id, (reqCounts.get(id) ?? 0) + 1);
    }
    const usedCounts = new Map<IngredientId, number>();
    for (const id of usedIngredients) {
      usedCounts.set(id, (usedCounts.get(id) ?? 0) + 1);
    }

    let matched = 0;
    for (const [id, reqQty] of reqCounts.entries()) {
      const usedQty = usedCounts.get(id) ?? 0;
      matched += Math.min(reqQty, usedQty);
    }

    const extraOrWrong = Math.max(0, usedIngredients.length - matched);
    const reqTotal = Math.max(1, requiredIngredients.length);
    const accuracy = clamp((matched - extraOrWrong * 0.35) / reqTotal, 0, 1);

    // Scale reward generously with stand level, rating, and overall economy
    const standLevel = stand?.level ?? 1;
    const standRating = stand?.rating ?? 4.0;
    const levelMult = 1 + (standLevel - 1) * 0.55;
    const ratingMult = 0.75 + clamp(standRating, 1, 5) * 0.15;
    const economyBoost = Math.max(
      0,
      this.getPassiveIncomePerSec() * 3.5,
      this.getClickPower() * 4
    );
    const safeBase = Math.max(10, Number.isFinite(baseReward) ? baseReward : 50);
    const scaledBase = Math.max(safeBase * levelMult * ratingMult, safeBase + economyBoost);
    const accuracyMult = 0.25 + accuracy * 0.95;

    const earned = Math.max(5, Math.floor(scaledBase * accuracyMult));
    const safePatience = clamp(Number.isFinite(patienceRatio) ? patienceRatio : 0.5, 0, 1);
    let tip = 0;
    if (accuracy >= 0.8) {
      tip = Math.floor(earned * (0.15 + safePatience * 0.35));
    } else if (accuracy >= 0.5) {
      tip = Math.floor(earned * safePatience * 0.15);
    }

    // Update stand rating & order count
    let ratingDelta = -0.2;
    if (accuracy >= 0.95) ratingDelta = 0.15;
    else if (accuracy >= 0.7) ratingDelta = 0.05;
    else if (accuracy >= 0.4) ratingDelta = -0.05;

    let newRating = clamp(Math.round((standRating + ratingDelta) * 10) / 10, 1.0, 5.0);
    if (stand) {
      stand.rating = newRating;
      stand.ordersServed += 1;
    }

    this.state.totalOrdersServed += 1;
    const totalPayout = earned + tip;
    this.state.money += totalPayout;
    this.state.lifetimeEarnings += totalPayout;

    this.updateSyndicateThreatLevel();
    this.checkWealthMilestoneEndings();
    this.save();
    this.notify();

    if (accuracy >= 0.95) {
      this.emitToast(
        `Perfect order! +${formatMoney(earned)} + ${formatMoney(tip)} tip!`,
        stand?.emoji ?? '⭐'
      );
    } else if (accuracy >= 0.6) {
      this.emitToast(
        `Order served! +${formatMoney(totalPayout)}`,
        stand?.emoji ?? '🍽️'
      );
    } else {
      this.emitToast(
        `Order served (a bit messy) +${formatMoney(totalPayout)}`,
        '😅'
      );
    }

    return { accuracy, earned, tip, newRating };
  }

  public collectStandRegister(standId: string): number {
    const stand = this.state.placedStands.find((s) => s.id === standId);
    if (!stand) return 0;

    const amount = Math.floor(stand.registerCash);
    if (amount <= 0) return 0;

    stand.registerCash = Math.max(0, stand.registerCash - amount);
    this.state.money += amount;
    this.state.lifetimeEarnings += amount;

    this.updateSyndicateThreatLevel();
    this.checkWealthMilestoneEndings();
    this.save();
    this.notify();
    this.emitToast(`Collected ${formatMoney(amount)} from ${stand.name}!`, '💵');
    return amount;
  }
}
