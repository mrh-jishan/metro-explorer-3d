/**
 * Player input: keyboard (WASD / arrows, Shift to run, E or Enter to use),
 * mouse drag or touch drag to look around, and an on-screen joystick that the
 * UI writes into `input.stick`.
 */
export class Input {
  /** Joystick / keys combined: x = right, y = forward, each -1..1. */
  move = { x: 0, y: 0 };
  /** Set by the on-screen joystick. */
  stick = { x: 0, y: 0 };
  run = false;
  /** Camera orbit (radians), changed by dragging. */
  yaw = Math.PI;
  pitch = 0.32;
  enabled = true;
  private keys = new Set<string>();
  private wantUse = false;
  private drag: { id: number; x: number; y: number } | null = null;
  private off: (() => void)[] = [];

  constructor(el: HTMLElement) {
    const kd = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea')) return;
      this.keys.add(e.code);
      if (e.code === 'KeyE' || e.code === 'Enter') this.wantUse = true;
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    };
    const ku = (e: KeyboardEvent) => this.keys.delete(e.code);
    const blur = () => this.keys.clear();
    const pd = (e: PointerEvent) => {
      if (this.drag) return;
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
    };
    const pm = (e: PointerEvent) => {
      if (!this.drag || e.pointerId !== this.drag.id) return;
      this.yaw -= (e.clientX - this.drag.x) * 0.006;
      this.pitch = Math.max(-0.15, Math.min(1.1, this.pitch + (e.clientY - this.drag.y) * 0.004));
      this.drag.x = e.clientX; this.drag.y = e.clientY;
    };
    const pu = (e: PointerEvent) => { if (this.drag?.id === e.pointerId) this.drag = null; };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', blur);
    el.addEventListener('pointerdown', pd);
    el.addEventListener('pointermove', pm);
    el.addEventListener('pointerup', pu);
    el.addEventListener('pointercancel', pu);
    this.off.push(() => {
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur);
      el.removeEventListener('pointerdown', pd); el.removeEventListener('pointermove', pm); el.removeEventListener('pointerup', pu); el.removeEventListener('pointercancel', pu);
    });
  }

  /** Call once per frame. */
  poll() {
    const k = (...c: string[]) => c.some((x) => this.keys.has(x));
    let x = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0);
    let y = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0);
    x += this.stick.x; y += this.stick.y;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    this.move = this.enabled ? { x, y } : { x: 0, y: 0 };
    this.run = this.enabled && (k('ShiftLeft', 'ShiftRight') || Math.hypot(this.stick.x, this.stick.y) > 0.92);
  }

  /** True once per press of the use key (or the on-screen button). */
  consumeUse(): boolean { const u = this.wantUse && this.enabled; this.wantUse = false; return u; }
  pressUse() { this.wantUse = true; }

  dispose() { this.off.forEach((f) => f()); }
}
