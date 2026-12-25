"use client"
"use client"
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * ClothCard: a piece of art printed on woven cloth, hanging from two pins.
 * A real cloth simulation (WebGL, three.js): the cloth sags between the pins,
 * sways in a soft wind, ripples when the pointer sweeps across it and
 * stretches when you grab and drag it. Tap it (or press Enter) and the pins
 * let go: the cloth falls away and the next piece drops in on new pins.
 * The fabric has a fine plain weave (a tiled normal map) and a soft sheen.
 *
 * The prints are drawn in code (canvas), in the page colors. Pass your own
 * `draw` function per item to paint anything else onto the cloth.
 * backdrop={false} (default) = transparent, just the component.
 * Reduced motion: no wind; the cloth hangs still until touched.
 */
import React, { useEffect, useRef } from "react"
import * as THREE from "three"

export type ArtColors = { ink: string; paper: string; paper2: string; mute: string }

export type ClothItem = {
  /** Which built-in print to draw (0, 1, 2, then it repeats). Also the random seed. */
  art?: number
  /** Or paint your own print: draw into the 2D context, size w x h. */
  draw?: (ctx: CanvasRenderingContext2D, w: number, h: number, colors: ArtColors) => void
  alt?: string
}

export type ClothCardProps = {
  items?: ClothItem[]
  /** Item shown first. */
  startIndex?: number
  /** Small hint at the bottom ("" hides it). */
  hint?: string
  /** Cloth width as a share of the box width (wide boxes) and of a narrow box (under 700px). */
  widthShare?: number
  narrowWidthShare?: number
  /** Cloth height cap as a share of the box height. */
  heightShare?: number
  /** Cloth shape (width / height). */
  aspect?: number
  /** How far the pins sit in from the corners (0 = at the corners, 0.2 = pulled in 20%, so the top sags). */
  pinInset?: number
  /** How stiff the cloth is against bending (0 = silk, 0.3 = canvas). */
  stiffness?: number
  /** Gravity (px/s2). */
  gravity?: number
  /** Soft wind (0 = none). */
  wind?: number
  /** Extra wind in the slow gusts. */
  gusts?: number
  /** How much a pointer sweep pushes the cloth (0 = not at all). */
  mouseWind?: number
  /** How close (px) to the cloth a press must be to grab it. */
  grabRadius?: number
  /** Fabric: weave depth (0 = smooth), weave size (px per repeat), sheen (0-1), roughness (0-1). */
  weave?: number
  weaveSize?: number
  sheen?: number
  roughness?: number
  /** Pins. Color is any CSS color; default is the text token. */
  showPins?: boolean
  pinColor?: string
  pinSize?: number
  /** Time the new cloth takes to drop onto its pins (ms). */
  dropDuration?: number
  /** Demo: drops the next piece by itself every `simulateInterval` ms until touched. Off by default. */
  simulate?: boolean
  simulateInterval?: number
  /** Fill with the page background. false = transparent, just the component. */
  backdrop?: boolean
  height?: string | number
  className?: string
  style?: React.CSSProperties
  /** A new piece is showing (index). */
  onChange?: (index: number) => void
  /** The cloth was tapped (index of the piece that falls). */
  onTap?: (index: number) => void
  /** The cloth was grabbed / let go. */
  onGrab?: () => void
  onRelease?: () => void
}

const DEMO: ClothItem[] = [
  { art: 0, alt: "Sun over stripes" },
  { art: 1, alt: "Stacked arches" },
  { art: 2, alt: "Dots and waves" },
]

/** Reads a CSS color (token plus fallback) as a usable color string. */
function resolveCss(host: HTMLElement, expr: string): string {
  const d = document.createElement("span")
  d.style.color = expr
  d.style.display = "none"
  host.appendChild(d)
  const c = getComputedStyle(d).color
  host.removeChild(d)
  return c
}
function toRgb(c: string): THREE.Color {
  const n = (c.match(/[\d.]+/g) || ["17", "17", "16"]).map(Number)
  const k = /^color\(/.test(c) ? 255 : 1
  return new THREE.Color().setRGB((n[0] * k) / 255, (n[1] * k) / 255, (n[2] * k) / 255, THREE.SRGBColorSpace)
}

/** Built-in prints, drawn from a seed so every one looks different. */
function paintArt(ctx: CanvasRenderingContext2D, w: number, h: number, art: number, C: ArtColors) {
  let s = 11 + art * 977
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  const g = ctx.createLinearGradient(0, 0, w * 0.3, h)
  g.addColorStop(0, C.paper); g.addColorStop(1, C.paper2)
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = C.ink; ctx.fillStyle = C.ink
  const kind = ((art % 3) + 3) % 3
  if (kind === 0) {
    const cx = w * 0.5, cy = h * 0.4, r = w * 0.26
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill()
    ctx.lineWidth = 3; ctx.globalAlpha = 0.5
    for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.arc(cx, cy, r + i * w * 0.05, 0, Math.PI * 2); ctx.stroke() }
    ctx.globalAlpha = 1
    for (let i = 0; i < 9; i++) { const y = h * 0.66 + i * h * 0.03; ctx.globalAlpha = 1 - i * 0.09; ctx.fillRect(w * 0.1, y, w * 0.8, 6 + i * 1.6) }
    ctx.globalAlpha = 1
  } else if (kind === 1) {
    for (let i = 0; i < 6; i++) {
      const rr = w * (0.42 - i * 0.065), cy = h * 0.72
      ctx.globalAlpha = i % 2 ? 0.55 : 1
      ctx.beginPath(); ctx.arc(w / 2, cy, rr, Math.PI, 0); ctx.lineTo(w / 2 + rr, h * 0.88); ctx.lineTo(w / 2 - rr, h * 0.88); ctx.closePath()
      if (i % 2) ctx.stroke(); else ctx.fill()
    }
    ctx.globalAlpha = 1
    ctx.lineWidth = 2
    for (let i = 0; i < 14; i++) { const x = w * 0.1 + i * (w * 0.8) / 13; ctx.beginPath(); ctx.moveTo(x, h * 0.08); ctx.lineTo(x, h * 0.08 + 30 + rnd() * h * 0.12); ctx.stroke() }
  } else {
    ctx.globalAlpha = 0.85
    for (let j = 0; j < 22; j++) for (let i = 0; i < 16; i++) {
      const x = w * 0.1 + i * (w * 0.8) / 15, y = h * 0.08 + j * (h * 0.5) / 21
      ctx.beginPath(); ctx.arc(x, y, 2 + 5 * Math.abs(Math.sin(i * 0.5 + j * 0.35)), 0, Math.PI * 2); ctx.fill()
    }
    ctx.globalAlpha = 1; ctx.lineWidth = 5
    for (let k = 0; k < 5; k++) {
      ctx.globalAlpha = 1 - k * 0.17
      ctx.beginPath()
      for (let x = 0; x <= w; x += 8) { const y = h * (0.68 + k * 0.055) + Math.sin(x * 0.02 + k * 0.9 + rnd()) * 16; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y) }
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }
  ctx.fillStyle = C.mute
  ctx.font = "600 26px Inter, -apple-system, 'Segoe UI', sans-serif"
  ctx.textAlign = "center"
  ctx.fillText("quantlab", w / 2, h - 34)
}

function makeArtTexture(it: ClothItem, idx: number, C: ArtColors, aspect: number): THREE.Texture {
  const W = 768, H = Math.round(W / aspect)
  const c = document.createElement("canvas")
  c.width = W; c.height = H
  const ctx = c.getContext("2d")!
  if (it.draw) it.draw(ctx, W, H, C); else paintArt(ctx, W, H, it.art ?? idx, C)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const NX = 34, NY = 44, DT = 1 / 60
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

/** Plain weave normal map: threads go over and under. Seeded, so it is the same every time. */
function makeWeave(): THREE.CanvasTexture {
  const N = 128, T = 8, cell = N / T
  const c = document.createElement("canvas")
  c.width = c.height = N
  const x = c.getContext("2d")!
  const im = x.createImageData(N, N), h = new Float32Array(N * N)
  let seed = 7
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const ci = Math.floor(i / cell), cj = Math.floor(j / cell), u = (i % cell) / cell, v = (j % cell) / cell
    const over = (ci + cj) % 2 === 0
    const along = over ? Math.sin(Math.PI * v) : Math.sin(Math.PI * u)
    h[j * N + i] = over ? Math.sin(Math.PI * u) * (0.55 + 0.45 * along) : Math.sin(Math.PI * v) * (0.55 + 0.45 * along) + (rnd() - 0.5) * 0.06
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const dx = h[j * N + ((i + 1) % N)] - h[j * N + ((i - 1 + N) % N)]
    const dy = h[((j + 1) % N) * N + i] - h[((j - 1 + N) % N) * N + i]
    const nx = -dx * 2.2, ny = -dy * 2.2, nz = 1, l = Math.hypot(nx, ny, nz), k = (j * N + i) * 4
    im.data[k] = (nx / l * 0.5 + 0.5) * 255; im.data[k + 1] = (ny / l * 0.5 + 0.5) * 255; im.data[k + 2] = (nz / l * 0.5 + 0.5) * 255; im.data[k + 3] = 255
  }
  x.putImageData(im, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

type Cloth = {
  P: THREE.Vector3[]; O: THREE.Vector3[]; pin: boolean[]; home: (THREE.Vector3 | null)[]
  C: [number, number, number, number][]; g: THREE.PlaneGeometry; mesh: THREE.Mesh; mat: THREE.MeshPhysicalMaterial
  normal: THREE.Texture; pins: { s: THREE.Mesh; k: number }[]; t0: number; off: number; falling: boolean; pinScale: number; tex: THREE.Texture
}

export default function ClothCard({
  items = DEMO,
  startIndex = 0,
  hint = "Tap",
  widthShare = 0.4,
  narrowWidthShare = 0.7,
  heightShare = 0.58,
  aspect = 0.78,
  pinInset = 0.2,
  stiffness = 0.12,
  gravity = 1500,
  wind = 380,
  gusts = 900,
  mouseWind = 1,
  grabRadius = 38,
  weave = 0.22,
  weaveSize = 12,
  sheen = 0.85,
  roughness = 0.86,
  showPins = true,
  pinColor,
  pinSize = 5,
  dropDuration = 900,
  simulate = false,
  simulateInterval = 4200,
  backdrop = false,
  height = 640,
  className,
  style,
  onChange,
  onTap,
  onGrab,
  onRelease,
}: ClothCardProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const live = useRef<any>({})
  live.current = { widthShare, narrowWidthShare, heightShare, aspect, pinInset, stiffness, gravity, wind, gusts, mouseWind, grabRadius, weave, weaveSize, sheen, roughness, showPins, pinColor, pinSize, dropDuration, simulate, simulateInterval, onChange, onTap, onGrab, onRelease }
  const list = items && items.length ? items : DEMO
  const first = Math.max(0, Math.min(list.length - 1, Math.floor(startIndex) || 0))
  const key = list.map((i, n) => (i.art ?? n) + (i.draw ? "d" : "")).join("|")

  useEffect(() => {
    const root = rootRef.current, canvas = canvasRef.current
    if (!root || !canvas) return
    let R: THREE.WebGLRenderer
    try { R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }) } catch { return }
    R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    R.setClearColor(0x000000, 0)
    const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
    const L0 = live.current
    const its: ClothItem[] = list
    const N = its.length
    let dead = false
    const scene = new THREE.Scene()
    const cam = new THREE.PerspectiveCamera(30, 1, 1, 20000)
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d4cc, 1.05))
    const key1 = new THREE.DirectionalLight(0xfff6ec, 3.0); key1.position.set(-700, 420, 420); scene.add(key1)
    const fill1 = new THREE.DirectionalLight(0xffffff, 0.55); fill1.position.set(500, -200, 300); scene.add(fill1)
    const WEAVE = makeWeave()
    const colors: ArtColors = {
      ink: resolveCss(root, "var(--ql-text, #111110)"),
      paper: resolveCss(root, "var(--ql-surface-1, #faf9f6)"),
      paper2: resolveCss(root, "var(--ql-surface-3, #e5e3dc)"),
      mute: resolveCss(root, "var(--ql-text-3, #6d6b64)"),
    }
    const texCache: Promise<THREE.Texture | null>[] = its.map((it, n) => Promise.resolve(makeArtTexture(it, n, colors, live.current.aspect)))
    const pinGeo = new THREE.CircleGeometry(1, 24)
    const pinMat = new THREE.MeshBasicMaterial({ color: toRgb(L0.pinColor ? resolveCss(root, L0.pinColor) : colors.ink) })
    const tmp = new THREE.Vector3()
    let W = 1, H = 1, Z = 1

    const layout = () => {
      const P = live.current
      const cw = Math.min(W * (W < 700 ? P.narrowWidthShare : P.widthShare), H * P.heightShare * P.aspect), ch = cw / P.aspect
      return { cw, ch, top: H * 0.5 - Math.max(H * 0.1, (H - ch * 1.18) / 2) }
    }
    const makeCloth = (t: THREE.Texture, fromAbove: boolean): Cloth => {
      const P0 = live.current
      const { cw, ch, top } = layout(), dx = cw / (NX - 1), dy = ch / (NY - 1), off = fromAbove ? H * 1.1 : 0
      const P: THREE.Vector3[] = [], O: THREE.Vector3[] = [], pin: boolean[] = [], home: (THREE.Vector3 | null)[] = []
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
        const x = -cw / 2 + i * dx, y = top - j * dy + off
        P.push(new THREE.Vector3(x, y, 0)); O.push(new THREE.Vector3(x, y, 0))
        const pn = j === 0 && (i === 2 || i === NX - 3)
        pin.push(pn)
        home.push(pn ? new THREE.Vector3(x * (1 - P0.pinInset), top, 0) : null)
      }
      const C: [number, number, number, number][] = []
      const add = (a: number, b: number, s = 1) => C.push([a, b, P[a].distanceTo(P[b]), s])
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
        const k = j * NX + i
        if (i < NX - 1) add(k, k + 1)
        if (j < NY - 1) add(k, k + NX)
        if (i < NX - 1 && j < NY - 1) { add(k, k + NX + 1); add(k + 1, k + NX) }
        if (i < NX - 2) add(k, k + 2, P0.stiffness)
        if (j < NY - 2) add(k, k + 2 * NX, P0.stiffness)
      }
      const g = new THREE.PlaneGeometry(cw, ch, NX - 1, NY - 1), uv = g.attributes.uv
      const img = t.image as { width: number; height: number }
      const ar = img.width / img.height
      let su = 1, sv = 1
      if (ar > P0.aspect) su = P0.aspect / ar; else sv = ar / P0.aspect
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) - 0.5) * su + 0.5, (uv.getY(k) - 0.5) * sv + 0.5)
      const normal = WEAVE.clone()
      normal.needsUpdate = true
      normal.repeat.set(cw / Math.max(2, P0.weaveSize), ch / Math.max(2, P0.weaveSize))
      const mat = new THREE.MeshPhysicalMaterial({
        map: t, roughness: P0.roughness, metalness: 0, sheen: P0.sheen, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xffffff),
        normalMap: normal, normalScale: new THREE.Vector2(P0.weave, P0.weave), side: THREE.DoubleSide,
      })
      const mesh = new THREE.Mesh(g, mat)
      mesh.frustumCulled = false
      scene.add(mesh)
      const pins = pin.map((p, k) => (p ? k : -1)).filter((k) => k >= 0).map((k) => { const s = new THREE.Mesh(pinGeo, pinMat); s.visible = P0.showPins; scene.add(s); return { s, k } })
      if (!fromAbove) for (const { k } of pins) { P[k].copy(home[k]!); O[k].copy(home[k]!) }
      return { P, O, pin, home, C, g, mesh, mat, normal, pins, t0: performance.now(), off, falling: false, pinScale: 1, tex: t }
    }
    const dispose = (c: Cloth) => { scene.remove(c.mesh); c.g.dispose(); c.normal.dispose(); c.mat.dispose(); for (const { s } of c.pins) scene.remove(s) }

    let cloths: Cloth[] = [], cur: Cloth | null = null, idx = first, t = 0, gust = 0, activeUntil = performance.now() + 1500
    let grab = -1, gz = 0, down: { x: number; y: number; t: number } | null = null, px = 0, py = 0, lx = 0, ly = 0
    const proj = (p: THREE.Vector3): [number, number] => { const f = Z / (Z - p.z); return [W / 2 + p.x * f, H / 2 - p.y * f] }
    const unproj = (sx: number, sy: number, z: number) => { const f = (Z - z) / Z; return new THREE.Vector3((sx - W / 2) * f, (H / 2 - sy) * f, z) }
    const nearest = (sx: number, sy: number) => {
      if (!cur || cur.falling) return -1
      let best = -1, bd = 1e9
      for (let k = 0; k < cur.P.length; k++) { const [x, y] = proj(cur.P[k]); const d = (x - sx) ** 2 + (y - sy) ** 2; if (d < bd) { bd = d; best = k } }
      const r = live.current.grabRadius
      return bd < r * r ? best : -1
    }

    const step = (c: Cloth, now: number) => {
      const P = live.current
      const drop = c.off > 0 ? easeOut(Math.min(1, (now - c.t0) / Math.max(100, P.dropDuration))) : 1
      const windA = still ? 0 : P.wind, gustA = still ? 0 : P.gusts, g = -P.gravity
      for (let k = 0; k < c.P.length; k++) {
        if (c.pin[k]) { const h = c.home[k]!; c.P[k].set(h.x, h.y + c.off * (1 - drop), h.z); c.O[k].copy(c.P[k]); continue }
        if (c === cur && k === grab) { c.P[k].lerp(unproj(px, py, gz), 0.6); c.O[k].copy(c.P[k]); continue }
        const p = c.P[k], o = c.O[k], j = Math.floor(k / NX), i = k % NX
        const amb = windA === 0 && gustA === 0 ? 0 : (Math.sin(t * 1.5 + i * 0.31 + j * 0.17) * 0.5 + 0.55) * (windA + gust * gustA) * (0.25 + j / NY) + Math.sin(t * 2.7 + i * 0.5) * windA * 0.32
        const wx = windA === 0 ? 0 : Math.sin(t * 0.8 + j * 0.15) * windA * 0.37 * (j / NY)
        tmp.copy(p).sub(o).multiplyScalar(c.falling ? 0.995 : 0.985)
        o.copy(p)
        p.x += tmp.x + wx * DT * DT; p.y += tmp.y + g * DT * DT; p.z += tmp.z + (c.falling ? 0 : amb) * DT * DT
      }
      for (let it = 0; it < 16; it++) for (const [a, b, r, s] of c.C) {
        const pa = c.P[a], pb = c.P[b]
        tmp.copy(pb).sub(pa)
        const d = tmp.length()
        if (!d) continue
        tmp.multiplyScalar(((d - r) / d) * 0.5 * s)
        const la = c.pin[a] || (c === cur && a === grab), lb = c.pin[b] || (c === cur && b === grab)
        if (la && lb) continue
        if (la) pb.sub(tmp.multiplyScalar(2)); else if (lb) pa.add(tmp.multiplyScalar(2)); else { pa.add(tmp); pb.sub(tmp) }
      }
    }
    const draw = (c: Cloth) => {
      const P = live.current
      const pos = c.g.attributes.position
      for (let k = 0; k < c.P.length; k++) pos.setXYZ(k, c.P[k].x, c.P[k].y, c.P[k].z)
      pos.needsUpdate = true
      c.g.computeVertexNormals()
      c.mat.normalScale.set(P.weave, P.weave); c.mat.sheen = P.sheen; c.mat.roughness = P.roughness
      if (c.falling) c.pinScale = Math.max(0, c.pinScale - 0.12)
      for (const { s, k } of c.pins) {
        const q = c.falling ? c.home[k]! : c.P[k]
        s.position.set(q.x, q.y + 2, q.z + 2)
        s.scale.setScalar(Math.max(0.001, c.pinScale * P.pinSize))
        s.visible = P.showPins
      }
    }

    const next = async () => {
      if (!cur || cur.falling || cloths.length > 1) return
      const old = cur
      live.current.onTap?.(idx)
      old.falling = true
      for (let k = 0; k < old.pin.length; k++) old.pin[k] = false
      for (let k = 0; k < old.P.length; k++) { const j = Math.floor(k / NX); old.O[k].y -= 2; old.O[k].z -= (j / NY) * 6 }
      idx = (idx + 1) % N
      const tx = await texCache[idx]
      if (!tx || dead) return
      setTimeout(() => { if (dead) return; cur = makeCloth(tx, true); cloths.push(cur); live.current.onChange?.(idx) }, 300)
    }

    let sim = !!L0.simulate && !still, simT: any = 0
    const stopSim = () => { sim = false; clearTimeout(simT) }
    const local = (e: PointerEvent) => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
    const onDown = (e: PointerEvent) => {
      stopSim()
      activeUntil = performance.now() + 4000
      ;[px, py] = local(e)
      down = { x: px, y: py, t: performance.now() }
      const k = nearest(px, py)
      if (k >= 0 && cur) { grab = k; gz = cur.P[k].z; root.style.cursor = "grabbing"; try { root.setPointerCapture(e.pointerId) } catch {} ; live.current.onGrab?.() }
    }
    const onMove = (e: PointerEvent) => {
      lx = px; ly = py
      activeUntil = performance.now() + 2500
      ;[px, py] = local(e)
      const P = live.current
      if (grab >= 0 || !cur || cur.falling || !P.mouseWind) return
      const vx = px - lx, vy = py - ly, sp = Math.min(60, Math.hypot(vx, vy))
      if (sp <= 0.5) return
      for (let k = 0; k < cur.P.length; k++) {
        if (cur.pin[k]) continue
        const [x, y] = proj(cur.P[k]), d2 = (x - px) ** 2 + (y - py) ** 2
        if (d2 < 140 * 140) { const f = (1 - Math.sqrt(d2) / 140) * P.mouseWind; const p = cur.P[k]; p.z -= sp * 0.55 * f; p.x += vx * 0.18 * f; p.y -= vy * 0.12 * f }
      }
    }
    const onUp = () => {
      if (!down) return
      const moved = Math.hypot(px - down.x, py - down.y), quick = performance.now() - down.t < 320, was = grab >= 0
      grab = -1
      root.style.cursor = "grab"
      if (was) live.current.onRelease?.()
      if (moved < 6 && quick && was) next()
      down = null
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === "ArrowRight" || e.key === " " || e.key === "Enter") { e.preventDefault(); stopSim(); activeUntil = performance.now() + 4000; next() } }
    root.addEventListener("pointerdown", onDown)
    root.addEventListener("pointermove", onMove)
    root.addEventListener("pointerup", onUp)
    root.addEventListener("pointercancel", onUp)
    root.addEventListener("keydown", onKey)
    root.addEventListener("wheel", stopSim, { passive: true })

    const size = () => {
      W = root.clientWidth; H = root.clientHeight
      if (!W || !H) return
      R.setSize(W, H, false)
      cam.aspect = W / H
      Z = H / 2 / Math.tan((15 * Math.PI) / 180)
      cam.position.set(0, 0, Z); cam.lookAt(0, 0, 0); cam.far = Z * 4
      cam.updateProjectionMatrix()
    }
    let rt: any = 0
    const ro = new ResizeObserver(() => {
      const w = W, h = H
      size()
      if (cur && (Math.abs(w - W) > 2 || Math.abs(h - H) > 2)) {
        clearTimeout(rt)
        rt = setTimeout(() => {
          if (dead || !cur || !W || !H) return
          const tx = cur.tex
          cloths.forEach(dispose)
          cur = makeCloth(tx, false); cloths = [cur]; grab = -1
          for (let n = 0; n < (still ? 900 : 120); n++) { t += DT; step(cur, performance.now()) }
        }, 90)
      }
    })
    ro.observe(root)
    size()

    let raf = 0
    const loop = () => {
      const now = performance.now()
      if (still && now > activeUntil && grab < 0 && cloths.length < 2) { raf = requestAnimationFrame(loop); return }
      t += DT
      gust += ((Math.sin(t * 0.37) > 0.6 ? 1 : 0) - gust) * 0.02
      for (const c of cloths) step(c, now)
      cloths = cloths.filter((c) => { if (c.falling && c.P.every((p) => p.y < -H * 0.75)) { dispose(c); return false } return true })
      for (const c of cloths) draw(c)
      R.render(scene, cam)
      raf = requestAnimationFrame(loop)
    }
    texCache[first].then((tx) => {
      if (dead || !tx) return
      cur = makeCloth(tx, false); cloths = [cur]
      for (let n = 0; n < (still ? 900 : 240); n++) { t += DT; step(cur, performance.now()) }
      live.current.onChange?.(first)
      raf = requestAnimationFrame(loop)
      if (sim && N > 1) {
        const tick = () => { if (!sim || dead) return; next(); simT = setTimeout(tick, Math.max(1500, live.current.simulateInterval)) }
        simT = setTimeout(tick, Math.max(1500, live.current.simulateInterval))
      }
    })

    return () => {
      dead = true
      clearTimeout(simT); clearTimeout(rt)
      cancelAnimationFrame(raf)
      ro.disconnect()
      root.removeEventListener("pointerdown", onDown)
      root.removeEventListener("pointermove", onMove)
      root.removeEventListener("pointerup", onUp)
      root.removeEventListener("pointercancel", onUp)
      root.removeEventListener("keydown", onKey)
      root.removeEventListener("wheel", stopSim)
      cloths.forEach(dispose)
      texCache.forEach((p) => p.then((t) => t && t.dispose()))
      WEAVE.dispose(); pinGeo.dispose(); pinMat.dispose()
      R.dispose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, first])

  const h = typeof height === "number" ? `${height}px` : height
  return (
    <div
      ref={rootRef}
      className={`cloth-card-root${className ? " " + className : ""}`}
      tabIndex={0}
      role="button"
      aria-label={`${list[first]?.alt || "Print"} on a hanging cloth. Drag it; tap or press Enter for the next piece.`}
      style={{ height: h, background: backdrop ? "var(--ql-bg, #f3f2ee)" : "transparent", ...style }}
    >
      <style>{CSS}</style>
      <canvas ref={canvasRef} className="cloth-card-canvas" />
      {hint ? <div className="cloth-card-hint">{hint}</div> : null}
    </div>
  )
}

const CSS = `
.cloth-card-root { position: relative; width: 100%; overflow: hidden; touch-action: none; cursor: grab; outline: none; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); color: var(--ql-text, #111110); }
.cloth-card-root:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: -4px; border-radius: var(--ql-r-3, 16px); }
.cloth-card-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.cloth-card-hint { position: absolute; left: 50%; bottom: 28px; transform: translateX(-50%); font-weight: 500; font-size: var(--ql-t-13, .8125rem); line-height: 18px; color: var(--ql-text-3, #6d6b64); letter-spacing: -0.005em; pointer-events: none; white-space: nowrap; }
@media (prefers-reduced-motion: reduce) { .cloth-card-root { scroll-behavior: auto; } }
`

export function Demo() {
  return <ClothCard height={800} backdrop />
}
