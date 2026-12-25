"use client"
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * PortalCard: a card that is a window into a 3D world. Behind the glass sits a dusk landscape (sky, sun, stars,
 * five layers of hills and a tree) at real depth, so when the card turns with the mouse the near hills slide past
 * the far ones. Click the card (or press Enter) and the camera flies through the glass into the world, full
 * screen; move the mouse to look around. Click again (or Esc) to fly back out.
 *
 * Plain three.js, no images: the whole world is drawn in code, in tones taken from the theme tokens (so it
 * follows light and dark). The window is a stencil mask, so the world only shows through the card until the
 * camera passes the glass.
 */
import React, { useEffect, useRef, useState } from "react"
import * as THREE from "three"

type Stop = [number, string]

export type PortalPalette = {
  /** Sky, bottom to top: [height, any CSS color]. Height is in world units (0 = horizon). */
  sky?: Stop[]
  sun?: string
  /** The glow around the sun, from the centre out (CSS colors with alpha). */
  glow?: string[]
  stars?: string
  /** Five hill layers, far to near; each is [height in window halves, color] from bottom to top. */
  hills?: Stop[][]
  tree?: string
}

export type PortalCardProps = {
  /** Big title on the card, bottom left. */
  title?: string
  /** Small label, top right. */
  label?: string
  palette?: PortalPalette
  /** Overrides for the card frame and the title colour (any CSS color). Default: from the theme tokens. */
  frameColor?: string
  textColor?: string
  /** Controlled: true = inside the world. Leave out to let a click toggle it. */
  open?: boolean
  defaultOpen?: boolean
  /** Click the card to fly in and out. */
  clickToEnter?: boolean
  /** How far the card turns with the mouse (radians, left-right / up-down). */
  turnX?: number
  turnY?: number
  /** Fly in / out length (ms). */
  duration?: number
  /** How far you can look around inside (radians, left-right / up-down). */
  lookX?: number
  lookY?: number
  showStars?: boolean
  showTree?: boolean
  /** Demo: the card sways by itself until the pointer moves over it. */
  simulate?: boolean
  /** Height of the section. */
  height?: number | string
  className?: string
  style?: React.CSSProperties
  onEnter?: () => void
  onExit?: () => void
  onToggle?: (open: boolean) => void
}

type RGB = [number, number, number]
let PX: CanvasRenderingContext2D | null = null
/** Any CSS color to [r,g,b,a] (0..1). */
function parse(c: string): [number, number, number, number] {
  if (!PX) { const cv = document.createElement("canvas"); cv.width = cv.height = 1; PX = cv.getContext("2d", { willReadFrequently: true }) }
  if (!PX) return [0, 0, 0, 1]
  PX.clearRect(0, 0, 1, 1); PX.fillStyle = "#000"; PX.fillStyle = c; PX.fillRect(0, 0, 1, 1)
  const d = PX.getImageData(0, 0, 1, 1).data
  return [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255]
}
const mixRGB = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const css = (c: RGB, a = 1) => `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`

const cssColor = (c: string) => { const [r, g, b] = parse(c); return new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace) }

/** The default dusk, built from the theme tokens: dark end and light end swap with the theme. */
function themePalette(el: Element) {
  const cs = getComputedStyle(el)
  const bg = parse(cs.getPropertyValue("--ql-bg").trim() || "#f3f2ee").slice(0, 3) as RGB
  const tok = (n: string, f: string): RGB => { const [r, g, b, a] = parse(cs.getPropertyValue(n).trim() || f); return mixRGB(bg, [r, g, b], a) }
  const light = bg[0] * 0.3 + bg[1] * 0.6 + bg[2] * 0.1 > 0.5
  const text = tok("--ql-text", "#111110")
  const D: RGB = light ? text : bg
  const L: RGB = light ? tok("--ql-surface-1", "#faf9f6") : text
  const m = (k: number) => css(mixRGB(D, L, Math.max(0, Math.min(1, k))))
  const hill = (k: number): Stop[] => [[-1.4, m(k - 0.1)], [-0.5, m(k)], [-0.1, m(k + 0.12)]]
  return {
    sky: [[-4, m(0.9)], [-0.6, m(0.8)], [2.6, m(0.55)], [7, m(0.32)], [12, m(0.14)], [20, m(0.03)]] as Stop[],
    sun: css(L),
    glow: [css(L, 0.8), css(L, 0.55), css(L, 0.25), css(L, 0.07), css(L, 0)],
    stars: css(L),
    hills: [hill(0.84), hill(0.66), hill(0.48), hill(0.28), [[-1.3, m(0.04)], [-0.95, m(0.14)]] as Stop[]],
    tree: m(0.4),
    frame: css(tok("--ql-surface-3", "#e5e3dc")),
    text: css(L),
    font: cs.getPropertyValue("--ql-font-display").trim() || cs.getPropertyValue("--ql-font").trim() || "Inter, sans-serif",
  }
}

const CSS = `
.portalc-root{box-sizing:border-box;position:relative;width:100%;height:var(--portalc-h);min-height:420px;overflow:hidden;line-height:1.2;outline:none;-webkit-tap-highlight-color:transparent;background:var(--ql-bg,#f3f2ee);color:var(--ql-text,#111110);font-family:var(--ql-font,Inter,-apple-system,"Segoe UI",sans-serif)}
.portalc-root:focus-visible{outline:2px solid var(--ql-focus,#2a4bd7);outline-offset:-4px}
.portalc-root canvas{display:block;position:absolute;inset:0;width:100%;height:100%;touch-action:none}
.portalc-root.is-click canvas{cursor:pointer}
.portalc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
`

// fixed seed so the stars sit in the same place on every load
function rnd(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export default function PortalCard({
  title = "Dusk",
  label = "portal",
  palette,
  frameColor,
  textColor,
  open,
  defaultOpen = false,
  clickToEnter = true,
  turnX = 0.42,
  turnY = 0.3,
  duration = 1700,
  lookX = 0.32,
  lookY = 0.18,
  showStars = true,
  showTree = true,
  simulate = true,
  height = "100vh",
  className,
  style,
  onEnter,
  onExit,
  onToggle,
}: PortalCardProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const target = useRef(open ?? defaultOpen ? 1 : 0)
  const live = useRef({ open, clickToEnter, turnX, turnY, duration, lookX, lookY, simulate, onEnter, onExit, onToggle })
  live.current = { open, clickToEnter, turnX, turnY, duration, lookX, lookY, simulate, onEnter, onExit, onToggle }

  // controlled
  useEffect(() => {
    if (open !== undefined) target.current = open ? 1 : 0
  }, [open])

  // the page theme changed: rebuild the world in the new tones
  const [themeKey, setThemeKey] = useState(0)
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const mo = new MutationObserver(() => setThemeKey((k) => k + 1))
    const watch = [document.documentElement, root.closest("[data-theme]")].filter((x, i, a): x is Element => !!x && a.indexOf(x) === i)
    watch.forEach((el) => mo.observe(el, { attributes: true, attributeFilter: ["data-theme", "class"] }))
    return () => mo.disconnect()
  }, [])

  const palKey = JSON.stringify([palette, frameColor, textColor, title, label, showStars, showTree, themeKey])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches
    const TP = themePalette(root)
    const P = {
      sky: palette?.sky ?? TP.sky,
      sun: palette?.sun ?? TP.sun,
      glow: palette?.glow ?? TP.glow,
      stars: palette?.stars ?? TP.stars,
      hills: palette?.hills ?? TP.hills,
      tree: palette?.tree ?? TP.tree,
    }
    const frameCol = frameColor ?? TP.frame, textCol = textColor ?? TP.text, fam = TP.font

    let R: THREE.WebGLRenderer
    try {
      R = new THREE.WebGLRenderer({ antialias: true, stencil: true, alpha: true })
    } catch {
      return
    }
    R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    R.setClearColor(0x000000, 0)
    root.appendChild(R.domElement)

    const scene = new THREE.Scene()
    const cam = new THREE.PerspectiveCamera(32, 1, 0.01, 100)
    cam.position.set(0, 0, 6)
    const disposables: { dispose: () => void }[] = []
    const keep = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x)

    // ---- card ----
    const CW = 1.66, CH = 2.58, CR = 0.15, BW = 0.042
    const rr = (w: number, h: number, r: number) => {
      const s = new THREE.Shape(), x = -w / 2, y = -h / 2
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r)
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r)
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y)
      return s
    }
    const card = new THREE.Group()
    scene.add(card)
    const inner = rr(CW - BW * 2, CH - BW * 2, CR - BW * 0.8)
    const mask = new THREE.Mesh(
      keep(new THREE.ShapeGeometry(inner, 24)),
      keep(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp })),
    )
    mask.renderOrder = -10
    card.add(mask)
    const ring = rr(CW, CH, CR)
    ring.holes.push(inner)
    const frame = new THREE.Mesh(
      keep(new THREE.ExtrudeGeometry(ring, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelSegments: 8, curveSegments: 32 })),
      keep(new THREE.MeshStandardMaterial({ color: cssColor(frameCol), roughness: 0.85, metalness: 0 })),
    )
    frame.position.z = -0.012
    card.add(frame)
    scene.add(new THREE.AmbientLight(0xffffff, 1.6))
    const dl = new THREE.DirectionalLight(0xffffff, 2.2)
    dl.position.set(-2, 3, 5)
    scene.add(dl)

    // ---- the world behind the glass (lives in the card, so it turns with it) ----
    const world = new THREE.Group()
    card.add(world)
    const inMats: THREE.Material[] = []
    const stencil = { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc }
    const reg = <T extends THREE.Material>(m: T) => (inMats.push(m), keep(m))
    const C = (h: string) => cssColor(h)
    const colAt = (stops: Stop[], y: number) => {
      let k = 0
      while (k < stops.length - 2 && y > stops[k + 1][0]) k++
      const [y0, c0] = stops[k], [y1, c1] = stops[Math.min(k + 1, stops.length - 1)]
      const t = y1 === y0 ? 0 : Math.min(1, Math.max(0, (y - y0) / (y1 - y0)))
      return C(c0).lerp(C(c1), t * t * (3 - 2 * t))
    }
    // window half-size; a layer at depth z must be (6-z)/6 times bigger to fill the same part of the window
    const HW = (CW - BW * 2) / 2, HH = (CH - BW * 2) / 2, F = (z: number) => (6 - z) / 6

    // sky
    {
      const g = keep(new THREE.PlaneGeometry(80, 60, 1, 120))
      const p = g.attributes.position, c = new Float32Array(p.count * 3)
      for (let i = 0; i < p.count; i++) { const col = colAt(P.sky, p.getY(i)); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b }
      g.setAttribute("color", new THREE.BufferAttribute(c, 3))
      const sky = new THREE.Mesh(g, reg(new THREE.MeshBasicMaterial({ vertexColors: true, ...stencil })))
      sky.position.set(0, 0, -18)
      world.add(sky)
    }
    // sun + glow
    const SZ = -12, sunY = -0.05 * HH * F(SZ)
    const sun = new THREE.Mesh(keep(new THREE.CircleGeometry(0.36 * F(SZ) * HH * 0.75, 96)), reg(new THREE.MeshBasicMaterial({ color: C(P.sun), ...stencil })))
    sun.position.set(0.12 * HW * F(SZ), sunY, SZ)
    world.add(sun)
    {
      const gc = document.createElement("canvas")
      gc.width = gc.height = 512
      const x = gc.getContext("2d")
      if (x) {
        const g = x.createRadialGradient(256, 256, 0, 256, 256, 256)
        P.glow.forEach((c, i) => g.addColorStop(P.glow.length > 1 ? i / (P.glow.length - 1) : 0, c))
        x.fillStyle = g
        x.fillRect(0, 0, 512, 512)
      }
      const glow = new THREE.Mesh(
        keep(new THREE.PlaneGeometry(10, 10)),
        reg(new THREE.MeshBasicMaterial({ map: keep(new THREE.CanvasTexture(gc)), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...stencil })),
      )
      glow.position.set(sun.position.x, sunY, SZ + 0.05)
      world.add(glow)
    }
    // stars
    if (showStars) {
      const r = rnd(7), n = 420, p = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) { p[i * 3] = (r() - 0.5) * 44; p[i * 3 + 1] = -1 + r() * 26; p[i * 3 + 2] = -17.5 }
      const g = keep(new THREE.BufferGeometry())
      g.setAttribute("position", new THREE.BufferAttribute(p, 3))
      world.add(new THREE.Points(g, reg(new THREE.PointsMaterial({ color: C(P.stars), size: 0.045, transparent: true, opacity: 0.8, depthWrite: false, ...stencil }))))
    }
    // soft hills: gradient body + a feathered top edge (misty, no hard line)
    const RV = "attribute vec4 col;varying vec4 vc;void main(){vc=col;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
    const RF = "varying vec4 vc;void main(){gl_FragColor=vc;}"
    let ro = 0
    const ridge = (z: number, top: (u: number) => number, stops: Stop[], feather: number) => {
      const f = F(z), N = 220, pos: number[] = [], col: number[] = [], idx: number[] = []
      for (let i = 0; i <= N; i++) {
        const u = -3 + (6 * i) / N, x = u * HW * f, ty = top(u) * HH * f, fe = feather * f
        for (const [y, a] of [[-HH * f * 2.2, 1], [ty - fe, 1], [ty + fe * 0.35, 0]]) {
          pos.push(x, y, 0)
          const c = colAt(stops, y / (HH * f))
          col.push(c.r, c.g, c.b, a)
        }
      }
      for (let i = 0; i < N; i++) for (let r = 0; r < 2; r++) { const a = i * 3 + r, b = a + 3; idx.push(a, b, a + 1, a + 1, b, b + 1) }
      const g = keep(new THREE.BufferGeometry())
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute("col", new THREE.Float32BufferAttribute(col, 4))
      g.setIndex(idx)
      const me = new THREE.Mesh(g, reg(new THREE.ShaderMaterial({ vertexShader: RV, fragmentShader: RF, transparent: true, depthWrite: false, ...stencil })))
      me.position.z = z
      me.renderOrder = ++ro
      world.add(me)
    }
    const bump = (u: number, c: number, h: number, w: number) => h * Math.exp(-(((u - c) / w) ** 2))
    const H = P.hills
    // far: cream peaks around the sun
    if (H[0]) ridge(-10, (u) => -0.4 + bump(u, -0.55, 0.4, 0.3) + bump(u, -0.15, 0.14, 0.2) + bump(u, 0.42, 0.26, 0.24) + bump(u, 1.0, 0.2, 0.35) + bump(u, -1.3, 0.25, 0.4), H[0], 0.035)
    // salmon ridge
    if (H[1]) ridge(-7.5, (u) => -0.5 + bump(u, 0.1, 0.08, 0.5) + bump(u, 0.95, 0.12, 0.35) + bump(u, -1.1, 0.1, 0.4) + Math.sin(u * 3.1) * 0.015, H[1], 0.045)
    // pink hill with the tree
    if (H[2]) ridge(-5.2, (u) => -0.6 + bump(u, -0.25, 0.13, 0.55) + bump(u, 1.1, 0.08, 0.4), H[2], 0.045)
    // big near peaks left and right
    if (H[3]) ridge(-2.6, (u) => -1.05 + bump(u, -0.55, 0.66, 0.46) + bump(u, 0.68, 0.6, 0.42) + bump(u, -1.6, 0.4, 0.4) + bump(u, 1.7, 0.45, 0.4), H[3], 0.03)
    // nearest dark band
    if (H[4]) ridge(-1.0, (u) => -1.02 + bump(u, 0.05, 0.06, 0.6), H[4], 0.06)
    // tree on the pink hill
    if (showTree) {
      const t = new THREE.Group()
      const tm = reg(new THREE.MeshBasicMaterial({ color: C(P.tree), transparent: true, opacity: 0.9, depthWrite: false, ...stencil }))
      const trunk = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.06, 0.5)), tm)
      trunk.position.y = 0.25
      t.add(trunk)
      for (const [x, y, r] of [[0, 0.66, 0.27], [-0.22, 0.56, 0.2], [0.24, 0.58, 0.21], [-0.06, 0.84, 0.2], [0.15, 0.8, 0.19]]) {
        const c = new THREE.Mesh(keep(new THREE.CircleGeometry(r, 32)), tm)
        c.position.set(x, y, 0.001)
        t.add(c)
      }
      const f = F(-5.25)
      t.scale.setScalar(0.42 * f * 0.6)
      t.position.set(-0.28 * HW * f, -0.47 * HH * f, -5.25)
      t.renderOrder = ++ro
      t.children.forEach((c) => (c.renderOrder = ro))
      world.add(t)
    }
    // labels on the glass
    const lc = document.createElement("canvas")
    lc.width = 712
    lc.height = 1140
    const lt = keep(new THREE.CanvasTexture(lc))
    lt.colorSpace = THREE.SRGBColorSpace
    const lab = new THREE.Mesh(keep(new THREE.PlaneGeometry(CW - BW * 2, CH - BW * 2)), keep(new THREE.MeshBasicMaterial({ map: lt, transparent: true, depthWrite: false, ...stencil })))
    lab.position.z = 0.002
    lab.renderOrder = 5
    card.add(lab)
    const draw = () => {
      const x = lc.getContext("2d")
      if (!x) return
      x.clearRect(0, 0, 712, 1140)
      x.fillStyle = textCol
      x.textAlign = "left"
      x.font = `700 120px ${fam}`
      x.fillText(title, 46, 1068, 620)
      x.font = `500 34px ${fam}`
      x.textAlign = "right"
      x.fillText(label, 660, 70)
      lt.needsUpdate = true
    }
    draw()
    if (document.fonts?.ready) document.fonts.ready.then(draw).catch(() => {})

    // ---- size: keep the card inside narrow screens ----
    const size = () => {
      const w = root.clientWidth || 1, h = root.clientHeight || 1, a = w / h
      R.setSize(w, h, false)
      cam.aspect = a
      const t = Math.max(Math.tan((16 * Math.PI) / 180), CW / 0.8 / (12 * a))
      cam.fov = (Math.atan(t) * 360) / Math.PI
      cam.updateProjectionMatrix()
    }
    size()
    const ro2 = new ResizeObserver(size)
    ro2.observe(root)

    // ---- interaction ----
    let gx = 0, gy = 0, touched = false, t0 = 0, inside = target.current, wasIn = inside > 0.5
    const onMove = (e: PointerEvent) => {
      const r = root.getBoundingClientRect()
      gx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2))
      gy = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2))
      touched = true
    }
    const set = (v: boolean) => {
      const L = live.current
      L.onToggle?.(v)
      if (L.open === undefined) target.current = v ? 1 : 0
    }
    const onClick = () => {
      touched = true
      if (!live.current.clickToEnter) return
      set(target.current < 0.5)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && target.current > 0.5) set(false)
      if ((e.key === "Enter" || e.key === " ") && document.activeElement === root) {
        e.preventDefault()
        onClick()
      }
    }
    window.addEventListener("pointermove", onMove)
    R.domElement.addEventListener("click", onClick)
    window.addEventListener("keydown", onKey)

    const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
    let tx = 0, ty = 0, last = performance.now(), through = false, raf = 0
    const setThrough = (v: boolean) => {
      if (v === through) return
      through = v
      inMats.forEach((m) => {
        m.stencilFunc = v ? THREE.AlwaysStencilFunc : THREE.EqualStencilFunc
      })
      frame.visible = lab.visible = mask.visible = !v
    }
    const loop = (now: number) => {
      const L = live.current
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      t0 += dt
      let ax = gx, ay = gy
      if (!touched && L.simulate && !reduce) { ax = Math.sin(t0 * 0.8) * 0.85; ay = Math.sin(t0 * 0.55) * 0.45 }
      else if (!touched) { ax = 0; ay = 0 }
      const k = 1 - Math.pow(0.02, dt)
      tx += (ax - tx) * k
      ty += (ay - ty) * k
      const sp = reduce ? 1 : dt / Math.max(0.05, L.duration / 1000)
      const tg = target.current
      inside = tg > inside ? Math.min(tg, inside + sp) : Math.max(tg, inside - sp)
      const isIn = inside > 0.999, isOut = inside < 0.001
      if (isIn && !wasIn) { wasIn = true; L.onEnter?.() }
      if (isOut && wasIn) { wasIn = false; L.onExit?.() }
      const e = ease(inside)
      // outside the card turns; going in it squares up and the camera flies through the glass
      const turn = 1 - Math.min(1, e * 2.2)
      card.rotation.y = tx * L.turnX * turn
      card.rotation.x = ty * L.turnY * turn
      cam.position.z = 6 + (-0.55 - 6) * e
      setThrough(cam.position.z < 0.02)
      // inside: look around with the mouse
      const look = Math.max(0, (e - 0.7) / 0.3)
      cam.rotation.y = -tx * L.lookX * look
      cam.rotation.x = -ty * L.lookY * look
      R.render(scene, cam)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      ro2.disconnect()
      window.removeEventListener("pointermove", onMove)
      R.domElement.removeEventListener("click", onClick)
      window.removeEventListener("keydown", onKey)
      disposables.forEach((d) => d.dispose())
      R.dispose()
      R.domElement.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [palKey])

  const vars = { "--portalc-h": typeof height === "number" ? `${height}px` : height } as React.CSSProperties

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      role="button"
      aria-label={`${title}: ${clickToEnter ? "click to enter" : "preview"}`}
      className={`portalc-root${clickToEnter ? " is-click" : ""}${className ? " " + className : ""}`}
      style={{ ...vars, ...style }}
    >
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <span className="portalc-sr">{title}</span>
    </div>
  )
}

export function Demo() {
  return <PortalCard height="100vh" />
}
