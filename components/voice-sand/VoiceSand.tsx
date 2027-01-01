import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

export type VoiceSandHandlers = {
  /** Everything heard so far in this session, final and interim together. */
  words: (text: string) => void;
  /** The session is over, after stop() or by itself. */
  end: (why?: "blocked" | "failed") => void;
};
export type VoiceSandSession = {
  /** Loudness now, 0 to 1. Read once a frame. */
  level: () => number;
  /** Stop listening, deliver the last words, then call end(). */
  stop: () => void;
  /** Let go at once. Nothing more is delivered. */
  abort: () => void;
};
/** Where the words come from. Returns null when this browser cannot listen. */
export type VoiceSandSource = (on: VoiceSandHandlers) => VoiceSandSession | null;

export type VoiceSandProps = {
  value: string;
  onChange: (value: string) => void;
  onSend?: (value: string) => void;
  source?: VoiceSandSource;
  placeholder?: string;
  label?: string;
  /** Start listening as soon as it mounts. Meant for a sample, never for a real microphone. */
  autoStart?: boolean;
};

// ---- the canvas: a pile of dots, and dots that carry each word up ----

const MAXP = 2600;
const MAXC = 560;
const MAXR = 32;
const TAU = Math.PI * 2;
const FLY = 1;
const NOISE = 2;
const FALL = 3;

interface WordRect {
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  /** CSS font shorthand of the word, so its noise already has the shape of its letters. */
  font: string;
}

interface VoiceSandOptions {
  /** Ink colour, any CSS colour. Light ink means a dark surface. */
  color: string;
  reduced?: boolean;
  /** Width kept free on the right for the stop button, so the pile never runs under it. */
  reserveRight?: number;
}

interface VoiceSand {
  setColor(c: string): void;
  setLevel(v: number): void;
  flyTo(rects: WordRect[], o?: { quick?: boolean }): { delay: number; sweep: number };
  setTextBottom(y: number): void;
  resize(): void;
  settle(): void;
  destroy(): void;
}

type Sprite = HTMLCanvasElement;

function seeded(s: number): () => number {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Light ink means a dark surface. */
function isLight(color: string): boolean {
  const g = document.createElement("canvas").getContext("2d");
  if (!g) return true;
  g.fillStyle = color;
  const v = String(g.fillStyle);
  let r: number;
  let gr: number;
  let b: number;
  if (v.charAt(0) === "#") {
    r = parseInt(v.slice(1, 3), 16);
    gr = parseInt(v.slice(3, 5), 16);
    b = parseInt(v.slice(5, 7), 16);
  } else {
    const m = v.match(/[\d.]+/g) ?? [];
    r = Number(m[0] ?? 255);
    gr = Number(m[1] ?? 255);
    b = Number(m[2] ?? 255);
  }
  return r + gr + b > 380;
}

function hash(a: number, b: number): number {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
const ease = (u: number) => u * u * (1.9 - 0.9 * u);
function bez(a: number, b: number, c: number, d: number, e: number): number {
  const m = 1 - e;
  return m * m * m * a + 3 * m * m * e * b + 3 * m * e * e * c + e * e * e * d;
}

function createVoiceSand(canvas: HTMLCanvasElement, opts: VoiceSandOptions): VoiceSand | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const reduced = !!opts.reduced;
  let color = opts.color;
  const clock = () => performance.now();
  const rnd = seeded(7);

  let W = 0;
  let H = 0;
  let dpr = 1;
  const colW = 3.3;
  const rowH = 3.3;
  const reserve = opts.reserveRight ?? 0;
  const seed = new Float32Array(MAXC * MAXR);
  const rate = new Float32Array(MAXC * MAXR);
  for (let i = 0; i < seed.length; i++) {
    seed[i] = rnd();
    rate[i] = 0.5 + rnd() * rnd() * 5;
  }

  const st = new Uint8Array(MAXP);
  const sx = new Float32Array(MAXP);
  const sy = new Float32Array(MAXP);
  const ax = new Float32Array(MAXP);
  const ay = new Float32Array(MAXP);
  const bx = new Float32Array(MAXP);
  const by = new Float32Array(MAXP);
  const ex = new Float32Array(MAXP);
  const ey = new Float32Array(MAXP);
  const born = new Float64Array(MAXP);
  const dur = new Float32Array(MAXP);
  const die = new Float64Array(MAXP);
  const sz = new Float32Array(MAXP);
  const soft = new Uint8Array(MAXP);
  const px = new Float32Array(MAXP);
  const py = new Float32Array(MAXP);
  const vx = new Float32Array(MAXP);
  const vy = new Float32Array(MAXP);
  let next = 0;

  let target = 0;
  let level = 0;
  let levelV = 0;
  let slump = 0;
  let sink = 1;
  let textBottom = 30;
  const t0 = clock() / 1000;
  let last = t0;
  let settleAt = 0;
  let raf = 0;
  let dead = false;

  interface Sprites {
    bright: Sprite;
    mid: Sprite;
    low: Sprite;
    dim: Sprite;
    fly: Sprite;
    grain: Sprite;
    haze: Sprite | null;
  }

  function makeSprites(): Sprites {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const light = isLight(color);
    const halo = light ? 0.2 : 0.05;
    function sprite(size: number, draw: (g: CanvasRenderingContext2D, m: number) => void): Sprite {
      const c = document.createElement("canvas");
      c.width = c.height = Math.ceil(size * dpr);
      const g = c.getContext("2d");
      if (g) {
        g.scale(dpr, dpr);
        g.fillStyle = color;
        draw(g, size / 2);
      }
      return c;
    }
    function dot(r: number, alpha: number, glow: number): Sprite {
      return sprite(14, (g, m) => {
        if (glow) {
          for (let k = 3; k >= 1; k--) {
            g.globalAlpha = glow * (0.16 + (3 - k) * 0.1);
            g.beginPath();
            g.arc(m, m, r + k * 1.1, 0, TAU);
            g.fill();
          }
        }
        g.globalAlpha = alpha;
        g.beginPath();
        g.arc(m, m, r, 0, TAU);
        g.fill();
      });
    }
    return {
      bright: dot(1.18, 1, halo),
      // Tuning b: the faint dots between the bright ones are a little brighter, so the pile reads as one body.
      mid: dot(0.95, light ? 0.86 : 0.82, 0),
      low: dot(0.76, light ? 0.7 : 0.62, 0),
      dim: dot(0.6, light ? 0.6 : 0.52, 0),
      fly: dot(0.95, 1, halo * 0.45),
      /* a dot with no edge: many of them read as a blurred word */
      grain: sprite(8, (g, m) => {
        g.beginPath();
        g.arc(m, m, 2.1, 0, TAU);
        g.globalAlpha = 0.16;
        g.fill();
        g.beginPath();
        g.arc(m, m, 1.35, 0, TAU);
        g.globalAlpha = 0.3;
        g.fill();
        g.beginPath();
        g.arc(m, m, 0.7, 0, TAU);
        g.globalAlpha = 0.75;
        g.fill();
      }),
      haze: light
        ? null
        : sprite(64, (g, m) => {
            const fade = g.createRadialGradient(m, m, 0, m, m, m);
            fade.addColorStop(0, "rgba(255,255,255,0.085)");
            fade.addColorStop(1, "rgba(255,255,255,0)");
            g.fillStyle = fade;
            g.fillRect(0, 0, m * 2, m * 2);
          }),
    };
  }
  let sprites = makeSprites();

  function put(img: Sprite, x: number, y: number, scale = 1) {
    const s = (img.width / dpr) * scale;
    ctx!.drawImage(img, x - s / 2, y - s / 2, s, s);
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const d = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h || (w === W && h === H && d === dpr)) return;
    if (d !== dpr) sprites = makeSprites();
    /* the pile hangs from the bottom edge, so dots already in the air keep their distance from it */
    const dh = H ? h - H : 0;
    for (let i = 0; i < MAXP; i++) {
      if (st[i] === FLY) {
        sy[i] += dh;
        ay[i] += dh;
      }
    }
    W = w;
    H = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* pile shape state, written once a frame and read by both the drawing and the launch of dots */
  let pCx = 0;
  let pHalf = 1;
  let pPeak = 0;
  let pT = 0;
  let pLoud = 0;
  function shape(t: number) {
    const calm = reduced ? 0 : 1;
    let grow = reduced ? 1 : Math.min(1, (t - t0) / 0.45);
    grow = 1 - (1 - grow) * (1 - grow);
    const fall = settleAt ? (reduced ? 0 : Math.max(0, 1 - (t - settleAt) / 0.45)) : 1;
    const l = Math.max(0, Math.min(1.1, level));
    const base = Math.min(H * 0.42, 66);
    const breathe = calm * (1 - Math.min(1, l * 1.6)) * 0.07 * Math.sin(t * 2.6);
    /* Tuning a: a loud voice stands taller than a quiet one (the square term), quiet stays as it was. */
    const loud = reduced ? 0 : l * l;
    let peak = base * (reduced ? 0.56 : 0.64 + 0.5 * l + 0.42 * loud + breathe);
    /* the pile never touches the words: its top stays a few pixels under the lowest line of text */
    const room = Math.max(10, H - 5 - textBottom - 6);
    if (peak > room) peak = room;
    pPeak = peak * grow * fall * fall * sink;
    pLoud = loud;
    const wide = W - reserve;
    pHalf = wide * (reduced ? 0.4 : 0.4 + 0.045 * l + breathe * 0.3) * (0.6 + 0.4 * fall);
    pCx = wide * 0.5 + calm * wide * (0.028 * Math.sin(t * 0.9) + 0.012 * Math.sin(t * 2.3 + 1));
    pT = reduced ? 0 : t;
  }
  function heightAt(x: number): number {
    const d = Math.abs(x - pCx) / (pHalf * 1.18);
    if (d >= 1) return 0;
    /* a louder voice makes a sharper peak */
    let h = pPeak * Math.pow(1 - d, 1.5 + 0.7 * pLoud) * (1.08 + 0.1 * pLoud);
    const c = x / colW;
    h += (Math.sin(c * 0.83 + pT * 3.1) + Math.sin(c * 0.37 - pT * 2.2) + Math.sin(c * 1.9 + pT * 1.3) * 0.6) * rowH * 0.42 * Math.min(1, h / 14);
    const q = (x - pCx) / (pHalf * 0.24);
    return h * (1 - slump * Math.exp(-q * q));
  }

  function drawPile(t: number) {
    const cols = Math.min(MAXC, Math.floor(W / colW));
    const off = (W - cols * colW) / 2 + colW / 2;
    const floorY = H - 5;
    const right = W - reserve - 3;
    const fall = settleAt ? (reduced ? 0 : Math.max(0, 1 - (t - settleAt) / 0.5)) : 1;
    /* more bright dots the louder it is */
    const more = pLoud * 0.12;
    for (let c = 0; c < cols; c++) {
      const x = off + c * colW;
      const h = heightAt(x);
      /* both feet thin out to nothing, the right one before it reaches the button */
      const foot = Math.min(1, (x - 8) / 30, (right - x) / (reserve ? 24 : 30));
      if (foot <= 0) continue;
      const rows = Math.min(MAXR, Math.max(1, Math.ceil(h / rowH)));
      for (let r = 0; r < rows; r++) {
        const id = c * MAXR + r;
        const step = reduced ? 0 : Math.floor(t * rate[id] + seed[id] * 9);
        let k = seed[id] + step * 0.6180339;
        k -= Math.floor(k);
        const y = floorY - r * rowH;
        const tail = r === 0 && h < rowH;
        ctx!.globalAlpha = foot * fall;
        if (k < (tail ? 0.08 : 0.17 + more)) put(sprites.bright, x, y);
        else if (k < (tail ? 0.14 : 0.34 + more)) put(sprites.mid, x, y);
        else if (k < (tail ? 0.3 : 0.58)) put(sprites.low, x, y);
        else put(sprites.dim, x, y);
      }
    }
    ctx!.globalAlpha = 1;
  }

  function drawDots(t: number, dt: number) {
    const tick = Math.floor(t * 15);
    ctx!.strokeStyle = color;
    ctx!.lineCap = "round";
    for (let i = 0; i < MAXP; i++) {
      const s = st[i];
      if (!s) continue;
      if (s === FALL) {
        vy[i] += 900 * dt;
        px[i] += vx[i] * dt;
        py[i] += vy[i] * dt;
        if (py[i] > H - 5 || t > die[i]) {
          st[i] = 0;
          continue;
        }
        ctx!.globalAlpha = Math.min(1, (die[i] - t) * 4);
        put(sprites.fly, px[i], py[i], sz[i]);
        continue;
      }
      const age = t - born[i];
      if (age < 0) continue;
      if (s === FLY) {
        const u = age / dur[i];
        if (u >= 1) {
          st[i] = NOISE;
          born[i] = t - 1;
          px[i] = ex[i];
          py[i] = ey[i];
          continue;
        }
        const e = ease(u);
        px[i] = bez(sx[i], ax[i], bx[i], ex[i], e);
        py[i] = bez(sy[i], ay[i], by[i], ey[i], e);
        /* Tuning c: a longer, fainter trail along the path joins the dots into one thin stream */
        const back = ease(Math.max(0, u - 0.08));
        ctx!.globalAlpha = 0.26;
        ctx!.lineWidth = sz[i] * 1.05;
        ctx!.beginPath();
        ctx!.moveTo(bez(sx[i], ax[i], bx[i], ex[i], back), bez(sy[i], ay[i], by[i], ey[i], back));
        ctx!.lineTo(px[i], py[i]);
        ctx!.stroke();
        ctx!.globalAlpha = Math.min(1, age * 14);
        put(sprites.fly, px[i], py[i], sz[i]);
      } else {
        const left = die[i] - t;
        if (left <= 0) {
          st[i] = 0;
          continue;
        }
        /* the grain settles toward the letter shapes, then thins out as the real text sharpens */
        const loose = Math.min(1.6, left * 3.2);
        px[i] = ex[i] + (hash(i, tick) - 0.5) * (0.8 + loose);
        py[i] = ey[i] + (hash(i + 31, tick) - 0.5) * (0.8 + loose);
        ctx!.globalAlpha = Math.min(1, left * 5.5, age * 9) * (0.45 + 0.4 * hash(i + 7, tick));
        put(sprites.grain, px[i], py[i], soft[i] ? sz[i] : sz[i] * 0.9);
      }
    }
    ctx!.globalAlpha = 1;
  }

  function frame() {
    const t = clock() / 1000;
    const dt = Math.min(0.05, Math.max(0, t - last));
    last = t;
    if (!W) resize();
    if (!W) return;
    /* spring on the level: quick up, slow down, never a jump */
    const stiff = reduced ? 6 : target > level ? 110 : 38;
    const damp = reduced ? 5 : target > level ? 17 : 11;
    levelV += ((target - level) * stiff - levelV * damp) * dt;
    level += levelV * dt;
    slump *= Math.exp(-dt / 0.45);
    const want = textBottom > 52 ? 0.8 : 1;
    sink = reduced ? want : sink + (want - sink) * Math.min(1, dt * 5);
    shape(t);
    ctx!.clearRect(0, 0, W, H);
    if (sprites.haze && pPeak > 4) {
      /* the soft light the pile throws on the box, stretched from one small image */
      ctx!.globalAlpha = Math.min(1, pPeak / 50);
      ctx!.drawImage(sprites.haze, pCx - pHalf, H - pPeak * 1.5, pHalf * 2, pPeak * 3);
      ctx!.globalAlpha = 1;
    }
    drawPile(t);
    drawDots(t, dt);
  }

  function loop() {
    raf = 0;
    if (dead || document.hidden) return;
    frame();
    /* nothing to see once the settle has finished, or while the canvas has no size */
    if (!W || reduced || (settleAt && clock() / 1000 - settleAt > 0.7)) return;
    raf = requestAnimationFrame(loop);
  }
  function wake() {
    if (!raf && !dead && !document.hidden) raf = requestAnimationFrame(loop);
  }
  function onVisible() {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else {
      last = clock() / 1000;
      wake();
    }
  }
  document.addEventListener("visibilitychange", onVisible);

  function slot(): number {
    for (let n = 0; n < MAXP; n++) {
      next = (next + 1) % MAXP;
      if (!st[next]) return next;
    }
    return next;
  }

  /* points inside the letters of a word, so its noise already has the word's shape */
  const scratch = document.createElement("canvas");
  const pen = scratch.getContext("2d", { willReadFrequently: true });
  function inkOf(q: WordRect): number[] {
    const w = Math.ceil(q.w) + 4;
    const h = Math.ceil(q.h);
    const pts: number[] = [];
    if (pen && q.text && q.font) {
      scratch.width = w;
      scratch.height = h;
      pen.font = q.font;
      pen.textBaseline = "middle";
      pen.fillStyle = "#000";
      pen.fillText(q.text, 0, h / 2);
      const data = pen.getImageData(0, 0, w, h).data;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 90) pts.push(x, y);
    }
    if (!pts.length) for (let n = 0; n < 40; n++) pts.push(rnd() * q.w, q.h * (0.3 + rnd() * 0.45));
    return pts;
  }

  /**
   * Send dots to a word. rects are in canvas CSS pixels, one per line fragment.
   * Returns seconds: when the text should start to appear and how long its left to right sweep takes.
   */
  function flyTo(rects: WordRect[], o?: { quick?: boolean }): { delay: number; sweep: number } {
    const quick = !!(o && o.quick);
    let total = 0;
    for (let i = 0; i < rects.length; i++) {
      total += rects[i].w;
      textBottom = Math.max(textBottom, rects[i].y + rects[i].h);
    }
    if (reduced || settleAt) return { delay: 0, sweep: 0 };
    const t = clock() / 1000;
    const reveal = quick ? 0.14 : 0.64;
    const sweep = quick ? 0.08 : Math.min(0.42, 0.18 + total * 0.005);
    shape(t);
    let done = 0;
    for (let i = 0; i < rects.length; i++) {
      const q = rects[i];
      const ink = inkOf(q);
      const points = ink.length / 2;
      /* Tuning c: more, smaller dots in a tighter launch window make one thin continuous stream */
      const count = quick ? 0 : Math.min(84, Math.round(q.w / 0.95) + 26);
      const grains = Math.min(190, Math.round(points * 0.34));
      const mid = q.x + q.w / 2;
      /* start on the far side of the peak from the word, which makes the arc long and keeps it from folding back */
      const side = mid < pCx ? 1 : -1;
      const lx = pCx + side * pHalf * (Math.abs(mid - pCx) < pHalf * 0.7 ? 0.5 : 0.18);
      const bend = (rnd() - 0.5) * 14;
      for (let n = 0; n < count + grains; n++) {
        const p = slot();
        const pick = Math.floor(rnd() * points) * 2;
        const along = Math.min(1, ink[pick] / q.w);
        ex[p] = q.x + ink[pick];
        ey[p] = q.y + ink[pick + 1];
        die[p] = t + reveal + sweep * ((done + along * q.w) / total) + 0.08;
        if (n >= count) {
          st[p] = NOISE;
          soft[p] = 1;
          born[p] = t + (quick ? 0 : 0.34 + rnd() * 0.16);
          sz[p] = 0.75 + rnd() * 0.5;
          px[p] = ex[p];
          py[p] = ey[p];
          continue;
        }
        st[p] = FLY;
        soft[p] = 0;
        const size = rnd();
        sz[p] = 0.42 + size * size * 0.62;
        sx[p] = lx + (rnd() - 0.5) * pHalf * 0.55;
        sy[p] = H - 7 - heightAt(sx[p]) * (0.75 + rnd() * 0.25);
        const rise = sy[p] - ey[p];
        const run = ex[p] - sx[p];
        const lift = rnd() - 0.5;
        /* both bends sit above the straight line: one long flat arc, never an S */
        ax[p] = sx[p] + run * 0.2 + side * 14 + bend + (rnd() - 0.5) * 28;
        ay[p] = sy[p] - rise * 0.72 + lift * 30;
        bx[p] = ex[p] - run * 0.4 + side * 10 + (rnd() - 0.5) * 24;
        by[p] = ey[p] - 2 + lift * 14;
        born[p] = t + rnd() * 0.3;
        dur[p] = 0.31 + rnd() * 0.19;
      }
      done += q.w;
    }
    if (!quick) slump = Math.min(0.5, slump + 0.16 + total * 0.002);
    wake();
    return { delay: reveal, sweep };
  }

  function settle() {
    if (settleAt) return;
    settleAt = clock() / 1000;
    for (let i = 0; i < MAXP; i++) {
      if (!st[i]) continue;
      if (st[i] === FLY && born[i] > settleAt) {
        st[i] = 0;
        continue;
      }
      if (st[i] === FLY) {
        vx[i] = (hash(i, 1) - 0.5) * 30;
        vy[i] = 20 + hash(i, 2) * 40;
      } else {
        vx[i] = (hash(i, 3) - 0.5) * 20;
        vy[i] = 0;
      }
      die[i] = settleAt + (st[i] === NOISE ? 0.18 : 0.42);
      st[i] = FALL;
    }
    wake();
  }

  const watch = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { resize(); frame(); wake(); }) : null;
  watch?.observe(canvas);
  resize();
  wake();

  return {
    setColor(c: string) {
      if (c === color) return;
      color = c;
      sprites = makeSprites();
      wake();
    },
    setLevel(v: number) {
      target = Math.max(0, Math.min(1, Number(v) || 0));
    },
    flyTo,
    setTextBottom(y: number) {
      textBottom = y;
      if (reduced) wake();
    },
    resize,
    settle,
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      watch?.disconnect();
      document.removeEventListener("visibilitychange", onVisible);
      ctx.clearRect(0, 0, W, H);
    },
  };
}

// ---- the words ----

const wordsOf = (text: string) => text.trim().split(/\s+/).filter(Boolean);

/** Spoken words go after what was already typed, which is left as it was. */
function joinSpoken(before: string, said: string) {
  const heard = wordsOf(said).join(" ");
  const kept = before.replace(/\s+$/, "");
  if (!heard) return before;
  return kept ? `${kept} ${heard}` : heard;
}

// ---- the two sources ----

type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

/**
 * A second microphone stream breaks speech recognition on phones, tablets and Safari, so the pile reads real loudness
 * only on desktop Chromium. Elsewhere it moves from the timing of the words.
 */
function canShareMicrophone() {
  const ua = navigator.userAgent;
  if (/Android|iPhone|iPad|iPod|CriOS|EdgiOS|FxiOS|Mobile|CrOS|SamsungBrowser|OPR\/|Vivaldi|YaBrowser/i.test(ua)) return false;
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return false;
  return /Chrome\/\d|Edg\/\d/.test(ua);
}

/** A level that jumps with each word and falls back on its own. */
function pulse() {
  let size = 0;
  let at = 0;
  return {
    bump(v: number) { size = v; at = performance.now(); },
    read: () => 0.03 + size * Math.exp(-(performance.now() - at) / 260),
  };
}

/** The browser's own speech recognition. The browser, not this file, decides where the sound is turned into text. */
export const microphoneSource: VoiceSandSource = (on) => {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) return null;

  const beat = pulse();
  let wanted = true;
  let done = false;
  let kept = "";
  let now = "";
  let why: "blocked" | "failed" | undefined;
  let stream: MediaStream | null = null;
  let audio: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let data: Float32Array<ArrayBuffer> | null = null;
  const startedAt = performance.now();

  const release = () => {
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    void audio?.close().catch(() => {});
    audio = null;
    analyser = null;
  };
  const finish = () => {
    if (done) return;
    done = true;
    wanted = false;
    release();
    on.end(why);
  };

  const rec = new Ctor();
  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = navigator.language || "en-US";
  rec.onresult = (e) => {
    const parts = Array.from(e.results, (r) => r[0].transcript);
    now = parts.join(" ");
    beat.bump(0.55);
    on.words(`${kept} ${now}`);
  };
  rec.onerror = (e) => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") why = "blocked";
    else if (e.error !== "no-speech" && e.error !== "aborted") why = "failed";
    if (why) wanted = false;
  };
  // Browsers end a session at a pause. Start again while the person has not pressed stop, for two minutes at most.
  rec.onend = () => {
    kept = `${kept} ${now}`;
    now = "";
    if (wanted && performance.now() - startedAt < 120000) {
      try { rec.start(); return; } catch { why = "failed"; }
    }
    finish();
  };
  try { rec.start(); } catch { return null; }

  if (navigator.mediaDevices && canShareMicrophone()) {
    navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => {
      if (!wanted) { s.getTracks().forEach((t) => t.stop()); return; }
      stream = s;
      audio = new AudioContext();
      analyser = audio.createAnalyser();
      analyser.fftSize = 1024;
      audio.createMediaStreamSource(s).connect(analyser);
      data = new Float32Array(analyser.fftSize);
    }).catch(() => {});
  }

  return {
    level() {
      if (!analyser || !data) return beat.read();
      analyser.getFloatTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
      return Math.min(1, Math.max(0, Math.sqrt(sum / data.length) - 0.008) * 7);
    },
    stop() { wanted = false; release(); rec.stop(); },
    abort() { wanted = false; done = true; release(); rec.abort(); },
  };
};

/** Plays a made up sentence with a made up loudness. No microphone. */
export function sampleSource(text: string): VoiceSandSource {
  return (on) => {
    const words = wordsOf(text);
    const beat = pulse();
    let n = 0;
    let timer = 0;
    const next = () => {
      if (n >= words.length) { on.end(); return; }
      n += 1;
      beat.bump(0.35 + 0.5 * Math.abs(Math.sin(n * 2.1)));
      on.words(words.slice(0, n).join(" "));
      timer = window.setTimeout(next, n >= words.length ? 900 : 260 + (words[n - 1].length % 4) * 70);
    };
    timer = window.setTimeout(next, 700);
    return {
      level: () => Math.min(1, beat.read() * (0.8 + 0.2 * Math.sin(performance.now() / 55))),
      stop() { window.clearTimeout(timer); timer = window.setTimeout(() => on.end(), 0); },
      abort() { window.clearTimeout(timer); },
    };
  };
}

// ---- the piece ----

const css = `
.voice-sand-root { box-sizing: border-box; width: 100%; font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text, #111110); }
.voice-sand-box { box-sizing: border-box; position: relative; display: grid; gap: 6px; padding: 10px 10px 8px 14px; border-radius: var(--ql-r-4, 24px); background-color: var(--ql-surface-2, #eeede8); background-image: var(--ql-sheen, none); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); }
.voice-sand-box:focus-within { box-shadow: 0 0 0 2px var(--ql-focus, #3b5bdb); }
.voice-sand-box.voice-sand-on { display: block; overflow: hidden; padding: 0; }
.voice-sand-box.voice-sand-on:focus-within { box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); }
.voice-sand-input { box-sizing: border-box; width: 100%; min-height: 48px; resize: none; border: 0; outline: 0; background: none; color: inherit; font: 520 var(--ql-t-14, .875rem) / 1.45 var(--ql-font, sans-serif); padding: 2px 0; }
.voice-sand-input::placeholder { color: var(--ql-text-3, #6d6b64); }
.voice-sand-on .voice-sand-input { display: none; }
.voice-sand-foot { display: flex; justify-content: flex-end; gap: 4px; }
.voice-sand-on .voice-sand-foot { position: absolute; right: 10px; bottom: 8px; z-index: 2; }
.voice-sand-btn { display: inline-grid; place-items: center; flex: none; width: 44px; height: 44px; padding: 0; border: 0; border-radius: var(--ql-r-pill, 999px); background: none; color: var(--ql-text-2, #4a4944); cursor: pointer; transition: background-color var(--ql-m-fast, 160ms) ease-out, scale var(--ql-m-press, 150ms) ease-out, opacity var(--ql-m-fast, 160ms) ease-out; }
.voice-sand-btn:not(:disabled):active { scale: 0.97; }
.voice-sand-btn:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; }
@media (hover: hover) { .voice-sand-btn:hover { background: var(--ql-surface-3, #e5e3dc); } }
.voice-sand-btn svg { width: 19px; height: 19px; }
.voice-sand-send, .voice-sand-send:hover { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); }
.voice-sand-send:disabled { opacity: 0.28; cursor: default; }
.voice-sand-stop { background: var(--ql-surface-3, #e5e3dc); color: var(--ql-text, #111110); }
.voice-sand-stop b { width: 11px; height: 11px; border-radius: 3px; background: currentColor; }
.voice-sand-listen { position: absolute; inset: 0; z-index: 1; pointer-events: none; }
.voice-sand-canvas { position: absolute; inset: 0; width: 100%; height: 100%; color: var(--ql-text, #111110); }
.voice-sand-hint, .voice-sand-clock { position: absolute; top: 12px; z-index: 1; display: flex; align-items: center; gap: 7px; color: var(--ql-text-3, #6d6b64); }
.voice-sand-hint { left: 14px; font: 520 var(--ql-t-14, .875rem) / 20px var(--ql-font, sans-serif); transition: opacity var(--ql-m-fast, 160ms) ease-out, filter var(--ql-m-fast, 160ms) ease-out; }
.voice-sand-gone { opacity: 0; filter: blur(5px); }
.voice-sand-clock { right: 14px; height: 20px; font: 520 var(--ql-t-12, .75rem) var(--ql-font, sans-serif); font-variant-numeric: tabular-nums; }
.voice-sand-clock i { width: 6px; height: 6px; border-radius: 50%; background: var(--ql-text, #111110); animation: voice-sand-pulse 1.4s ease-in-out infinite; }
@keyframes voice-sand-pulse { 50% { opacity: 0.35; } }
.voice-sand-words { position: absolute; left: 14px; right: 10px; top: 12px; z-index: 1; max-height: 188px; overflow: hidden; padding-right: 52px; font: 520 var(--ql-t-14, .875rem) / 1.45 var(--ql-font, sans-serif); color: var(--ql-text, #111110); overflow-wrap: anywhere; }
.voice-sand-word { display: inline-block; white-space: nowrap; }
.voice-sand-in { animation: voice-sand-word calc(var(--s, 0s) + 0.24s) ease-out var(--d, 0s) both; }
@keyframes voice-sand-word { from { opacity: 0; filter: blur(3px); clip-path: inset(0 100% 0 0); } to { opacity: 1; filter: blur(0); clip-path: inset(0 0 0 0); } }
.voice-sand-note { margin: 8px 6px 0; font-size: var(--ql-t-12, .75rem); line-height: 1.4; color: var(--ql-text-3, #6d6b64); }
.voice-sand-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (max-width: 900px) { .voice-sand-input, .voice-sand-hint, .voice-sand-words { font-size: 16px; } }
@media (forced-colors: active) { .voice-sand-box:focus-within { outline: 2px solid Highlight; outline-offset: 2px; } }
@media (prefers-reduced-motion: reduce) { .voice-sand-btn, .voice-sand-hint { transition: none; } .voice-sand-btn:not(:disabled):active { scale: 1; } .voice-sand-clock i, .voice-sand-in { animation: none; } }
`;

const SETTLE_MS = 380;
const LAST_WORDS_MS = 800;
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type PaneProps = { base: string; heard: string[]; active: boolean; level: () => number; onHeight: (px: number) => void };

/** The listening face of the box. The real words are HTML text on top of the canvas. */
function Pane({ base, heard, active, level, onHeight }: PaneProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wordsEl = useRef<HTMLDivElement>(null);
  const timeEl = useRef<HTMLSpanElement>(null);
  const engine = useRef<VoiceSand | null>(null);
  const seen = useRef<string[]>([]);
  const live = useRef({ level, active });
  live.current = { level, active };
  const baseWords = useMemo(() => wordsOf(base), [base]);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    engine.current = createVoiceSand(cv, { color: getComputedStyle(cv).color, reduced: still(), reserveRight: 54 });
    if (wordsEl.current) engine.current?.setTextBottom(12 + wordsEl.current.offsetHeight);
    const startedAt = performance.now();
    let raf = 0;
    let shown = -1;
    const tick = () => {
      const s = Math.floor((performance.now() - startedAt) / 1000);
      if (s !== shown && live.current.active && timeEl.current) {
        shown = s;
        timeEl.current.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
        // the theme can change while listening
        engine.current?.setColor(getComputedStyle(cv).color);
      }
      if (live.current.active) engine.current?.setLevel(live.current.level());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      engine.current?.destroy();
      engine.current = null;
      seen.current = [];
    };
  }, []);

  // Only new or corrected words get dots and a fresh reveal.
  useLayoutEffect(() => {
    const el = wordsEl.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const spans = el.querySelectorAll<HTMLSpanElement>(".voice-sand-word");
    if (engine.current && active) {
      const box = cv.getBoundingClientRect();
      // a scaled parent must not move where the dots land
      const k = box.width / (cv.clientWidth || 1) || 1;
      heard.forEach((word, i) => {
        if (seen.current[i] === word) return;
        const span = spans[baseWords.length + i];
        if (!span || !engine.current) return;
        const r = span.getBoundingClientRect();
        const type = getComputedStyle(span);
        const timing = engine.current.flyTo(
          [{ x: (r.left - box.left) / k, y: (r.top - box.top) / k, w: Math.max(6, r.width / k), h: r.height / k, text: word, font: `${type.fontWeight} ${type.fontSize} ${type.fontFamily}` }],
          { quick: i < seen.current.length },
        );
        span.style.setProperty("--d", `${timing.delay}s`);
        span.style.setProperty("--s", `${timing.sweep}s`);
        span.classList.remove("voice-sand-in");
        void span.offsetWidth;
        span.classList.add("voice-sand-in");
      });
    }
    seen.current = heard.slice();
    el.scrollTop = el.scrollHeight;
    engine.current?.setTextBottom(12 + el.offsetHeight);
    onHeight(Math.max(150, el.offsetHeight + 94));
  }, [heard, baseWords, active, onHeight]);

  useEffect(() => {
    if (!active) engine.current?.settle();
  }, [active]);

  return (
    <div className="voice-sand-listen" aria-hidden="true">
      <canvas className="voice-sand-canvas" ref={canvas} />
      <div className={`voice-sand-hint${heard.length || baseWords.length ? " voice-sand-gone" : ""}`}>Listening...</div>
      <div className="voice-sand-clock"><i /><span ref={timeEl}>0:00</span></div>
      <div className="voice-sand-words" ref={wordsEl}>
        {[...baseWords, ...heard].map((w, i) => (
          <Fragment key={i}>
            <span className="voice-sand-word">{w}</span>{" "}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

const NOTICE = {
  blocked: "The microphone is blocked. Allow it for this page, or type instead.",
  failed: "Could not reach speech recognition. Type instead.",
  nothing: "Nothing heard. Try again a little closer to the microphone.",
  unsupported: "This browser cannot turn speech into text. Type instead.",
};

export default function VoiceSandInput({ value, onChange, onSend, source = microphoneSource, placeholder = "Ask anything", label = "Message", autoStart = false }: VoiceSandProps) {
  const [phase, setPhase] = useState<"off" | "on" | "settling">("off");
  const [text, setText] = useState("");
  const [base, setBase] = useState("");
  const [height, setHeight] = useState<number>();
  const [notice, setNotice] = useState("");
  const [announce, setAnnounce] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const stopBtn = useRef<HTMLButtonElement>(null);
  const session = useRef<VoiceSandSession | null>(null);
  const run = useRef({ phase: "off" as "off" | "on" | "settling", said: "", base: "", stoppedAt: 0, finished: false, focus: false, timers: [] as number[] });
  const change = useRef(onChange);
  change.current = onChange;
  const heard = useMemo(() => wordsOf(text), [text]);

  const clear = () => {
    run.current.timers.forEach((t) => window.clearTimeout(t));
    run.current.timers = [];
  };

  // Stop button, Escape and the source ending by itself all come through here, once.
  function finish(why?: "blocked" | "failed") {
    const r = run.current;
    if (r.phase === "off" || r.finished) return;
    r.finished = true;
    clear();
    if (r.phase === "on") {
      r.stoppedAt = performance.now();
      r.phase = "settling";
      setPhase("settling");
      setAnnounce("Stopped");
    }
    const said = wordsOf(r.said).length > 0;
    if (said) change.current(joinSpoken(r.base, r.said));
    setNotice(why ? NOTICE[why] : said ? "" : NOTICE.nothing);
    const wait = still() ? 0 : Math.max(0, SETTLE_MS - (performance.now() - r.stoppedAt));
    r.timers.push(window.setTimeout(() => {
      r.phase = "off";
      session.current = null;
      setPhase("off");
      setHeight(undefined);
      if (r.focus) requestAnimationFrame(() => input.current?.focus());
    }, wait));
  }

  function stop() {
    const r = run.current;
    if (r.phase !== "on") return;
    r.phase = "settling";
    r.stoppedAt = performance.now();
    setPhase("settling");
    setAnnounce("Stopped");
    // a source that never answers must not leave the box stuck
    r.timers.push(window.setTimeout(() => { session.current?.abort(); finish(); }, LAST_WORDS_MS));
    session.current?.stop();
  }

  function start(byHand: boolean) {
    const r = run.current;
    if (r.phase !== "off") return;
    Object.assign(r, { phase: "on", said: "", base: value, finished: false, focus: byHand });
    const next = source({
      words: (t) => {
        if (r.phase === "off" || r.finished) return;
        r.said = t;
        setText(t);
      },
      end: finish,
    });
    if (!next) {
      r.phase = "off";
      setNotice(NOTICE.unsupported);
      return;
    }
    session.current = next;
    setBase(value);
    setText("");
    setNotice("");
    setPhase("on");
    setAnnounce("Listening");
    if (byHand) requestAnimationFrame(() => stopBtn.current?.focus());
  }

  const startNow = useRef(start);
  startNow.current = start;
  useEffect(() => {
    const t = autoStart ? window.setTimeout(() => startNow.current(false), 0) : 0;
    const r = run.current;
    return () => {
      window.clearTimeout(t);
      clear();
      session.current?.abort();
      session.current = null;
      r.phase = "off";
    };
  }, []);

  // A hidden tab must not keep a microphone open.
  const stopNow = useRef(stop);
  stopNow.current = stop;
  useEffect(() => {
    const onHide = () => { if (document.hidden) stopNow.current(); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  const on = phase !== "off";
  return (
    <div className="voice-sand-root">
      <style>{css}</style>
      <form
        className={`voice-sand-box${on ? " voice-sand-on" : ""}`}
        style={on && height ? { height } : undefined}
        onSubmit={(e) => { e.preventDefault(); if (!on && value.trim()) onSend?.(value); }}
        onKeyDown={(e) => { if (e.key === "Escape" && on) { e.preventDefault(); stop(); } }}
      >
        <textarea
          ref={input}
          className="voice-sand-input"
          rows={2}
          value={value}
          placeholder={placeholder}
          aria-label={label}
          onChange={(e) => { setNotice(""); onChange(e.target.value); }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            if (value.trim()) onSend?.(value);
          }}
        />
        {on && <Pane base={base} heard={heard} active={phase === "on"} level={() => session.current?.level() ?? 0} onHeight={setHeight} />}
        <div className="voice-sand-foot">
          {on ? (
            <button ref={stopBtn} type="button" className="voice-sand-btn voice-sand-stop" aria-label="Stop listening" disabled={phase !== "on"} onClick={stop}><b /></button>
          ) : (
            <>
              <button type="button" className="voice-sand-btn" aria-label="Speak" onClick={() => start(true)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" /></svg>
              </button>
              <button type="submit" className="voice-sand-btn voice-sand-send" aria-label="Send" disabled={!value.trim()}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
              </button>
            </>
          )}
        </div>
      </form>
      {notice ? <p className="voice-sand-note" role="status">{notice}</p> : null}
      <span className="voice-sand-sr" aria-live="polite">{announce}</span>
    </div>
  );
}

// ---- demo ----

const SAMPLE = "Show me how my Friday mornings went and what I should change next week";
const sample = sampleSource(SAMPLE);

const demoCss = `
.voice-sand-demo { width: min(520px, 100%); font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); }
.voice-sand-tabs { display: flex; gap: 8px; margin-bottom: 10px; }
.voice-sand-tab { min-height: 44px; padding: 0 18px; border: 0; border-radius: var(--ql-r-pill, 999px); background: var(--ql-surface-3, #e5e3dc); color: var(--ql-text, #111110); font: 550 var(--ql-t-13, .8125rem) var(--ql-font, sans-serif); cursor: pointer; }
.voice-sand-tab[aria-pressed="true"] { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); }
.voice-sand-tab:disabled { opacity: 0.4; cursor: default; }
.voice-sand-tab:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; }
`;

export function Demo() {
  const [value, setValue] = useState("");
  const [mic, setMic] = useState(false);
  const [take, setTake] = useState(0);
  const [canListen] = useState(() => "SpeechRecognition" in window || "webkitSpeechRecognition" in window);
  return (
    <div className="voice-sand-demo">
      <style>{demoCss}</style>
      <div className="voice-sand-tabs">
        <button type="button" className="voice-sand-tab" aria-pressed={!mic} onClick={() => { setMic(false); setValue(""); setTake((n) => n + 1); }}>Play sample</button>
        <button type="button" className="voice-sand-tab" aria-pressed={mic} disabled={!canListen} onClick={() => { setMic(true); setValue(""); setTake((n) => n + 1); }}>Use my microphone</button>
      </div>
      <VoiceSandInput key={take} value={value} onChange={setValue} source={mic ? microphoneSource : sample} autoStart={!mic} />
      <p className="voice-sand-note">{mic ? "Press the microphone to speak. This page sends and stores nothing. Your browser may use its own speech service." : canListen ? "A made up sentence. No microphone is used." : "A made up sentence. This browser cannot turn speech into text, so the microphone is off."}</p>
    </div>
  );
}
