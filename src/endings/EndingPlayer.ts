import type { EndingDef, EndingId } from '../types/game';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  rot: number;
  vRot: number;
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
  radius: number;
  hasRing?: boolean;
  ringColor?: string;
  ringTilt?: number;
  isEarth?: boolean;
  isJupiter?: boolean;
  isMars?: boolean;
}

const PLANETS: PlanetSpec[] = [
  { name: 'MERCURY', baseColor: '#b5ada3', accentColor: '#7d756d', radius: 34 },
  { name: 'VENUS', baseColor: '#f4c76b', accentColor: '#d98a2b', radius: 46 },
  { name: 'EARTH', baseColor: '#1d7be0', accentColor: '#22c55e', radius: 52, isEarth: true },
  { name: 'MARS', baseColor: '#e05336', accentColor: '#9c2c18', radius: 40, isMars: true },
  { name: 'JUPITER', baseColor: '#e6b88a', accentColor: '#b8683a', radius: 82, isJupiter: true },
  {
    name: 'SATURN',
    baseColor: '#f3d999',
    accentColor: '#c9a356',
    radius: 68,
    hasRing: true,
    ringColor: 'rgba(255, 224, 145, 0.82)',
    ringTilt: -0.32,
  },
  {
    name: 'URANUS',
    baseColor: '#7be3f6',
    accentColor: '#3cb4cc',
    radius: 50,
    hasRing: true,
    ringColor: 'rgba(180, 245, 255, 0.5)',
    ringTilt: 0.72,
  },
  { name: 'NEPTUNE', baseColor: '#2563eb', accentColor: '#1e3a8a', radius: 50 },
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

    // Intense screen shake
    const shakeAmp = Math.max(4, 18 * Math.sin(t * 2.5) + 10);
    const sx = (Math.random() - 0.5) * shakeAmp;
    const sy = (Math.random() - 0.5) * shakeAmp;

    ctx.save();
    ctx.translate(sx, sy);

    // Cosmic flash background
    const bg = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(w, h) * 0.8);
    bg.addColorStop(0, '#4c1d95');
    bg.addColorStop(0.45, '#1e1042');
    bg.addColorStop(1, '#04030c');
    ctx.fillStyle = bg;
    ctx.fillRect(-30, -30, w + 60, h + 60);

    // Expanding golden shockwave rings
    for (let i = 0; i < 4; i++) {
      const phase = ((t * 1.15 + i * 0.25) % 1);
      const r = phase * Math.max(w, h) * 0.85;
      ctx.strokeStyle = `rgba(255, 212, 59, ${(1 - phase) * 0.85})`;
      ctx.lineWidth = 10 * (1 - phase) + 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Spawn massive multi-colored firework bursts continuously
    if (Math.random() < 0.35) {
      const bx = w * (0.15 + Math.random() * 0.7);
      const by = h * (0.15 + Math.random() * 0.7);
      const colors = ['#ffe066', '#ff4d6d', '#00f5d4', '#c77dff', '#38bdf8', '#ff9f1c'];
      const col = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 26; i++) {
        const ang = (Math.PI * 2 * i) / 26 + Math.random() * 0.2;
        const spd = 120 + Math.random() * 340;
        this.particles.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3 + Math.random() * 5,
          color: col,
          alpha: 1,
          life: 0,
          maxLife: 0.7 + Math.random() * 0.7,
          rot: 0,
          vRot: 0,
          kind: 'spark',
        });
      }
    }

    this.updateAndDrawParticles(ctx, dt, 180);

    // Crackling lightning arcs radiating from center
    for (let b = 0; b < 7; b++) {
      const angle = (b / 7) * Math.PI * 2 + t * 1.6;
      ctx.strokeStyle = b % 2 === 0 ? '#ffe066' : '#60d5ff';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#ffe066';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      let lx = cx;
      let ly = cy;
      for (let seg = 1; seg <= 7; seg++) {
        const dist = seg * (Math.min(w, h) * 0.08);
        lx = cx + Math.cos(angle) * dist + (Math.random() - 0.5) * 34;
        ly = cy + Math.sin(angle) * dist + (Math.random() - 0.5) * 34;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // Giant Glowing "ALL POWER!" Aura & Text
    const pulse = 1 + Math.sin(t * 10) * 0.08;
    const aura = ctx.createRadialGradient(cx, cy, 10, cx, cy, 240 * pulse);
    aura.addColorStop(0, 'rgba(255, 240, 130, 0.88)');
    aura.addColorStop(0.5, 'rgba(255, 145, 0, 0.35)');
    aura.addColorStop(1, 'rgba(255, 145, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 240 * pulse, 0, Math.PI * 2);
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
    ctx.shadowBlur = 32;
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

    // Deep space background
    ctx.fillStyle = '#030512';
    ctx.fillRect(0, 0, w, h);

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
      // Fly smoothly from right/distance past center toward left/foreground
      const progress = Math.max(-0.3, Math.min(1.35, localT));
      const scale = 0.25 + Math.sin(Math.min(1, Math.max(0, progress)) * Math.PI) * 1.45;
      const sideSign = idx % 2 === 0 ? 1 : -1;
      const px = cx + (0.5 - progress) * w * 0.95 * sideSign;
      const py = cy + Math.sin(progress * Math.PI) * -30 + (idx % 2 === 0 ? -15 : 20);
      const r = p.radius * Math.max(0.2, scale) * (Math.min(w, h) / 700 + 0.45);

      this.drawPlanet(ctx, p, px, py, r, stageT);
    }

    // Top-center stage subtitle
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

    // Back ring half (if ringed)
    if (p.hasRing) {
      ctx.save();
      ctx.rotate(p.ringTilt ?? -0.3);
      ctx.strokeStyle = p.ringColor ?? 'rgba(255,230,150,0.8)';
      ctx.lineWidth = r * 0.28;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.15, r * 0.55, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Atmospheric outer glow
    const glow = ctx.createRadialGradient(0, 0, r * 0.85, 0, 0, r * 1.35);
    glow.addColorStop(0, `${p.baseColor}66`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
    ctx.fill();

    // Planet sphere clipped
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r * 1.1);
    grad.addColorStop(0, p.baseColor);
    grad.addColorStop(1, p.accentColor);
    ctx.fillStyle = grad;
    ctx.fillRect(-r, -r, r * 2, r * 2);

    if (p.isEarth) {
      // Green continents + swirling clouds
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 0.15, r * 0.38, r * 0.26, 0.4, 0, Math.PI * 2);
      ctx.ellipse(r * 0.3, r * 0.22, r * 0.32, r * 0.24, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.1, -r * 0.45, r * 0.55, r * 0.12, 0.1, 0, Math.PI * 2);
      ctx.ellipse(r * 0.15, r * 0.42, r * 0.48, r * 0.1, -0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.isJupiter) {
      // Iconic horizontal storm bands + Great Red Spot
      const bands = ['#d99b66', '#f2d3b1', '#b56338', '#e8c196', '#a8532a'];
      bands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(-r, -r + (i * r * 2) / bands.length, r * 2, (r * 2) / bands.length);
      });
      ctx.fillStyle = '#d64531';
      ctx.beginPath();
      ctx.ellipse(r * 0.25, r * 0.22, r * 0.26, r * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.isMars) {
      // Polar ice cap & craters
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.85, r * 0.45, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(110,25,10,0.4)';
      ctx.beginPath();
      ctx.arc(-r * 0.25, r * 0.15, r * 0.18, 0, Math.PI * 2);
      ctx.arc(r * 0.3, -r * 0.1, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Subtle atmospheric swirl bands
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(-r, -r * 0.25, r * 2, r * 0.18);
      ctx.fillRect(-r, r * 0.18, r * 2, r * 0.14);
    }

    // Terminator shadow
    const shadow = ctx.createRadialGradient(r * 0.45, r * 0.35, r * 0.2, 0, 0, r * 1.15);
    shadow.addColorStop(0, 'rgba(0,0,0,0)');
    shadow.addColorStop(0.7, 'rgba(0,0,0,0.22)');
    shadow.addColorStop(1, 'rgba(0,0,0,0.68)');
    ctx.fillStyle = shadow;
    ctx.fillRect(-r, -r, r * 2, r * 2);

    ctx.restore();

    // Front ring half (if ringed)
    if (p.hasRing) {
      ctx.save();
      ctx.rotate(p.ringTilt ?? -0.3);
      ctx.strokeStyle = p.ringColor ?? 'rgba(255,230,150,0.8)';
      ctx.lineWidth = r * 0.28;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.15, r * 0.55, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    // Orbiting moon for Earth
    if (p.isEarth) {
      const mx = Math.cos(t * 2.8) * r * 1.55;
      const my = Math.sin(t * 2.8) * r * 0.45;
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(6, r * 0.18), 0, Math.PI * 2);
      ctx.fill();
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

    ctx.fillStyle = '#020108';
    ctx.fillRect(0, 0, w, h);

    // Gravitational starlight streaks spiraling inward
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 90; i++) {
      const seed = i * 137.5;
      const spiralR = (((1 - ((stageT * 0.45 + i * 0.03) % 1)) * Math.max(w, h) * 0.72) + 25) * (1 / Math.sqrt(zoom));
      const ang = seed + stageT * (1.8 + (i % 5) * 0.3) + 280 / (spiralR + 30);
      const x1 = Math.cos(ang) * spiralR;
      const y1 = Math.sin(ang) * spiralR;
      const x2 = Math.cos(ang - 0.18) * (spiralR + 28);
      const y2 = Math.sin(ang - 0.18) * (spiralR + 28);

      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 165, 60, 0.75)' : i % 3 === 1 ? 'rgba(199, 125, 255, 0.7)' : 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Fiery orange/violet swirling accretion disk
    ctx.scale(zoom, zoom);
    const bhRadius = Math.min(w, h) * 0.13;

    const diskGrad = ctx.createRadialGradient(0, 0, bhRadius * 0.9, 0, 0, bhRadius * 3.1);
    diskGrad.addColorStop(0, '#ffffff');
    diskGrad.addColorStop(0.22, '#ff9f1c');
    diskGrad.addColorStop(0.55, '#a855f7');
    diskGrad.addColorStop(1, 'rgba(30, 0, 60, 0)');

    ctx.save();
    ctx.rotate(-0.22);
    ctx.scale(1, 0.36);
    ctx.fillStyle = diskGrad;
    ctx.beginPath();
    ctx.arc(0, 0, bhRadius * 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Gravitational lensing halo
    const halo = ctx.createRadialGradient(0, 0, bhRadius * 0.95, 0, 0, bhRadius * 1.6);
    halo.addColorStop(0, '#ffe066');
    halo.addColorStop(0.35, 'rgba(255, 120, 30, 0.75)');
    halo.addColorStop(1, 'rgba(131, 56, 236, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, bhRadius * 1.6, 0, Math.PI * 2);
    ctx.fill();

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
    const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.78);
    bg.addColorStop(0, '#3b1578');
    bg.addColorStop(0.55, '#12082b');
    bg.addColorStop(1, '#050210');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 3D Perspective Corridor Rings & Glowing Floor/Ceiling Guidelines
    const numSegments = 14;
    const zOffset = this.walkDistance % 1;

    // Perspective corner lines (floor, ceiling, walls)
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.28)';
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

    // Draw corridor ribs, lush hanging plants/vines & "Judah and Elon" neon signs back-to-front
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
          ? `rgba(0, 245, 212, ${alpha * 0.65})`
          : `rgba(199, 125, 255, ${alpha * 0.65})`;
      ctx.lineWidth = Math.max(1.5, 4.5 * persp);
      ctx.strokeRect(left, top, halfW * 2, halfH * 2);

      // Luminous walkway tiles on floor
      ctx.fillStyle = `rgba(131, 56, 236, ${alpha * 0.12})`;
      ctx.fillRect(left, bottom - halfH * 0.08, halfW * 2, halfH * 0.08);

      // LUSH HANGING PLANTS, LEAFY VINES & GLOWING FLOWERS draping from ceiling & upper walls!
      const vineCount = 5;
      for (let v = 0; v < vineCount; v++) {
        const frac = (v + 0.5) / vineCount;
        const vx = left + frac * (halfW * 2);
        const sway = Math.sin(this.elapsed * 2.2 + i * 1.3 + v * 0.9) * (6 * persp);
        const vineLen = halfH * (0.26 + ((i + v) % 3) * 0.14);

        ctx.strokeStyle = `rgba(34, 197, 94, ${alpha * 0.92})`;
        ctx.lineWidth = Math.max(1.5, 3.2 * persp);
        ctx.beginPath();
        ctx.moveTo(vx, top);
        ctx.quadraticCurveTo(vx + sway, top + vineLen * 0.55, vx + sway * 1.4, top + vineLen);
        ctx.stroke();

        // Lush leaves along the vine
        const leafR = Math.max(2.5, 7 * persp);
        ctx.fillStyle = v % 2 === 0 ? `rgba(82, 242, 184, ${alpha})` : `rgba(34, 197, 94, ${alpha})`;
        for (let lf = 1; lf <= 3; lf++) {
          const ly = top + (vineLen * lf) / 3.4;
          const lx = vx + sway * (lf / 3);
          ctx.beginPath();
          ctx.ellipse(lx - leafR, ly, leafR * 1.2, leafR * 0.65, -0.5, 0, Math.PI * 2);
          ctx.ellipse(lx + leafR, ly + leafR * 0.4, leafR * 1.2, leafR * 0.65, 0.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Glowing neon flower at vine tip
        ctx.fillStyle =
          (i + v) % 3 === 0
            ? `rgba(255, 224, 102, ${alpha})`
            : (i + v) % 3 === 1
            ? `rgba(255, 107, 179, ${alpha})`
            : `rgba(96, 213, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(vx + sway * 1.4, top + vineLen, Math.max(2.5, 5.5 * persp), 0, Math.PI * 2);
        ctx.fill();
      }

      // COOL GLOWING NEON SIGNS & HOLOGRAPHIC DISPLAYS READING "Judah and Elon" ON BOTH SIDES!
      if (i % 2 === 1 && depth < 11) {
        const signW = Math.max(36, 145 * persp);
        const signH = Math.max(18, 52 * persp);
        const signY = cy - signH * 0.5;

        // Left wall holographic sign
        this.drawJudahElonSign(ctx, left + 8 * persp, signY, signW, signH, alpha, '#00f5d4', '#ff4d9e');
        // Right wall holographic sign
        this.drawJudahElonSign(ctx, right - signW - 8 * persp, signY, signW, signH, alpha, '#ffe066', '#c77dff');
      }
    }

    // Radiant Destination Portal Beacon at center (grows as walkProgress -> 1!)
    const portalR = 16 + Math.pow(this.walkProgress, 1.8) * Math.min(w, h) * 0.24;
    const portalGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, portalR * 1.6);
    portalGrad.addColorStop(0, '#ffffff');
    portalGrad.addColorStop(0.35, '#ffe066');
    portalGrad.addColorStop(0.7, 'rgba(0, 245, 212, 0.55)');
    portalGrad.addColorStop(1, 'rgba(0, 245, 212, 0)');
    ctx.fillStyle = portalGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, portalR * 1.6, 0, Math.PI * 2);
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
    ctx.fillStyle = 'rgba(12, 18, 48, 0.82)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = Math.max(1.5, h * 0.06);
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 16;

    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.max(4, h * 0.18));
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.max(8, h * 0.34)}px Fredoka, sans-serif`;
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

    // Radiant golden-cosmic sky
    const bg = ctx.createRadialGradient(cx, cy, 30, cx, cy, Math.max(w, h) * 0.85);
    bg.addColorStop(0, '#4c1d95');
    bg.addColorStop(0.5, '#1e1b4b');
    bg.addColorStop(1, '#090d24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Spinning golden sunbeams behind the sign
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.stage5Time * 0.35);
    for (let i = 0; i < 16; i++) {
      ctx.rotate((Math.PI * 2) / 16);
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(255, 224, 102, 0.14)' : 'rgba(82, 242, 184, 0.08)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-42, -Math.max(w, h));
      ctx.lineTo(42, -Math.max(w, h));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // MEGA-CELEBRATION: Burst hundreds of physics-driven dollar bills ($), gold coins & golden confetti!
    if (!this.stage5BurstDone) {
      this.stage5BurstDone = true;
      this.spawnMoneyShowerBurst(cx, cy, 220);
    }
    // Continuous fountain bursts so the celebration stays electric!
    if (this.particles.length < 280 && Math.random() < 0.65) {
      this.spawnMoneyShowerBurst(
        w * (0.15 + Math.random() * 0.7),
        -20,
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

    const signW = Math.min(w * 0.86, 680);
    const signH = Math.min(200, Math.max(130, h * 0.26));

    ctx.fillStyle = 'rgba(15, 23, 54, 0.9)';
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 7;
    ctx.shadowColor = '#ffd43b';
    ctx.shadowBlur = 36;
    ctx.beginPath();
    ctx.roundRect(-signW / 2, -signH / 2, signW, signH, 32);
    ctx.fill();
    ctx.stroke();

    ctx.font = `900 ${Math.min(62, signW * 0.095)}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textGrad = ctx.createLinearGradient(0, -35, 0, 35);
    textGrad.addColorStop(0, '#ffffff');
    textGrad.addColorStop(0.5, '#ffe066');
    textGrad.addColorStop(1, '#52f2b8');
    ctx.fillStyle = textGrad;
    ctx.fillText('Thank you for playing!', 0, -10);

    ctx.shadowBlur = 10;
    ctx.font = `700 ${Math.min(22, signW * 0.036)}px Fredoka, sans-serif`;
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText('👑 SHED TO TRILLIONAIRE — ULTIMATE CHAMPION! 💵✨', 0, 44);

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
        size: kind === 'bill' ? 28 + Math.random() * 14 : kind === 'coin' ? 12 + Math.random() * 8 : 8 + Math.random() * 7,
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
        vRot: (Math.random() - 0.5) * 6,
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
      p.life += dt;
      p.vy += (p.kind === 'bill' ? 160 : 310) * dt;
      if (p.kind === 'bill') {
        p.vx += Math.sin(p.life * 6 + i) * 90 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt;

      if (p.y > h + 60 || p.life > p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (p.kind === 'bill') {
        const bw = p.size * 1.75;
        const bh = p.size * 0.9;
        ctx.fillStyle = '#22c55e';
        ctx.strokeStyle = '#dcfce7';
        ctx.lineWidth = 2;
        ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
        ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
        ctx.fillStyle = '#fef08a';
        ctx.font = `900 ${Math.round(bh * 0.72)}px Fredoka, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 1);
      } else if (p.kind === 'coin') {
        const squash = Math.max(0.25, Math.abs(Math.cos(p.rot * 1.8)));
        ctx.scale(squash, 1);
        ctx.fillStyle = '#ffd43b';
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#78350f';
        ctx.font = `900 ${Math.round(p.size * 1.1)}px Fredoka, sans-serif`;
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
      const bg = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(w, h) * 0.8);
      bg.addColorStop(0, '#7c2d12');
      bg.addColorStop(0.5, '#3b0764');
      bg.addColorStop(1, '#0c051a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Rotating golden rays
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.6);
      for (let i = 0; i < 12; i++) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.fillStyle = 'rgba(255, 212, 59, 0.16)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-35, -Math.max(w, h));
        ctx.lineTo(35, -Math.max(w, h));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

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
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#581c87');
      bg.addColorStop(1, '#2e1065');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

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
      bg.addColorStop(0.65, '#1e1b4b');
      bg.addColorStop(1, '#312e81');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      this.drawStarfield(ctx, dt, 420);

      // Rocket ascends smoothly with roaring flames
      const liftY = h * 0.65 - Math.min(h * 0.32, pT * 95) + Math.sin(pT * 18) * 3;
      const rx = cx;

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

    // Winter night sky
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#091540');
    bg.addColorStop(1, '#1d3557');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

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

    // Midnight vault room
    ctx.fillStyle = '#090d1a';
    ctx.fillRect(0, 0, w, h);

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

    // Martian twilight sky
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#09071a');
    bg.addColorStop(0.55, '#5c1d18');
    bg.addColorStop(1, '#b54524');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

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

    // Tropical sunset sky
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
    sky.addColorStop(0, '#0284c7');
    sky.addColorStop(0.65, '#38bdf8');
    sky.addColorStop(1, '#fde68a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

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

    // Golden sunrise sky
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0284c7');
    sky.addColorStop(0.65, '#7dd3fc');
    sky.addColorStop(1, '#fef08a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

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

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1e3a8a');
    bg.addColorStop(1, '#0f172a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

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
    gravity: number
  ): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawEndingFooter(ctx: CanvasRenderingContext2D, text: string): void {
    const w = this.width;
    const h = this.height;
    ctx.save();
    ctx.font = `700 ${Math.min(28, Math.max(16, w * 0.032))}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe066';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 12;
    ctx.fillText(text, w / 2, h - 38, w - 48);
    ctx.restore();
  }
}
