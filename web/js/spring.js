// Interruptible springs parameterised the way Apple does: damping ratio + response (seconds).
// A spring always starts from the *current* value and velocity, so it can be grabbed and
// re-targeted mid-flight without a jump.

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export class Spring {
  constructor(value = 0, { damping = 1, response = 0.35 } = {}) {
    this.value = value;
    this.velocity = 0;
    this.target = value;
    this.damping = damping;
    this.response = response;
    this.raf = 0;
    this.pace = 0; // units/s while it's driven, see drive
    this.onUpdate = null;
    this.onRest = null;
  }

  /** Jump immediately (used while a finger is dragging: 1:1 tracking). */
  set(value) {
    this.stop();
    this.value = this.target = value;
    this.velocity = 0;
    this.onUpdate?.(value);
  }

  /** Go to target at an even pace, arriving after so many seconds: for a show with its own timing. */
  drive(target, seconds) {
    this.to(target, { velocity: 0 });
    this.pace = this.raf ? Math.abs(target - this.value) / seconds : 0;
  }

  /** Animate to target, optionally handing off a release velocity (units/s). */
  to(target, { velocity, damping, response } = {}) {
    this.target = target;
    this.pace = 0;
    if (velocity !== undefined) this.velocity = velocity;
    if (damping !== undefined) this.damping = damping;
    if (response !== undefined) this.response = response;
    if (reducedMotion.matches) { this.set(target); this.onRest?.(target); return; }
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  tick = (now) => {
    let dt = Math.min(0.064, (now - this.last) / 1000);
    this.last = now;
    if (this.pace) {
      const left = this.target - this.value, step = this.pace * dt;
      this.value = Math.abs(left) <= step ? this.target : this.value + Math.sign(left) * step;
    }
    const k = (2 * Math.PI / this.response) ** 2;
    const c = (4 * Math.PI * this.damping) / this.response;
    // Fixed small sub-steps keep the integration stable at any frame rate.
    while (dt > 0 && !this.pace) {
      const h = Math.min(dt, 1 / 240);
      const force = -k * (this.value - this.target) - c * this.velocity;
      this.velocity += force * h;
      this.value += this.velocity * h;
      dt -= h;
    }
    if (Math.abs(this.velocity) < 12 && Math.abs(this.value - this.target) < (this.pace ? 1e-6 : 0.5)) {
      this.value = this.target;
      this.velocity = 0;
      this.raf = 0;
      this.onUpdate?.(this.value);
      this.onRest?.(this.value);
      return;
    }
    this.onUpdate?.(this.value);
    this.raf = requestAnimationFrame(this.tick);
  };
}

/** Where a flick would come to rest — Apple's scroll-deceleration projection. */
export function project(velocity, decelerationRate = 0.998) {
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/** Progressive resistance past a boundary instead of a hard stop. */
export function rubberband(overshoot, dimension, constant = 0.55) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

/** Tracks recent pointer samples to compute a release velocity (px/s). */
export class VelocityTracker {
  constructor() { this.samples = []; }
  reset() { this.samples = []; }
  add(y, t = performance.now()) {
    this.samples.push({ y, t });
    while (this.samples.length > 2 && t - this.samples[0].t > 100) this.samples.shift();
  }
  velocity() {
    const s = this.samples;
    if (s.length < 2) return 0;
    const a = s[0], b = s[s.length - 1];
    const dt = (b.t - a.t) / 1000;
    return dt > 0 ? (b.y - a.y) / dt : 0;
  }
}
