// ─── CometTail ───
// One job: a comet's two painted tails, as the eye sees them on screen.
//   Dust tail: broad and pale, it follows the path the comet actually
//   travelled ON SCREEN (ScreenPath, camera-relative), curving back along
//   it, brightest at the head and tapering to nothing.
//   Ion tail: thin, blue and straight, it points directly away from the
//   star (the black hole's light) whatever way the comet is moving.
// Both lengthen as the comet gets closer to the star. The paintings are the
// catalog's tail-cyan (ion) and tail-silver (dust); +x of a painting is the
// tail. This file does not draw a new shape.

import { Theme } from "./Theme.js";
import { ScreenPath } from "./ScreenPath.js";

export class CometTail extends ScreenPath {
  // Short wisps use fewer, wider slices so a joint is never a subpixel.
  // A real bend keeps enough slices to stay smooth.
  static SLICES = 128;
  static MIN_SLICE = 3.6;
  static MIN_CURVE = 34;
  // Device pixels added to a chord when a rotated joint needs it.
  // Left at 0 unless a measured hairline asks for a fraction of a pixel.
  static PAD_PX = 0.5;
  // Ion tail: thin, longer than the dust tail, independent of the comet's speed.
  static ION_LEN = 11;
  static ION_WIDTH = 0.34;
  static ION_ALPHA = 0.8;
  // Closeness to the star: length scales with REF / distance, clamped.
  static NEAR_MIN = 0.6;
  static NEAR_MAX = 1.3;

  constructor(ang = 0) {
    super(ang);
    this.phase = 0;
    this.wobble = ang * 2.3 + 1.1;
    this.at = { x: 0, y: 0, ang: 0, age: 0 };
    this.q0 = { x: 0, y: 0, ang: 0, age: 0 };
    this.q1 = { x: 0, y: 0, ang: 0, age: 0 };
    this.vx = new Float64Array(CometTail.SLICES + 1);
    this.vy = new Float64Array(CometTail.SLICES + 1);
    this.slices = 0;
    this.ionAng = 0;
    this.near = 1;
  }

  /**
   * x, y: where the head is on screen (world minus camera), so the camera,
   * the river and the zoom ease swing the tail the way the eye sees it. dt is
   * frame-time. A step longer than `limit` (the view diagonal) is a respawn or
   * a wrap: drop the path, do not spin toward it. `still` freezes the billow
   * phase (Reduce Motion). The path still records.
   */
  sample(x, y, dt = 1, limit = Infinity, still = false) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (!still) this.phase += (dt > 0 ? dt : 0) * 0.05;
    super.sample(x, y, dt, limit);
  }

  _length() { return this.length(); }

  /**
   * Closeness to the star, 1 at the reference distance. A comet nearer the
   * star than `ref` grows longer tails, a farther one shorter, within limits.
   */
  /** The ion tail's picture: the index's "ion" id (assets/comets/index.json), else the first variant's tail. */
  static ionSprite() {
    const m = Theme.comets.meta();
    const id = m && m.ion;
    if (id && Theme.comets.sprite(id)) return Theme.comets.sprite(id);
    const rows = Theme.comets.variants();
    return rows.length ? Theme.comets.sprite(rows[0].tail) : null;
  }

  static nearness(dist, ref) {
    if (!(ref > 0) || !Number.isFinite(dist)) return 1;
    const k = ref / Math.max(dist, ref * 0.2);
    return Math.max(CometTail.NEAR_MIN, Math.min(CometTail.NEAR_MAX, k));
  }

  /**
   * Food comet. The dust tail (broad, pale, along the on-screen path) and the
   * ion tail (thin, blue, straight away from the star) both start at the
   * comet. `star` is {x, y, ref}: the light in the same space as x, y, and the
   * distance at which the tails have their normal length. Without it only the
   * dust tail draws. `speed` is the caller's own step; the smoothed on-screen
   * step wins when it is larger. `still` holds the billow. `consume` (0..1)
   * shrinks and fades both tails as the comet is eaten.
   */
  drawComet(ctx, x, y, r, alpha, color, rpx, speed, variant = 0, still = false, consume = 0, star = null) {
    const rows = Theme.comets.variants();
    if (!rows.length || !(alpha > 0) || !(r > 0)) return false;
    // Ion = the catalog's first (blue) plume. Dust = this comet's own plume, or the next row when
    // its own is the blue one, so a comet never has two blue tails. A missing painting falls back.
    const own = rows[((variant % rows.length) + rows.length) % rows.length];
    const dustRow = own === rows[0] && rows.length > 1 ? rows[1] : own;
    const dust = Theme.comets.sprite(dustRow.tail) || Theme.comets.sprite(own.tail) || Theme.comets.sprite(rows[0].tail);
    if (!dust) return false;
    const real = Math.max(this.speed, speed || 0);
    this.near = star ? CometTail.nearness(Math.hypot(x - star.x, y - star.y), star.ref) : 1;
    let len = r * this._plume(real) * this.near;
    let a = alpha * this._presence(real);
    let k = 1;
    if (consume > 0) {
      k = Math.pow(Math.max(0, 1 - Math.min(1, consume)), 1.6);
      len *= k;
      a *= k;
    }
    let any = this._ribbon(ctx, x, y, dust, len, a, r, !!still);
    if (star) {
      const ion = CometTail.ionSprite();
      if (ion && this.drawIon(ctx, x, y, ion, r * CometTail.ION_LEN * this.near * k, alpha * CometTail.ION_ALPHA * k, r, star)) any = true;
    }
    return any;
  }

  /**
   * The ion tail: one straight painted plume from the head directly away from
   * the star, thin and blue. It ignores which way the comet is moving.
   */
  drawIon(ctx, x, y, spr, len, alpha, r, star) {
    if (!spr || !spr.ok || !(len > 0) || !(alpha > 0) || !(spr.w > 0) || !(spr.h > 0) || !star) return false;
    const dx = x - star.x;
    const dy = y - star.y;
    if (!(Math.hypot(dx, dy) > 1e-3)) return false;
    this.ionAng = Math.atan2(dy, dx);
    const srcEnd = this._inkEnd(spr);
    const ay = spr.pivot[1] / spr.h;
    const drawH = len * (spr.h / spr.w) * CometTail.ION_WIDTH;
    const destX = -(spr.pivot[0] / spr.w) * len;
    const drawW = (srcEnd / spr.w) * len;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.ionAng);
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = alpha;
    const ok = Theme.comets.blitSlice(ctx, spr, 0, 0, srcEnd, spr.h, destX, -ay * drawH, drawW, drawH);
    ctx.restore();
    return !!ok;
  }

  /**
   * A painted plume the caller already resolved. +x trails along the path.
   * `r` sizes the billow. Omit it and the length is read as 7.2 radii.
   */
  drawPainted(ctx, x, y, spr, len, alpha, still = false, r = len / 7.2) {
    if (!spr || !spr.ok || !(len > 0) || !(alpha > 0)) return false;
    const radius = r > 0 ? r : len / 7.2;
    return this._ribbon(ctx, x, y, spr, len, alpha, radius, !!still);
  }

  _plume(s) {
    const v = s > 0 ? s : 0;
    if (v <= 0.05) return 2.7;
    if (v < 0.6) return 2.7 + (v - 0.05) / 0.55 * (7.8 - 2.7);
    if (v < 1.2) return 7.8 + (v - 0.6) / 0.6 * (11.2 - 7.8);
    if (v < 1.6) return 11.2 + (v - 1.2) / 0.4 * (14.2 - 11.2);
    return Math.min(16.4, 14.2 + (v - 1.6) * 1.15);
  }

  _presence(s) {
    const v = s > 0 ? s : 0;
    if (v <= 0.05) return 0.42;
    if (v >= 0.6) return 0.92;
    return 0.42 + (0.92 - 0.42) * ((v - 0.05) / 0.55);
  }

  /** Painted columns from the manifest. Missing value uses the whole picture. */
  _inkEnd(spr) {
    const raw = spr.inkEndPx > 0 ? spr.inkEndPx : spr.w;
    if (!(raw > 1)) return spr.w > 1 ? spr.w : 1;
    return raw < spr.w ? raw : spr.w;
  }

  /** Fewer slices on a short or straight wisp. A bend keeps a silky count. */
  _countSlices(active, reach) {
    let curved = false;
    let turn = 0;
    if (this.count >= 3 && reach > 2) {
      this._place(Math.min(reach * 0.18, 4), this.q0);
      this._place(reach * 0.82, this.q1);
      turn = Math.abs(CometTail.wrap(this.q1.ang - this.q0.ang));
      curved = turn > 0.45;
    }
    const minW = CometTail.MIN_SLICE > 0.4 ? CometTail.MIN_SLICE : 2.6;
    let n = Math.ceil(active / minW);
    if (curved) {
      const floor = CometTail.MIN_CURVE > 8 ? CometTail.MIN_CURVE : 36;
      if (n < floor) n = floor;
      const smooth = Math.ceil(turn / 0.035);   // a sharp bend needs more slices to stay seamless
      if (n < smooth) n = smooth;
    }
    if (n < 4) n = 4;
    if (n > CometTail.SLICES) n = CometTail.SLICES;
    return n;
  }

  /**
   * Draw-space point `dist` behind the head. Negative dist is the short
   * lead-in in front of the pivot. Billow is a function of distance only,
   * so the two slices that share a vertex land on the same point.
   */
  _along(dist, x, y, reach, r, still, out) {
    let tang;
    let px;
    let py;
    if (!(dist > 0) || this.count < 2) {
      tang = this.ang;
      const c = Math.cos(tang);
      const s = Math.sin(tang);
      px = x + c * dist;
      py = y + s * dist;
    } else {
      this._place(dist, this.at);
      tang = this.at.ang;
      px = x + (this.at.x - this.sx);
      py = y + (this.at.y - this.sy);
    }
    let amp = 0;
    if (!still && dist > 0 && reach > 0) {
      const t = dist < reach ? dist / reach : 1;
      amp = Math.sin(this.phase - t * 4.5 + this.wobble) * Math.pow(t, 1.6) * r * 0.25;
    }
    const c = Math.cos(tang);
    const s = Math.sin(tang);
    out.x = px - s * amp;
    out.y = py + c * amp;
    out.ang = tang;
  }

  _ribbon(ctx, x, y, spr, len, alpha, r, still) {
    if (!spr || !spr.ok || !(len > 0) || !(alpha > 0) || !(spr.w > 0) || !(spr.h > 0)) return false;
    const sw0 = spr.w;
    const sh0 = spr.h;
    const pivotX = spr.pivot[0];
    const ay = spr.pivot[1] / sh0;
    const srcEnd = this._inkEnd(spr);
    let active = len;
    if (this.count >= 2) {
      const recorded = this._length();
      if (recorded > 0.5) {
        const grown = Math.max(r * 2.2, recorded * 1.15);
        active = Math.min(len, grown);
      }
    }
    if (!(active > 0.4)) return false;
    this.span = len;

    const reach = ((srcEnd - pivotX) / sw0) * active;
    const N = this._countSlices(active, reach);
    this.slices = N;
    const baseH = active * (sh0 / sw0);
    let pad = 0;
    if (CometTail.PAD_PX > 0 && ctx.getTransform) {
      const m = ctx.getTransform();
      const s = Math.hypot(m.a, m.b);
      if (s > 1e-6) pad = CometTail.PAD_PX / s;
    }
    let headSlice = 0;
    for (let i = 0; i < N; i++) {
      const sx0 = srcEnd * i / N;
      const sx1 = srcEnd * (i + 1) / N;
      if (sx0 <= pivotX && pivotX < sx1) headSlice = i;
    }
    const hc = Math.cos(this.ang);
    const hs = Math.sin(this.ang);
    for (let i = 0; i <= N; i++) {
      const sx = srcEnd * i / N;
      const dist = ((sx - pivotX) / sw0) * active;
      if (i <= headSlice + 1) {
        this.vx[i] = x + hc * dist;
        this.vy[i] = y + hs * dist;
      } else {
        this._along(dist, x, y, reach, r, still, this.q0);
        this.vx[i] = this.q0.x;
        this.vy[i] = this.q0.y;
      }
    }

    let any = false;
    for (let n = 0; n < N; n++) {
      const i = n === 0 ? headSlice : (n <= headSlice ? n - 1 : n);
      const sx0 = srcEnd * i / N;
      const sx1 = srcEnd * (i + 1) / N;
      const sww = sx1 - sx0;
      if (!(sww > 0)) continue;
      const x0 = this.vx[i];
      const y0 = this.vy[i];
      const x1 = this.vx[i + 1];
      const y1 = this.vy[i + 1];
      const dx = x1 - x0;
      const dy = y1 - y0;
      const segLen = Math.hypot(dx, dy);
      if (!(segLen > 1e-4)) continue;
      const tMid = (i + 0.5) / N;
      const taper = 1 - 0.45 * Math.pow(tMid, 1.15);
      const drawH = baseH * taper;
      let fade = 1;
      if (tMid > 0.78) {
        const u = (tMid - 0.78) / 0.22;
        fade = 1 - u * u * 0.45;
      }
      const a = alpha * fade;
      let ang = Math.atan2(dy, dx);
      // On a tight bend the outer edges of neighbouring slices fan apart. Widen by the fan so they meet.
      let bend = 0;
      if (i > 0) bend += Math.abs(CometTail.wrap(ang - Math.atan2(y0 - this.vy[i - 1], x0 - this.vx[i - 1])));
      if (i < N - 1) bend += Math.abs(CometTail.wrap(Math.atan2(this.vy[i + 2] - y1, this.vx[i + 2] - x1) - ang));
      const fan = Math.min(drawH * 0.3, drawH * bend * 0.9);
      let drawW = segLen + pad + fan;
      let mx = (x0 + x1) / 2;
      let my = (y0 + y1) / 2;
      let destX = -drawW / 2;
      if (i === headSlice) {
        const d0 = ((sx0 - pivotX) / sw0) * active;
        const span = ((sx1 - pivotX) / sw0) * active - d0;
        drawW = (span > 1e-4 ? span : segLen) + pad;
        ang = this.ang;
        mx = x;
        my = y;
        destX = d0 - pad / 2;
      }
      if (!(a > 0.015) || !(drawW > 0) || !(drawH > 0)) continue;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(ang);
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = a;
      if (Theme.comets.blitSlice(ctx, spr, sx0, 0, sww, sh0, destX, -ay * drawH, drawW, drawH)) any = true;
      ctx.restore();
    }
    return any;
  }
}
