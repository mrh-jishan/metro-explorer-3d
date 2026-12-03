/**
 * Player input.
 *  - Move: W A S D or the on-screen joystick (`stick`).
 *  - Run: hold Shift, press R (toggle) or the Run button, or push the joystick to the edge.
 *  - Camera: drag (mouse or one finger), arrow keys (turn / tilt), mouse wheel or
 *    two-finger pinch (zoom), V or the View button (Normal / Far / Overhead / Close).
 *  - Use: E or Enter, or the on-screen button.
 */
export interface CameraPreset { name: string; dist: number; pitch: number }
export const CAMERA_PRESETS: CameraPreset[] = [
  { name: 'Normal', dist: 4.2, pitch: 0.32 },
  { name: 'Far', dist: 7.5, pitch: 0.55 },
  { name: 'Overhead', dist: 11, pitch: 1.25 },
  { name: 'Close', dist: 2.3, pitch: 0.12 },
];

export class Input {
  /** Joystick / keys combined: x = right, y = forward, each -1..1. */
  move = { x: 0, y: 0 };
  /** Set by the on-screen joystick. */
  stick = { x: 0, y: 0 };
  run = false;
  /** Run toggle (R key or the Run button). */
  runToggle = false;
  /** Camera orbit (radians) and distance (metres). */
  yaw = Math.PI;
  pitch = CAMERA_PRESETS[0].pitch;
  dist = CAMERA_PRESETS[0].dist;
  preset = 0;
  enabled = true;
  /** Called when the camera preset changes (for the UI label). */
  onPreset?: (p: CameraPreset) => void;
  private keys = new Set<string>();
  private wantUse = false;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch = 0;
  private off: (() => void)[] = [];

  constructor(el: HTMLElement) {
    const kd = (e: KeyboardEvent) => {
      // Panels, buttons and text fields own their keys (Enter, Space, arrows).
      if ((e.target as HTMLElement)?.closest?.('input, textarea, button, [role="button"], .g-modal')) return;
      if (!this.enabled) return;
      this.keys.add(e.code);
      if (e.code === 'KeyE' || e.code === 'Enter') this.wantUse = true;
      if (e.code === 'KeyR' && !e.repeat) this.runToggle = !this.runToggle;
      if (e.code === 'KeyV' && !e.repeat) this.cyclePreset();
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    };
    const ku = (e: KeyboardEvent) => this.keys.delete(e.code);
    const blur = () => this.keys.clear();
    const pd = (e: PointerEvent) => {
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.setPointerCapture(e.pointerId);
      if (this.pointers.size === 2) this.pinch = this.spread();
    };
    const pm = (e: PointerEvent) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      if (this.pointers.size === 1) {
        // One pointer: orbit the camera.
        this.yaw -= (e.clientX - p.x) * 0.006;
        this.pitch = clampPitch(this.pitch + (e.clientY - p.y) * 0.004);
      }
      p.x = e.clientX; p.y = e.clientY;
      if (this.pointers.size === 2) {
        // Two fingers: pinch to zoom.
        const s = this.spread();
        if (this.pinch > 0) this.zoom(this.pinch / s);
        this.pinch = s;
      }
    };
    const pu = (e: PointerEvent) => { this.pointers.delete(e.pointerId); this.pinch = 0; };
    const wheel = (e: WheelEvent) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.0012)); };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', blur);
    el.addEventListener('pointerdown', pd);
    el.addEventListener('pointermove', pm);
    el.addEventListener('pointerup', pu);
    el.addEventListener('pointercancel', pu);
    el.addEventListener('wheel', wheel, { passive: false });
    this.off.push(() => {
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur);
      el.removeEventListener('pointerdown', pd); el.removeEventListener('pointermove', pm); el.removeEventListener('pointerup', pu);
      el.removeEventListener('pointercancel', pu); el.removeEventListener('wheel', wheel);
    });
  }

  private spread() {
    const [a, b] = [...this.pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  /** Multiply the camera distance (zoom in < 1 < zoom out). */
  zoom(f: number) { this.dist = Math.max(1.8, Math.min(14, this.dist * f)); }
  /** Turn the camera by an angle (radians), e.g. from on-screen buttons. */
  turn(a: number) { this.yaw += a; }

  cyclePreset() {
    this.preset = (this.preset + 1) % CAMERA_PRESETS.length;
    const p = CAMERA_PRESETS[this.preset];
    this.dist = p.dist; this.pitch = p.pitch;
    this.onPreset?.(p);
  }

  /** Call once per frame. */
  poll(dt = 1 / 60) {
    const k = (...c: string[]) => c.some((x) => this.keys.has(x));
    // Arrow keys turn and tilt the camera.
    if (this.enabled) this.yaw += ((k('ArrowLeft') ? 1 : 0) - (k('ArrowRight') ? 1 : 0)) * 2.2 * dt;
    if (this.enabled) this.pitch = clampPitch(this.pitch + ((k('ArrowUp') ? 1 : 0) - (k('ArrowDown') ? 1 : 0)) * 1.2 * dt);
    if (k('Equal', 'NumpadAdd')) this.zoom(1 - dt);
    if (k('Minus', 'NumpadSubtract')) this.zoom(1 + dt);
    let x = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0);
    let y = (k('KeyW') ? 1 : 0) - (k('KeyS') ? 1 : 0);
    x += this.stick.x; y += this.stick.y;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    this.move = this.enabled ? { x, y } : { x: 0, y: 0 };
    this.run = this.enabled && (this.runToggle || k('ShiftLeft', 'ShiftRight') || Math.hypot(this.stick.x, this.stick.y) > 0.85);
  }

  /** True once per press of the use key (or the on-screen button). */
  consumeUse(): boolean { const u = this.wantUse && this.enabled; this.wantUse = false; return u; }
  pressUse() { this.wantUse = true; }

  dispose() { this.off.forEach((f) => f()); }
}

const clampPitch = (p: number) => Math.max(-0.15, Math.min(1.35, p));
