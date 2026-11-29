// ─── MeteorStreak ───
// One job: a hot meteor's glowing ionised train, drawn along the path that
// meteor actually took ON SCREEN (ScreenPath, camera-relative), like a real
// meteor's train: attached to the head, brightest there, narrowing and
// fading with distance and age, gone within about two seconds, and it bends
// when the meteor's screen path bends. Its length follows the meteor's speed
// (it can only be as long as the path flown in that time). Stamps slices of
// the existing entry-streak and leading-heat caches; draws no new art.

import { tailFor, heatFor } from "../art.js";
import { Theme } from "./Theme.js";
import { ScreenPath } from "./ScreenPath.js";

export class MeteorStreak extends ScreenPath {
  static owned = new WeakMap();
  static HEAT_SCALE = 0.9;
  static STILL_HEAT = 0.6;
  static HEAT_MIN = 0.05;
  static STREAK_HEIGHT = 1.6;
  static STREAK_OFFSET = 0.2;
  static HEAT_ALPHA = 0.9;
  static SLICES = 24;
  static TAPER = 0.35;
  static PAD_PX = 0.5;
  static FAN = 0;   // extra slice overlap on a bend (0 = none; overlap shows as beads under screen blending)
  // Fallbacks for the painted train and head; assets/comets/index.json "meteor" overrides each.
  static DEFAULT = {
    life: 150, slices: 32, baseLen: 8, lenGain: 5, lenCap: 6,
    underAlpha: 0.85, trainAlpha: 1, trainWidth: 2.6, trainTaper: 0.2, trainStart: 64,
    headSize: 3.0, headAlpha: 0.45
  };

  static for(e) {
    let s = MeteorStreak.owned.get(e);
    if (!s) {
      s = new MeteorStreak();
      MeteorStreak.owned.set(e, s);
    }
    return s;
  }

  constructor(ang = 0) {
    super(ang);
    this.heat = 0;
    this.at = { x: 0, y: 0, ang: 0, age: 0 };
    this.q0 = { x: 0, y: 0, ang: 0, age: 0 };
    this.q1 = { x: 0, y: 0, ang: 0, age: 0 };
  }

  reset() {
    super.reset();
    this.heat = 0;
  }

  /**
   * Tuning for the painted train and head. The picture index
   * (assets/comets/index.json, "meteor") wins; DEFAULT is the fallback.
   */
  _cfg(key) {
    const m = Theme.comets.meta();
    const v = m && m.meteor ? m.meteor[key] : undefined;
    return Number.isFinite(v) ? v : MeteorStreak.DEFAULT[key];
  }

  /** The painted sprite the index names for `key` ("train" or "head"), or null. */
  _sprite(key) {
    const m = Theme.comets.meta();
    const id = m && m.meteor ? m.meteor[key] : null;
    return id ? Theme.comets.sprite(id) : null;
  }

  /**
   * The train, drawn behind the meteor body. Two layers are laid along the
   * recorded on-screen path, each narrower and fainter than the one before:
   * the existing soft entry-streak glow underneath, and the painted
   * white-yellow-to-orange train on top. Returns false until there is a path.
   */
  drawStreak(ctx, sx, sy, r, rpx, alpha, color, baseSpeed, still = false, tailFn = tailFor) {
    if (!this.aimed || !(alpha > 0) || !(r > 0)) {
      this.heat = 0;
      return false;
    }
    const speed = this.speed;
    this.heat = Math.min(1, speed / (baseSpeed || 1) * MeteorStreak.HEAT_SCALE)
      * (still ? MeteorStreak.STILL_HEAT : 1);
    if (!(this.heat > MeteorStreak.HEAT_MIN)) return false;
    const wish = r * (this._cfg("baseLen") + Math.min(this._cfg("lenCap"), speed * this._cfg("lenGain")));
    this.span = wish;   // keep a path that long (the ring thins its points to cover it)
    const start = r * MeteorStreak.STREAK_OFFSET;
    const span = Math.min(wish, this.length()) - start;
    if (!(span > 0.5)) return false;
    let pad = 0;
    if (MeteorStreak.PAD_PX > 0 && ctx.getTransform) {
      const m = ctx.getTransform();
      const k = Math.hypot(m.a, m.b);
      if (k > 1e-6) pad = MeteorStreak.PAD_PX / k;
    }
    let any = false;
    const t = tailFn ? tailFn(color, rpx, false, true) : null;
    if (t && t.c) {
      const art = { c: t.c };
      if (this._lay(ctx, sx, sy, start, span, MeteorStreak.SLICES, alpha * this.heat * this._cfg("underAlpha"), r * MeteorStreak.STREAK_HEIGHT, MeteorStreak.TAPER, pad, art, "source-over")) any = true;
    }
    const spr = this._sprite("train");
    if (spr) {
      const from = this._cfg("trainStart");
      const to = spr.inkEndPx > 0 ? Math.min(spr.inkEndPx, spr.w) : spr.w;
      const art = { spr, from, to };
      // Most of the index's "slices" keep the fade smooth; a sharp bend uses all of them.
      this._place(start + span * 0.15, this.q0);
      this._place(start + span * 0.95, this.q1);
      const turn = Math.abs(MeteorStreak.wrap(this.q1.ang - this.q0.ang));
      const N = Math.max(Math.round(this._cfg("slices") * 0.7), Math.min(this._cfg("slices"), Math.ceil(turn / 0.045)));
      if (this._lay(ctx, sx, sy, start, span, N, alpha * this.heat * this._cfg("trainAlpha"), r * this._cfg("trainWidth"), this._cfg("trainTaper"), pad, art, "screen")) any = true;
    }
    return any;
  }

  /**
   * One layer of slices along the path. `art` is either {c} (a canvas) or
   * {spr, from, to} (a painted picture and its source columns). Each slice
   * faces its chord, so the layer bends with the path.
   */
  _lay(ctx, sx, sy, start, span, N, base, hgt, taper, pad, art, gco) {
    const life0 = this._cfg("life");
    let any = false;
    this._place(start, this.at);
    let px = sx + (this.at.x - this.sx);
    let py = sy + (this.at.y - this.sy);
    let pAge = this.at.age;
    let pAng = NaN;
    for (let i = 0; i < N; i++) {
      this._place(start + span * (i + 1) / N, this.at);
      const qx = sx + (this.at.x - this.sx);
      const qy = sy + (this.at.y - this.sy);
      const qAge = this.at.age;
      const dx = qx - px, dy = qy - py;
      const seg = Math.hypot(dx, dy);
      const tMid = (i + 0.5) / N;
      const life = 1 - (pAge + qAge) / 2 / life0;
      if (seg > 1e-4 && life > 0) {
        const a = base * life;
        if (a > 0.01) {
          const h = hgt * (1 - taper * tMid);
          // On a bend the outer edges of neighbouring slices fan apart: widen by the fan so they meet.
          const ang = Math.atan2(dy, dx);
          const fan = pAng === pAng ? Math.min(h * 0.3, h * Math.abs(MeteorStreak.wrap(ang - pAng)) * MeteorStreak.FAN) : 0;
          pAng = ang;
          ctx.save();
          ctx.globalCompositeOperation = gco;
          ctx.globalAlpha = a > 1 ? 1 : a;
          ctx.translate((px + qx) / 2, (py + qy) / 2);
          ctx.rotate(ang);
          if (art.c) {
            const cw = art.c.width, ch = art.c.height;
            ctx.drawImage(art.c, cw * i / N, 0, cw / N, ch, -seg / 2, -h / 2, seg + pad + fan, h);
            any = true;
          } else {
            const w = (art.to - art.from) / N;
            if (Theme.comets.blitSlice(ctx, art.spr, art.from + w * i, 0, w, art.spr.h, -seg / 2, -h / 2, seg + pad + fan, h)) any = true;
          }
          ctx.restore();
        }
      }
      px = qx; py = qy; pAge = qAge;
    }
    return any;
  }

  /** Heated leading rim, drawn over the meteor body facing forward travel. */
  drawHeat(ctx, sx, sy, r, rpx, alpha, heatFn = heatFor) {
    if (!this.aimed || !(this.heat > MeteorStreak.HEAT_MIN) || !(alpha > 0) || !(r > 0)) return false;
    const hs = heatFn ? heatFn(rpx) : null;
    if (!hs || !hs.c) return false;
    const hd = hs.k * r;
    const lead = MeteorStreak.wrap(this.ang + Math.PI);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = alpha * this.heat * MeteorStreak.HEAT_ALPHA;
    ctx.translate(sx, sy);
    ctx.rotate(lead);
    ctx.drawImage(hs.c, -hd / 2, -hd / 2, hd, hd);
    ctx.restore();
    // The painted hot head: a white-yellow fireball glow over the leading side, so the head reads at a glance.
    const head = this._sprite("head");
    if (head && head.w > 0) {
      const k = r * this._cfg("headSize") / head.w;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.min(1, alpha * this.heat * this._cfg("headAlpha"));
      ctx.translate(sx, sy);
      ctx.rotate(lead);
      ctx.drawImage(head.image, -head.pivot[0] * k, -head.pivot[1] * k, head.w * k, head.h * k);
      ctx.restore();
    }
    return true;
  }
}
