import type {
  BusinessDef,
  BusinessId,
  CEODef,
  EndingDef,
  EndingId,
  GameState,
  SecretPathwayDef,
  ShopCategory,
  ShopItemDef,
  ToolDef,
  ToolId,
} from '../types/game';
import { formatMoney } from './HUDManager';

export interface ModalCatalog {
  tools: ToolDef[];
  businesses: BusinessDef[];
  shopItems: ShopItemDef[];
  ceos: CEODef[];
  endings: EndingDef[];
  pathways: SecretPathwayDef[];
}

export interface PitchResult {
  success: boolean;
  funding: number;
  response: string;
}

export interface AmbushResult {
  outcome: string;
  cashDelta: number;
  escaped: boolean;
}

export interface ModalCallbacks {
  getState: () => GameState;
  getBusinessCost: (id: BusinessId) => number;
  getBusinessIncome: (id: BusinessId) => number;
  getCustomBusinessUpgradeCost: (id: string) => number;
  getToolUpgradeCost: (id: ToolId) => number;
  hasEmpItem: () => boolean;
  onBuyBusiness: (id: BusinessId) => void;
  onCreateCustomBusiness: (name: string, idea: string, emoji: string) => void;
  onUpgradeCustomBusiness: (id: string) => void;
  onUpgradeTool: (id: ToolId) => void;
  onBuyShopItem: (itemId: string) => void;
  onPitchCEO: (
    ceoId: string,
    businessKey: string,
    style: 'bold' | 'smart' | 'creative'
  ) => PitchResult;
  onSyndicateChoice: (choice: 'emp' | 'dodge' | 'bribe') => AmbushResult;
  onReplayEnding: (endingId: EndingId) => void;
  onSaveGame: () => void;
  onResetGame: () => void;
  onModalChange?: (isOpen: boolean) => void;
}

type ActiveModalType =
  | null
  | 'businesses'
  | 'shop'
  | 'ceo'
  | 'ambush'
  | 'endings'
  | 'settings';

const CUSTOM_EMOJIS = [
  '🚀', '🍕', '🎮', '🤖', '🍩', '🛸', '💎', '🦖',
  '🎸', '🍦', '🏰', '⚡', '🐉', '🎨', '🧁', '🌟',
];

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPlayTime(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${s}s`;
  if (mins > 0) return `${mins}m ${s}s`;
  return `${s}s`;
}

export class ModalManager {
  private container: HTMLElement;
  private catalog: ModalCatalog;
  private callbacks: ModalCallbacks;

  private activeModal: ActiveModalType = null;
  private activeShopTab: ShopCategory = 'upgrade';
  private activeEndingsTab: 'endings' | 'pathways' = 'endings';
  private activeCeoId: string | null = null;
  private lastPitchResult: PitchResult | null = null;
  private lastAmbushResult: AmbushResult | null = null;
  private selectedCustomEmoji = CUSTOM_EMOJIS[0];
  private confirmResetStep = false;
  private saveFlash = false;

  constructor(
    container: HTMLElement,
    catalog: ModalCatalog,
    callbacks: ModalCallbacks
  ) {
    this.container = container;
    this.catalog = catalog;
    this.callbacks = callbacks;

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.activeModal !== null) {
        if (this.activeModal === 'ambush' && !this.lastAmbushResult) {
          return; // Must resolve ambush first
        }
        e.preventDefault();
        this.close();
      }
    });
  }

  public isOpen(): boolean {
    return this.activeModal !== null;
  }

  public isTypingInInput(): boolean {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select';
  }

  public close(): void {
    if (this.activeModal === null) return;
    this.activeModal = null;
    this.lastPitchResult = null;
    this.lastAmbushResult = null;
    this.confirmResetStep = false;
    this.saveFlash = false;
    this.container.innerHTML = '';
    this.callbacks.onModalChange?.(false);
  }

  public openBusinesses(): void {
    this.activeModal = 'businesses';
    this.render();
    this.callbacks.onModalChange?.(true);
  }

  public openShop(initialTab: ShopCategory = 'upgrade'): void {
    this.activeShopTab = initialTab;
    this.activeModal = 'shop';
    this.render();
    this.callbacks.onModalChange?.(true);
  }

  public openCEOPitch(ceoId: string): void {
    this.activeCeoId = ceoId;
    this.lastPitchResult = null;
    this.activeModal = 'ceo';
    this.render();
    this.callbacks.onModalChange?.(true);
  }

  public openSyndicateAmbush(): void {
    this.lastAmbushResult = null;
    this.activeModal = 'ambush';
    this.render();
    this.callbacks.onModalChange?.(true);
  }

  public openEndings(): void {
    this.activeModal = 'endings';
    this.render();
    this.callbacks.onModalChange?.(true);
  }

  public openSettings(): void {
    this.confirmResetStep = false;
    this.saveFlash = false;
    this.activeModal = 'settings';
    this.render();
    this.callbacks.onModalChange?.(true);
  }

  public refresh(): void {
    if (this.activeModal !== null && !this.isTypingInInput()) {
      this.render();
    }
  }

  private render(): void {
    this.container.innerHTML = '';
    if (!this.activeModal) return;

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        if (this.activeModal === 'ambush' && !this.lastAmbushResult) return;
        this.close();
      }
    });

    const dialog = document.createElement('div');
    dialog.className = 'modal-dialog';

    switch (this.activeModal) {
      case 'businesses':
        this.renderBusinessesModal(dialog);
        break;
      case 'shop':
        this.renderShopModal(dialog);
        break;
      case 'ceo':
        this.renderCEOModal(dialog);
        break;
      case 'ambush':
        this.renderAmbushModal(dialog);
        break;
      case 'endings':
        this.renderEndingsModal(dialog);
        break;
      case 'settings':
        this.renderSettingsModal(dialog);
        break;
    }

    backdrop.appendChild(dialog);
    this.container.appendChild(backdrop);
  }

  private buildHeader(
    title: string,
    headerClass = '',
    allowClose = true
  ): HTMLDivElement {
    const header = document.createElement('div');
    header.className = `modal-header ${headerClass}`;
    header.innerHTML = `<h2 class="modal-title">${title}</h2>`;
    if (allowClose) {
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'modal-close-btn';
      closeBtn.textContent = '✕';
      closeBtn.addEventListener('click', () => this.close());
      header.appendChild(closeBtn);
    }
    return header;
  }

  // =========================================================================
  // 1. BUSINESSES MODAL (8 Core + Custom Businesses + Create Your Own!)
  // =========================================================================
  private renderBusinessesModal(dialog: HTMLDivElement): void {
    const state = this.callbacks.getState();
    dialog.appendChild(
      this.buildHeader(
        `🏢 Your Business Empire — ${formatMoney(state.money)}`,
        'header-emerald'
      )
    );

    const body = document.createElement('div');
    body.className = 'modal-body';

    // Core Businesses Grid
    const coreTitle = document.createElement('div');
    coreTitle.className = 'modal-section-title';
    coreTitle.textContent = '🏙️ Boomtown Core Businesses';
    body.appendChild(coreTitle);

    const grid = document.createElement('div');
    grid.className = 'modal-grid';

    for (const biz of this.catalog.businesses) {
      const lvl = state.businessLevels[biz.id] ?? 0;
      const cost = this.callbacks.getBusinessCost(biz.id);
      const income = this.callbacks.getBusinessIncome(biz.id);
      const canAfford = state.money >= cost;
      const synergyTool = biz.synergyTool
        ? this.catalog.tools.find((t) => t.id === biz.synergyTool)
        : undefined;

      const card = document.createElement('div');
      card.className = `item-card${lvl > 0 ? ' owned' : ''}`;

      let careerHtml = '';
      if (biz.careerEnding && biz.careerEndingLevel) {
        const pct = Math.min(100, Math.round((lvl / biz.careerEndingLevel) * 100));
        careerHtml = `
          <div style="margin-top:2px;">
            <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;color:#ffe066;">
              <span>🏆 Career Ending Progress</span>
              <span>Lv.${lvl}/${biz.careerEndingLevel}</span>
            </div>
            <div class="hud-progress-track" style="height:8px;margin-top:3px;">
              <div class="hud-progress-fill" style="width:${pct}%"></div>
            </div>
          </div>
        `;
      }

      card.innerHTML = `
        <div class="item-card-top">
          <div class="item-emoji" style="border:2px solid ${biz.accentColor}">${biz.emoji}</div>
          <div style="flex:1">
            <div class="item-title">${escapeHtml(biz.name)}</div>
            <div class="item-sub">${escapeHtml(biz.tagline)}</div>
          </div>
        </div>
        <div class="item-badges">
          <span class="mini-badge emerald">Lv.${lvl}</span>
          <span class="mini-badge gold">+${formatMoney(income)}/s</span>
          ${
            synergyTool
              ? `<span class="mini-badge purple">${synergyTool.emoji} ${synergyTool.name} Synergy</span>`
              : ''
          }
        </div>
        ${careerHtml}
      `;

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = `chunky-btn ${canAfford ? 'btn-gold' : 'btn-dark'}`;
      buyBtn.style.width = '100%';
      buyBtn.style.marginTop = 'auto';
      buyBtn.disabled = !canAfford;
      buyBtn.textContent =
        lvl === 0
          ? `Buy Business • ${formatMoney(cost)}`
          : `Upgrade Lv.${lvl + 1} • ${formatMoney(cost)}`;
      buyBtn.addEventListener('click', () => {
        this.callbacks.onBuyBusiness(biz.id);
        this.render();
      });

      card.appendChild(buyBtn);
      grid.appendChild(card);
    }
    body.appendChild(grid);

    // Custom Businesses Owned
    if (state.customBusinesses.length > 0) {
      const customTitle = document.createElement('div');
      customTitle.className = 'modal-section-title';
      customTitle.textContent = `✨ Your Custom Startups (${state.customBusinesses.length})`;
      body.appendChild(customTitle);

      const customGrid = document.createElement('div');
      customGrid.className = 'modal-grid';

      for (const cb of state.customBusinesses) {
        const upgCost = this.callbacks.getCustomBusinessUpgradeCost(cb.id);
        const canAfford = state.money >= upgCost;
        const cbIncome = cb.baseIncomePerSec * cb.level;

        const card = document.createElement('div');
        card.className = 'item-card owned';
        card.innerHTML = `
          <div class="item-card-top">
            <div class="item-emoji">${escapeHtml(cb.emoji)}</div>
            <div style="flex:1">
              <div class="item-title">${escapeHtml(cb.name)}</div>
              <div class="item-sub">${escapeHtml(cb.idea)}</div>
            </div>
          </div>
          <div class="item-badges">
            <span class="mini-badge emerald">Lv.${cb.level}</span>
            <span class="mini-badge gold">+${formatMoney(cbIncome)}/s</span>
            <span class="mini-badge purple">CEO Funded: ${formatMoney(cb.totalFundingReceived)}</span>
          </div>
        `;

        const upgBtn = document.createElement('button');
        upgBtn.type = 'button';
        upgBtn.className = `chunky-btn ${canAfford ? 'btn-emerald' : 'btn-dark'}`;
        upgBtn.style.width = '100%';
        upgBtn.style.marginTop = 'auto';
        upgBtn.disabled = !canAfford;
        upgBtn.textContent = `Upgrade Lv.${cb.level + 1} • ${formatMoney(upgCost)}`;
        upgBtn.addEventListener('click', () => {
          this.callbacks.onUpgradeCustomBusiness(cb.id);
          this.render();
        });
        card.appendChild(upgBtn);
        customGrid.appendChild(card);
      }

      body.appendChild(customGrid);
    }

    // Create Your Own Business Form!
    const createTitle = document.createElement('div');
    createTitle.className = 'modal-section-title';
    createTitle.textContent = '💡 Create Your Own Business! (Pitch it to CEOs!)';
    body.appendChild(createTitle);

    const form = document.createElement('form');
    form.className = 'custom-biz-form';
    form.innerHTML = `
      <div class="form-row">
        <input type="text" id="cb-name" class="game-input" maxlength="28" placeholder="Business Name (e.g. Turbo Taco Bots)" required />
        <input type="text" id="cb-idea" class="game-input" maxlength="70" placeholder="Your Big Idea (e.g. Flying robots deliver tacos!)" required />
      </div>
      <div style="font-size:12px;font-weight:800;color:#e9d5ff;">Pick a Logo Emoji:</div>
      <div class="emoji-picker" id="cb-emoji-picker"></div>
      <button type="submit" class="chunky-btn btn-purple" style="align-self:flex-start;">
        🚀 Launch My Business!
      </button>
    `;

    const picker = form.querySelector('#cb-emoji-picker') as HTMLDivElement;
    for (const em of CUSTOM_EMOJIS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `emoji-choice${em === this.selectedCustomEmoji ? ' selected' : ''}`;
      btn.textContent = em;
      btn.addEventListener('click', () => {
        this.selectedCustomEmoji = em;
        picker
          .querySelectorAll('.emoji-choice')
          .forEach((n) => n.classList.remove('selected'));
        btn.classList.add('selected');
      });
      picker.appendChild(btn);
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameInput = form.querySelector('#cb-name') as HTMLInputElement;
      const ideaInput = form.querySelector('#cb-idea') as HTMLInputElement;
      const name = nameInput.value.trim();
      const idea = ideaInput.value.trim();
      if (!name || !idea) return;
      this.callbacks.onCreateCustomBusiness(name, idea, this.selectedCustomEmoji);
      this.render();
    });

    body.appendChild(form);
    dialog.appendChild(body);
  }

  // =========================================================================
  // 2. SHOP MODAL (Upgrades, Helpers, Defense, Secret Items)
  // =========================================================================
  private renderShopModal(dialog: HTMLDivElement): void {
    const state = this.callbacks.getState();
    dialog.appendChild(
      this.buildHeader(`🛒 Boomtown Mega Shop — ${formatMoney(state.money)}`, 'header-gold')
    );

    const body = document.createElement('div');
    body.className = 'modal-body';

    const tabs: { id: ShopCategory; label: string }[] = [
      { id: 'upgrade', label: '⚡ Upgrades & Tools' },
      { id: 'helper', label: '🤖 Helpers' },
      { id: 'defense', label: '🛡️ Defense' },
      { id: 'secret', label: '🔮 Secret Items' },
    ];

    const tabBar = document.createElement('div');
    tabBar.className = 'modal-tabs';
    for (const t of tabs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `modal-tab-btn${this.activeShopTab === t.id ? ' active' : ''}`;
      btn.textContent = t.label;
      btn.addEventListener('click', () => {
        this.activeShopTab = t.id;
        this.render();
      });
      tabBar.appendChild(btn);
    }
    body.appendChild(tabBar);

    // Tool Upgrades quick section on the Upgrades tab
    if (this.activeShopTab === 'upgrade') {
      const toolHeader = document.createElement('div');
      toolHeader.className = 'modal-section-title';
      toolHeader.textContent = '🛠️ Upgrade Your 4 Tools (Max Lv.10)';
      body.appendChild(toolHeader);

      const toolGrid = document.createElement('div');
      toolGrid.className = 'modal-grid';
      toolGrid.style.marginBottom = '16px';

      for (const tool of this.catalog.tools) {
        const lvl = state.toolLevels[tool.id] ?? 1;
        const isMax = lvl >= 10;
        const cost = this.callbacks.getToolUpgradeCost(tool.id);
        const canAfford = !isMax && state.money >= cost;

        const card = document.createElement('div');
        card.className = `item-card${isMax ? ' owned' : ''}`;
        card.innerHTML = `
          <div class="item-card-top">
            <div class="item-emoji">${tool.emoji}</div>
            <div style="flex:1">
              <div class="item-title">${escapeHtml(tool.name)} (Lv.${lvl}/10)</div>
              <div class="item-sub">${escapeHtml(tool.description)}</div>
            </div>
          </div>
        `;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `chunky-btn ${isMax ? 'btn-emerald' : canAfford ? 'btn-sky' : 'btn-dark'}`;
        btn.style.width = '100%';
        btn.style.marginTop = 'auto';
        btn.disabled = isMax || !canAfford;
        btn.textContent = isMax
          ? '⭐ MAX LEVEL!'
          : `Upgrade Lv.${lvl + 1} • ${formatMoney(cost)}`;
        btn.addEventListener('click', () => {
          this.callbacks.onUpgradeTool(tool.id);
          this.render();
        });
        card.appendChild(btn);
        toolGrid.appendChild(card);
      }

      body.appendChild(toolGrid);
    }

    // Shop items for active tab
    const items = this.catalog.shopItems.filter(
      (it) => it.category === this.activeShopTab
    );

    const itemGrid = document.createElement('div');
    itemGrid.className = 'modal-grid';

    for (const item of items) {
      const owned = state.purchasedItems.includes(item.id);
      const canAfford = !owned && state.money >= item.cost;

      const badges: string[] = [];
      if (item.clickMultiplier) badges.push(`⚡ x${item.clickMultiplier} Click`);
      if (item.passiveMultiplier) badges.push(`💰 x${item.passiveMultiplier} Passive`);
      if (item.flatPassiveBonus) badges.push(`+${formatMoney(item.flatPassiveBonus)}/s`);
      if (item.defensePower) badges.push(`🛡️ +${item.defensePower} Defense`);
      if (item.speedBonus) badges.push(`👟 +${Math.round(item.speedBonus * 100)}% Speed`);

      const card = document.createElement('div');
      card.className = `item-card${owned ? ' owned' : ''}`;
      card.innerHTML = `
        <div class="item-card-top">
          <div class="item-emoji">${item.emoji}</div>
          <div style="flex:1">
            <div class="item-title">${escapeHtml(item.name)}</div>
            <div class="item-sub">${escapeHtml(item.description)}</div>
          </div>
        </div>
        <div class="item-badges">
          ${badges.map((b) => `<span class="mini-badge gold">${b}</span>`).join('')}
        </div>
        ${
          item.secretClue
            ? `<div style="font-size:12px;font-weight:800;color:#e9d5ff;background:rgba(131,56,236,0.22);padding:6px 9px;border-radius:10px;border:1.5px solid rgba(199,125,255,0.45);">🔮 ${escapeHtml(item.secretClue)}</div>`
            : ''
        }
      `;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chunky-btn ${owned ? 'btn-emerald' : canAfford ? 'btn-gold' : 'btn-dark'}`;
      btn.style.width = '100%';
      btn.style.marginTop = 'auto';
      btn.disabled = owned || !canAfford;
      btn.textContent = owned ? '✅ OWNED' : `Buy • ${formatMoney(item.cost)}`;
      btn.addEventListener('click', () => {
        this.callbacks.onBuyShopItem(item.id);
        this.render();
      });

      card.appendChild(btn);
      itemGrid.appendChild(card);
    }

    body.appendChild(itemGrid);
    dialog.appendChild(body);
  }

  // =========================================================================
  // 3. CEO PITCH MODAL
  // =========================================================================
  private renderCEOModal(dialog: HTMLDivElement): void {
    const state = this.callbacks.getState();
    const ceo: CEODef =
      this.catalog.ceos.find((c) => c.id === this.activeCeoId) ??
      this.catalog.ceos[0];

    dialog.appendChild(
      this.buildHeader(`🤝 Pitch to ${escapeHtml(ceo.name)}`, 'header-gold')
    );

    const body = document.createElement('div');
    body.className = 'modal-body';

    const cooldownUntil = state.ceoCooldowns[ceo.id] ?? 0;
    const remainingSec = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));

    const hero = document.createElement('div');
    hero.className = 'ceo-hero';
    hero.innerHTML = `
      <div class="ceo-avatar" style="background:${ceo.shirtColor}">${ceo.emoji}</div>
      <div style="flex:1">
        <div style="font-family:var(--font-display);font-size:21px;font-weight:700;">${escapeHtml(ceo.name)}</div>
        <div style="font-size:13px;font-weight:800;color:#ffe066;">${escapeHtml(ceo.title)} • ${escapeHtml(ceo.personality)}</div>
        <div style="font-size:14px;font-weight:700;color:#e2e8f0;margin-top:6px;">"${escapeHtml(ceo.greeting)}"</div>
      </div>
    `;
    body.appendChild(hero);

    // Owned core + custom business selector
    const options: { key: string; label: string }[] = [];
    for (const biz of this.catalog.businesses) {
      const lvl = state.businessLevels[biz.id] ?? 0;
      if (lvl > 0) {
        options.push({
          key: `core:${biz.id}`,
          label: `${biz.emoji} ${biz.name} (Lv.${lvl})`,
        });
      }
    }
    for (const cb of state.customBusinesses) {
      options.push({
        key: `custom:${cb.id}`,
        label: `${cb.emoji} ${cb.name} — Custom Startup (Lv.${cb.level})`,
      });
    }
    if (options.length === 0) {
      options.push({
        key: 'starter:shed',
        label: '🏚️ My Starter Shed Hustle (Buy or Create a Business for bigger funding!)',
      });
    }

    const selectWrap = document.createElement('div');
    selectWrap.innerHTML = `
      <label style="display:block;font-family:var(--font-display);font-size:15px;margin-bottom:6px;color:#bae6fd;">
        Select Business to Pitch:
      </label>
    `;
    const select = document.createElement('select');
    select.className = 'game-select';
    for (const opt of options) {
      const o = document.createElement('option');
      o.value = opt.key;
      o.textContent = opt.label;
      select.appendChild(o);
    }
    selectWrap.appendChild(select);
    body.appendChild(selectWrap);

    if (remainingSec > 0 && !this.lastPitchResult) {
      const cdBox = document.createElement('div');
      cdBox.className = 'result-callout danger';
      cdBox.innerHTML = `
        <div style="font-family:var(--font-display);font-size:18px;">⏳ ${escapeHtml(ceo.name)} is reviewing deals!</div>
        <div style="font-size:13px;font-weight:700;margin-top:4px;">Come back in ${remainingSec}s to pitch again!</div>
      `;
      body.appendChild(cdBox);
    } else if (!this.lastPitchResult) {
      const pitchHint = document.createElement('div');
      pitchHint.style.cssText =
        'font-family:var(--font-display);font-size:15px;margin-top:14px;color:#ffe066;';
      pitchHint.textContent = 'Choose Your Pitch Style:';
      body.appendChild(pitchHint);

      const btnRow = document.createElement('div');
      btnRow.className = 'pitch-buttons-row';

      const styleColors: Record<'bold' | 'smart' | 'creative', string> = {
        bold: 'btn-danger',
        smart: 'btn-sky',
        creative: 'btn-purple',
      };
      const styleEmojis: Record<'bold' | 'smart' | 'creative', string> = {
        bold: '🔥',
        smart: '🧠',
        creative: '🎨',
      };

      for (const p of ceo.pitches) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `chunky-btn ${styleColors[p.style]}`;
        btn.style.flexDirection = 'column';
        btn.style.padding = '12px 10px';
        btn.innerHTML = `
          <span style="font-size:20px;">${styleEmojis[p.style]}</span>
          <span>${p.style.toUpperCase()}</span>
          <span style="font-family:var(--font-body);font-size:11px;font-weight:800;opacity:0.9;">${escapeHtml(p.label)}</span>
        `;
        btn.addEventListener('click', () => {
          this.lastPitchResult = this.callbacks.onPitchCEO(
            ceo.id,
            select.value,
            p.style
          );
          this.render();
        });
        btnRow.appendChild(btn);
      }

      body.appendChild(btnRow);
    }

    if (this.lastPitchResult) {
      const res = this.lastPitchResult;
      const box = document.createElement('div');
      box.className = `result-callout${res.success ? '' : ' danger'}`;
      box.innerHTML = `
        <div style="font-family:var(--font-display);font-size:26px;color:${res.success ? '#ffe066' : '#ff8fa3'};">
          ${res.success ? `🎉 +${formatMoney(res.funding)} INVESTMENT!` : '😅 Pitch Passed — Try Another Style Next Time!'}
        </div>
        <div style="font-size:14px;font-weight:800;margin-top:6px;">"${escapeHtml(res.response)}"</div>
      `;
      const doneBtn = document.createElement('button');
      doneBtn.type = 'button';
      doneBtn.className = 'chunky-btn btn-emerald';
      doneBtn.style.marginTop = '12px';
      doneBtn.textContent = 'Awesome! Back to Boomtown';
      doneBtn.addEventListener('click', () => this.close());
      box.appendChild(doneBtn);
      body.appendChild(box);
    }

    dialog.appendChild(body);
  }

  // =========================================================================
  // 4. SYNDICATE AMBUSH MODAL
  // =========================================================================
  private renderAmbushModal(dialog: HTMLDivElement): void {
    const hasEmp = this.callbacks.hasEmpItem();
    dialog.appendChild(
      this.buildHeader(
        '🚨 SHADOW SYNDICATE AMBUSH!',
        'header-danger',
        !!this.lastAmbushResult
      )
    );

    const body = document.createElement('div');
    body.className = 'modal-body';

    const intro = document.createElement('div');
    intro.className = 'ceo-hero';
    intro.style.borderColor = '#ff4d6d';
    intro.innerHTML = `
      <div class="ceo-avatar" style="background:linear-gradient(135deg,#3a0ca3,#ef233c)">🕶️</div>
      <div>
        <div style="font-family:var(--font-display);font-size:20px;color:#ffd6de;">Shadow Syndicate Enforcer</div>
        <div style="font-size:14px;font-weight:700;color:#ffe3ea;margin-top:4px;">
          "Hand over a slice of your Boomtown profits, tycoon... unless you think you can outsmart us!"
        </div>
      </div>
    `;
    body.appendChild(intro);

    if (!this.lastAmbushResult) {
      const row = document.createElement('div');
      row.className = 'pitch-buttons-row';

      const empBtn = document.createElement('button');
      empBtn.type = 'button';
      empBtn.className = `chunky-btn ${hasEmp ? 'btn-sky' : 'btn-dark'}`;
      empBtn.disabled = !hasEmp;
      empBtn.style.flexDirection = 'column';
      empBtn.style.padding = '14px 10px';
      empBtn.innerHTML = `
        <span style="font-size:24px;">⚡</span>
        <span>Zap with EMP</span>
        <span style="font-size:11px;font-family:var(--font-body);">${hasEmp ? 'Win Bonus Cash!' : 'Buy EMP in Shop'}</span>
      `;
      empBtn.addEventListener('click', () => {
        this.lastAmbushResult = this.callbacks.onSyndicateChoice('emp');
        this.render();
      });

      const dodgeBtn = document.createElement('button');
      dodgeBtn.type = 'button';
      dodgeBtn.className = 'chunky-btn btn-purple';
      dodgeBtn.style.flexDirection = 'column';
      dodgeBtn.style.padding = '14px 10px';
      dodgeBtn.innerHTML = `
        <span style="font-size:24px;">🤸</span>
        <span>Outsmart / Dodge</span>
        <span style="font-size:11px;font-family:var(--font-body);">Risky Quick Escape!</span>
      `;
      dodgeBtn.addEventListener('click', () => {
        this.lastAmbushResult = this.callbacks.onSyndicateChoice('dodge');
        this.render();
      });

      const bribeBtn = document.createElement('button');
      bribeBtn.type = 'button';
      bribeBtn.className = 'chunky-btn btn-gold';
      bribeBtn.style.flexDirection = 'column';
      bribeBtn.style.padding = '14px 10px';
      bribeBtn.innerHTML = `
        <span style="font-size:24px;">💼</span>
        <span>Pay Small Bribe</span>
        <span style="font-size:11px;font-family:var(--font-body);">Safe & Instant Escape</span>
      `;
      bribeBtn.addEventListener('click', () => {
        this.lastAmbushResult = this.callbacks.onSyndicateChoice('bribe');
        this.render();
      });

      row.appendChild(empBtn);
      row.appendChild(dodgeBtn);
      row.appendChild(bribeBtn);
      body.appendChild(row);
    } else {
      const res = this.lastAmbushResult;
      const box = document.createElement('div');
      box.className = `result-callout${res.cashDelta < 0 ? ' danger' : ''}`;
      const deltaStr =
        res.cashDelta > 0
          ? `+${formatMoney(res.cashDelta)} Bounty!`
          : res.cashDelta < 0
          ? `${formatMoney(res.cashDelta)}`
          : '$0 Lost!';
      box.innerHTML = `
        <div style="font-family:var(--font-display);font-size:24px;">${deltaStr}</div>
        <div style="font-size:14px;font-weight:800;margin-top:6px;">${escapeHtml(res.outcome)}</div>
      `;
      const contBtn = document.createElement('button');
      contBtn.type = 'button';
      contBtn.className = 'chunky-btn btn-emerald';
      contBtn.style.marginTop = '12px';
      contBtn.textContent = 'Back to Action!';
      contBtn.addEventListener('click', () => this.close());
      box.appendChild(contBtn);
      body.appendChild(box);
    }

    dialog.appendChild(body);
  }

  // =========================================================================
  // 5. ENDINGS & SECRETS TRACKER MODAL
  // =========================================================================
  private renderEndingsModal(dialog: HTMLDivElement): void {
    const state = this.callbacks.getState();
    const unlockedCount = state.unlockedEndings.length;
    const totalEndings = this.catalog.endings.length;
    const discoveredCount = state.discoveredPathways.length;
    const totalPathways = this.catalog.pathways.length;

    dialog.appendChild(
      this.buildHeader(
        `🏆 Endings (${unlockedCount}/${totalEndings}) & Secrets (${discoveredCount}/${totalPathways})`,
        ''
      )
    );

    const body = document.createElement('div');
    body.className = 'modal-body';

    const tabBar = document.createElement('div');
    tabBar.className = 'modal-tabs';

    const endTab = document.createElement('button');
    endTab.type = 'button';
    endTab.className = `modal-tab-btn${this.activeEndingsTab === 'endings' ? ' active' : ''}`;
    endTab.textContent = `🎬 Endings (${unlockedCount}/${totalEndings})`;
    endTab.addEventListener('click', () => {
      this.activeEndingsTab = 'endings';
      this.render();
    });

    const pathTab = document.createElement('button');
    pathTab.type = 'button';
    pathTab.className = `modal-tab-btn${this.activeEndingsTab === 'pathways' ? ' active' : ''}`;
    pathTab.textContent = `🗺️ Secret Pathways (${discoveredCount}/${totalPathways})`;
    pathTab.addEventListener('click', () => {
      this.activeEndingsTab = 'pathways';
      this.render();
    });

    tabBar.appendChild(endTab);
    tabBar.appendChild(pathTab);
    body.appendChild(tabBar);

    if (this.activeEndingsTab === 'endings') {
      const renderGroup = (title: string, list: EndingDef[]) => {
        const h = document.createElement('div');
        h.className = 'modal-section-title';
        h.textContent = title;
        body.appendChild(h);

        const grid = document.createElement('div');
        grid.className = 'modal-grid';

        for (const end of list) {
          const unlocked = state.unlockedEndings.includes(end.id);
          const card = document.createElement('div');
          card.className = `item-card${unlocked ? ' owned' : ' locked'}`;
          card.innerHTML = `
            <div class="item-card-top">
              <div class="item-emoji" style="border:2px solid ${unlocked ? end.badgeColor : '#475569'}">
                ${unlocked ? end.emoji : '❓'}
              </div>
              <div style="flex:1">
                <div class="item-title">${unlocked ? escapeHtml(end.title) : 'Locked Ending'}</div>
                <div class="item-sub">${unlocked ? escapeHtml(end.subtitle) : `Clue: ${escapeHtml(end.clue)}`}</div>
              </div>
            </div>
          `;

          if (unlocked) {
            const watchBtn = document.createElement('button');
            watchBtn.type = 'button';
            watchBtn.className = 'chunky-btn btn-gold';
            watchBtn.style.width = '100%';
            watchBtn.style.marginTop = 'auto';
            watchBtn.textContent = '🎬 Watch / Replay Ending';
            watchBtn.addEventListener('click', () => {
              this.close();
              this.callbacks.onReplayEnding(end.id);
            });
            card.appendChild(watchBtn);
          }

          grid.appendChild(card);
        }

        body.appendChild(grid);
      };

      renderGroup(
        '⭐ Career & Wealth Endings',
        this.catalog.endings.filter((e) => e.category === 'career')
      );
      renderGroup(
        '🔮 Secret & Super-Secret Endings',
        this.catalog.endings.filter((e) => e.category === 'secret')
      );
    } else {
      const grid = document.createElement('div');
      grid.className = 'modal-grid';

      for (const p of this.catalog.pathways) {
        const found = state.discoveredPathways.includes(p.id);
        const card = document.createElement('div');
        card.className = `item-card${found ? ' owned' : ' locked'}`;
        card.innerHTML = `
          <div class="item-card-top">
            <div class="item-emoji">${found ? p.emoji : '🗺️'}</div>
            <div style="flex:1">
              <div class="item-title">${found ? escapeHtml(p.name) : 'Undiscovered Secret Pathway'}</div>
              <div class="item-sub">${found ? `✅ Discovered! (+${formatMoney(p.rewardCash)} reward)` : `Hint: ${escapeHtml(p.hint)}`}</div>
            </div>
          </div>
        `;
        grid.appendChild(card);
      }

      body.appendChild(grid);
    }

    dialog.appendChild(body);
  }

  // =========================================================================
  // 6. SETTINGS / STATS / RESET MODAL
  // =========================================================================
  private renderSettingsModal(dialog: HTMLDivElement): void {
    const state = this.callbacks.getState();
    dialog.appendChild(this.buildHeader('⚙️ Settings & Tycoon Stats', ''));

    const body = document.createElement('div');
    body.className = 'modal-body';

    const stats = [
      { label: 'Play Time', val: formatPlayTime(state.playTimeSec) },
      { label: 'Lifetime Cash', val: formatMoney(state.lifetimeEarnings) },
      { label: 'Total Work Swings', val: state.totalClicks.toLocaleString() },
      { label: 'Buildings Visited', val: `${state.buildingsVisited.length}/12` },
      { label: 'Backrooms Escapes', val: String(state.backroomsEscapes) },
      { label: 'Syndicate Defeats', val: String(state.syndicate.defeatedCount) },
    ];

    const statsGrid = document.createElement('div');
    statsGrid.className = 'stats-grid';
    for (const s of stats) {
      const box = document.createElement('div');
      box.className = 'stat-box';
      box.innerHTML = `<div class="stat-val">${s.val}</div><div class="stat-lbl">${s.label}</div>`;
      statsGrid.appendChild(box);
    }
    body.appendChild(statsGrid);

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:12px;align-items:center;';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'chunky-btn btn-emerald';
    saveBtn.textContent = this.saveFlash ? '✅ Game Saved!' : '💾 Save Game Now';
    saveBtn.addEventListener('click', () => {
      this.callbacks.onSaveGame();
      this.saveFlash = true;
      this.render();
    });
    actions.appendChild(saveBtn);

    if (!this.confirmResetStep) {
      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'chunky-btn btn-danger';
      resetBtn.textContent = '🔄 Reset / New Game';
      resetBtn.addEventListener('click', () => {
        this.confirmResetStep = true;
        this.render();
      });
      actions.appendChild(resetBtn);
    } else {
      const confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.className = 'chunky-btn btn-danger';
      confirmBtn.textContent = '⚠️ YES! Wipe Save & Start Fresh';
      confirmBtn.addEventListener('click', () => {
        this.callbacks.onResetGame();
        this.close();
      });

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'chunky-btn btn-dark';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.addEventListener('click', () => {
        this.confirmResetStep = false;
        this.render();
      });

      actions.appendChild(confirmBtn);
      actions.appendChild(cancelBtn);
    }

    body.appendChild(actions);
    dialog.appendChild(body);
  }
}
