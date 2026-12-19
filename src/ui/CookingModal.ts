import type {
  CustomerOrder,
  GameState,
  IngredientDef,
  IngredientId,
  PlacedStand,
  StandStyle,
} from '../types/game';
import { formatMoney } from './HUDManager';

export interface ServeOrderResult {
  success: boolean;
  perfect: boolean;
  reward: number;
  tip: number;
  newRating: number;
  message?: string;
}

export interface CookingModalCallbacks {
  getState: () => GameState;
  getStandUpgradeCost?: (standId: string) => number;
  getStandNextOrder?: (standId: string) => CustomerOrder | null;
  onServeOrder: (
    standId: string,
    orderId: string,
    selectedIngredients: IngredientId[]
  ) => ServeOrderResult;
  onBuyIngredientPack: (ingredientId: IngredientId) => boolean | void;
  onRestockAllForStand?: (
    standId: string,
    ingredientIds: IngredientId[]
  ) => boolean | void;
  onCollectRegister: (standId: string) => number | void;
  onUpgradeStand: (standId: string) => boolean | void;
  onStartStandPlacement: (name: string, style: StandStyle, emoji: string) => void;
  onModalChange?: (isOpen: boolean) => void;
}

export interface StandStyleMeta {
  style: StandStyle;
  name: string;
  emoji: string;
  accentColor: string;
  vessel: 'plate' | 'cup' | 'box';
  vesselLabel: string;
  tagline: string;
  defaultName: string;
  ingredients: IngredientId[];
}

export const STAND_STYLES: StandStyleMeta[] = [
  {
    style: 'burger',
    name: 'Burger Stand',
    emoji: '🍔',
    accentColor: '#f97316',
    vessel: 'plate',
    vesselLabel: 'Sizzling Burger Plate',
    tagline: 'Juicy stacked burgers & crispy fries!',
    defaultName: "Judah's Burger Stand",
    ingredients: ['bun', 'patty', 'cheese', 'lettuce', 'tomato', 'fries'],
  },
  {
    style: 'lemonade',
    name: 'Lemonade Stand',
    emoji: '🍋',
    accentColor: '#facc15',
    vessel: 'cup',
    vesselLabel: 'Chilled Lemonade Cup',
    tagline: 'Ice-cold fresh citrus & berry lemonades!',
    defaultName: 'Sunny Lemonade Stand',
    ingredients: ['lemon', 'sugar', 'ice', 'berries'],
  },
  {
    style: 'pizza',
    name: 'Pizza Oven',
    emoji: '🍕',
    accentColor: '#ef4444',
    vessel: 'box',
    vesselLabel: 'Hot Pizza Box',
    tagline: 'Brick-oven cheesy pepperoni pies!',
    defaultName: 'Turbo Pizza Oven',
    ingredients: ['dough', 'sauce', 'cheese', 'pepperoni', 'tomato'],
  },
  {
    style: 'taco',
    name: 'Taco Cart',
    emoji: '🌮',
    accentColor: '#22c55e',
    vessel: 'plate',
    vesselLabel: 'Fiesta Taco Tray',
    tagline: 'Crunchy tacos loaded with fresh guac!',
    defaultName: 'Fiesta Taco Cart',
    ingredients: ['tortilla', 'patty', 'cheese', 'lettuce', 'tomato', 'guac'],
  },
  {
    style: 'icecream',
    name: 'Ice Cream Parlor',
    emoji: '🍦',
    accentColor: '#ec4899',
    vessel: 'cup',
    vesselLabel: 'Sundae Waffle Cup',
    tagline: 'Dreamy triple scoops & rainbow sprinkles!',
    defaultName: 'Galaxy Ice Cream Parlor',
    ingredients: ['scoop', 'chocolate', 'sprinkles', 'berries', 'sugar'],
  },
  {
    style: 'coffee',
    name: 'Coffee & Bakery',
    emoji: '☕',
    accentColor: '#d97706',
    vessel: 'cup',
    vesselLabel: 'Barista Cafe Cup',
    tagline: 'Iced mochas, sweet pastries & treats!',
    defaultName: 'Boomtown Coffee & Bakery',
    ingredients: ['sugar', 'ice', 'chocolate', 'dough', 'berries'],
  },
  {
    style: 'art',
    name: 'Art & Crafts Booth',
    emoji: '🎨',
    accentColor: '#a855f7',
    vessel: 'box',
    vesselLabel: 'Artist Gift Box',
    tagline: 'Custom paintings, glitter crafts & prints!',
    defaultName: 'Masterpiece Art Booth',
    ingredients: ['paint', 'sprinkles', 'gadget'],
  },
  {
    style: 'tech',
    name: 'Tech Pop-Up',
    emoji: '🤖',
    accentColor: '#38bdf8',
    vessel: 'box',
    vesselLabel: 'Holo-Tech Crate',
    tagline: 'Mini robots, cool gadgets & neon gear!',
    defaultName: 'Future Tech Pop-Up',
    ingredients: ['gadget', 'paint', 'ice'],
  },
];

export const STAND_STYLE_MAP: Record<StandStyle, StandStyleMeta> = Object.fromEntries(
  STAND_STYLES.map((s) => [s.style, s])
) as Record<StandStyle, StandStyleMeta>;

export const DEFAULT_INGREDIENTS: IngredientDef[] = [
  { id: 'bun', name: 'Toasted Bun', emoji: '🍞', costPerPack: 20, packSize: 5, color: '#f59e0b' },
  { id: 'patty', name: 'Juicy Patty', emoji: '🥩', costPerPack: 35, packSize: 5, color: '#b91c1c' },
  { id: 'cheese', name: 'Melted Cheese', emoji: '🧀', costPerPack: 25, packSize: 5, color: '#facc15' },
  { id: 'lettuce', name: 'Crisp Lettuce', emoji: '🥬', costPerPack: 15, packSize: 5, color: '#22c55e' },
  { id: 'tomato', name: 'Fresh Tomato', emoji: '🍅', costPerPack: 15, packSize: 5, color: '#ef4444' },
  { id: 'fries', name: 'Golden Fries', emoji: '🍟', costPerPack: 25, packSize: 5, color: '#eab308' },
  { id: 'lemon', name: 'Fresh Lemon', emoji: '🍋', costPerPack: 15, packSize: 5, color: '#fde047' },
  { id: 'sugar', name: 'Sweet Sugar', emoji: '🍬', costPerPack: 15, packSize: 5, color: '#f472b6' },
  { id: 'berries', name: 'Wild Berries', emoji: '🍓', costPerPack: 25, packSize: 5, color: '#fb7185' },
  { id: 'ice', name: 'Frosty Ice', emoji: '🧊', costPerPack: 10, packSize: 5, color: '#38bdf8' },
  { id: 'dough', name: 'Pizza Dough', emoji: '🫓', costPerPack: 20, packSize: 5, color: '#fcd34d' },
  { id: 'sauce', name: 'Marinara Sauce', emoji: '🥫', costPerPack: 20, packSize: 5, color: '#dc2626' },
  { id: 'pepperoni', name: 'Pepperoni', emoji: '🍕', costPerPack: 30, packSize: 5, color: '#e11d48' },
  { id: 'tortilla', name: 'Taco Shell', emoji: '🌮', costPerPack: 20, packSize: 5, color: '#fbbf24' },
  { id: 'guac', name: 'Fresh Guac', emoji: '🥑', costPerPack: 30, packSize: 5, color: '#4ade80' },
  { id: 'scoop', name: 'Ice Cream Scoop', emoji: '🍨', costPerPack: 25, packSize: 5, color: '#f9a8d4' },
  { id: 'chocolate', name: 'Rich Chocolate', emoji: '🍫', costPerPack: 25, packSize: 5, color: '#92400e' },
  { id: 'sprinkles', name: 'Magic Sprinkles', emoji: '✨', costPerPack: 20, packSize: 5, color: '#c084fc' },
  { id: 'paint', name: 'Neon Paint', emoji: '🎨', costPerPack: 30, packSize: 5, color: '#a855f7' },
  { id: 'gadget', name: 'Nano Gadget', emoji: '⚙️', costPerPack: 45, packSize: 5, color: '#0ea5e9' },
];

type CookingMode = null | 'order' | 'hub' | 'creator';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderStars(rating: number): string {
  const clamped = Math.max(1, Math.min(5, rating));
  return `⭐ ${clamped.toFixed(1)}`;
}

export class CookingModal {
  private container: HTMLElement;
  private callbacks: CookingModalCallbacks;
  private ingredientList: IngredientDef[];
  private ingredientMap: Record<IngredientId, IngredientDef>;

  private mode: CookingMode = null;
  private activeStandId: string | null = null;
  private activeStandSnapshot: PlacedStand | null = null;
  private activeOrder: CustomerOrder | null = null;

  private platedIngredients: IngredientId[] = [];
  private serveResult: ServeOrderResult | null = null;
  private hubFlashMsg: string | null = null;
  private showAllHubIngredients = false;

  // Stand Creator state
  private selectedStyle: StandStyle = 'burger';
  private draftStandName = '';

  // Patience live countdown timer
  private patienceInterval: number | null = null;
  private patienceRemainingSec = 0;

  constructor(
    container: HTMLElement,
    callbacks: CookingModalCallbacks,
    ingredients?: IngredientDef[]
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.ingredientList =
      ingredients && ingredients.length > 0 ? ingredients : DEFAULT_INGREDIENTS;
    this.ingredientMap = Object.fromEntries(
      this.ingredientList.map((ing) => [ing.id, ing])
    ) as Record<IngredientId, IngredientDef>;

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.mode !== null) {
        e.preventDefault();
        this.close();
      }
    });
  }

  public isOpen(): boolean {
    return this.mode !== null;
  }

  public isTypingInInput(): boolean {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select';
  }

  public close(): void {
    if (this.mode === null) return;
    this.stopPatienceTimer();
    this.mode = null;
    this.activeStandId = null;
    this.activeStandSnapshot = null;
    this.activeOrder = null;
    this.platedIngredients = [];
    this.serveResult = null;
    this.hubFlashMsg = null;
    this.container.innerHTML = '';
    this.callbacks.onModalChange?.(false);
  }

  public openOrder(stand: PlacedStand, order: CustomerOrder): void {
    this.stopPatienceTimer();
    this.mode = 'order';
    this.activeStandId = stand.id;
    this.activeStandSnapshot = stand;
    this.activeOrder = order;
    this.platedIngredients = [];
    this.serveResult = null;
    this.patienceRemainingSec = Math.max(0, order.patienceSec);
    this.render();
    this.startPatienceTimer();
    this.callbacks.onModalChange?.(true);
  }

  public openStandHub(stand: PlacedStand): void {
    this.stopPatienceTimer();
    this.mode = 'hub';
    this.activeStandId = stand.id;
    this.activeStandSnapshot = stand;
    this.activeOrder = null;
    this.hubFlashMsg = null;
    this.showAllHubIngredients = false;
    this.render();
    this.callbacks.onModalChange?.(true);
  }

  public openStandCreator(): void {
    this.stopPatienceTimer();
    this.mode = 'creator';
    this.activeStandId = null;
    this.activeStandSnapshot = null;
    this.activeOrder = null;
    this.selectedStyle = 'burger';
    this.draftStandName = '';
    this.render();
    this.callbacks.onModalChange?.(true);
  }

  public refresh(): void {
    if (this.mode !== null && !this.isTypingInInput()) {
      this.render();
    }
  }

  private getCurrentStand(): PlacedStand | null {
    if (!this.activeStandId) return this.activeStandSnapshot;
    const state = this.callbacks.getState();
    const live = state.placedStands?.find((s) => s.id === this.activeStandId);
    return live ?? this.activeStandSnapshot;
  }

  private getIngredientDef(id: IngredientId): IngredientDef {
    return (
      this.ingredientMap[id] ??
      DEFAULT_INGREDIENTS.find((i) => i.id === id) ?? {
        id,
        name: id,
        emoji: '🍽️',
        costPerPack: 25,
        packSize: 5,
        color: '#38bdf8',
      }
    );
  }

  private getStock(id: IngredientId): number {
    const state = this.callbacks.getState();
    return Math.max(0, state.ingredients?.[id] ?? 0);
  }

  private getPlatedCount(id: IngredientId): number {
    let count = 0;
    for (const item of this.platedIngredients) {
      if (item === id) count++;
    }
    return count;
  }

  private getStandUpgradeCost(stand: PlacedStand): number {
    if (this.callbacks.getStandUpgradeCost) {
      return this.callbacks.getStandUpgradeCost(stand.id);
    }
    return Math.round(500 * Math.pow(2.2, Math.max(0, stand.level - 1)));
  }

  private startPatienceTimer(): void {
    this.stopPatienceTimer();
    this.patienceInterval = window.setInterval(() => {
      if (this.mode !== 'order' || !this.activeOrder || this.serveResult) {
        this.stopPatienceTimer();
        return;
      }
      this.patienceRemainingSec = Math.max(0, this.patienceRemainingSec - 0.1);
      const fill = this.container.querySelector('#cook-patience-fill') as HTMLDivElement | null;
      const lbl = this.container.querySelector('#cook-patience-text') as HTMLSpanElement | null;
      if (fill && this.activeOrder.maxPatienceSec > 0) {
        const pct = Math.max(
          0,
          Math.min(100, (this.patienceRemainingSec / this.activeOrder.maxPatienceSec) * 100)
        );
        fill.style.width = `${pct.toFixed(1)}%`;
        fill.classList.toggle('low', pct < 30);
        fill.classList.toggle('mid', pct >= 30 && pct < 60);
      }
      if (lbl) {
        lbl.textContent = `${Math.ceil(this.patienceRemainingSec)}s`;
      }
    }, 100);
  }

  private stopPatienceTimer(): void {
    if (this.patienceInterval !== null) {
      window.clearInterval(this.patienceInterval);
      this.patienceInterval = null;
    }
  }

  private render(): void {
    this.container.innerHTML = '';
    if (!this.mode) return;

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.close();
    });

    const dialog = document.createElement('div');
    dialog.className = 'modal-dialog cook-dialog';

    if (this.mode === 'order') {
      this.renderOrderModal(dialog);
    } else if (this.mode === 'hub') {
      this.renderStandHubModal(dialog);
    } else if (this.mode === 'creator') {
      this.renderStandCreatorModal(dialog);
    }

    backdrop.appendChild(dialog);
    this.container.appendChild(backdrop);
  }

  // =========================================================================
  // MODE 1: INTERACTIVE COOKING / ORDER CRAFTING MODAL
  // =========================================================================
  private renderOrderModal(dialog: HTMLDivElement): void {
    const stand = this.getCurrentStand();
    const order = this.activeOrder;
    if (!stand || !order) {
      this.close();
      return;
    }

    const state = this.callbacks.getState();
    const styleMeta = STAND_STYLE_MAP[stand.style] ?? STAND_STYLES[0];

    // Header: Stand name + star rating + Customer & animated patience bar
    const header = document.createElement('div');
    header.className = 'modal-header header-gold';
    const pct =
      order.maxPatienceSec > 0
        ? Math.max(0, Math.min(100, (this.patienceRemainingSec / order.maxPatienceSec) * 100))
        : 100;
    const patienceClass = pct < 30 ? ' low' : pct < 60 ? ' mid' : '';

    header.innerHTML = `
      <div class="cook-header-left">
        <h2 class="modal-title">${escapeHtml(stand.emoji)} ${escapeHtml(stand.name)}</h2>
        <div class="cook-header-meta">
          <span class="cook-star-pill">${renderStars(stand.rating)}</span>
          <span class="cook-customer-pill">🧑 ${escapeHtml(order.customerName)}</span>
          <div class="cook-patience-wrap">
            <span class="cook-patience-lbl">⏱️ <span id="cook-patience-text">${Math.ceil(this.patienceRemainingSec)}s</span></span>
            <div class="cook-patience-track">
              <div class="cook-patience-fill${patienceClass}" id="cook-patience-fill" style="width:${pct.toFixed(1)}%"></div>
            </div>
          </div>
        </div>
      </div>
    `;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'modal-close-btn';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => this.close());
    header.appendChild(closeBtn);
    dialog.appendChild(header);

    const body = document.createElement('div');
    body.className = 'modal-body';

    // Celebration Result Banner (after serving!)
    if (this.serveResult) {
      const res = this.serveResult;
      const banner = document.createElement('div');
      banner.className = `cook-result-banner${res.perfect ? ' perfect' : res.success ? '' : ' partial'}`;
      const headline = res.perfect
        ? `⭐ PERFECT ORDER! +${formatMoney(res.reward)}`
        : res.success
        ? `🎉 ORDER SERVED! +${formatMoney(res.reward)}`
        : `😅 OOPS! WRONG RECIPE (+${formatMoney(res.reward)})`;
      const tipPart = res.tip > 0 ? ` (+${formatMoney(res.tip)} Tip!)` : '';

      banner.innerHTML = `
        <div class="cook-result-title">${headline}${tipPart} — Rating: ${res.newRating.toFixed(1)}⭐</div>
        ${res.message ? `<div class="cook-result-sub">${escapeHtml(res.message)}</div>` : ''}
      `;

      const btnRow = document.createElement('div');
      btnRow.className = 'cook-result-actions';

      const nextOrder = this.callbacks.getStandNextOrder?.(stand.id) ?? null;
      if (nextOrder) {
        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'chunky-btn btn-emerald';
        nextBtn.textContent = `➡️ Next Customer (${nextOrder.customerName})`;
        nextBtn.addEventListener('click', () => {
          const liveStand = this.getCurrentStand() ?? stand;
          this.openOrder(liveStand, nextOrder);
        });
        btnRow.appendChild(nextBtn);
      }

      const doneBtn = document.createElement('button');
      doneBtn.type = 'button';
      doneBtn.className = 'chunky-btn btn-gold';
      doneBtn.textContent = '✅ Back to Stand';
      doneBtn.addEventListener('click', () => this.close());
      btnRow.appendChild(doneBtn);

      banner.appendChild(btnRow);
      body.appendChild(banner);
      dialog.appendChild(body);
      return;
    }

    // Main 2-column Cooking Workspace
    const workspace = document.createElement('div');
    workspace.className = 'cook-workspace';

    // LEFT COLUMN: Customer Order Card + Live Visual Creation Plate
    const leftCol = document.createElement('div');
    leftCol.className = 'cook-left-col';

    // Track matched required ingredients using counts
    const platedBudget: Record<string, number> = {};
    for (const ing of this.platedIngredients) {
      platedBudget[ing] = (platedBudget[ing] ?? 0) + 1;
    }
    let matchedCount = 0;
    const pillStates = order.requiredIngredients.map((reqId) => {
      const hasMatch = (platedBudget[reqId] ?? 0) > 0;
      if (hasMatch) {
        platedBudget[reqId] -= 1;
        matchedCount += 1;
      }
      return { id: reqId, matched: hasMatch };
    });
    const allMatched =
      matchedCount === order.requiredIngredients.length &&
      this.platedIngredients.length === order.requiredIngredients.length;

    const orderCard = document.createElement('div');
    orderCard.className = 'cook-order-card';
    orderCard.innerHTML = `
      <div class="cook-order-top">
        <div class="cook-order-emoji">${escapeHtml(order.emoji)}</div>
        <div style="flex:1">
          <div class="cook-order-kicker">CUSTOMER ORDER</div>
          <div class="cook-order-name">${escapeHtml(order.itemName)}</div>
          <div class="cook-order-reward">Reward: <b>${formatMoney(order.reward)}</b> + Speed Tip!</div>
        </div>
      </div>
      <div class="cook-req-label">Required Ingredients (${matchedCount}/${order.requiredIngredients.length}):</div>
      <div class="cook-req-pills">
        ${pillStates
          .map(({ id, matched }) => {
            const def = this.getIngredientDef(id);
            return `<span class="cook-req-pill${matched ? ' matched' : ''}">
              ${matched ? '✅' : def.emoji} ${escapeHtml(def.name)}
            </span>`;
          })
          .join('')}
      </div>
    `;
    leftCol.appendChild(orderCard);

    // Live Visual Creation Plate / Cup / Box
    const stageCard = document.createElement('div');
    stageCard.className = 'cook-stage-plate';
    stageCard.innerHTML = `
      <div class="cook-stage-header">
        <span>🍽️ ${escapeHtml(styleMeta.vesselLabel)}</span>
        <span class="cook-stage-count">${this.platedIngredients.length} item${this.platedIngredients.length === 1 ? '' : 's'}</span>
      </div>
    `;

    const vessel = document.createElement('div');
    vessel.className = `cook-plate-vessel vessel-${styleMeta.vessel}`;

    const stack = document.createElement('div');
    stack.className = 'cook-stack';

    if (this.platedIngredients.length === 0) {
      stack.innerHTML = `<div class="cook-empty-hint">Tap ingredients on the right to build the order! 👉</div>`;
    } else {
      this.platedIngredients.forEach((ingId, idx) => {
        const def = this.getIngredientDef(ingId);
        const layer = document.createElement('button');
        layer.type = 'button';
        layer.className = 'cook-layer';
        layer.style.setProperty('--layer-color', def.color);
        layer.title = `Click to remove ${def.name}`;
        layer.innerHTML = `<span class="cook-layer-emoji">${def.emoji}</span><span>${escapeHtml(def.name)}</span><span class="cook-layer-x">×</span>`;
        layer.addEventListener('click', () => {
          this.platedIngredients.splice(idx, 1);
          this.render();
        });
        stack.appendChild(layer);
      });
    }

    vessel.appendChild(stack);
    stageCard.appendChild(vessel);

    // Clear Plate & SERVE Buttons
    const stageBtns = document.createElement('div');
    stageBtns.className = 'cook-stage-actions';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'chunky-btn btn-dark';
    clearBtn.disabled = this.platedIngredients.length === 0;
    clearBtn.textContent = '🧹 Clear Plate';
    clearBtn.addEventListener('click', () => {
      this.platedIngredients = [];
      this.render();
    });

    const serveBtn = document.createElement('button');
    serveBtn.type = 'button';
    serveBtn.className = `chunky-btn ${allMatched ? 'btn-emerald cook-serve-ready' : 'btn-gold'}`;
    serveBtn.style.flex = '1';
    serveBtn.disabled = this.platedIngredients.length === 0;
    serveBtn.textContent = allMatched
      ? '🔥 SERVE PERFECT ORDER!'
      : '🔥 SERVE TO CUSTOMER!';
    serveBtn.addEventListener('click', () => {
      this.stopPatienceTimer();
      this.serveResult = this.callbacks.onServeOrder(
        stand.id,
        order.id,
        [...this.platedIngredients]
      );
      this.render();
    });

    stageBtns.appendChild(clearBtn);
    stageBtns.appendChild(serveBtn);
    stageCard.appendChild(stageBtns);
    leftCol.appendChild(stageCard);

    // RIGHT COLUMN: Your Ingredient Pantry Grid
    const rightCol = document.createElement('div');
    rightCol.className = 'cook-right-col';

    const pantryHeader = document.createElement('div');
    pantryHeader.className = 'cook-pantry-header';
    pantryHeader.innerHTML = `
      <span>🧺 Your Pantry</span>
      <span class="cook-wallet-pill">💵 ${formatMoney(state.money)}</span>
    `;
    rightCol.appendChild(pantryHeader);

    // Collect relevant ingredients: required first, then stand style ingredients, then any stocked extras
    const orderedIds: IngredientId[] = [];
    const seen = new Set<IngredientId>();
    const addUnique = (id: IngredientId) => {
      if (!seen.has(id)) {
        seen.add(id);
        orderedIds.push(id);
      }
    };
    order.requiredIngredients.forEach(addUnique);
    styleMeta.ingredients.forEach(addUnique);
    for (const def of this.ingredientList) {
      if (this.getStock(def.id) > 0) addUnique(def.id);
    }

    const pantryGrid = document.createElement('div');
    pantryGrid.className = 'cook-pantry-grid';

    for (const ingId of orderedIds) {
      const def = this.getIngredientDef(ingId);
      const stock = this.getStock(ingId);
      const plated = this.getPlatedCount(ingId);
      const available = Math.max(0, stock - plated);
      const isNeeded = order.requiredIngredients.includes(ingId);
      const canBuy = state.money >= def.costPerPack;

      const card = document.createElement('div');
      card.className = `cook-ing-card${isNeeded ? ' needed' : ''}${available === 0 ? ' empty' : ''}`;

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'cook-ing-add-btn';
      addBtn.disabled = available <= 0;
      addBtn.innerHTML = `
        <span class="cook-stock-badge${available === 0 ? ' out' : ''}">x${available}</span>
        <span class="cook-ing-emoji">${def.emoji}</span>
        <span class="cook-ing-name">${escapeHtml(def.name)}</span>
      `;
      addBtn.addEventListener('click', () => {
        if (available <= 0) return;
        this.platedIngredients.push(ingId);
        this.render();
      });

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = `chunky-btn cook-ing-buy-btn ${canBuy ? 'btn-sky' : 'btn-dark'}`;
      buyBtn.disabled = !canBuy;
      buyBtn.textContent = `+${def.packSize} Buy (${formatMoney(def.costPerPack)})`;
      buyBtn.addEventListener('click', () => {
        this.callbacks.onBuyIngredientPack(ingId);
        this.render();
      });

      card.appendChild(addBtn);
      card.appendChild(buyBtn);
      pantryGrid.appendChild(card);
    }

    rightCol.appendChild(pantryGrid);

    workspace.appendChild(leftCol);
    workspace.appendChild(rightCol);
    body.appendChild(workspace);
    dialog.appendChild(body);
  }

  // =========================================================================
  // MODE 2: STAND HUB MODAL (Register, Upgrades & Ingredient Pantry Shop)
  // =========================================================================
  private renderStandHubModal(dialog: HTMLDivElement): void {
    const stand = this.getCurrentStand();
    if (!stand) {
      this.close();
      return;
    }
    const state = this.callbacks.getState();
    const styleMeta = STAND_STYLE_MAP[stand.style] ?? STAND_STYLES[0];
    const upgradeCost = this.getStandUpgradeCost(stand);
    const canUpgrade = state.money >= upgradeCost;

    const header = document.createElement('div');
    header.className = 'modal-header header-emerald';
    header.innerHTML = `
      <h2 class="modal-title">${escapeHtml(stand.emoji)} ${escapeHtml(stand.name)} — Stand Hub</h2>
    `;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'modal-close-btn';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => this.close());
    header.appendChild(closeBtn);
    dialog.appendChild(header);

    const body = document.createElement('div');
    body.className = 'modal-body';

    if (this.hubFlashMsg) {
      const flash = document.createElement('div');
      flash.className = 'result-callout';
      flash.style.marginTop = '0';
      flash.style.marginBottom = '14px';
      flash.textContent = this.hubFlashMsg;
      body.appendChild(flash);
    }

    // Stand Stats Strip
    const statsGrid = document.createElement('div');
    statsGrid.className = 'stats-grid';
    statsGrid.innerHTML = `
      <div class="stat-box">
        <div class="stat-val">Lv.${stand.level}</div>
        <div class="stat-lbl">Stand Level</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${renderStars(stand.rating)}</div>
        <div class="stat-lbl">Customer Rating</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${stand.ordersServed}</div>
        <div class="stat-lbl">Orders Served</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${formatMoney(stand.registerCash)}</div>
        <div class="stat-lbl">Register Tips</div>
      </div>
    `;
    body.appendChild(statsGrid);

    // Primary Stand Actions
    const actionRow = document.createElement('div');
    actionRow.className = 'cook-hub-actions';

    const collectBtn = document.createElement('button');
    collectBtn.type = 'button';
    collectBtn.className = `chunky-btn ${stand.registerCash > 0 ? 'btn-gold' : 'btn-dark'}`;
    collectBtn.disabled = stand.registerCash <= 0;
    collectBtn.textContent = `💰 Collect Register Tips (${formatMoney(stand.registerCash)})`;
    collectBtn.addEventListener('click', () => {
      const collected = this.callbacks.onCollectRegister(stand.id);
      const amt = typeof collected === 'number' ? collected : stand.registerCash;
      this.hubFlashMsg = `💰 Collected ${formatMoney(amt)} from the register!`;
      this.render();
    });

    const upgradeBtn = document.createElement('button');
    upgradeBtn.type = 'button';
    upgradeBtn.className = `chunky-btn ${canUpgrade ? 'btn-purple' : 'btn-dark'}`;
    upgradeBtn.disabled = !canUpgrade;
    upgradeBtn.textContent = `⬆️ Upgrade to Lv.${stand.level + 1} (${formatMoney(upgradeCost)})`;
    upgradeBtn.addEventListener('click', () => {
      this.callbacks.onUpgradeStand(stand.id);
      this.hubFlashMsg = `⬆️ Upgraded ${stand.name}! Bigger tips & faster customers!`;
      this.render();
    });

    actionRow.appendChild(collectBtn);
    actionRow.appendChild(upgradeBtn);
    body.appendChild(actionRow);

    // Ingredient Pantry Restock Shop
    const standIngIds = styleMeta.ingredients;
    const totalRestockCost = standIngIds.reduce(
      (sum, id) => sum + this.getIngredientDef(id).costPerPack,
      0
    );
    const canRestockAll = state.money >= totalRestockCost;

    const shopHeader = document.createElement('div');
    shopHeader.className = 'cook-hub-shop-head';
    shopHeader.innerHTML = `
      <div class="modal-section-title" style="margin:0;">🧺 Ingredient Pantry Restock (${formatMoney(state.money)})</div>
    `;

    const restockAllBtn = document.createElement('button');
    restockAllBtn.type = 'button';
    restockAllBtn.className = `chunky-btn ${canRestockAll ? 'btn-emerald' : 'btn-dark'}`;
    restockAllBtn.disabled = !canRestockAll;
    restockAllBtn.textContent = `📦 Restock All for This Stand (${formatMoney(totalRestockCost)})`;
    restockAllBtn.addEventListener('click', () => {
      if (this.callbacks.onRestockAllForStand) {
        this.callbacks.onRestockAllForStand(stand.id, standIngIds);
      } else {
        for (const id of standIngIds) {
          this.callbacks.onBuyIngredientPack(id);
        }
      }
      this.hubFlashMsg = `📦 Restocked +5 of every ingredient for ${stand.name}!`;
      this.render();
    });

    shopHeader.appendChild(restockAllBtn);
    body.appendChild(shopHeader);

    const displayIds: IngredientId[] = this.showAllHubIngredients
      ? this.ingredientList.map((i) => i.id)
      : standIngIds;

    const grid = document.createElement('div');
    grid.className = 'cook-pantry-grid hub-grid';

    for (const ingId of displayIds) {
      const def = this.getIngredientDef(ingId);
      const stock = this.getStock(ingId);
      const canBuy = state.money >= def.costPerPack;

      const card = document.createElement('div');
      card.className = `cook-ing-card${standIngIds.includes(ingId) ? ' needed' : ''}`;
      card.innerHTML = `
        <div class="cook-hub-ing-top">
          <span class="cook-ing-emoji">${def.emoji}</span>
          <div>
            <div class="cook-ing-name">${escapeHtml(def.name)}</div>
            <div class="cook-hub-stock">In Stock: <b>x${stock}</b></div>
          </div>
        </div>
      `;

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = `chunky-btn cook-ing-buy-btn ${canBuy ? 'btn-sky' : 'btn-dark'}`;
      buyBtn.disabled = !canBuy;
      buyBtn.textContent = `+${def.packSize} Buy (${formatMoney(def.costPerPack)})`;
      buyBtn.addEventListener('click', () => {
        this.callbacks.onBuyIngredientPack(ingId);
        this.hubFlashMsg = `Bought +${def.packSize} ${def.name}!`;
        this.render();
      });

      card.appendChild(buyBtn);
      grid.appendChild(card);
    }

    body.appendChild(grid);

    // Toggle all 20 ingredients
    const toggleWrap = document.createElement('div');
    toggleWrap.style.cssText = 'margin-top:12px;text-align:center;';
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'modal-tab-btn';
    toggleBtn.textContent = this.showAllHubIngredients
      ? `Show Only ${styleMeta.name} Ingredients`
      : `Show All ${this.ingredientList.length} Global Ingredients`;
    toggleBtn.addEventListener('click', () => {
      this.showAllHubIngredients = !this.showAllHubIngredients;
      this.render();
    });
    toggleWrap.appendChild(toggleBtn);
    body.appendChild(toggleWrap);

    dialog.appendChild(body);
  }

  // =========================================================================
  // MODE 3: STAND CREATOR / BUILDER MODAL (8 Stand Styles + Custom Name!)
  // =========================================================================
  private renderStandCreatorModal(dialog: HTMLDivElement): void {
    const selectedMeta = STAND_STYLE_MAP[this.selectedStyle] ?? STAND_STYLES[0];

    const header = document.createElement('div');
    header.className = 'modal-header';
    header.innerHTML = `
      <h2 class="modal-title">🏪 Build & Place Your Own Stand!</h2>
    `;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'modal-close-btn';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => this.close());
    header.appendChild(closeBtn);
    dialog.appendChild(header);

    const body = document.createElement('div');
    body.className = 'modal-body';

    const intro = document.createElement('div');
    intro.className = 'modal-section-title';
    intro.textContent = '1️⃣ Pick a Stand Style (All 8 Styles!):';
    body.appendChild(intro);

    const styleGrid = document.createElement('div');
    styleGrid.className = 'stand-style-grid';

    for (const st of STAND_STYLES) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `stand-style-card${st.style === this.selectedStyle ? ' selected' : ''}`;
      card.style.setProperty('--stand-accent', st.accentColor);
      card.innerHTML = `
        <div class="stand-style-emoji">${st.emoji}</div>
        <div class="stand-style-name">${escapeHtml(st.name)}</div>
        <div class="stand-style-tag">${escapeHtml(st.tagline)}</div>
      `;
      card.addEventListener('click', () => {
        const nameInput = body.querySelector('#stand-custom-name') as HTMLInputElement | null;
        if (nameInput) this.draftStandName = nameInput.value;
        this.selectedStyle = st.style;
        this.render();
      });
      styleGrid.appendChild(card);
    }
    body.appendChild(styleGrid);

    // Step 2: Name your stand & place in 3D world!
    const form = document.createElement('form');
    form.className = 'custom-biz-form';
    form.style.marginTop = '16px';
    form.innerHTML = `
      <div class="modal-section-title" style="margin:0;">2️⃣ Name Your ${selectedMeta.emoji} ${escapeHtml(selectedMeta.name)}:</div>
      <input
        type="text"
        id="stand-custom-name"
        class="game-input"
        maxlength="32"
        placeholder="${escapeHtml(selectedMeta.defaultName)}"
        value="${escapeHtml(this.draftStandName)}"
      />
      <div style="font-size:12px;font-weight:800;color:#bae6fd;">
        Menu Ingredients: ${selectedMeta.ingredients
          .map((id) => {
            const def = this.getIngredientDef(id);
            return `${def.emoji} ${def.name}`;
          })
          .join(' • ')}
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:4px;">
        <button type="submit" class="chunky-btn btn-emerald" style="font-size:16px;padding:11px 22px;">
          📍 Place in World!
        </button>
        <span style="font-size:12px;font-weight:700;color:#e2e8f0;">
          Walk anywhere in Boomtown to aim, rotate with [Q/R], and place!
        </span>
      </div>
    `;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameInput = form.querySelector('#stand-custom-name') as HTMLInputElement;
      const finalName = nameInput.value.trim() || selectedMeta.defaultName;
      const chosenStyle = this.selectedStyle;
      const chosenEmoji = selectedMeta.emoji;
      this.close();
      this.callbacks.onStartStandPlacement(finalName, chosenStyle, chosenEmoji);
    });

    body.appendChild(form);
    dialog.appendChild(body);
  }
}

/**
 * Convenience helper to open the Stand Builder / Creator modal directly inside a container.
 */
export function openStandBuilderModal(
  container: HTMLElement,
  onStartStandPlacement: (name: string, style: StandStyle, emoji: string) => void,
  onModalChange?: (isOpen: boolean) => void
): CookingModal {
  const modal = new CookingModal(container, {
    getState: () => ({} as GameState),
    onServeOrder: () => ({
      success: false,
      perfect: false,
      reward: 0,
      tip: 0,
      newRating: 5,
    }),
    onBuyIngredientPack: () => false,
    onCollectRegister: () => 0,
    onUpgradeStand: () => false,
    onStartStandPlacement,
    onModalChange,
  });
  modal.openStandCreator();
  return modal;
}
