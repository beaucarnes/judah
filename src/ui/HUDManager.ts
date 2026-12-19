import type {
  Dimension,
  GameState,
  ToolDef,
  ToolId,
  WorldInteractable,
} from '../types/game';

export interface MinimapBuilding {
  id: string;
  x: number;
  z: number;
  color: string;
  label?: string;
  isShed?: boolean;
}

export interface MinimapAgent {
  x: number;
  z: number;
}

export interface MinimapData {
  playerX: number;
  playerZ: number;
  playerRotY: number;
  worldRadius: number;
  buildings: MinimapBuilding[];
  agents: MinimapAgent[];
  goldenTicket?: { x: number; z: number } | null;
}

export interface PlacementModeCallbacks {
  onRotateLeft: () => void;
  onRotateRight: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export interface HUDCallbacks {
  onSelectTool: (toolId: ToolId) => void;
  onWorkClick: () => void;
  onInteractClick: () => void;
  onOpenBusinesses: () => void;
  onOpenShop: () => void;
  onOpenEndings: () => void;
  onOpenSettings: () => void;
  onToggleSound: () => void;
  onTeleportShed: () => void;
  onToggleMobileControls: () => void;
  onEmpZap: () => void;
  onOpenStandCreator?: () => void;
}

export function formatMoney(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  return `${sign}$${Math.floor(abs).toLocaleString()}`;
}

interface MilestoneTier {
  label: string;
  target: number;
  prev: number;
}

const MILESTONES: MilestoneTier[] = [
  { label: 'Next: $1M Millionaire', prev: 0, target: 1_000_000 },
  { label: 'Next: $1B Billionaire', prev: 1_000_000, target: 1_000_000_000 },
  { label: 'Next: $1T Trillionaire!', prev: 1_000_000_000, target: 1_000_000_000_000 },
];

export class HUDManager {
  private container: HTMLElement;
  private tools: ToolDef[];
  private callbacks: HUDCallbacks;

  // Cached DOM nodes for fast 60fps updates without thrashing DOM
  private moneyValEl!: HTMLDivElement;
  private passiveEl!: HTMLDivElement;
  private milestoneLabelEl!: HTMLSpanElement;
  private milestonePctEl!: HTMLSpanElement;
  private milestoneFillEl!: HTMLDivElement;
  private comboEl!: HTMLDivElement;
  private threatEl!: HTMLDivElement;
  private threatTextEl!: HTMLSpanElement;
  private empBtnEl!: HTMLButtonElement;

  private minimapCanvas!: HTMLCanvasElement;
  private minimapCtx!: CanvasRenderingContext2D;
  private minimapLabelEl!: HTMLDivElement;
  private endingsBtnEl!: HTMLButtonElement;
  private soundBtnEl!: HTMLButtonElement;

  private toolButtons: Map<ToolId, HTMLButtonElement> = new Map();
  private toolLevelEls: Map<ToolId, HTMLSpanElement> = new Map();

  private interactWrapEl!: HTMLDivElement;
  private interactLabelEl!: HTMLSpanElement;
  private interactSubEl!: HTMLSpanElement;

  private skydropOverlayEl!: HTMLDivElement;
  private skydropAltEl!: HTMLDivElement;
  private backroomsOverlayEl!: HTMLDivElement;
  private syndicateOverlayEl!: HTMLDivElement;
  private syndicateAlertEl!: HTMLDivElement;

  private floatingLayerEl!: HTMLDivElement;
  private toastStackEl!: HTMLDivElement;

  private placementBarEl!: HTMLDivElement;
  private placementTextEl!: HTMLDivElement;
  private placementCallbacks: PlacementModeCallbacks | null = null;

  private lastMoneyText = '';
  private lastPassiveText = '';
  private lastDimension: Dimension | null = null;

  constructor(
    container: HTMLElement,
    tools: ToolDef[],
    callbacks: HUDCallbacks
  ) {
    this.container = container;
    this.tools = tools;
    this.callbacks = callbacks;
    this.renderShell();
  }

  private renderShell(): void {
    this.container.innerHTML = '';

    // 1. Dimension Overlays
    this.skydropOverlayEl = document.createElement('div');
    this.skydropOverlayEl.className = 'dim-overlay';
    this.skydropOverlayEl.innerHTML = `
      <div class="dim-skydrop-banner">
        <div class="dim-skydrop-alt" id="hud-skydrop-alt">ALTITUDE: 1000m</div>
        <div class="dim-skydrop-sub">🪂 BRACE FOR IMPACT! LAND IN BOOMTOWN!</div>
      </div>
    `;
    this.container.appendChild(this.skydropOverlayEl);
    this.skydropAltEl = this.skydropOverlayEl.querySelector('#hud-skydrop-alt') as HTMLDivElement;

    this.backroomsOverlayEl = document.createElement('div');
    this.backroomsOverlayEl.className = 'dim-overlay dim-backrooms-overlay';
    this.backroomsOverlayEl.innerHTML = `
      <div class="dim-backrooms-banner">
        <div class="dim-backrooms-title">⚠️ THE BACKROOMS</div>
        <div class="dim-backrooms-sub">Find the EXIT... or the Secret Room 👀</div>
      </div>
    `;
    this.container.appendChild(this.backroomsOverlayEl);

    this.syndicateOverlayEl = document.createElement('div');
    this.syndicateOverlayEl.className = 'dim-overlay dim-syndicate-overlay';
    this.syndicateOverlayEl.innerHTML = `
      <div class="dim-syndicate-banner">
        <div class="dim-backrooms-title">🕶️ SHADOW SYNDICATE HQ</div>
        <div class="dim-backrooms-sub">Reach the Core to take over the Syndicate!</div>
      </div>
    `;
    this.container.appendChild(this.syndicateOverlayEl);

    // Syndicate Active Alert Banner
    this.syndicateAlertEl = document.createElement('div');
    this.syndicateAlertEl.className = 'hud-syndicate-alert';
    this.syndicateAlertEl.innerHTML = `<span>🚨</span><span>SHADOW SYNDICATE AGENTS ARE HUNTING YOU!</span>`;
    this.container.appendChild(this.syndicateAlertEl);

    // Stand Placement Mode Floating Top-Center Bar
    this.placementBarEl = document.createElement('div');
    this.placementBarEl.className = 'hud-placement-bar';
    this.placementBarEl.innerHTML = `
      <div class="hud-placement-text" id="hud-placement-text">
        📍 PLACING STAND — Walk to aim • [Q/R] Rotate • [E/Click] Place!
      </div>
      <div class="hud-placement-actions">
        <button type="button" class="chunky-btn btn-sky hud-placement-btn" id="hud-place-rot-l">↺ Rotate</button>
        <button type="button" class="chunky-btn btn-sky hud-placement-btn" id="hud-place-rot-r">↻ Rotate</button>
        <button type="button" class="chunky-btn btn-emerald hud-placement-btn" id="hud-place-confirm">✅ Place Here</button>
        <button type="button" class="chunky-btn btn-danger hud-placement-btn" id="hud-place-cancel">✕ Cancel</button>
      </div>
    `;
    this.container.appendChild(this.placementBarEl);
    this.placementTextEl = this.placementBarEl.querySelector('#hud-placement-text') as HTMLDivElement;
    (this.placementBarEl.querySelector('#hud-place-rot-l') as HTMLButtonElement).addEventListener(
      'click',
      () => this.placementCallbacks?.onRotateLeft()
    );
    (this.placementBarEl.querySelector('#hud-place-rot-r') as HTMLButtonElement).addEventListener(
      'click',
      () => this.placementCallbacks?.onRotateRight()
    );
    (this.placementBarEl.querySelector('#hud-place-confirm') as HTMLButtonElement).addEventListener(
      'click',
      () => this.placementCallbacks?.onConfirm()
    );
    (this.placementBarEl.querySelector('#hud-place-cancel') as HTMLButtonElement).addEventListener(
      'click',
      () => this.placementCallbacks?.onCancel()
    );

    // 2. Top-Left Panel
    const topLeft = document.createElement('div');
    topLeft.className = 'hud-top-left';

    const moneyPanel = document.createElement('div');
    moneyPanel.className = 'hud-card hud-money-panel';
    moneyPanel.innerHTML = `
      <div class="hud-money-row">
        <div class="hud-money-value" id="hud-money-val">$0</div>
        <div class="hud-passive-badge" id="hud-passive-val">+$0/s</div>
      </div>
      <div class="hud-milestone-wrap">
        <div class="hud-milestone-header">
          <span id="hud-ms-label">Shed → $1M Millionaire</span>
          <span id="hud-ms-pct">0%</span>
        </div>
        <div class="hud-progress-track">
          <div class="hud-progress-fill" id="hud-ms-fill"></div>
        </div>
      </div>
    `;
    topLeft.appendChild(moneyPanel);

    const statusRow = document.createElement('div');
    statusRow.className = 'hud-status-row';

    this.comboEl = document.createElement('div');
    this.comboEl.className = 'hud-combo-badge';
    this.comboEl.textContent = '🔥 x1.0 COMBO!';
    statusRow.appendChild(this.comboEl);

    this.threatEl = document.createElement('div');
    this.threatEl.className = 'hud-threat-badge';
    this.threatTextEl = document.createElement('span');
    this.threatTextEl.textContent = '🕶️ Threat: 0/5';
    this.threatEl.appendChild(this.threatTextEl);

    this.empBtnEl = document.createElement('button');
    this.empBtnEl.type = 'button';
    this.empBtnEl.className = 'chunky-btn btn-sky hud-emp-btn';
    this.empBtnEl.textContent = '⚡ EMP';
    this.empBtnEl.style.display = 'none';
    this.empBtnEl.addEventListener('click', () => this.callbacks.onEmpZap());
    this.threatEl.appendChild(this.empBtnEl);

    statusRow.appendChild(this.threatEl);
    topLeft.appendChild(statusRow);
    this.container.appendChild(topLeft);

    this.moneyValEl = moneyPanel.querySelector('#hud-money-val') as HTMLDivElement;
    this.passiveEl = moneyPanel.querySelector('#hud-passive-val') as HTMLDivElement;
    this.milestoneLabelEl = moneyPanel.querySelector('#hud-ms-label') as HTMLSpanElement;
    this.milestonePctEl = moneyPanel.querySelector('#hud-ms-pct') as HTMLSpanElement;
    this.milestoneFillEl = moneyPanel.querySelector('#hud-ms-fill') as HTMLDivElement;

    // 3. Top-Right Panel (Minimap + Quick Action Buttons)
    const topRight = document.createElement('div');
    topRight.className = 'hud-top-right';

    const mapFrame = document.createElement('div');
    mapFrame.className = 'hud-minimap-frame';
    this.minimapCanvas = document.createElement('canvas');
    this.minimapCanvas.className = 'hud-minimap-canvas';
    this.minimapCanvas.width = 240;
    this.minimapCanvas.height = 240;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.minimapLabelEl = document.createElement('div');
    this.minimapLabelEl.className = 'hud-minimap-label';
    this.minimapLabelEl.textContent = 'BOOMTOWN MAP';
    mapFrame.appendChild(this.minimapCanvas);
    mapFrame.appendChild(this.minimapLabelEl);
    topRight.appendChild(mapFrame);

    const quickGrid = document.createElement('div');
    quickGrid.className = 'hud-quick-grid';

    const standBtn = this.makeBtn(
      '🏪 Place Stand (G)',
      'btn-stand hud-quick-btn hud-place-stand-btn',
      () => this.callbacks.onOpenStandCreator?.()
    );
    const bizBtn = this.makeBtn('🏢 Biz (B)', 'btn-emerald hud-quick-btn', () =>
      this.callbacks.onOpenBusinesses()
    );
    const shopBtn = this.makeBtn('🛒 Shop (P)', 'btn-gold hud-quick-btn', () =>
      this.callbacks.onOpenShop()
    );
    this.endingsBtnEl = this.makeBtn('🏆 0/15', 'btn-purple hud-quick-btn', () =>
      this.callbacks.onOpenEndings()
    );
    const shedBtn = this.makeBtn('🏚️ Shed', 'btn-sky hud-quick-btn', () =>
      this.callbacks.onTeleportShed()
    );

    quickGrid.appendChild(standBtn);
    quickGrid.appendChild(bizBtn);
    quickGrid.appendChild(shopBtn);
    quickGrid.appendChild(this.endingsBtnEl);
    quickGrid.appendChild(shedBtn);
    topRight.appendChild(quickGrid);

    const iconRow = document.createElement('div');
    iconRow.className = 'hud-icon-row';

    this.soundBtnEl = this.makeBtn('🔊', 'btn-dark hud-icon-btn', () =>
      this.callbacks.onToggleSound()
    );
    this.soundBtnEl.title = 'Toggle Sound';

    const touchBtn = this.makeBtn('🎮', 'btn-dark hud-icon-btn', () =>
      this.callbacks.onToggleMobileControls()
    );
    touchBtn.title = 'Toggle Touch Controls';

    const settingsBtn = this.makeBtn('⚙️', 'btn-dark hud-icon-btn', () =>
      this.callbacks.onOpenSettings()
    );
    settingsBtn.title = 'Settings & Stats';

    iconRow.appendChild(this.soundBtnEl);
    iconRow.appendChild(touchBtn);
    iconRow.appendChild(settingsBtn);
    topRight.appendChild(iconRow);

    this.container.appendChild(topRight);

    // 4. Center-Bottom Interaction Prompt
    this.interactWrapEl = document.createElement('div');
    this.interactWrapEl.className = 'hud-interact-prompt';
    const interactPill = document.createElement('button');
    interactPill.type = 'button';
    interactPill.className = 'hud-interact-pill';
    interactPill.innerHTML = `
      <span class="hud-interact-key">E</span>
      <span id="hud-interact-label">Interact</span>
      <span class="hud-interact-sub" id="hud-interact-sub"></span>
    `;
    interactPill.addEventListener('click', () => this.callbacks.onInteractClick());
    this.interactWrapEl.appendChild(interactPill);
    this.container.appendChild(this.interactWrapEl);

    this.interactLabelEl = interactPill.querySelector('#hud-interact-label') as HTMLSpanElement;
    this.interactSubEl = interactPill.querySelector('#hud-interact-sub') as HTMLSpanElement;

    // 5. Bottom-Center 4-Tool Hotbar + Big WORK / SWING Button
    const bottomCenter = document.createElement('div');
    bottomCenter.className = 'hud-bottom-center';

    const hotbar = document.createElement('div');
    hotbar.className = 'hud-card hud-hotbar';

    this.tools.forEach((tool, idx) => {
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = 'hud-tool-slot';
      slot.title = `${tool.name}: ${tool.description}`;
      slot.innerHTML = `
        <span class="hud-tool-key">${idx + 1}</span>
        <span class="hud-tool-lvl" data-lvl>Lv.1</span>
        <span class="hud-tool-emoji">${tool.emoji}</span>
        <span class="hud-tool-name">${tool.name}</span>
      `;
      slot.addEventListener('click', () => this.callbacks.onSelectTool(tool.id));
      hotbar.appendChild(slot);
      this.toolButtons.set(tool.id, slot);
      this.toolLevelEls.set(tool.id, slot.querySelector('[data-lvl]') as HTMLSpanElement);
    });

    const workBtn = document.createElement('button');
    workBtn.type = 'button';
    workBtn.className = 'chunky-btn hud-work-btn';
    workBtn.innerHTML = `<span>⚡ WORK!</span><span class="hud-work-sub">Click / F</span>`;
    workBtn.addEventListener('click', () => this.callbacks.onWorkClick());

    bottomCenter.appendChild(hotbar);
    bottomCenter.appendChild(workBtn);
    this.container.appendChild(bottomCenter);

    // 6. Floating Cash & Toast Layers
    this.floatingLayerEl = document.createElement('div');
    this.floatingLayerEl.className = 'floating-cash-layer';
    this.container.appendChild(this.floatingLayerEl);

    this.toastStackEl = document.createElement('div');
    this.toastStackEl.className = 'toast-stack';
    this.container.appendChild(this.toastStackEl);
  }

  private makeBtn(
    text: string,
    classes: string,
    onClick: () => void
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chunky-btn ${classes}`;
    btn.textContent = text;
    btn.addEventListener('click', onClick);
    return btn;
  }

  public update(
    state: GameState,
    interactable: WorldInteractable | null,
    dimension: Dimension,
    altitude: number,
    minimapData: MinimapData,
    passivePerSec = 0,
    hasEmp = false
  ): void {
    // Money
    const moneyText = formatMoney(state.money);
    if (moneyText !== this.lastMoneyText) {
      this.moneyValEl.textContent = moneyText;
      this.lastMoneyText = moneyText;
    }

    const passiveText = `+${formatMoney(passivePerSec)}/s`;
    if (passiveText !== this.lastPassiveText) {
      this.passiveEl.textContent = passiveText;
      this.lastPassiveText = passiveText;
    }

    // Milestone progress (Shed -> $1M -> $1B -> $1T)
    const wealth = Math.max(state.money, state.lifetimeEarnings);
    if (wealth >= 1_000_000_000_000) {
      this.milestoneLabelEl.textContent = '👑 TRILLIONAIRE ACHIEVED!';
      this.milestonePctEl.textContent = '100%';
      this.milestoneFillEl.style.width = '100%';
    } else {
      const tier =
        MILESTONES.find((m) => wealth < m.target) ?? MILESTONES[MILESTONES.length - 1];
      const pct = Math.max(
        0,
        Math.min(100, ((wealth - tier.prev) / (tier.target - tier.prev)) * 100)
      );
      this.milestoneLabelEl.textContent = tier.label;
      this.milestonePctEl.textContent = `${pct < 1 && pct > 0 ? pct.toFixed(1) : Math.floor(pct)}%`;
      this.milestoneFillEl.style.width = `${pct.toFixed(1)}%`;
    }

    // Combo badge
    if (state.comboCount > 1) {
      this.comboEl.classList.add('visible');
      this.comboEl.textContent = `🔥 x${state.comboMultiplier.toFixed(1)} COMBO! (${state.comboCount})`;
    } else {
      this.comboEl.classList.remove('visible');
    }

    // Syndicate threat
    const threat = state.syndicate.threatLevel;
    this.threatEl.classList.toggle('threat-high', threat >= 3 || state.syndicate.activeAlert);
    if (state.syndicate.takenOver) {
      this.threatTextEl.textContent = '👑 Syndicate: YOURS';
    } else {
      this.threatTextEl.textContent = `🕶️ Threat: ${threat}/5`;
    }
    this.empBtnEl.style.display = hasEmp ? 'inline-flex' : 'none';
    this.syndicateAlertEl.classList.toggle(
      'visible',
      state.syndicate.activeAlert && dimension === 'overworld'
    );

    // Endings & Sound quick buttons
    this.endingsBtnEl.textContent = `🏆 ${state.unlockedEndings.length}/15`;
    this.soundBtnEl.textContent = state.soundEnabled ? '🔊' : '🔇';

    // Tool Hotbar
    for (const tool of this.tools) {
      const btn = this.toolButtons.get(tool.id);
      const lvlEl = this.toolLevelEls.get(tool.id);
      if (btn) btn.classList.toggle('active', state.activeTool === tool.id);
      if (lvlEl) lvlEl.textContent = `Lv.${state.toolLevels[tool.id] ?? 1}`;
    }

    // Interaction prompt
    if (interactable) {
      this.interactWrapEl.classList.add('visible');
      this.interactLabelEl.textContent = interactable.label;
      this.interactSubEl.textContent = interactable.sublabel
        ? `— ${interactable.sublabel}`
        : '';
    } else {
      this.interactWrapEl.classList.remove('visible');
    }

    // Dimension overlays
    if (dimension !== this.lastDimension) {
      this.skydropOverlayEl.classList.toggle('active', dimension === 'skydrop');
      this.backroomsOverlayEl.classList.toggle('active', dimension === 'backrooms');
      this.syndicateOverlayEl.classList.toggle('active', dimension === 'syndicate_hq');
      this.lastDimension = dimension;

      this.minimapLabelEl.textContent =
        dimension === 'backrooms'
          ? 'BACKROOMS'
          : dimension === 'syndicate_hq'
          ? 'SYNDICATE HQ'
          : dimension === 'skydrop'
          ? 'SKY DROP!'
          : dimension === 'interior'
          ? 'INDOORS'
          : 'BOOMTOWN';
    }

    if (dimension === 'skydrop') {
      const meters = Math.max(0, Math.round(altitude));
      this.skydropAltEl.textContent = `ALTITUDE: ${meters}m — BRACE FOR IMPACT!`;
    }

    // Draw 2D Minimap
    this.drawMinimap(minimapData, dimension);
  }

  private drawMinimap(data: MinimapData, dimension: Dimension): void {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const radius = w * 0.44;

    ctx.clearRect(0, 0, w, h);

    // Background tint by dimension
    const bgGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, w * 0.65);
    if (dimension === 'backrooms') {
      bgGrad.addColorStop(0, '#3a3614');
      bgGrad.addColorStop(1, '#1c1a08');
    } else if (dimension === 'syndicate_hq') {
      bgGrad.addColorStop(0, '#380e3d');
      bgGrad.addColorStop(1, '#14051c');
    } else {
      bgGrad.addColorStop(0, '#13315c');
      bgGrad.addColorStop(1, '#09152b');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // World Edge ring
    ctx.strokeStyle =
      dimension === 'backrooms'
        ? 'rgba(220, 210, 90, 0.5)'
        : 'rgba(96, 213, 255, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Compass letters (N / E / S / W)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.font = 'bold 13px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', cx, 13);
    ctx.fillText('S', cx, h - 13);
    ctx.fillText('W', 13, cy);
    ctx.fillText('E', w - 13, cy);

    const worldR = Math.max(20, data.worldRadius || 140);
    const scale = radius / worldR;

    const toMapX = (wx: number) => cx + wx * scale;
    const toMapY = (wz: number) => cy + wz * scale;

    // Crosshair roads
    if (dimension === 'overworld' || dimension === 'skydrop') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - radius, cy);
      ctx.lineTo(cx + radius, cy);
      ctx.moveTo(cx, cy - radius);
      ctx.lineTo(cx, cy + radius);
      ctx.stroke();
    }

    // Buildings
    for (const b of data.buildings) {
      const bx = toMapX(b.x);
      const by = toMapY(b.z);
      ctx.fillStyle = b.color || '#38bdf8';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = b.isShed ? 2.5 : 1.5;

      if (b.isShed) {
        // Draw golden-brown house icon for Shed
        ctx.beginPath();
        ctx.roundRect(bx - 7, by - 7, 14, 14, 4);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.roundRect(bx - 5, by - 5, 10, 10, 3);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Golden Ticket sparkle if spawned!
    if (data.goldenTicket) {
      const gx = toMapX(data.goldenTicket.x);
      const gy = toMapY(data.goldenTicket.z);
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(gx, gy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Syndicate Agents (pulsing red dots)
    const pulse = 4.5 + Math.sin(performance.now() * 0.01) * 1.5;
    for (const agent of data.agents) {
      const ax = toMapX(agent.x);
      const ay = toMapY(agent.z);
      ctx.fillStyle = 'rgba(255, 77, 109, 0.35)';
      ctx.beginPath();
      ctx.arc(ax, ay, pulse + 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ff2a55';
      ctx.beginPath();
      ctx.arc(ax, ay, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player directional arrow
    const px = Math.max(16, Math.min(w - 16, toMapX(data.playerX)));
    const py = Math.max(16, Math.min(h - 16, toMapY(data.playerZ)));

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-data.playerRotY + Math.PI);
    ctx.fillStyle = '#52f2b8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 7);
    ctx.lineTo(0, 3);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  public setPlacementMode(
    active: boolean,
    standName?: string,
    callbacks?: PlacementModeCallbacks
  ): void {
    this.placementCallbacks = active ? callbacks ?? null : null;
    if (active) {
      const label = standName ? standName : 'Custom Stand';
      this.placementTextEl.textContent = `📍 PLACING: ${label} — Walk to aim • [Q/R] Rotate • [E/Click] Place!`;
      this.placementBarEl.classList.add('visible');
    } else {
      this.placementBarEl.classList.remove('visible');
    }
  }

  public spawnFloatingCash(
    text: string,
    color = '#ffe066',
    x?: number,
    y?: number
  ): void {
    const el = document.createElement('div');
    el.className = 'floating-cash';
    el.textContent = text;
    el.style.color = color;

    const jitterX = (Math.random() - 0.5) * 90;
    const posX = x ?? window.innerWidth * 0.5 + jitterX;
    const posY = y ?? window.innerHeight * 0.58 + (Math.random() - 0.5) * 30;
    el.style.left = `${posX}px`;
    el.style.top = `${posY}px`;

    this.floatingLayerEl.appendChild(el);
    window.setTimeout(() => el.remove(), 1100);
  }

  public showToast(title: string, message: string, color = '#ffd43b'): void {
    const toast = document.createElement('div');
    toast.className = 'toast-banner';
    toast.style.borderColor = color;
    toast.innerHTML = `
      <div class="toast-title" style="color:${color}"></div>
      <div class="toast-msg"></div>
    `;
    (toast.querySelector('.toast-title') as HTMLDivElement).textContent = title;
    (toast.querySelector('.toast-msg') as HTMLDivElement).textContent = message;

    this.toastStackEl.appendChild(toast);

    // Keep max 3 stacked toasts
    while (this.toastStackEl.children.length > 3) {
      this.toastStackEl.firstElementChild?.remove();
    }

    window.setTimeout(() => {
      toast.classList.add('leaving');
      window.setTimeout(() => toast.remove(), 260);
    }, 3600);
  }
}
