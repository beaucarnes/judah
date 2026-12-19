import type { EndingDef, EndingId } from '../types/game';

interface Particle {
  x: number;
  y: number;
  px?: number;
  py?: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  rot: number;
  vRot: number;
  flip?: number;
  vFlip?: number;
  crackle?: boolean;
  kind?: 'spark' | 'bill' | 'coin' | 'confetti' | 'smoke' | 'gift' | 'splat' | 'drop';
}

interface Star {
  x: number;
  y: number;
  z: number;
  color: string;
}

interface PlanetSpec {
  name: string;
  baseColor: string;
  accentColor: string;
  rimColor: string;
  radius: number;
  hasRing?: boolean;
  ringColor?: string;
  ringTilt?: number;
  isEarth?: boolean;
  isJupiter?: boolean;
  isSaturn?: boolean;
  isMars?: boolean;
}

const PLANETS: PlanetSpec[] = [
  { name: 'MERCURY', baseColor: '#c9c1b7', accentColor: '#6d655e', rimColor: '#fef3c7', radius: 34 },
  { name: 'VENUS', baseColor: '#f7cf78', accentColor: '#c8751d', rimColor: '#fffbeb', radius: 46 },
  { name: 'EARTH', baseColor: '#1d7be0', accentColor: '#124e99', rimColor: '#7dd3fc', radius: 52, isEarth: true },
  { name: 'MARS', baseColor: '#e65b3c', accentColor: '#8c2412', rimColor: '#fdba74', radius: 40, isMars: true },
  { name: 'JUPITER', baseColor: '#e6b88a', accentColor: '#9e5026', rimColor: '#fde68a', radius: 82, isJupiter: true },
  {
    name: 'SATURN',
    baseColor: '#f5dfa6',
    accentColor: '#b98f42',
    rimColor: '#fef9c3',
    radius: 68,
    hasRing: true,
    isSaturn: true,
    ringColor: 'rgba(255, 224, 145, 0.85)',
    ringTilt: -0.32,
  },
  {
    name: 'URANUS',
    baseColor: '#7be3f6',
    accentColor: '#2c8fa8',
    rimColor: '#cffafe',
    radius: 50,
    hasRing: true,
    ringColor: 'rgba(180, 245, 255, 0.55)',
    ringTilt: 0.72,
  },
  { name: 'NEPTUNE', baseColor: '#2563eb', accentColor: '#172554', rimColor: '#93c5fd', radius: 50 },
];

const DEFAULT_TITLES: Record<EndingId, { title: string; subtitle: string; emoji: string }> = {
  trillionaire_ultimate: {
    title: 'THE $1 TRILLION ULTIMATE ENDING',
    subtitle: 'ALL POWER! Beyond the Solar System & Inside the Black Hole!',
    emoji: '🌌',
  },
  willy_wonka_rocket: {
    title: 'WILLY WONKA ROCKET MOGUL',
    subtitle: 'Golden Ticket Winner • Richest Factory Boss • Blasting to Space!',
    emoji: '🍫',
  },
  santa_claus: {
    title: 'SANTA CLAUS ENDING',
    subtitle: 'Spreading Holiday Joy Across Boomtown!',
    emoji: '🎅',
  },
  robber: {
    title: 'MASTER HEIST ROBBER',
    subtitle: 'Midnight Vault Laser Dodge Champion!',
    emoji: '🥷',
  },
  elon_musk: {
    title: 'MARS PIONEER ENDING',
    subtitle: 'Rovers Rolling & Starships Launching on the Red Planet!',
    emoji: '🚀',
  },
  shadow_syndicate: {
    title: 'SHADOW SYNDICATE SUPREME BOSS',
    subtitle: 'You Took Over the Holographic Throne Room!',
    emoji: '🕶️',
  },
  mole_king: {
    title: 'THE MOLE KING',
    subtitle: 'Ruler of the Underground Crystal Kingdom!',
    emoji: '👑',
  },
  time_traveler: {
    title: 'TIME TRAVELER ENDING',
    subtitle: 'Master of the Glitch Matrix & Time Vortex!',
    emoji: '⏳',
  },
  alien_overlord: {
    title: 'ALIEN OVERLORD & MOON MAYOR',
    subtitle: 'Commanding the UFO Fleet Across the Galaxy!',
    emoji: '🛸',
  },
  chef_supreme: {
    title: 'CHEF SUPREME',
    subtitle: 'Wielder of the Golden Fork & Golden Spoon!',
    emoji: '👨‍🍳',
  },
  pirate_treasure: {
    title: 'PIRATE TREASURE LEGEND',
    subtitle: 'Captain of the Seven Seas & Golden Cove!',
    emoji: '🏴‍☠️',
  },
  master_painter: {
    title: 'MASTER PAINTER',
    subtitle: 'Painting Cosmic Masterpieces for the World!',
    emoji: '🎨',
  },
  master_builder: {
    title: 'MASTER BUILDER',
    subtitle: 'Architect of the Golden Boomtown Skyline!',
    emoji: '🏗️',
  },
  millionaire: {
    title: 'OFFICIAL MILLIONAIRE!',
    subtitle: 'From a Humble Wooden Shed to Mansion Luxury!',
    emoji: '💵',
  },
  billionaire: {
    title: 'MEGA-CORP BILLIONAIRE!',
    subtitle: 'Ruling the Boomtown Glass Tower Empire!',
    emoji: '🏢',
  },
};

export class EndingPlayer {
  private container: HTMLElement;
  private overlayEl: HTMLDivElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private walkPanelEl: HTMLDivElement | null = null;
  private walkProgressFillEl: HTMLDivElement | null = null;
  private walkProgressTextEl: HTMLSpanElement | null = null;
  private autoWalkBtnEl: HTMLButtonElement | null = null;

  private activeEnding: EndingId | null = null;
  private activeDef: EndingDef | null = null;
  private onCloseCallback?: () => void;

  private rafId: number | null = null;
  private lastTime = 0;
  private elapsed = 0;
  private width = 1280;
  private height = 720;

  // Shared particle/star pools
  private particles: Particle[] = [];
  private stars: Star[] = [];
  private matrixCols: number[] = [];

  // Trillionaire Ultimate 5-stage state
  private triStage: 1 | 2 | 3 | 4 | 5 = 1;
  private walkProgress = 0; // 0 -> 1 inside Stage 4 Black Hole corridor
  private walkDistance = 0;
  private keyWalkHeld = false;
  private btnWalkHeld = false;
  private autoWalkEnabled = false;
  private stage5Time = 0;
  private stage5BurstDone = false;

  // Bound listeners for cleanup
  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;

  constructor(container: HTMLElement) {
    this.container = container;
    this.handleResizeBound = () => this.resizeCanvas();
    this.handleKeyDownBound = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        this.keyWalkHeld = true;
      }
    };
    this.handleKeyUpBound = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        this.keyWalkHeld = false;
      }
    };
  }

  public isPlaying(): boolean {
    return this.activeEnding !== null;
  }

  public play(
    endingId: EndingId,
    endingDef?: EndingDef,
    onClose?: () => void
  ): void {
    this.stop();

    this.activeEnding = endingId;
    this.activeDef = endingDef ?? null;
    this.onCloseCallback = onClose;

    this.elapsed = 0;
    this.lastTime = performance.now();
    this.particles = [];
    this.triStage = 1;
    this.walkProgress = 0;
    this.walkDistance = 0;
    this.keyWalkHeld = false;
    this.btnWalkHeld = false;
    this.autoWalkEnabled = false;
    this.stage5Time = 0;
    this.stage5BurstDone = false;

    this.initStars(260);
    this.buildDOM(endingId, endingDef);
    this.resizeCanvas();

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);

    this.rafId = requestAnimationFrame((now) => this.loop(now));
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);

    this.overlayEl?.remove();
    this.overlayEl = null;
    this.canvas = null;
    this.ctx = null;
    this.walkPanelEl = null;
    this.activeEnding = null;
    this.activeDef = null;
  }

  private buildDOM(endingId: EndingId, endingDef?: EndingDef): void {
    const meta = endingDef ?? DEFAULT_TITLES[endingId];

    const overlay = document.createElement('div');
    overlay.className = 'ending-overlay';

    const canvas = document.createElement('canvas');
    canvas.className = 'ending-canvas';
    overlay.appendChild(canvas);

    // Top Bar: Badge + Keep Playing Button
    const topBar = document.createElement('div');
    topBar.className = 'ending-top-bar';

    const badge = document.createElement('div');
    badge.className = 'ending-badge';
    badge.textContent = `${meta.emoji} ${meta.title}`;
    topBar.appendChild(badge);

    const keepPlayingBtn = document.createElement('button');
    keepPlayingBtn.type = 'button';
    keepPlayingBtn.className = 'chunky-btn btn-emerald';
    keepPlayingBtn.textContent = '▶ Keep Playing';
    keepPlayingBtn.addEventListener('click', () => {
      const cb = this.onCloseCallback;
      this.stop();
      cb?.();
    });
    topBar.appendChild(keepPlayingBtn);

    overlay.appendChild(topBar);

    // Interactive Controls Bar (shown during Trillionaire Stage 4 walk!)
    const controlsBar = document.createElement('div');
    controlsBar.className = 'ending-controls-bar';

    if (endingId === 'trillionaire_ultimate') {
      const walkPanel = document.createElement('div');
      walkPanel.className = 'ending-walk-panel';
      walkPanel.style.display = 'none';
      walkPanel.innerHTML = `
        <div class="ending-walk-hint">
          🌌 INSIDE THE BLACK HOLE — Hold <b>W / ↑</b>, hold the button below, or toggle <b>Auto-Walk</b>!
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <div class="hud-progress-track" style="flex:1;height:14px;">
            <div class="hud-progress-fill" id="tri-walk-fill" style="width:0%"></div>
          </div>
          <span id="tri-walk-pct" style="font-family:var(--font-display);font-size:14px;color:#ffe066;min-width:44px;text-align:right;">0%</span>
        </div>
        <div class="ending-walk-buttons">
          <button type="button" class="chunky-btn btn-gold" id="tri-hold-walk">👣 HOLD TO WALK FORWARD</button>
          <button type="button" class="chunky-btn btn-sky" id="tri-auto-walk">🤖 Auto-Walk: OFF</button>
        </div>
      `;

      const holdBtn = walkPanel.querySelector('#tri-hold-walk') as HTMLButtonElement;
      const autoBtn = walkPanel.querySelector('#tri-auto-walk') as HTMLButtonElement;
      this.walkProgressFillEl = walkPanel.querySelector('#tri-walk-fill') as HTMLDivElement;
      this.walkProgressTextEl = walkPanel.querySelector('#tri-walk-pct') as HTMLSpanElement;
      this.autoWalkBtnEl = autoBtn;

      holdBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.btnWalkHeld = true;
      });
      const releaseHold = () => {
        this.btnWalkHeld = false;
      };
      holdBtn.addEventListener('pointerup', releaseHold);
      holdBtn.addEventListener('pointercancel', releaseHold);
      holdBtn.addEventListener('pointerleave', releaseHold);

      autoBtn.addEventListener('click', () => {
        this.autoWalkEnabled = !this.autoWalkEnabled;
        autoBtn.textContent = this.autoWalkEnabled
          ? '🤖 Auto-Walk: ON'
          : '🤖 Auto-Walk: OFF';
        autoBtn.className = `chunky-btn ${this.autoWalkEnabled ? 'btn-emerald' : 'btn-sky'}`;
      });

      this.walkPanelEl = walkPanel;
      controlsBar.appendChild(walkPanel);
    }

    overlay.appendChild(controlsBar);
    this.container.appendChild(overlay);

    this.overlayEl = overlay;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  private resizeCanvas(): void {
    if (!this.canvas || !this.ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Rebuild matrix columns if needed
    const cols = Math.ceil(this.width / 22);
    this.matrixCols = Array.from({ length: cols }, () => Math.random() * this.height);
  }

  private initStars(count: number): void {
    const palette = ['#ffffff', '#bae6fd', '#fde68a', '#e9d5ff', '#fbcfe8'];
    this.stars = Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * 2000,
      y: (Math.random() - 0.5) * 1400,
      z: Math.random() * 1200 + 50,
      color: palette[Math.floor(Math.random() * palette.length)],
    }));
  }

  private loop(now: number): void {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    if (this.ctx && this.activeEnding) {
      this.renderEnding(this.ctx, this.activeEnding, dt);
    }

    if (this.activeEnding !== null) {
      this.rafId = requestAnimationFrame((t) => this.loop(t));
    }
  }

  private renderEnding(
    ctx: CanvasRenderingContext2D,
    id: EndingId,
    dt: number
  ): void {
    switch (id) {
      case 'trillionaire_ultimate':
        this.renderTrillionaireUltimate(ctx, dt);
        break;
      case 'willy_wonka_rocket':
        this.renderWillyWonkaRocket(ctx, dt);
        break;
      case 'santa_claus':
        this.renderSantaClaus(ctx, dt);
        break;
      case 'robber':
        this.renderRobber(ctx, dt);
        break;
      case 'elon_musk':
        this.renderElonMusk(ctx, dt);
        break;
      case 'shadow_syndicate':
        this.renderShadowSyndicate(ctx, dt);
        break;
      case 'mole_king':
        this.renderMoleKing(ctx, dt);
        break;
      case 'time_traveler':
        this.renderTimeTraveler(ctx, dt);
        break;
      case 'alien_overlord':
        this.renderAlienOverlord(ctx, dt);
        break;
      case 'chef_supreme':
        this.renderChefSupreme(ctx, dt);
        break;
      case 'pirate_treasure':
        this.renderPirateTreasure(ctx, dt);
        break;
      case 'master_painter':
        this.renderMasterPainter(ctx, dt);
        break;
      case 'master_builder':
        this.renderMasterBuilder(ctx, dt);
        break;
      case 'millionaire':
        this.renderMillionaire(ctx, dt);
        break;
      case 'billionaire':
        this.renderBillionaire(ctx, dt);
        break;
    }
  }

  // =========================================================================
  // 1. TRILLIONAIRE ULTIMATE SECRET ENDING (5 INTERACTIVE STAGES!)
  // =========================================================================
  private renderTrillionaireUltimate(
    ctx: CanvasRenderingContext2D,
    dt: number
  ): void {
    // Stage progression timings:
    // Stage 1 (Explosions & ALL POWER): 0 -> 5.2s
    // Stage 2 (Solar System Tour — 8 Planets): 5.2 -> 14.8s
    // Stage 3 (Giant Black Hole Pull): 14.8 -> 20.2s
    // Stage 4 (Interactive Walk inside Black Hole): until walkProgress >= 1
    // Stage 5 (Grand Finale — "Thank you for playing!" + Dollar Bill Storm!)
    if (this.triStage === 1 && this.elapsed >= 5.2) {
      this.triStage = 2;
      this.particles = [];
    } else if (this.triStage === 2 && this.elapsed >= 14.8) {
      this.triStage = 3;
    } else if (this.triStage === 3 && this.elapsed >= 20.2) {
      this.triStage = 4;
      if (this.walkPanelEl) this.walkPanelEl.style.display = 'flex';
    }

    if (this.triStage === 1) {
      this.renderTriStage1Explosions(ctx, dt);
    } else if (this.triStage === 2) {
      this.renderTriStage2SolarSystem(ctx, dt, this.elapsed - 5.2);
    } else if (this.triStage === 3) {
      this.renderTriStage3BlackHole(ctx, dt, this.elapsed - 14.8);
    } else if (this.triStage === 4) {
      this.renderTriStage4InsideBlackHole(ctx, dt);
    } else {
      this.renderTriStage5Finale(ctx, dt);
    }
  }

  private renderTriStage1Explosions(
    ctx: CanvasRenderingContext2D,
    dt: number
  ): void {
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const cy = h / 2;
    const t = this.elapsed;

    // Intense cinematic screen shake
    const shakeAmp = Math.max(4, 18 * Math.sin(t * 2.5) + 10);
    const sx = (Math.random() - 0.5) * shakeAmp;
    const sy = (Math.random() - 0.5) * shakeAmp;

    ctx.save();
    ctx.translate(sx, sy);

    // Rich deep-cosmic radial background with golden-violet core
    const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, Math.max(w, h) * 0.85);
    bg.addColorStop(0, '#78350f');
    bg.addColorStop(0.22, '#581c87');
    bg.addColorStop(0.55, '#1e1042');
    bg.addColorStop(1, '#04030c');
    ctx.fillStyle = bg;
    ctx.fillRect(-30, -30, w + 60, h + 60);

    // Shimmering volumetric starburst rays rotating behind center
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.42);
    const rayLen = Math.max(w, h) * 0.95;
    for (let i = 0; i < 18; i++) {
      ctx.rotate((Math.PI * 2) / 18);
      const rayGrad = ctx.createLinearGradient(0, 0, 0, -rayLen);
      rayGrad.addColorStop(0, i % 2 === 0 ? 'rgba(255, 232, 120, 0.34)' : 'rgba(96, 213, 255, 0.22)');
      rayGrad.addColorStop(0.5, i % 2 === 0 ? 'rgba(255, 159, 28, 0.12)' : 'rgba(199, 125, 255, 0.08)');
      rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-28 - (i % 3) * 10, -rayLen);
      ctx.lineTo(28 + (i % 3) * 10, -rayLen);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Multi-layered shockwave rings (golden primary + cyan/magenta harmonic echoes)
    for (let i = 0; i < 5; i++) {
      const phase = (t * 1.15 + i * 0.2) % 1;
      const r = phase * Math.max(w, h) * 0.88;
      const fade = 1 - phase;
      ctx.strokeStyle =
        i % 2 === 0
          ? `rgba(255, 212, 59, ${fade * 0.88})`
          : `rgba(96, 213, 255, ${fade * 0.65})`;
      ctx.lineWidth = 12 * fade + 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Inner crisp white shock-lip
      ctx.strokeStyle = `rgba(255, 255, 255, ${fade * 0.55})`;
      ctx.lineWidth = 2.5 * fade + 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1, r - 6), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Spawn massive multi-stage firework bursts with glowing trails & crackle sparks
    if (Math.random() < 0.38) {
      const bx = w * (0.14 + Math.random() * 0.72);
      const by = h * (0.14 + Math.random() * 0.72);
      const colors = ['#ffe066', '#ff4d6d', '#00f5d4', '#c77dff', '#38bdf8', '#ff9f1c'];
      const col = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 28; i++) {
        const ang = (Math.PI * 2 * i) / 28 + Math.random() * 0.2;
        const spd = 130 + Math.random() * 350;
        this.particles.push({
          x: bx,
          y: by,
          px: bx,
          py: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3 + Math.random() * 4.5,
          color: col,
          alpha: 1,
          life: 0,
          maxLife: 0.68 + Math.random() * 0.65,
          rot: 0,
          vRot: 0,
          crackle: i % 4 === 0,
          kind: 'spark',
        });
      }
    }

    this.updateAndDrawParticles(ctx, dt, 185, true);

    // Crackling lightning arcs radiating from center
    for (let b = 0; b < 8; b++) {
      const angle = (b / 8) * Math.PI * 2 + t * 1.65;
      ctx.strokeStyle = b % 2 === 0 ? '#ffe066' : '#60d5ff';
      ctx.lineWidth = 3.2;
      ctx.shadowColor = b % 2 === 0 ? '#ffe066' : '#38bdf8';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      let lx = cx;
      let ly = cy;
      for (let seg = 1; seg <= 7; seg++) {
        const dist = seg * (Math.min(w, h) * 0.085);
        lx = cx + Math.cos(angle) * dist + (Math.random() - 0.5) * 34;
        ly = cy + Math.sin(angle) * dist + (Math.random() - 0.5) * 34;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // Volumetric multi-layered golden radial bloom behind "ALL POWER!"
    const pulse = 1 + Math.sin(t * 10) * 0.08;
    const outerBloom = ctx.createRadialGradient(cx, cy, 20, cx, cy, 360 * pulse);
    outerBloom.addColorStop(0, 'rgba(255, 250, 210, 0.92)');
    outerBloom.addColorStop(0.32, 'rgba(255, 200, 55, 0.55)');
    outerBloom.addColorStop(0.68, 'rgba(255, 110, 20, 0.18)');
    outerBloom.addColorStop(1, 'rgba(255, 110, 20, 0)');
    ctx.fillStyle = outerBloom;
    ctx.beginPath();
    ctx.arc(cx, cy, 360 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.font = `900 ${Math.min(96, Math.max(46, w * 0.085))}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#3b0764';
    ctx.strokeText('ALL POWER!', 0, 0);
    const txtGrad = ctx.createLinearGradient(0, -50, 0, 50);
    txtGrad.addColorStop(0, '#ffffff');
    txtGrad.addColorStop(0.45, '#ffe066');
    txtGrad.addColorStop(1, '#ff6b00');
    ctx.fillStyle = txtGrad;
    ctx.shadowColor = '#ffd43b';
    ctx.shadowBlur = 36;
    ctx.fillText('ALL POWER!', 0, 0);

    ctx.font = `700 ${Math.min(26, w * 0.028)}px Fredoka, sans-serif`;
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText('$1,000,000,000,000 ACHIEVED — LAUNCHING INTO THE COSMOS!', 0, 74);
    ctx.restore();

    ctx.restore();
  }

  private renderTriStage2SolarSystem(
    ctx: CanvasRenderingContext2D,
    dt: number,
    stageT: number
  ): void {
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const cy = h / 2;

    // Deep space background with layered cosmic nebula clouds
    ctx.fillStyle = '#030512';
    ctx.fillRect(0, 0, w, h);

    const nebulae = [
      { x: w * 0.22 + Math.sin(stageT * 0.25) * 40, y: h * 0.28, r: Math.max(w, h) * 0.42, c1: 'rgba(139, 92, 246, 0.24)', c2: 'rgba(59, 130, 246, 0.06)' },
      { x: w * 0.78 + Math.cos(stageT * 0.2) * 45, y: h * 0.65, r: Math.max(w, h) * 0.45, c1: 'rgba(236, 72, 153, 0.2)', c2: 'rgba(14, 165, 233, 0.05)' },
      { x: cx, y: h * 0.5, r: Math.max(w, h) * 0.36, c1: 'rgba(6, 214, 160, 0.12)', c2: 'rgba(0, 0, 0, 0)' },
    ];
    for (const neb of nebulae) {
      const ng = ctx.createRadialGradient(neb.x, neb.y, 10, neb.x, neb.y, neb.r);
      ng.addColorStop(0, neb.c1);
      ng.addColorStop(0.55, neb.c2);
      ng.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = ng;
      ctx.fillRect(0, 0, w, h);
    }

    // Rushing 3D starfield
    this.drawStarfield(ctx, dt, 620);

    // Tour all 8 planets in order over 9.6 seconds (~1.2s per planet)
    const totalDuration = 9.6;
    const perPlanet = totalDuration / PLANETS.length;
    const currentIndex = Math.min(
      PLANETS.length - 1,
      Math.floor(stageT / perPlanet)
    );

    // Draw currently passing planet + slightly ahead next planet for smooth flight
    for (let idx = Math.max(0, currentIndex - 1); idx <= Math.min(PLANETS.length - 1, currentIndex + 1); idx++) {
      const localT = (stageT - idx * perPlanet) / perPlanet; // 0 -> 1
      if (localT < -0.3 || localT > 1.35) continue;

      const p = PLANETS[idx];
      const progress = Math.max(-0.3, Math.min(1.35, localT));
      const scale = 0.25 + Math.sin(Math.min(1, Math.max(0, progress)) * Math.PI) * 1.45;
      const sideSign = idx % 2 === 0 ? 1 : -1;
      const px = cx + (0.5 - progress) * w * 0.95 * sideSign;
      const py = cy + Math.sin(progress * Math.PI) * -30 + (idx % 2 === 0 ? -15 : 20);
      const r = p.radius * Math.max(0.2, scale) * (Math.min(w, h) / 700 + 0.45);

      this.drawPlanet(ctx, p, px, py, r, stageT);
    }

    // Bottom-center stage subtitle
    const activePlanet = PLANETS[currentIndex];
    ctx.save();
    ctx.font = `700 ${Math.min(34, w * 0.04)}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe066';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 12;
    ctx.fillText(
      `🚀 SOLAR SYSTEM TOUR (${currentIndex + 1}/8): ${activePlanet.name}`,
      cx,
      h - 48
    );
    ctx.restore();
  }

  private drawPlanet(
    ctx: CanvasRenderingContext2D,
    p: PlanetSpec,
    x: number,
    y: number,
    r: number,
    t: number
  ): void {
    ctx.save();
    ctx.translate(x, y);

    // Collect orbiting moons for Earth, Jupiter & Saturn (depth-sorted back vs front!)
    const moons: { ang: number; distX: number; distY: number; mr: number; col: string }[] = [];
    if (p.isEarth) {
      moons.push({ ang: t * 2.6, distX: r * 1.62, distY: r * 0.44, mr: Math.max(6, r * 0.2), col: '#e2e8f0' });
    } else if (p.isJupiter) {
      moons.push(
        { ang: t * 2.1, distX: r * 1.45, distY: r * 0.34, mr: Math.max(5, r * 0.11), col: '#fde68a' },
        { ang: t * 1.45 + 2.2, distX: r * 1.72, distY: r * 0.46, mr: Math.max(4, r * 0.095), col: '#cbd5e1' },
        { ang: t * 3.1 + 4.4, distX: r * 1.28, distY: r * 0.28, mr: Math.max(4, r * 0.08), col: '#fca5a5' }
      );
    } else if (p.isSaturn) {
      moons.push(
        { ang: t * 1.85 + 0.9, distX: r * 2.35, distY: r * 0.68, mr: Math.max(6, r * 0.14), col: '#fcd34d' },
        { ang: t * 2.9 + 3.7, distX: r * 1.92, distY: r * 0.52, mr: Math.max(4, r * 0.085), col: '#e0f2fe' }
      );
    }

    const drawMoon = (m: typeof moons[number]) => {
      const mx = Math.cos(m.ang) * m.distX;
      const my = Math.sin(m.ang) * m.distY;
      const mGrad = ctx.createRadialGradient(mx - m.mr * 0.35, my - m.mr * 0.35, m.mr * 0.1, mx, my, m.mr);
      mGrad.addColorStop(0, '#ffffff');
      mGrad.addColorStop(0.55, m.col);
      mGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(mx, my, m.mr, 0, Math.PI * 2);
      ctx.fill();
    };

    // Draw moons behind planet
    for (const m of moons) {
      if (Math.sin(m.ang) < 0) drawMoon(m);
    }

    // Back ring half (if ringed — with Cassini division for Saturn!)
    if (p.hasRing) {
      ctx.save();
      ctx.rotate(p.ringTilt ?? -0.3);
      ctx.strokeStyle = p.ringColor ?? 'rgba(255,230,150,0.8)';
      ctx.lineWidth = r * 0.24;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.2, r * 0.56, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      if (p.isSaturn) {
        ctx.strokeStyle = 'rgba(255, 248, 220, 0.55)';
        ctx.lineWidth = r * 0.1;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.72, r * 0.43, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Atmospheric outer halo + sunlit corona bias
    const glow = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.82, 0, 0, r * 1.48);
    glow.addColorStop(0, `${p.rimColor}88`);
    glow.addColorStop(0.48, `${p.baseColor}55`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
    ctx.fill();

    // Planet sphere clipped
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(-r * 0.38, -r * 0.38, r * 0.08, 0, 0, r * 1.12);
    grad.addColorStop(0, p.rimColor);
    grad.addColorStop(0.28, p.baseColor);
    grad.addColorStop(1, p.accentColor);
    ctx.fillStyle = grad;
    ctx.fillRect(-r, -r, r * 2, r * 2);

    if (p.isEarth) {
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 0.15, r * 0.38, r * 0.26, 0.4, 0, Math.PI * 2);
      ctx.ellipse(r * 0.3, r * 0.22, r * 0.32, r * 0.24, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.1, -r * 0.45, r * 0.55, r * 0.12, 0.1, 0, Math.PI * 2);
      ctx.ellipse(r * 0.15, r * 0.42, r * 0.48, r * 0.1, -0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.isJupiter) {
      const bands = ['#d99b66', '#f2d3b1', '#b56338', '#e8c196', '#a8532a', '#d8a679'];
      bands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(-r, -r + (i * r * 2) / bands.length, r * 2, (r * 2) / bands.length + 1);
      });
      ctx.fillStyle = '#d64531';
      ctx.beginPath();
      ctx.ellipse(r * 0.22, r * 0.22, r * 0.26, r * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.isMars) {
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.85, r * 0.45, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(110,25,10,0.42)';
      ctx.beginPath();
      ctx.arc(-r * 0.25, r * 0.15, r * 0.18, 0, Math.PI * 2);
      ctx.arc(r * 0.3, -r * 0.1, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(-r, -r * 0.25, r * 2, r * 0.18);
      ctx.fillRect(-r, r * 0.18, r * 2, r * 0.14);
    }

    // Realistic curved shadow terminator (day/night crescent shading!)
    const termGrad = ctx.createRadialGradient(-r * 0.48, -r * 0.42, r * 0.52, -r * 0.2, -r * 0.18, r * 1.42);
    termGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    termGrad.addColorStop(0.56, 'rgba(4, 8, 22, 0.18)');
    termGrad.addColorStop(0.82, 'rgba(2, 6, 18, 0.72)');
    termGrad.addColorStop(1, 'rgba(0, 2, 10, 0.92)');
    ctx.fillStyle = termGrad;
    ctx.fillRect(-r, -r, r * 2, r * 2);

    // Crisp sunlit atmospheric rim-glow crescent on sunward edge
    ctx.strokeStyle = p.rimColor;
    ctx.lineWidth = Math.max(2.5, r * 0.085);
    ctx.shadowColor = p.rimColor;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.97, Math.PI * 0.82, Math.PI * 1.72);
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.restore();

    // Front ring half (if ringed)
    if (p.hasRing) {
      ctx.save();
      ctx.rotate(p.ringTilt ?? -0.3);
      ctx.strokeStyle = p.ringColor ?? 'rgba(255,230,150,0.8)';
      ctx.lineWidth = r * 0.24;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.2, r * 0.56, 0, 0, Math.PI);
      ctx.stroke();
      if (p.isSaturn) {
        ctx.strokeStyle = 'rgba(255, 248, 220, 0.6)';
        ctx.lineWidth = r * 0.1;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.72, r * 0.43, 0, 0, Math.PI);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw moons in front of planet
    for (const m of moons) {
      if (Math.sin(m.ang) >= 0) drawMoon(m);
    }

    // Planet label
    ctx.font = `700 ${Math.max(16, Math.min(28, r * 0.36))}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 8;
    ctx.fillText(p.name, 0, r + 32);

    ctx.restore();
  }

  private renderTriStage3BlackHole(
    ctx: CanvasRenderingContext2D,
    _dt: number,
    stageT: number
  ): void {
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const cy = h / 2;
    const progress = Math.min(1, stageT / 5.4);
    const zoom = 1 + Math.pow(progress, 2.3) * 5.2;

    // Deep abyssal space with faint violet nebula haze
    const spaceBg = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(w, h) * 0.85);
    spaceBg.addColorStop(0, '#18052e');
    spaceBg.addColorStop(0.55, '#070214');
    spaceBg.addColorStop(1, '#010106');
    ctx.fillStyle = spaceBg;
    ctx.fillRect(0, 0, w, h);

    // Gravitational starlight streaks spiraling inward
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 110; i++) {
      const seed = i * 137.5;
      const spiralR =
        ((1 - ((stageT * 0.45 + i * 0.03) % 1)) * Math.max(w, h) * 0.75 + 25) *
        (1 / Math.sqrt(zoom));
      const ang = seed + stageT * (1.8 + (i % 5) * 0.3) + 280 / (spiralR + 30);
      const x1 = Math.cos(ang) * spiralR;
      const y1 = Math.sin(ang) * spiralR;
      const x2 = Math.cos(ang - 0.2) * (spiralR + 32);
      const y2 = Math.sin(ang - 0.2) * (spiralR + 32);

      ctx.strokeStyle =
        i % 3 === 0
          ? 'rgba(255, 185, 75, 0.82)'
          : i % 3 === 1
          ? 'rgba(199, 125, 255, 0.72)'
          : 'rgba(186, 230, 253, 0.7)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    ctx.scale(zoom, zoom);
    const bhRadius = Math.min(w, h) * 0.13;

    // Einstein Gravitational Lensing Light-Bending Arches (top & bottom warped photon rings!)
    ctx.save();
    ctx.rotate(-0.18);
    const lensTopGrad = ctx.createRadialGradient(0, -bhRadius * 0.15, bhRadius * 0.92, 0, -bhRadius * 0.15, bhRadius * 1.95);
    lensTopGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    lensTopGrad.addColorStop(0.28, 'rgba(255, 210, 100, 0.75)');
    lensTopGrad.addColorStop(0.62, 'rgba(255, 105, 40, 0.35)');
    lensTopGrad.addColorStop(1, 'rgba(131, 56, 236, 0)');
    ctx.fillStyle = lensTopGrad;
    ctx.beginPath();
    ctx.arc(0, 0, bhRadius * 1.92, Math.PI, Math.PI * 2);
    ctx.fill();

    // Subtle secondary lower Einstein lensing arc
    const lensBotGrad = ctx.createRadialGradient(0, bhRadius * 0.15, bhRadius * 0.95, 0, bhRadius * 0.15, bhRadius * 1.6);
    lensBotGrad.addColorStop(0, 'rgba(255, 224, 130, 0.7)');
    lensBotGrad.addColorStop(0.45, 'rgba(199, 125, 255, 0.32)');
    lensBotGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lensBotGrad;
    ctx.beginPath();
    ctx.arc(0, 0, bhRadius * 1.58, 0, Math.PI);
    ctx.fill();
    ctx.restore();

    // Layered Plasma Accretion Swirls with Relativistic Doppler Beaming (brighter blue-gold left side!)
    ctx.save();
    ctx.rotate(-0.22);
    ctx.scale(1, 0.34);

    // Outer plasma halo
    const diskGrad = ctx.createRadialGradient(-bhRadius * 0.45, 0, bhRadius * 0.75, 0, 0, bhRadius * 3.35);
    diskGrad.addColorStop(0, '#ffffff');
    diskGrad.addColorStop(0.18, '#fef08a');
    diskGrad.addColorStop(0.42, '#ff8c24');
    diskGrad.addColorStop(0.72, '#9333ea');
    diskGrad.addColorStop(1, 'rgba(30, 0, 60, 0)');
    ctx.fillStyle = diskGrad;
    ctx.beginPath();
    ctx.arc(0, 0, bhRadius * 3.35, 0, Math.PI * 2);
    ctx.fill();

    // Animated swirling plasma filament rings
    for (let ring = 0; ring < 5; ring++) {
      const rr = bhRadius * (1.28 + ring * 0.36);
      const startA = stageT * (2.6 - ring * 0.32) + ring * 1.4;
      ctx.strokeStyle =
        ring % 2 === 0 ? 'rgba(255, 245, 190, 0.72)' : 'rgba(255, 145, 50, 0.62)';
      ctx.lineWidth = Math.max(2, bhRadius * (0.14 - ring * 0.018));
      ctx.beginPath();
      ctx.arc(0, 0, rr, startA, startA + Math.PI * 1.25);
      ctx.stroke();
    }

    // Relativistic Doppler Brightening Glow on the approaching left limb
    const doppler = ctx.createRadialGradient(-bhRadius * 1.45, 0, bhRadius * 0.1, -bhRadius * 1.45, 0, bhRadius * 1.45);
    doppler.addColorStop(0, 'rgba(224, 247, 255, 0.95)');
    doppler.addColorStop(0.45, 'rgba(255, 224, 102, 0.55)');
    doppler.addColorStop(1, 'rgba(255, 145, 0, 0)');
    ctx.fillStyle = doppler;
    ctx.beginPath();
    ctx.arc(-bhRadius * 1.45, 0, bhRadius * 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp Photon Ring right around Event Horizon
    ctx.strokeStyle = 'rgba(255, 246, 200, 0.95)';
    ctx.lineWidth = 3.5;
    ctx.shadowColor = '#ffe066';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.arc(0, 0, bhRadius * 1.03, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Pitch-black Event Horizon core
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(0, 0, bhRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Dramatic caption
    ctx.save();
    ctx.font = `700 ${Math.min(34, w * 0.04)}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe066';
    ctx.shadowColor = '#a855f7';
    ctx.shadowBlur = 16;
    ctx.fillText('🌀 ENTERING THE GIANT BLACK HOLE...', cx, h - 52);
    ctx.restore();
  }

  private renderTriStage4InsideBlackHole(
    ctx: CanvasRenderingContext2D,
    dt: number
  ): void {
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const cy = h * 0.47;

    // Interactive walking forward!
    const walking = this.keyWalkHeld || this.btnWalkHeld || this.autoWalkEnabled;
    if (walking) {
      const speed = 0.14; // ~7 seconds to walk full corridor
      this.walkProgress = Math.min(1, this.walkProgress + dt * speed);
      this.walkDistance += dt * 4.2;
    }

    // Update UI progress bar
    const pct = Math.round(this.walkProgress * 100);
    if (this.walkProgressFillEl) this.walkProgressFillEl.style.width = `${pct}%`;
    if (this.walkProgressTextEl) this.walkProgressTextEl.textContent = `${pct}%`;

    // Transition to Stage 5 Grand Finale upon reaching the end!
    if (this.walkProgress >= 1) {
      this.triStage = 5;
      this.stage5Time = 0;
      this.stage5BurstDone = false;
      this.particles = [];
      if (this.walkPanelEl) this.walkPanelEl.style.display = 'none';
      return;
    }

    // Cosmic tunnel backdrop
    const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.8);
    bg.addColorStop(0, '#4c1d95');
    bg.addColorStop(0.45, '#1b0c3d');
    bg.addColorStop(1, '#04020d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Glowing Nebula Floor Reflections (iridescent mirrored floor plane!)
    const floorGrad = ctx.createLinearGradient(0, cy, 0, h);
    floorGrad.addColorStop(0, 'rgba(0, 245, 212, 0.24)');
    floorGrad.addColorStop(0.35, 'rgba(131, 56, 236, 0.22)');
    floorGrad.addColorStop(0.7, 'rgba(255, 77, 158, 0.12)');
    floorGrad.addColorStop(1, 'rgba(5, 8, 24, 0.85)');
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Central shimmering reflection lane on the corridor floor
    const laneGrad = ctx.createLinearGradient(0, cy, 0, h);
    laneGrad.addColorStop(0, 'rgba(255, 224, 102, 0.42)');
    laneGrad.addColorStop(0.5, 'rgba(0, 245, 212, 0.18)');
    laneGrad.addColorStop(1, 'rgba(0, 245, 212, 0)');
    ctx.fillStyle = laneGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + w * 0.22, h);
    ctx.lineTo(cx - w * 0.22, h);
    ctx.closePath();
    ctx.fill();

    // 3D Perspective Corridor Rings & Glowing Floor/Ceiling Guidelines
    const numSegments = 14;
    const zOffset = this.walkDistance % 1;

    ctx.strokeStyle = 'rgba(0, 245, 212, 0.34)';
    ctx.lineWidth = 2;
    const corners = [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ];
    for (const [x, y] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.stroke();
    }

    // Draw corridor ribs, lush multi-layered botanical vines & "Judah and Elon" holographic displays back-to-front
    for (let i = numSegments; i >= 1; i--) {
      const depth = i - zOffset;
      if (depth <= 0.15) continue;
      const persp = 1 / (depth * 0.42 + 0.18);
      const halfW = Math.min(w * 0.62, w * 0.46 * persp);
      const halfH = Math.min(h * 0.55, h * 0.38 * persp);

      const left = cx - halfW;
      const right = cx + halfW;
      const top = cy - halfH;
      const bottom = cy + halfH;
      const alpha = Math.max(0.12, Math.min(1, 1.15 - depth / (numSegments + 1)));

      // Glowing corridor frame
      ctx.strokeStyle =
        i % 2 === 0
          ? `rgba(0, 245, 212, ${alpha * 0.72})`
          : `rgba(199, 125, 255, ${alpha * 0.72})`;
      ctx.lineWidth = Math.max(1.5, 4.5 * persp);
      ctx.strokeRect(left, top, halfW * 2, halfH * 2);

      // Specular reflective floor strip highlight
      ctx.fillStyle =
        i % 2 === 0
          ? `rgba(0, 245, 212, ${alpha * 0.16})`
          : `rgba(199, 125, 255, ${alpha * 0.14})`;
      ctx.fillRect(left, bottom - halfH * 0.08, halfW * 2, halfH * 0.08);

      // LUSH MULTI-LAYERED DRAPING BOTANICAL VINES & GLOWING BLOSSOMS!
      const vineCount = 6;
      for (let v = 0; v < vineCount; v++) {
        const frac = (v + 0.45) / vineCount;
        const vx = left + frac * (halfW * 2);
        const sway = Math.sin(this.elapsed * 2.1 + i * 1.3 + v * 0.95) * (7 * persp);
        const vineLen = halfH * (0.28 + ((i + v) % 3) * 0.14);

        // Background shadow vine for depth
        ctx.strokeStyle = `rgba(15, 118, 110, ${alpha * 0.65})`;
        ctx.lineWidth = Math.max(1.5, 4.2 * persp);
        ctx.beginPath();
        ctx.moveTo(vx + 3 * persp, top);
        ctx.quadraticCurveTo(
          vx + sway * 0.8 + 4 * persp,
          top + vineLen * 0.55,
          vx + sway * 1.2 + 4 * persp,
          top + vineLen * 0.92
        );
        ctx.stroke();

        // Foreground vibrant emerald vine stem
        ctx.strokeStyle = `rgba(34, 197, 94, ${alpha * 0.95})`;
        ctx.lineWidth = Math.max(1.5, 3.2 * persp);
        ctx.beginPath();
        ctx.moveTo(vx, top);
        ctx.quadraticCurveTo(vx + sway, top + vineLen * 0.55, vx + sway * 1.4, top + vineLen);
        ctx.stroke();

        // Lush layered leaves along the vine
        const leafR = Math.max(2.5, 7.5 * persp);
        for (let lf = 1; lf <= 4; lf++) {
          const ly = top + (vineLen * lf) / 4.2;
          const lx = vx + sway * (lf / 3.8);
          ctx.fillStyle =
            (v + lf) % 2 === 0
              ? `rgba(82, 242, 184, ${alpha})`
              : `rgba(34, 197, 94, ${alpha})`;
          ctx.beginPath();
          ctx.ellipse(lx - leafR, ly, leafR * 1.25, leafR * 0.62, -0.55, 0, Math.PI * 2);
          ctx.ellipse(lx + leafR, ly + leafR * 0.35, leafR * 1.25, leafR * 0.62, 0.55, 0, Math.PI * 2);
          ctx.fill();
        }

        // Glowing multi-petal blossom at vine tip
        const bx = vx + sway * 1.4;
        const by = top + vineLen;
        const petalR = Math.max(2.4, 5.2 * persp);
        const blossomCol =
          (i + v) % 3 === 0
            ? `rgba(255, 224, 102, ${alpha})`
            : (i + v) % 3 === 1
            ? `rgba(255, 107, 179, ${alpha})`
            : `rgba(96, 213, 255, ${alpha})`;
        ctx.fillStyle = blossomCol;
        for (let p = 0; p < 5; p++) {
          const pa = (p / 5) * Math.PI * 2 + this.elapsed * 0.8;
          ctx.beginPath();
          ctx.arc(bx + Math.cos(pa) * petalR * 0.75, by + Math.sin(pa) * petalR * 0.75, petalR * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(bx, by, petalR * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }

      // ULTRA-CRISP HOLOGRAPHIC GLASS NEON DISPLAYS READING "Judah and Elon" ON BOTH SIDES!
      if (i % 2 === 1 && depth < 11) {
        const signW = Math.max(42, 158 * persp);
        const signH = Math.max(20, 56 * persp);
        const signY = cy - signH * 0.5;

        this.drawJudahElonSign(ctx, left + 8 * persp, signY, signW, signH, alpha, '#00f5d4', '#ff4d9e');
        this.drawJudahElonSign(ctx, right - signW - 8 * persp, signY, signW, signH, alpha, '#ffe066', '#c77dff');
      }
    }

    // Floating bioluminescent firefly spores drifting across the corridor
    for (let f = 0; f < 34; f++) {
      const fx =
        cx +
        Math.sin(this.elapsed * (0.55 + (f % 5) * 0.14) + f * 2.1) * (w * 0.42);
      const fy =
        cy +
        Math.cos(this.elapsed * (0.7 + (f % 4) * 0.18) + f * 1.7) * (h * 0.36);
      const pulse = 0.45 + Math.sin(this.elapsed * 4.5 + f) * 0.45;
      const fr = 2.2 + (f % 3) * 1.4;
      ctx.fillStyle =
        f % 3 === 0
          ? `rgba(255, 232, 120, ${pulse})`
          : f % 3 === 1
          ? `rgba(82, 242, 184, ${pulse})`
          : `rgba(199, 125, 255, ${pulse})`;
      ctx.shadowColor = f % 2 === 0 ? '#ffe066' : '#52f2b8';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    // Radiant Destination Portal Beacon at center (grows as walkProgress -> 1!)
    const portalR = 18 + Math.pow(this.walkProgress, 1.8) * Math.min(w, h) * 0.25;
    const portalGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, portalR * 1.75);
    portalGrad.addColorStop(0, '#ffffff');
    portalGrad.addColorStop(0.32, '#ffe066');
    portalGrad.addColorStop(0.68, 'rgba(0, 245, 212, 0.58)');
    portalGrad.addColorStop(1, 'rgba(0, 245, 212, 0)');
    ctx.fillStyle = portalGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, portalR * 1.75, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawJudahElonSign(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    alpha: number,
    borderColor: string,
    glowColor: string
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    const rad = Math.max(4, h * 0.18);

    // Frosted holographic glass panel gradient
    const glassGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    glassGrad.addColorStop(0, 'rgba(20, 32, 78, 0.86)');
    glassGrad.addColorStop(0.5, 'rgba(10, 16, 44, 0.78)');
    glassGrad.addColorStop(1, 'rgba(32, 18, 72, 0.88)');

    ctx.fillStyle = glassGrad;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = Math.max(1.8, h * 0.065);
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 18;

    ctx.beginPath();
    ctx.roundRect(x, y, w, h, rad);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Diagonal glass specular sheen
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, rad);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.1, y);
    ctx.lineTo(x + w * 0.45, y);
    ctx.lineTo(x + w * 0.15, y + h);
    ctx.lineTo(x - w * 0.25, y + h);
    ctx.closePath();
    ctx.fill();

    // Subtle holographic scanlines
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    const step = Math.max(3, h * 0.14);
    for (let sy = y + 2; sy < y + h; sy += step) {
      ctx.fillRect(x, sy, w, 1);
    }
    ctx.restore();

    // Corner holographic tech brackets
    const br = Math.max(4, h * 0.2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.2, h * 0.045);
    ctx.beginPath();
    ctx.moveTo(x + 3, y + br);
    ctx.lineTo(x + 3, y + 3);
    ctx.lineTo(x + br, y + 3);
    ctx.moveTo(x + w - br, y + h - 3);
    ctx.lineTo(x + w - 3, y + h - 3);
    ctx.lineTo(x + w - 3, y + h - br);
    ctx.stroke();

    // Ultra-crisp neon text
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = borderColor;
    ctx.shadowBlur = 10;
    ctx.font = `700 ${Math.max(9, h * 0.35)}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Judah and Elon', x + w / 2, y + h / 2);
    ctx.restore();
  }

  private renderTriStage5Finale(
    ctx: CanvasRenderingContext2D,
    dt: number
  ): void {
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const cy = h * 0.44;
    this.stage5Time += dt;

    // Radiant golden-cosmic celebration sky
    const bg = ctx.createRadialGradient(cx, cy, 24, cx, cy, Math.max(w, h) * 0.88);
    bg.addColorStop(0, '#78350f');
    bg.addColorStop(0.28, '#4c1d95');
    bg.addColorStop(0.62, '#1e1b4b');
    bg.addColorStop(1, '#070a1e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Dual-layered rotating radiant golden sunbeams behind the sign
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.stage5Time * 0.28);
    const beamLen = Math.max(w, h) * 1.1;
    for (let i = 0; i < 16; i++) {
      ctx.rotate((Math.PI * 2) / 16);
      const bGrad = ctx.createLinearGradient(0, 0, 0, -beamLen);
      bGrad.addColorStop(0, i % 2 === 0 ? 'rgba(255, 232, 120, 0.3)' : 'rgba(82, 242, 184, 0.16)');
      bGrad.addColorStop(0.55, i % 2 === 0 ? 'rgba(255, 180, 30, 0.09)' : 'rgba(56, 189, 248, 0.05)');
      bGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-46, -beamLen);
      ctx.lineTo(46, -beamLen);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Celebratory background fireworks!
    if (this.particles.length < 320 && Math.random() < 0.09) {
      const fx = w * (0.12 + Math.random() * 0.76);
      const fy = h * (0.12 + Math.random() * 0.38);
      const fwCols = ['#ffe066', '#52f2b8', '#ff6b8b', '#60d5ff', '#c77dff'];
      const col = fwCols[Math.floor(Math.random() * fwCols.length)];
      for (let i = 0; i < 18; i++) {
        const a = (Math.PI * 2 * i) / 18;
        const spd = 90 + Math.random() * 190;
        this.particles.push({
          x: fx,
          y: fy,
          px: fx,
          py: fy,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 3.5,
          color: col,
          alpha: 1,
          life: 0,
          maxLife: 0.95 + Math.random() * 0.4,
          rot: 0,
          vRot: 0,
          kind: 'spark',
        });
      }
    }

    // MEGA-CELEBRATION: Burst hundreds of 3D-flipping dollar bills ($), gleaming gold coins & confetti!
    if (!this.stage5BurstDone) {
      this.stage5BurstDone = true;
      this.spawnMoneyShowerBurst(cx, cy, 220);
    }
    if (this.particles.length < 300 && Math.random() < 0.65) {
      this.spawnMoneyShowerBurst(
        w * (0.12 + Math.random() * 0.76),
        -24,
        6,
        true
      );
    }

    this.updateAndDrawMoneyShower(ctx, dt);

    // Huge Radiant Celebratory Sign: "Thank you for playing!"
    const popScale = Math.min(1, this.stage5Time * 2.2);
    const bounce = popScale < 1 ? 0.4 + popScale * 0.68 : 1 + Math.sin(this.stage5Time * 3.5) * 0.03;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(bounce, bounce);

    const signW = Math.min(w * 0.86, 700);
    const signH = Math.min(206, Math.max(134, h * 0.27));

    // Radiant golden halo behind sign
    const halo = ctx.createRadialGradient(0, 0, signH * 0.4, 0, 0, signW * 0.75);
    halo.addColorStop(0, 'rgba(255, 224, 102, 0.38)');
    halo.addColorStop(1, 'rgba(255, 224, 102, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, signW * 0.75, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(13, 20, 48, 0.92)';
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 7;
    ctx.shadowColor = '#ffd43b';
    ctx.shadowBlur = 40;
    ctx.beginPath();
    ctx.roundRect(-signW / 2, -signH / 2, signW, signH, 32);
    ctx.fill();
    ctx.stroke();

    // Inner gold trim
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 243, 176, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-signW / 2 + 10, -signH / 2 + 10, signW - 20, signH - 20, 24);
    ctx.stroke();

    ctx.font = `900 ${Math.min(62, signW * 0.092)}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textGrad = ctx.createLinearGradient(0, -36, 0, 36);
    textGrad.addColorStop(0, '#ffffff');
    textGrad.addColorStop(0.48, '#ffe066');
    textGrad.addColorStop(1, '#52f2b8');
    ctx.fillStyle = textGrad;
    ctx.shadowColor = 'rgba(255, 212, 59, 0.75)';
    ctx.shadowBlur = 22;
    ctx.fillText('Thank you for playing!', 0, -10);

    ctx.shadowBlur = 10;
    ctx.font = `700 ${Math.min(22, signW * 0.035)}px Fredoka, sans-serif`;
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText('👑 SHED TO TRILLIONAIRE — ULTIMATE CHAMPION! 💵✨', 0, 46);

    ctx.restore();
  }

  private spawnMoneyShowerBurst(
    ox: number,
    oy: number,
    count: number,
    rainFromTop = false
  ): void {
    const confettiColors = ['#ffe066', '#52f2b8', '#ff4d6d', '#60d5ff', '#c77dff', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      const kind: Particle['kind'] =
        r < 0.48 ? 'bill' : r < 0.78 ? 'coin' : 'confetti';

      const ang = rainFromTop
        ? Math.PI * 0.5 + (Math.random() - 0.5) * 0.8
        : Math.random() * Math.PI * 2;
      const spd = rainFromTop
        ? 120 + Math.random() * 200
        : 160 + Math.random() * 540;

      this.particles.push({
        x: ox + (Math.random() - 0.5) * 40,
        y: oy + (Math.random() - 0.5) * 30,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (rainFromTop ? 0 : 220),
        size: kind === 'bill' ? 30 + Math.random() * 14 : kind === 'coin' ? 12 + Math.random() * 8 : 8 + Math.random() * 7,
        color:
          kind === 'bill'
            ? '#22c55e'
            : kind === 'coin'
            ? '#ffd43b'
            : confettiColors[Math.floor(Math.random() * confettiColors.length)],
        alpha: 1,
        life: 0,
        maxLife: 4.5 + Math.random() * 3,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 5.2,
        flip: Math.random() * Math.PI * 2,
        vFlip: 3.5 + Math.random() * 4.5,
        kind,
      });
    }
  }

  private updateAndDrawMoneyShower(
    ctx: CanvasRenderingContext2D,
    dt: number
  ): void {
    const h = this.height;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.px = p.x;
      p.py = p.y;
      p.life += dt;
      if (p.kind === 'spark') {
        p.vy += 120 * dt;
      } else {
        p.vy += (p.kind === 'bill' ? 155 : 300) * dt;
      }
      if (p.kind === 'bill') {
        p.vx += Math.sin(p.life * 6 + i) * 95 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt;
      p.flip = (p.flip ?? 0) + (p.vFlip ?? 4) * dt;

      if (p.y > h + 70 || p.life > p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }

      if (p.kind === 'spark') {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.7;
        ctx.beginPath();
        ctx.moveTo(p.px ?? p.x, p.py ?? p.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (p.kind === 'bill') {
        // 3D-flipping realistic dollar bill with crisp $ emblem & border filigree
        const flipCos = Math.cos(p.flip);
        const squashY = Math.max(0.18, Math.abs(flipCos));
        ctx.scale(1, squashY);

        const bw = p.size * 1.82;
        const bh = p.size * 0.92;
        const billGrad = ctx.createLinearGradient(-bw / 2, -bh / 2, bw / 2, bh / 2);
        if (flipCos >= 0) {
          billGrad.addColorStop(0, '#4ade80');
          billGrad.addColorStop(0.5, '#16a34a');
          billGrad.addColorStop(1, '#15803d');
        } else {
          billGrad.addColorStop(0, '#22c55e');
          billGrad.addColorStop(0.5, '#14532d');
          billGrad.addColorStop(1, '#166534');
        }
        ctx.fillStyle = billGrad;
        ctx.strokeStyle = '#dcfce7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 3);
        ctx.fill();
        ctx.stroke();

        // Inner engraved banknote frame
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)';
        ctx.lineWidth = 1;
        ctx.strokeRect(-bw / 2 + 4, -bh / 2 + 4, bw - 8, bh - 8);

        // Center oval medallion & crisp $ emblem
        ctx.fillStyle = 'rgba(21, 128, 61, 0.85)';
        ctx.beginPath();
        ctx.ellipse(0, 0, bh * 0.38, bh * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fef08a';
        ctx.font = `900 ${Math.round(bh * 0.68)}px Fredoka, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 1);
      } else if (p.kind === 'coin') {
        // Gleaming specular gold coin
        const squash = Math.max(0.24, Math.abs(Math.cos(p.rot * 1.8)));
        ctx.scale(squash, 1);
        const coinGrad = ctx.createRadialGradient(-p.size * 0.35, -p.size * 0.35, 1, 0, 0, p.size);
        coinGrad.addColorStop(0, '#ffffff');
        coinGrad.addColorStop(0.32, '#ffe066');
        coinGrad.addColorStop(0.75, '#f59e0b');
        coinGrad.addColorStop(1, '#b45309');
        ctx.fillStyle = coinGrad;
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Raised inner rim
        ctx.strokeStyle = 'rgba(255, 251, 235, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.74, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#78350f';
        ctx.font = `900 ${Math.round(p.size * 1.05)}px Fredoka, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 1);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
      }

      ctx.restore();
    }
  }

  // =========================================================================
  // 2. WILLY WONKA FACTORY & SPACE ROCKET SUPER SECRET ENDING (3 PHASES)
  // =========================================================================
  private renderWillyWonkaRocket(
    ctx: CanvasRenderingContext2D,
    dt: number
  ): void {
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const cy = h / 2;
    const t = this.elapsed;

    if (t < 3.6) {
      // PHASE 1: 1-in-1,000,000 Golden Ticket Reveal
      const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, Math.max(w, h) * 0.85);
      bg.addColorStop(0, '#9a3412');
      bg.addColorStop(0.35, '#581c87');
      bg.addColorStop(0.75, '#1e0b36');
      bg.addColorStop(1, '#080312');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Rotating volumetric golden rays
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.55);
      const rLen = Math.max(w, h);
      for (let i = 0; i < 14; i++) {
        ctx.rotate((Math.PI * 2) / 14);
        const rGrad = ctx.createLinearGradient(0, 0, 0, -rLen);
        rGrad.addColorStop(0, 'rgba(255, 224, 102, 0.28)');
        rGrad.addColorStop(0.55, 'rgba(255, 165, 30, 0.09)');
        rGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = rGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-36, -rLen);
        ctx.lineTo(36, -rLen);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Volumetric golden bloom behind ticket
      this.drawAtmosphericBloom(ctx, cx, cy - 10, Math.min(w, h) * 0.45, 'rgba(255, 224, 102, 0.35)');

      // Shimmering Golden Ticket
      const tilt = Math.sin(t * 3.5) * 0.08;
      const scale = Math.min(1, t * 1.4);
      ctx.save();
      ctx.translate(cx, cy - 10);
      ctx.rotate(tilt);
      ctx.scale(scale, scale);

      const tw = Math.min(440, w * 0.82);
      const th = tw * 0.48;
      const tGrad = ctx.createLinearGradient(-tw / 2, -th / 2, tw / 2, th / 2);
      tGrad.addColorStop(0, '#fff3b0');
      tGrad.addColorStop(0.45, '#ffd43b');
      tGrad.addColorStop(1, '#d97706');
      ctx.fillStyle = tGrad;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.shadowColor = '#ffd43b';
      ctx.shadowBlur = 35;
      ctx.beginPath();
      ctx.roundRect(-tw / 2, -th / 2, tw, th, 18);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#451a03';
      ctx.font = `900 ${Math.round(th * 0.24)}px Fredoka, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('🎫 GOLDEN TICKET 🎫', 0, -th * 0.08);
      ctx.font = `700 ${Math.round(th * 0.13)}px Fredoka, sans-serif`;
      ctx.fillText('1 IN 1,000,000 GRAND WINNER!', 0, th * 0.22);
      ctx.restore();

      this.drawEndingFooter(ctx, 'PHASE 1: YOU FOUND THE 1-IN-1,000,000 GOLDEN TICKET!');
    } else if (t < 7.6) {
      // PHASE 2: Willy Wonka Factory Mogul (Chocolate Waterfall + Candy Gears + Golden Top Hat)
      const pT = t - 3.6;
      const bg = ctx.createRadialGradient(cx, cy * 0.8, 30, cx, cy, Math.max(w, h) * 0.85);
      bg.addColorStop(0, '#7e22ce');
      bg.addColorStop(0.55, '#3b0764');
      bg.addColorStop(1, '#140424');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      this.drawAtmosphericBloom(ctx, cx, cy - 20, Math.min(w, h) * 0.45, 'rgba(255, 212, 59, 0.24)');

      // Chocolate waterfall in background
      const wfW = Math.min(260, w * 0.34);
      const wfGrad = ctx.createLinearGradient(cx - wfW / 2, 0, cx + wfW / 2, 0);
      wfGrad.addColorStop(0, '#451a03');
      wfGrad.addColorStop(0.5, '#78350f');
      wfGrad.addColorStop(1, '#451a03');
      ctx.fillStyle = wfGrad;
      ctx.fillRect(cx - wfW / 2, 0, wfW, h);

      // Animated chocolate flow ripples
      ctx.fillStyle = 'rgba(180, 100, 45, 0.35)';
      for (let i = 0; i < 12; i++) {
        const ry = ((pT * 260 + i * 70) % (h + 60)) - 30;
        ctx.fillRect(cx - wfW * 0.42 + (i % 3) * 35, ry, 42, 26);
      }

      // Spinning Candy Gears on left & right
      this.drawCandyGear(ctx, w * 0.2, h * 0.45, 76, pT * 1.4, '#ff4d9e', '#ffe066');
      this.drawCandyGear(ctx, w * 0.8, h * 0.45, 76, -pT * 1.4, '#00f5d4', '#ff9f1c');

      // Golden Top Hat Mogul Centerpiece
      ctx.save();
      ctx.translate(cx, cy - 15 + Math.sin(pT * 4) * 10);
      ctx.fillStyle = '#ffd43b';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 5;
      // Hat crown
      ctx.beginPath();
      ctx.roundRect(-62, -105, 124, 96, 14);
      ctx.fill();
      ctx.stroke();
      // Purple ribbon
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(-62, -32, 124, 22);
      // Hat brim
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.ellipse(0, -8, 102, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      this.drawEndingFooter(ctx, 'PHASE 2: WILLY WONKA FACTORY MOGUL — RICHEST PERSON ALIVE!');
    } else {
      // PHASE 3: Giant Gleaming Space Rocket Ship Blasting Off into Starry Space!
      const pT = t - 7.6;
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#020617');
      bg.addColorStop(0.45, '#0f172a');
      bg.addColorStop(0.78, '#1e1b4b');
      bg.addColorStop(1, '#431407');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      this.drawStarfield(ctx, dt, 420);

      // Rocket ascends smoothly with roaring flames
      const liftY = h * 0.65 - Math.min(h * 0.32, pT * 95) + Math.sin(pT * 18) * 3;
      const rx = cx;

      // Engine volumetric exhaust bloom
      this.drawAtmosphericBloom(ctx, rx, liftY + 115, 190, 'rgba(255, 159, 28, 0.48)');

      // Spawn roaring flame & smoke particles
      for (let i = 0; i < 4; i++) {
        this.particles.push({
          x: rx + (Math.random() - 0.5) * 36,
          y: liftY + 95,
          vx: (Math.random() - 0.5) * 90,
          vy: 180 + Math.random() * 240,
          size: 12 + Math.random() * 18,
          color: Math.random() < 0.5 ? '#ff9f1c' : '#ffe066',
          alpha: 0.95,
          life: 0,
          maxLife: 0.65,
          rot: 0,
          vRot: 0,
          kind: 'spark',
        });
      }
      this.updateAndDrawParticles(ctx, dt, 0);

      // Draw Giant Gleaming Rocket
      ctx.save();
      ctx.translate(rx, liftY);
      // Fins
      ctx.fillStyle = '#ef233c';
      ctx.beginPath();
      ctx.moveTo(-44, 30);
      ctx.lineTo(-82, 92);
      ctx.lineTo(-34, 82);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(44, 30);
      ctx.lineTo(82, 92);
      ctx.lineTo(34, 82);
      ctx.closePath();
      ctx.fill();

      // Metallic silver/gold hull
      const hullGrad = ctx.createLinearGradient(-46, 0, 46, 0);
      hullGrad.addColorStop(0, '#cbd5e1');
      hullGrad.addColorStop(0.5, '#ffffff');
      hullGrad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = hullGrad;
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -130);
      ctx.quadraticCurveTo(54, -40, 46, 85);
      ctx.lineTo(-46, 85);
      ctx.quadraticCurveTo(-54, -40, 0, -130);
      ctx.fill();
      ctx.stroke();

      // Golden Wonka Porthole Window
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, -24, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎩', 0, -23);
      ctx.restore();

      this.drawEndingFooter(ctx, '🚀 BLASTING OFF IN THE WONKA SPACE ROCKET! 🍫🌌');
    }
  }

  private drawCandyGear(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    rot: number,
    c1: string,
    c2: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = c1;
    for (let i = 0; i < 10; i++) {
      ctx.rotate((Math.PI * 2) / 10);
      ctx.fillRect(-10, -r - 12, 20, 24);
    }
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // =========================================================================
  // 3-15. CUSTOM ANIMATED CANVAS SCENES FOR ALL OTHER 13 ENDINGS
  // =========================================================================

  private renderSantaClaus(ctx: CanvasRenderingContext2D, dt: number): void {
    const w = this.width;
    const h = this.height;
    const t = this.elapsed;

    // Winter night sky with Northern Lights aurora shimmer
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#040b24');
    bg.addColorStop(0.5, '#0f2259');
    bg.addColorStop(1, '#1d3557');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soft emerald/cyan aurora glow
    this.drawAtmosphericBloom(ctx, w * 0.3 + Math.sin(t * 0.6) * 80, h * 0.25, w * 0.42, 'rgba(6, 214, 160, 0.2)');
    this.drawAtmosphericBloom(ctx, w * 0.8, h * 0.22, 200, 'rgba(254, 240, 138, 0.26)');

    // Big glowing moon
    ctx.fillStyle = '#fef9c3';
    ctx.shadowColor = '#fef08a';
    ctx.shadowBlur = 40;
    ctx.beginPath();
    ctx.arc(w * 0.8, h * 0.22, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Snowflakes + falling presents
    if (Math.random() < 0.55) {
      this.particles.push({
        x: Math.random() * w,
        y: -10,
        vx: -25 + Math.random() * 15,
        vy: 70 + Math.random() * 60,
        size: 3 + Math.random() * 4,
        color: '#ffffff',
        alpha: 0.9,
        life: 0,
        maxLife: 7,
        rot: 0,
        vRot: 0,
        kind: 'spark',
      });
    }

    // Flying Sleigh across sky
    const sleighX = ((t * 170) % (w + 340)) - 170;
    const sleighY = h * 0.3 + Math.sin(t * 3) * 24;

    if (Math.random() < 0.14) {
      const giftCols = ['#ef233c', '#06d6a0', '#ffd43b', '#38bdf8'];
      this.particles.push({
        x: sleighX,
        y: sleighY + 20,
        vx: (Math.random() - 0.5) * 30,
        vy: 110,
        size: 20,
        color: giftCols[Math.floor(Math.random() * giftCols.length)],
        alpha: 1,
        life: 0,
        maxLife: 5,
        rot: 0,
        vRot: 2,
        kind: 'gift',
      });
    }

    // Update & draw snow + gifts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > h + 30 || p.life > p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'gift') {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 10, p.y - 10, 20, 20);
        ctx.fillStyle = '#fff';
        ctx.fillRect(p.x - 2, p.y - 10, 4, 20);
        ctx.fillRect(p.x - 10, p.y - 2, 20, 4);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw Sleigh + Reindeer
    ctx.save();
    ctx.translate(sleighX, sleighY);
    ctx.font = '56px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🦌🦌🛷🎅', 0, 0);
    ctx.restore();

    // Snowy city skyline silhouette
    ctx.fillStyle = '#0f172a';
    for (let x = 0; x < w; x += 72) {
      const bh = 80 + ((x * 37) % 110);
      ctx.fillRect(x, h - bh, 64, bh);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(x, h - bh, 64, 8);
      ctx.fillStyle = '#0f172a';
    }

    this.drawEndingFooter(ctx, '🎅 HO HO HO! SANTA CLAUS DELIVERS PRESENTS TO ALL OF BOOMTOWN!');
  }

  private renderRobber(ctx: CanvasRenderingContext2D, _dt: number): void {
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const cy = h / 2;
    const t = this.elapsed;

    // Midnight vault room with dramatic spotlight & crimson alarm atmosphere
    const vBg = ctx.createRadialGradient(cx, cy - 10, 30, cx, cy, Math.max(w, h) * 0.8);
    vBg.addColorStop(0, '#1e293b');
    vBg.addColorStop(0.55, '#0f172a');
    vBg.addColorStop(1, '#03060f');
    ctx.fillStyle = vBg;
    ctx.fillRect(0, 0, w, h);
    this.drawAtmosphericBloom(ctx, cx, cy - 10, Math.min(w, h) * 0.42, 'rgba(255, 30, 66, 0.16)');

    // Giant steel vault circle in center
    ctx.strokeStyle = '#475569';
    ctx.fillStyle = '#1e293b';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, cy - 10, Math.min(w, h) * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Overflowing loot bags & diamonds inside vault
    ctx.font = '56px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('💰💎💰', cx, cy + 12);
    ctx.font = '68px sans-serif';
    ctx.fillText('🥷', cx + Math.sin(t * 4) * 55, cy - 30 + Math.abs(Math.cos(t * 4)) * -25);

    // Sweeping red security lasers
    for (let i = 0; i < 6; i++) {
      const y1 = h * 0.1 + ((i * 130 + Math.sin(t * 2 + i) * 70) % (h * 0.8));
      const y2 = h * 0.1 + (((i + 2) * 140 + Math.cos(t * 2.3 + i) * 80) % (h * 0.8));
      ctx.strokeStyle = 'rgba(255, 30, 66, 0.85)';
      ctx.lineWidth = 3.5;
      ctx.shadowColor = '#ff1e42';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(0, y1);
      ctx.lineTo(w, y2);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    this.drawEndingFooter(ctx, '🥷 MASTER HEIST COMPLETE! LASER-DODGING LEGEND OF THE VAULT!');
  }

  private renderElonMusk(ctx: CanvasRenderingContext2D, dt: number): void {
    const w = this.width;
    const h = this.height;
    const t = this.elapsed;

    // Martian twilight sky with atmospheric horizon glow
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#050412');
    bg.addColorStop(0.45, '#431412');
    bg.addColorStop(0.75, '#9a3412');
    bg.addColorStop(1, '#ea580c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    this.drawAtmosphericBloom(ctx, w * 0.5, h * 0.68, w * 0.55, 'rgba(251, 146, 60, 0.28)');

    this.drawStarfield(ctx, dt, 40);

    // Red Mars hills
    ctx.fillStyle = '#8c2f19';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.quadraticCurveTo(w * 0.3, h * 0.62, w * 0.6, h * 0.73);
    ctx.quadraticCurveTo(w * 0.85, h * 0.8, w, h * 0.68);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Glass Mars Biodomes
    const domePositions = [w * 0.25, w * 0.5, w * 0.75];
    for (const dx of domePositions) {
      ctx.fillStyle = 'rgba(96, 213, 255, 0.28)';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(dx, h * 0.74, 58, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Rolling Mars Rover
    const roverX = ((t * 75) % (w + 120)) - 60;
    ctx.font = '42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🤖', roverX, h * 0.78);

    // Launching Starship Rockets!
    for (let r = 0; r < 2; r++) {
      const rx = w * (r === 0 ? 0.35 : 0.66);
      const ry = h * 0.68 - ((t * 140 + r * 240) % (h * 0.85));
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.ellipse(rx, ry + 52, 12, 28 + Math.random() * 14, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(rx, ry - 48);
      ctx.lineTo(rx + 18, ry + 40);
      ctx.lineTo(rx - 18, ry + 40);
      ctx.closePath();
      ctx.fill();
    }

    this.drawEndingFooter(ctx, '🚀 MARS COLONY ESTABLISHED! STARSHIPS LAUNCHING TO THE STARS!');
  }

  private renderShadowSyndicate(ctx: CanvasRenderingContext2D, _dt: number): void {
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const cy = h / 2;
    const t = this.elapsed;

    // Cyber-purple & crimson throne room
    const bg = ctx.createRadialGradient(cx, cy, 30, cx, cy, Math.max(w, h) * 0.75);
    bg.addColorStop(0, '#4a044e');
    bg.addColorStop(0.6, '#1e052e');
    bg.addColorStop(1, '#07020d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Floating holographic surveillance screens
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + t * 0.35;
      const sx = cx + Math.cos(ang) * Math.min(w * 0.34, 290);
      const sy = cy + Math.sin(ang) * Math.min(h * 0.22, 130);
      ctx.fillStyle = 'rgba(255, 77, 109, 0.16)';
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 2.5;
      ctx.fillRect(sx - 56, sy - 34, 112, 68);
      ctx.strokeRect(sx - 56, sy - 34, 112, 68);
      ctx.fillStyle = '#ffd6de';
      ctx.font = '700 11px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`CAM 0${i + 1}: ONLINE`, sx, sy + 4);
    }

    // Center Holographic Throne Emblem
    ctx.strokeStyle = '#c77dff';
    ctx.lineWidth = 5;
    ctx.shadowColor = '#c77dff';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(cx, cy, 92 + Math.sin(t * 4) * 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.font = '74px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👑', cx, cy - 36);
    ctx.fillText('🕶️', cx, cy + 28);

    this.drawEndingFooter(ctx, '🕶️ SUPREME BOSS OF THE SHADOW SYNDICATE!');
  }

  private renderMoleKing(ctx: CanvasRenderingContext2D, _dt: number): void {
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const cy = h / 2;
    const t = this.elapsed;

    // Underground crystal cavern
    const bg = ctx.createRadialGradient(cx, cy, 30, cx, cy, Math.max(w, h) * 0.75);
    bg.addColorStop(0, '#2e1a47');
    bg.addColorStop(1, '#120b1f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Giant glowing crystals around cavern floor & ceiling
    const crystalCols = ['#00f5d4', '#c77dff', '#ffe066', '#38bdf8'];
    for (let i = 0; i < 12; i++) {
      const x = (i / 11) * w;
      const ch = 90 + ((i * 47) % 110);
      const glow = 0.7 + Math.sin(t * 3 + i) * 0.3;
      ctx.save();
      ctx.globalAlpha = glow;
      ctx.fillStyle = crystalCols[i % crystalCols.length];
      ctx.beginPath();
      ctx.moveTo(x - 24, h);
      ctx.lineTo(x, h - ch);
      ctx.lineTo(x + 24, h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Golden Mole Crown centerpiece
    ctx.save();
    ctx.translate(cx, cy - 15 + Math.sin(t * 3) * 10);
    ctx.shadowColor = '#ffd43b';
    ctx.shadowBlur = 30;
    ctx.font = '96px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👑', 0, -34);
    ctx.font = '62px sans-serif';
    ctx.fillText('💎⛏️💎', 0, 48);
    ctx.restore();

    this.drawEndingFooter(ctx, '👑 ALL HAIL THE MOLE KING OF THE CRYSTAL KINGDOM!');
  }

  private renderTimeTraveler(ctx: CanvasRenderingContext2D, _dt: number): void {
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const cy = h / 2;
    const t = this.elapsed;

    // Fade trail for Matrix rain
    ctx.fillStyle = 'rgba(5, 8, 18, 0.25)';
    ctx.fillRect(0, 0, w, h);

    // Falling neon green/purple Matrix code
    ctx.font = '700 18px monospace';
    for (let i = 0; i < this.matrixCols.length; i++) {
      const x = i * 22;
      const y = this.matrixCols[i];
      ctx.fillStyle = i % 3 === 0 ? '#c77dff' : '#06d6a0';
      const ch = String.fromCharCode(0x30 + Math.floor(Math.random() * 42));
      ctx.fillText(ch, x, y);
      this.matrixCols[i] = y > h + 20 ? 0 : y + 18;
    }

    // Swirling Neon Time Vortex
    ctx.save();
    ctx.translate(cx, cy);
    for (let r = 1; r <= 7; r++) {
      ctx.strokeStyle = r % 2 === 0 ? '#06d6a0' : '#c77dff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 28, t * (r * 0.4), t * (r * 0.4) + Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.font = '74px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⏳', 0, 0);
    ctx.restore();

    this.drawEndingFooter(ctx, '⏳ TIME TRAVELER! MASTER OF THE GLITCH MATRIX!');
  }

  private renderAlienOverlord(ctx: CanvasRenderingContext2D, dt: number): void {
    const w = this.width;
    const h = this.height;
    const t = this.elapsed;

    ctx.fillStyle = '#030712';
    ctx.fillRect(0, 0, w, h);
    this.drawStarfield(ctx, dt, 100);

    // Moon surface arc at bottom
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.ellipse(w / 2, h + 180, w * 0.85, 290, 0, Math.PI, 0);
    ctx.fill();

    // UFO Fleet with emerald tractor beams
    for (let i = 0; i < 5; i++) {
      const ux = w * (0.15 + i * 0.175) + Math.sin(t * 1.8 + i) * 28;
      const uy = h * (0.28 + (i % 2) * 0.12) + Math.cos(t * 2.2 + i) * 14;

      // Tractor beam
      const beam = ctx.createLinearGradient(ux, uy, ux, h * 0.85);
      beam.addColorStop(0, 'rgba(6, 214, 160, 0.48)');
      beam.addColorStop(1, 'rgba(6, 214, 160, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(ux - 14, uy + 10);
      ctx.lineTo(ux + 14, uy + 10);
      ctx.lineTo(ux + 58, h * 0.85);
      ctx.lineTo(ux - 58, h * 0.85);
      ctx.closePath();
      ctx.fill();

      // Saucer
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(ux, uy, 42, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#52f2b8';
      ctx.beginPath();
      ctx.arc(ux, uy - 8, 18, Math.PI, 0);
      ctx.fill();
    }

    // Moon Mayor ceremony icon
    ctx.font = '60px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('👽👑', w / 2, h * 0.78);

    this.drawEndingFooter(ctx, '🛸 ALIEN OVERLORD & OFFICIAL MAYOR OF THE MOON!');
  }

  private renderChefSupreme(ctx: CanvasRenderingContext2D, dt: number): void {
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const cy = h / 2;
    const t = this.elapsed;

    const bg = ctx.createRadialGradient(cx, cy, 30, cx, cy, Math.max(w, h) * 0.75);
    bg.addColorStop(0, '#7c2d12');
    bg.addColorStop(1, '#1c0f0a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Culinary fireworks
    if (Math.random() < 0.25) {
      const fx = w * (0.15 + Math.random() * 0.7);
      const fy = h * (0.15 + Math.random() * 0.5);
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * 2 * i) / 16;
        this.particles.push({
          x: fx,
          y: fy,
          vx: Math.cos(a) * 180,
          vy: Math.sin(a) * 180,
          size: 5,
          color: i % 2 === 0 ? '#ffe066' : '#ff6b8b',
          alpha: 1,
          life: 0,
          maxLife: 0.9,
          rot: 0,
          vRot: 0,
          kind: 'spark',
        });
      }
    }
    this.updateAndDrawParticles(ctx, dt, 120);

    // Crossed Golden Fork & Golden Spoon Scepters!
    ctx.save();
    ctx.translate(cx, cy - 15);
    ctx.shadowColor = '#ffd43b';
    ctx.shadowBlur = 28;
    ctx.scale(1 + Math.sin(t * 4) * 0.06, 1 + Math.sin(t * 4) * 0.06);
    ctx.font = '88px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🍴🥄', 0, -10);
    ctx.font = '44px sans-serif';
    ctx.fillText('⭐⭐⭐⭐⭐', 0, 68);
    ctx.restore();

    this.drawEndingFooter(ctx, '👨‍🍳 CHEF SUPREME — WIELDER OF THE GOLDEN FORK & SPOON!');
  }

  private renderPirateTreasure(ctx: CanvasRenderingContext2D, _dt: number): void {
    const w = this.width;
    const h = this.height;
    const t = this.elapsed;

    // Tropical golden-hour sunset sky with warm sun bloom
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
    sky.addColorStop(0, '#0369a1');
    sky.addColorStop(0.48, '#38bdf8');
    sky.addColorStop(0.82, '#fb923c');
    sky.addColorStop(1, '#fef08a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    this.drawAtmosphericBloom(ctx, w * 0.22, h * 0.48, 220, 'rgba(254, 240, 138, 0.5)');

    // Treasure island on right
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(w * 0.78, h * 0.68, 160, 56, 0, Math.PI, 0);
    ctx.fill();
    ctx.font = '68px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌴', w * 0.84, h * 0.59);
    ctx.font = '54px sans-serif';
    ctx.fillText('💰💎👑', w * 0.72, h * 0.64);

    // Bobbing Pirate Ship
    const shipX = w * 0.32 + Math.sin(t * 1.2) * 24;
    const shipY = h * 0.62 + Math.sin(t * 2.8) * 10;
    ctx.save();
    ctx.translate(shipX, shipY);
    ctx.rotate(Math.sin(t * 2.4) * 0.06);
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.moveTo(-75, 0);
    ctx.lineTo(75, 0);
    ctx.lineTo(52, 34);
    ctx.lineTo(-52, 34);
    ctx.closePath();
    ctx.fill();
    // Mast & billowing sail
    ctx.fillStyle = '#451a03';
    ctx.fillRect(-4, -100, 8, 100);
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.moveTo(4, -95);
    ctx.quadraticCurveTo(64, -55, 4, -12);
    ctx.closePath();
    ctx.fill();
    ctx.font = '32px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🏴‍☠️', 0, -105);
    ctx.restore();

    // Sparkling turquoise waves
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(0, h * 0.67, w, h * 0.33);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    for (let i = 0; i < 14; i++) {
      const wx = ((i * 120 + t * 60) % (w + 120)) - 60;
      const wy = h * 0.72 + (i % 3) * 38;
      ctx.fillRect(wx, wy, 56, 6);
    }

    this.drawEndingFooter(ctx, '🏴‍☠️ AHOY! LEGENDARY CAPTAIN OF PIRATE TREASURE COVE!');
  }

  private renderMasterPainter(ctx: CanvasRenderingContext2D, dt: number): void {
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const cy = h / 2;

    if (this.elapsed < 0.06) {
      ctx.fillStyle = '#120826';
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = 'rgba(18, 8, 38, 0.06)';
      ctx.fillRect(0, 0, w, h);
    }

    // Spawn vibrant rainbow paint splashes
    const rainbow = ['#ff4d6d', '#ff9f1c', '#ffe066', '#06d6a0', '#38bdf8', '#a855f7'];
    if (Math.random() < 0.45) {
      this.particles.push({
        x: w * (0.1 + Math.random() * 0.8),
        y: h * (0.1 + Math.random() * 0.8),
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 40,
        size: 16 + Math.random() * 44,
        color: rainbow[Math.floor(Math.random() * rainbow.length)],
        alpha: 0.85,
        life: 0,
        maxLife: 3.2,
        rot: 0,
        vRot: 0,
        kind: 'splat',
      });
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life > p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife) * 0.85;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating Cosmic Masterpiece Frame
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 8;
    ctx.strokeRect(cx - 160, cy - 110, 320, 220);
    ctx.font = '72px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🎨🖌️🌌', cx, cy);

    this.drawEndingFooter(ctx, '🎨 MASTER PAINTER — CREATING COSMIC MASTERPIECES!');
  }

  private renderMasterBuilder(ctx: CanvasRenderingContext2D, _dt: number): void {
    const w = this.width;
    const h = this.height;
    const t = this.elapsed;

    // Golden sunrise sky with warm volumetric sun halo
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0369a1');
    sky.addColorStop(0.5, '#38bdf8');
    sky.addColorStop(0.82, '#fdba74');
    sky.addColorStop(1, '#fef08a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    this.drawAtmosphericBloom(ctx, w * 0.5, h * 0.72, Math.max(w, h) * 0.48, 'rgba(254, 240, 138, 0.45)');

    // Rising Golden Skyscrapers!
    const rise = Math.min(1, t * 0.45);
    const count = 9;
    const bw = Math.min(86, (w * 0.84) / count);
    const startX = (w - count * (bw + 10)) / 2;

    for (let i = 0; i < count; i++) {
      const targetH = 140 + Math.sin(i * 1.1 + 0.5) * 90 + (i === 4 ? 130 : 0);
      const curH = targetH * rise;
      const bx = startX + i * (bw + 10);
      const by = h - curH;

      const grad = ctx.createLinearGradient(bx, by, bx + bw, by);
      grad.addColorStop(0, '#d97706');
      grad.addColorStop(0.5, '#fde047');
      grad.addColorStop(1, '#b45309');
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, bw, curH);

      // Twinkling windows
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      for (let wy = by + 16; wy < h - 24; wy += 24) {
        for (let wx = bx + 10; wx < bx + bw - 14; wx += 18) {
          ctx.fillRect(wx, wy, 10, 12);
        }
      }
    }

    this.drawEndingFooter(ctx, '🏗️ MASTER BUILDER — ARCHITECT OF THE GOLDEN SKYLINE!');
  }

  private renderMillionaire(ctx: CanvasRenderingContext2D, dt: number): void {
    const w = this.width;
    const h = this.height;
    const cx = w / 2;

    const bg = ctx.createRadialGradient(cx, h * 0.45, 30, cx, h * 0.5, Math.max(w, h) * 0.82);
    bg.addColorStop(0, '#2563eb');
    bg.addColorStop(0.5, '#1e3a8a');
    bg.addColorStop(1, '#080e24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    this.drawAtmosphericBloom(ctx, cx, h * 0.52, 260, 'rgba(255, 212, 59, 0.28)');

    // Golden coin rain
    if (this.particles.length < 130 && Math.random() < 0.7) {
      this.spawnMoneyShowerBurst(Math.random() * w, -20, 3, true);
    }
    this.updateAndDrawMoneyShower(ctx, dt);

    // Luxury Mansion silhouette
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 4;
    ctx.fillRect(cx - 170, h * 0.52, 340, 140);
    ctx.strokeRect(cx - 170, h * 0.52, 340, 140);
    // Roof pediment
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(cx - 190, h * 0.52);
    ctx.lineTo(cx, h * 0.36);
    ctx.lineTo(cx + 190, h * 0.52);
    ctx.closePath();
    ctx.fill();

    ctx.font = '56px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🏰💵✨', cx, h * 0.62);

    this.drawEndingFooter(ctx, '💵 OFFICIAL MILLIONAIRE! FROM A WOODEN SHED TO MANSION LUXURY!');
  }

  private renderBillionaire(ctx: CanvasRenderingContext2D, dt: number): void {
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const t = this.elapsed;

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#090d24');
    bg.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Sweeping spotlights
    for (let i = 0; i < 3; i++) {
      const ang = Math.sin(t * 1.4 + i * 2) * 0.45;
      ctx.save();
      ctx.translate(w * (0.2 + i * 0.3), h);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(96, 213, 255, 0.14)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-70, -h * 1.2);
      ctx.lineTo(70, -h * 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Giant Glass Mega-Corp Tower
    const towerGrad = ctx.createLinearGradient(cx - 85, 0, cx + 85, 0);
    towerGrad.addColorStop(0, '#1d4ed8');
    towerGrad.addColorStop(0.5, '#60d5ff');
    towerGrad.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = towerGrad;
    ctx.fillRect(cx - 85, h * 0.22, 170, h * 0.78);

    // Confetti & Money Storm
    if (this.particles.length < 160 && Math.random() < 0.75) {
      this.spawnMoneyShowerBurst(Math.random() * w, -20, 4, true);
    }
    this.updateAndDrawMoneyShower(ctx, dt);

    ctx.font = '700 32px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe066';
    ctx.fillText('MEGA-CORP HQ', cx, h * 0.2);

    this.drawEndingFooter(ctx, '🏢 MEGA-CORP BILLIONAIRE! NEXT STOP: $1 TRILLION!');
  }

  // =========================================================================
  // Shared Canvas Helpers
  // =========================================================================
  private drawStarfield(
    ctx: CanvasRenderingContext2D,
    dt: number,
    speed: number
  ): void {
    const cx = this.width / 2;
    const cy = this.height / 2;
    for (const s of this.stars) {
      s.z -= speed * dt;
      if (s.z <= 2) {
        s.x = (Math.random() - 0.5) * 2000;
        s.y = (Math.random() - 0.5) * 1400;
        s.z = 1200;
      }
      const k = 320 / s.z;
      const sx = cx + s.x * k;
      const sy = cy + s.y * k;
      if (sx < 0 || sx > this.width || sy < 0 || sy > this.height) continue;
      const size = Math.max(1.2, (1 - s.z / 1200) * 4.2);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(sx, sy, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private updateAndDrawParticles(
    ctx: CanvasRenderingContext2D,
    dt: number,
    gravity: number,
    withTrails = false
  ): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.px = p.x;
      p.py = p.y;
      p.life += dt;
      if (p.life >= p.maxLife) {
        // Multi-stage firework crackle burst!
        if (p.crackle && this.particles.length < 360) {
          for (let c = 0; c < 4; c++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 45 + Math.random() * 90;
            this.particles.push({
              x: p.x,
              y: p.y,
              px: p.x,
              py: p.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              size: 2.2,
              color: '#ffffff',
              alpha: 1,
              life: 0,
              maxLife: 0.28,
              rot: 0,
              vRot: 0,
              kind: 'spark',
            });
          }
        }
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      if (withTrails && p.px !== undefined && p.py !== undefined) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, p.size * 0.78);
        ctx.beginPath();
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawAtmosphericBloom(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    color: string
  ): void {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawEndingFooter(ctx: CanvasRenderingContext2D, text: string): void {
    const w = this.width;
    const h = this.height;
    ctx.save();
    // Subtle cinematic bottom vignette so footer text always gleams crisply
    const vig = ctx.createLinearGradient(0, h - 110, 0, h);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(2, 4, 14, 0.72)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, h - 110, w, 110);

    ctx.font = `700 ${Math.min(28, Math.max(16, w * 0.032))}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe066';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 14;
    ctx.fillText(text, w / 2, h - 38, w - 48);
    ctx.restore();
  }
}
