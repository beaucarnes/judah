export interface MobileInputState {
  moveX: number;
  moveZ: number;
  jump: boolean;
  sprint: boolean;
}

export interface MobileControlsOptions {
  onInteract?: () => void;
  onWork?: () => void;
}

export class MobileControls {
  private rootEl: HTMLDivElement;
  private joystickZone: HTMLDivElement;
  private joystickKnob: HTMLDivElement;
  private sprintBtn: HTMLButtonElement;

  private visible: boolean;
  private moveX = 0;
  private moveZ = 0;
  private jumpHeld = false;
  private sprintActive = false;

  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private readonly maxRadius = 42;

  public onInteract?: () => void;
  public onWork?: () => void;

  constructor(container: HTMLElement, options: MobileControlsOptions = {}) {
    this.onInteract = options.onInteract;
    this.onWork = options.onWork;

    // Auto-show on touch-capable devices
    const isTouch =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    this.visible = isTouch;

    this.rootEl = document.createElement('div');
    this.rootEl.className = `mobile-controls${this.visible ? ' visible' : ''}`;
    this.rootEl.setAttribute('aria-label', 'Touch Controls');

    // Bottom-Left Virtual Thumbstick
    this.joystickZone = document.createElement('div');
    this.joystickZone.className = 'mobile-joystick-zone';
    this.joystickKnob = document.createElement('div');
    this.joystickKnob.className = 'mobile-joystick-knob';
    this.joystickZone.appendChild(this.joystickKnob);
    this.rootEl.appendChild(this.joystickZone);

    // Bottom-Right Action Cluster
    const actionsZone = document.createElement('div');
    actionsZone.className = 'mobile-actions-zone';

    const workBtn = this.createActionButton('WORK', 'F', 'mobile-btn-work');
    const interactBtn = this.createActionButton('USE', 'E', 'mobile-btn-interact');
    const jumpBtn = this.createActionButton('JUMP', '⬆', 'mobile-btn-jump');
    this.sprintBtn = this.createActionButton('RUN', '⚡', 'mobile-btn-sprint');

    actionsZone.appendChild(workBtn);
    actionsZone.appendChild(interactBtn);
    actionsZone.appendChild(jumpBtn);
    actionsZone.appendChild(this.sprintBtn);
    this.rootEl.appendChild(actionsZone);

    container.appendChild(this.rootEl);

    this.bindJoystickEvents();
    this.bindActionEvents(workBtn, interactBtn, jumpBtn, this.sprintBtn);
  }

  private createActionButton(
    label: string,
    sub: string,
    extraClass: string
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `mobile-action-btn ${extraClass}`;
    btn.innerHTML = `<span style="font-size:15px;line-height:1">${sub}</span><span>${label}</span>`;
    return btn;
  }

  private bindJoystickEvents(): void {
    this.joystickZone.addEventListener('pointerdown', (e) => {
      if (this.joyPointerId !== null) return;
      e.preventDefault();
      this.joyPointerId = e.pointerId;
      this.joystickZone.setPointerCapture(e.pointerId);
      const rect = this.joystickZone.getBoundingClientRect();
      this.joyOriginX = rect.left + rect.width / 2;
      this.joyOriginY = rect.top + rect.height / 2;
      this.updateJoystick(e.clientX, e.clientY);
    });

    this.joystickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      this.updateJoystick(e.clientX, e.clientY);
    });

    const releaseJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.moveX = 0;
      this.moveZ = 0;
      this.joystickKnob.style.transform = 'translate(0px, 0px)';
    };

    this.joystickZone.addEventListener('pointerup', releaseJoy);
    this.joystickZone.addEventListener('pointercancel', releaseJoy);
  }

  private updateJoystick(clientX: number, clientY: number): void {
    let dx = clientX - this.joyOriginX;
    let dy = clientY - this.joyOriginY;
    const dist = Math.hypot(dx, dy);

    if (dist > this.maxRadius) {
      dx = (dx / dist) * this.maxRadius;
      dy = (dy / dist) * this.maxRadius;
    }

    this.joystickKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;

    // Deadzone of 12%
    const normX = dx / this.maxRadius;
    const normZ = dy / this.maxRadius;
    this.moveX = Math.abs(normX) < 0.12 ? 0 : normX;
    this.moveZ = Math.abs(normZ) < 0.12 ? 0 : normZ;
  }

  private bindActionEvents(
    workBtn: HTMLButtonElement,
    interactBtn: HTMLButtonElement,
    jumpBtn: HTMLButtonElement,
    sprintBtn: HTMLButtonElement
  ): void {
    workBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      workBtn.classList.add('pressed');
      this.onWork?.();
    });
    const unpressWork = () => workBtn.classList.remove('pressed');
    workBtn.addEventListener('pointerup', unpressWork);
    workBtn.addEventListener('pointercancel', unpressWork);

    interactBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      interactBtn.classList.add('pressed');
      this.onInteract?.();
    });
    const unpressInteract = () => interactBtn.classList.remove('pressed');
    interactBtn.addEventListener('pointerup', unpressInteract);
    interactBtn.addEventListener('pointercancel', unpressInteract);

    jumpBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.jumpHeld = true;
      jumpBtn.classList.add('pressed');
    });
    const releaseJump = () => {
      this.jumpHeld = false;
      jumpBtn.classList.remove('pressed');
    };
    jumpBtn.addEventListener('pointerup', releaseJump);
    jumpBtn.addEventListener('pointercancel', releaseJump);
    jumpBtn.addEventListener('pointerleave', releaseJump);

    // Sprint toggles on tap so kids don't have to hold 3 buttons at once
    sprintBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.sprintActive = !this.sprintActive;
      sprintBtn.classList.toggle('active-toggle', this.sprintActive);
    });
  }

  public getInput(): MobileInputState {
    if (!this.visible) {
      return { moveX: 0, moveZ: 0, jump: false, sprint: false };
    }
    return {
      moveX: this.moveX,
      moveZ: this.moveZ,
      jump: this.jumpHeld,
      sprint: this.sprintActive,
    };
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.rootEl.classList.toggle('visible', visible);
    if (!visible) {
      this.moveX = 0;
      this.moveZ = 0;
      this.jumpHeld = false;
    }
  }

  public toggle(): boolean {
    this.setVisible(!this.visible);
    return this.visible;
  }

  public destroy(): void {
    this.rootEl.remove();
  }
}
