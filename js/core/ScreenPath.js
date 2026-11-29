// ─── ScreenPath ───
// One job: remember where a moving thing has been ON SCREEN, so a trail can
// be drawn along that path. The caller passes camera-relative coordinates
// (world position minus the camera), so the camera, the river and the zoom
// ease are part of the motion, exactly as the eye sees it. It keeps a short
// ring of past positions with their age, the smoothed on-screen speed, and
// the trailing heading (directly behind the on-screen motion). It draws
// nothing. CometTail, MeteorStreak and the wisp trail build on it.

export class ScreenPath {
  static TAU = Math.PI * 2;
  static CAP = 64;
  static MIN_GAP = 1.5;
  // Per frame-time (dt 1 = one 60Hz frame). A slower on-screen step than
  // this keeps the last heading. FOLLOW is how much of the new heading is
  // taken in one frame.
  static HOLD = 0.06;
  static FOLLOW = 0.7;
  static SPEED_UP = 0.62;
  static SPEED_DOWN = 0.09;

  static wrap(a) {
    a = (a + Math.PI) % ScreenPath.TAU;
    if (a < 0) a += ScreenPath.TAU;
    return a - Math.PI;
  }

  constructor(ang = 0) {
    this.ang = ang;
    this.have = false;
    this.aimed = false;
    this.sx = 0;
    this.sy = 0;
    this.xs = new Float64Array(ScreenPath.CAP);
    this.ys = new Float64Array(ScreenPath.CAP);
    this.ts = new Float64Array(ScreenPath.CAP);
    this.head = 0;
    this.count = 0;
    this.speed = 0;
    this.clock = 0;
    this.span = 0;
  }

  /** Forget the last position. A teleport must not aim or stretch the trail. */
  reset() {
    this.have = false;
    this.aimed = false;
    this.count = 0;
    this.head = 0;
    this.speed = 0;
  }

  /**
   * x, y: where the head is on screen (world minus camera). dt is frame-time.
   * A step longer than `limit` (the view diagonal) is a respawn or a wrap:
   * drop the path, do not spin or stretch toward it.
   */
  sample(x, y, dt = 1, limit = Infinity) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const frames = dt > 0 ? dt : 0;
    this.clock += frames;

    if (!this.have) {
      this.sx = x;
      this.sy = y;
      this.have = true;
      this.count = 1;
      this.head = 0;
      this.xs[0] = x;
      this.ys[0] = y;
      this.ts[0] = this.clock;
      this.speed = 0;
      return;
    }

    const dx = x - this.sx;
    const dy = y - this.sy;
    const step = Math.hypot(dx, dy);
    if (step > limit) {
      this.count = 1;
      this.head = 0;
      this.xs[0] = x;
      this.ys[0] = y;
      this.ts[0] = this.clock;
      this.speed = 0;
      this.sx = x;
      this.sy = y;
      return;
    }

    const inst = frames > 0 ? step / frames : 0;
    if (frames > 0) {
      const rate = inst >= this.speed ? ScreenPath.SPEED_UP : ScreenPath.SPEED_DOWN;
      const take = 1 - Math.pow(1 - rate, frames);
      this.speed += (inst - this.speed) * take;
    }
    if (step >= ScreenPath.HOLD * frames && frames > 0) {
      const target = Math.atan2(-dy, -dx);
      if (!this.aimed) {
        this.ang = target;
        this.aimed = true;
      } else {
        const take = 1 - Math.pow(1 - ScreenPath.FOLLOW, frames);
        this.ang += ScreenPath.wrap(target - this.ang) * take;
      }
    }
    this._push(x, y);
    this.sx = x;
    this.sy = y;
  }

  /**
   * Point `dist` behind the head along the recorded path. `out` receives x, y,
   * the local trailing angle and `age` (frames since the head was there).
   * False when there is no path yet, so the caller can fall back to `ang`.
   */
  pointAt(dist, out) {
    if (!out || this.count < 2 || !Number.isFinite(dist)) return false;
    const rec = this.length();
    if (!(rec > 0.5)) return false;
    const d = dist <= 0 ? 0 : (dist < rec ? dist : rec);
    this._place(d, out);
    return true;
  }

  _gap() {
    const parts = ScreenPath.CAP - 2;
    const want = this.span > ScreenPath.MIN_GAP * parts ? this.span / parts : ScreenPath.MIN_GAP;
    return want > ScreenPath.MIN_GAP ? want : ScreenPath.MIN_GAP;
  }

  _push(x, y) {
    const cap = ScreenPath.CAP;
    if (this.count < 1) {
      this.head = 0;
      this.count = 1;
      this.xs[0] = x;
      this.ys[0] = y;
      this.ts[0] = this.clock;
      return;
    }
    if (this.count === 1) {
      const d = Math.hypot(x - this.xs[this.head], y - this.ys[this.head]);
      if (!(d > 0)) {
        this.xs[this.head] = x;
        this.ys[this.head] = y;
        this.ts[this.head] = this.clock;
        return;
      }
      this.head = (this.head + 1) % cap;
      this.count = 2;
      this.xs[this.head] = x;
      this.ys[this.head] = y;
      this.ts[this.head] = this.clock;
      return;
    }
    this.xs[this.head] = x;
    this.ys[this.head] = y;
    this.ts[this.head] = this.clock;
    const prev = (this.head - 1 + cap) % cap;
    if (Math.hypot(x - this.xs[prev], y - this.ys[prev]) >= this._gap()) {
      this.head = (this.head + 1) % cap;
      if (this.count < cap) this.count++;
      this.xs[this.head] = x;
      this.ys[this.head] = y;
      this.ts[this.head] = this.clock;
    }
  }

  /** Length of the recorded path, head to oldest point. */
  length() {
    const cap = ScreenPath.CAP;
    let n = 0;
    let idx = this.head;
    for (let k = 0; k < this.count - 1; k++) {
      const prev = (idx - 1 + cap) % cap;
      n += Math.hypot(this.xs[prev] - this.xs[idx], this.ys[prev] - this.ys[idx]);
      idx = prev;
    }
    return n;
  }

  /** Point `dist` behind the head. Past the recorded path, extend on the oldest tangent. */
  _place(dist, out) {
    out.x = this.xs[this.head];
    out.y = this.ys[this.head];
    out.ang = this.ang;
    out.age = 0;
    if (!(dist > 0) || this.count < 2) return;
    const cap = ScreenPath.CAP;
    let remain = dist;
    let idx = this.head;
    const last = this.count - 1;
    for (let k = 0; k < last; k++) {
      const prev = (idx - 1 + cap) % cap;
      const dx = this.xs[prev] - this.xs[idx];
      const dy = this.ys[prev] - this.ys[idx];
      const seg = Math.hypot(dx, dy);
      if (seg > 1e-6) {
        if (remain <= seg) {
          const t = remain / seg;
          out.x = this.xs[idx] + dx * t;
          out.y = this.ys[idx] + dy * t;
          out.ang = Math.atan2(dy, dx);
          out.age = this.clock - (this.ts[idx] + (this.ts[prev] - this.ts[idx]) * t);
          return;
        }
        remain -= seg;
      }
      idx = prev;
    }
    const oldest = idx;
    const newer = (oldest + 1) % cap;
    let dx = this.xs[oldest] - this.xs[newer];
    let dy = this.ys[oldest] - this.ys[newer];
    const seg = Math.hypot(dx, dy) || 1;
    out.x = this.xs[oldest] + dx / seg * remain;
    out.y = this.ys[oldest] + dy / seg * remain;
    out.ang = Math.atan2(dy, dx);
    out.age = this.clock - this.ts[oldest];
  }
}
