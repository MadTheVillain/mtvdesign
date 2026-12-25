"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useEffect, useRef, type CSSProperties } from "react";

/* ============================================================================
   PhantomGallery
   ----------------------------------------------------------------------------
   An infinite, draggable grid of art tiles. A soft veil dims everything except
   the area under the cursor. Click a tile to lift it out of its slot and land
   it in the centre, where its title, year and note are typed out with a blinking
   caret. The cursor tilts the open card in 3D. Click anywhere to send it back.
   Drag with throw and inertia, and press and hold to zoom out, are kept.
   The tiles are art drawn in code from a number, so there are no pictures.
   Keyboard: focus the gallery, arrows pan, Enter opens the middle tile, Escape closes.
   The component fills its parent (give the parent a height).
   ============================================================================ */

export type PhantomGalleryItem = {
  title: string;    // name under the tile and first typed line
  seed: number;     // picks the generated art
  year: number;     // year beside the title
  desc: string;     // description typed out when the card is opened
};
type Item = PhantomGalleryItem;

const ITEMS: Item[] = [
  { title: "Ripple", seed: 1, year: 2024, desc: "A study of stillness: the way an object waits for the light to notice it." },
  { title: "Nimbus", seed: 2, year: 2023, desc: "Ambient forms from an afternoon that refused to hold a shape." },
  { title: "Cadence", seed: 3, year: 2024, desc: "Two rhythms sharing one frame. The quieter one leads." },
  { title: "Lumen", seed: 4, year: 2023, desc: "Soft tone, testing how gently a shade can arrive." },
  { title: "Sketch", seed: 5, year: 2024, desc: "A quick pass, kept because it was honest before it was polished." },
  { title: "Vault", seed: 6, year: 2024, desc: "The room where every idea we ever kept is still breathing." },
  { title: "Grain", seed: 7, year: 2023, desc: "Texture as memory: small plain things, honestly framed." },
  { title: "Pulse", seed: 8, year: 2024, desc: "A frame taken between two heartbeats. Neither is louder." },
  { title: "Lark", seed: 9, year: 2023, desc: "First pass of a sequence, before we edited it." },
  { title: "Node", seed: 10, year: 2024, desc: "Where two systems meet, and briefly agree on a single language." },
  { title: "Kite", seed: 11, year: 2023, desc: "Tethered but not held: how weight and lift argue politely." },
  { title: "Aurora", seed: 12, year: 2024, desc: "First light, the exact minute before the room admits it." },
  { title: "Meridian", seed: 13, year: 2024, desc: "The imaginary line that decides where a day tips into the next." },
  { title: "Solace", seed: 14, year: 2023, desc: "A quiet interior. Nothing happens. This is the point." },
  { title: "Prism", seed: 15, year: 2024, desc: "The same subject, split six different ways." },
  { title: "Halcyon", seed: 16, year: 2023, desc: "A season we made up so we could describe how the light felt." },
  { title: "Vessel", seed: 17, year: 2024, desc: "The container is always more interesting than what it carries." },
  { title: "Ember", seed: 18, year: 2023, desc: "The part of the fire that still has an opinion about the room." },
  { title: "Cascade", seed: 19, year: 2024, desc: "One thing giving way to the next, gracefully and without ceremony." },
];

const CFG = {
  cellSize:              200,
  cellPadding:           10,
  gap:                   12,
  arcAmount:             0.6,
  arcMaxAngleDeg:        28,
  arcAxis:               "horizontal" as "horizontal" | "vertical",
  edgeFade:              0.25,
  parallaxEnabled:       true,
  parallaxStrength:      0.1,
  parallaxEase:          0.12,
  parallaxWhileDragging: false,
  inertiaEnabled:        true,
  throwFriction:         0.92,
  throwVelocityScale:    1,
  throwMinSpeed:         80,
  throwMaxSpeed:         2500,
  zoomValue:             0.7,
  DRAG_THRESHOLD:        4,
  PRESS_ZOOM_DELAY:      120,
  GRID_SIZE:             20,
};

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const ink = (p: number) => `color-mix(in srgb, var(--ql-text, #111110) ${p}%, var(--ql-surface-2, #eeede8))`;

/** generated art for one tile: a gradient and a simple shape, varied by the seed */
function artHtml(seed: number): string {
  const k = seed % 6, a = 15 + seed * 53;
  const bg = `linear-gradient(${a}deg, ${ink(5 + (seed % 3) * 5)}, ${ink(52 + (seed % 5) * 9)})`;
  const l = "var(--ql-surface-1, #faf9f6)", dx = (seed * 7) % 14 - 7, dy = (seed * 5) % 12 - 6;
  const shapes = [
    `<circle cx="${50 + dx}" cy="${46 + dy}" r="26" style="fill:${l};opacity:.92"/><circle cx="${58 + dx}" cy="${54 + dy}" r="11" style="fill:${ink(85)}"/>`,
    `<path d="M-5 ${60 + dy} Q25 25 50 55 T105 45" fill="none" stroke-width="7" style="stroke:${l};opacity:.9"/><path d="M-5 ${78 + dy} Q25 45 50 72 T105 66" fill="none" stroke-width="4" style="stroke:${l};opacity:.6"/>`,
    `<rect x="${24 + dx}" y="22" width="40" height="52" rx="12" transform="rotate(-12 44 48)" style="fill:${l};opacity:.92"/><rect x="${42 + dx}" y="38" width="32" height="40" rx="10" transform="rotate(10 58 58)" style="fill:${ink(82)}"/>`,
    `<path d="M50 14 L86 78 H14Z" style="fill:${l};opacity:.9" stroke-linejoin="round" stroke="${l}" stroke-width="6" transform="translate(${dx} ${dy})"/><circle cx="${50 + dx}" cy="${62 + dy}" r="7" style="fill:${ink(80)}"/>`,
    `<circle cx="${32 + dx}" cy="36" r="16" style="fill:${l};opacity:.9"/><circle cx="66" cy="${62 + dy}" r="22" style="fill:none;stroke-width:6;stroke:${l};opacity:.85"/>`,
    `<rect x="18" y="52" width="14" height="30" rx="5" style="fill:${l};opacity:.9"/><rect x="40" y="34" width="14" height="48" rx="5" style="fill:${l};opacity:.9"/><rect x="62" y="20" width="14" height="62" rx="5" style="fill:${ink(85)}"/>`,
  ];
  return `<div style="width:100%;height:100%;background:${bg}"><svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${shapes[k]}</svg></div>`;
}

function computePinnedOffset(prevSize: number, nextSize: number, pivot: {x:number;y:number}, prevOffset: {x:number;y:number}) {
  const worldX = (pivot.x - prevOffset.x) / prevSize;
  const worldY = (pivot.y - prevOffset.y) / prevSize;
  return { x: pivot.x - worldX * nextSize, y: pivot.y - worldY * nextSize };
}
const toRad = (d: number) => d * Math.PI / 180;

function calcArcTransform(opts: {
  cellCenterX: number; cellCenterY: number;
  viewportW: number; viewportH: number;
  arcAxis: "horizontal" | "vertical"; arcMaxAngleDeg: number; arcAmount: number;
}) {
  const { cellCenterX, cellCenterY, viewportW, viewportH, arcAxis, arcMaxAngleDeg, arcAmount } = opts;
  const maxAngle = toRad(arcMaxAngleDeg) * clamp(arcAmount, 0, 1);
  if (maxAngle === 0) return { z: 0, yawDeg: 0, pitchDeg: 0, edgeFactor: 0 };
  if (arcAxis === "horizontal") {
    const dx = (cellCenterX - viewportW / 2) / (viewportW / 2);
    const angle = dx * maxAngle;
    const radius = viewportW / (2 * Math.sin(Math.max(0.001, maxAngle)));
    const z = -radius * (Math.cos(angle) - 1);
    const yawDeg = -(angle * 180) / Math.PI;
    return { z, yawDeg, pitchDeg: 0, edgeFactor: Math.min(1, Math.abs(dx)) };
  } else {
    const dy = (cellCenterY - viewportH / 2) / (viewportH / 2);
    const angle = dy * maxAngle;
    const radius = viewportH / (2 * Math.sin(Math.max(0.001, maxAngle)));
    const z = -radius * (Math.cos(angle) - 1);
    const pitchDeg = angle * 180 / Math.PI;
    return { z, yawDeg: 0, pitchDeg, edgeFactor: Math.min(1, Math.abs(dy)) };
  }
}

export type PhantomGalleryProps = {
  items?: PhantomGalleryItem[];         // the gallery entries, tiled across the infinite grid
  cellSize?: number;                    // grid cell size in px
  height?: string;                      // box height ("100%": fills the parent)
  onSelect?: (item: PhantomGalleryItem) => void; // called when a card is opened
  className?: string;
  style?: CSSProperties;
};

export default function PhantomGallery({
  items = ITEMS,
  cellSize = CFG.cellSize,
  height = "100%",
  onSelect,
  className,
  style,
}: PhantomGalleryProps = {}) {
  const itemsRef      = useRef(items);
  itemsRef.current    = items;
  const onSelectRef   = useRef(onSelect);
  onSelectRef.current = onSelect;
  const rootRef       = useRef<HTMLDivElement>(null);
  const stageRef      = useRef<HTMLDivElement>(null);
  const gridRef       = useRef<HTMLDivElement>(null);
  const veilRef       = useRef<HTMLDivElement>(null);
  const focusCardRef  = useRef<HTMLDivElement>(null);
  const focusDimRef   = useRef<HTMLDivElement>(null);
  const focusArtRef   = useRef<HTMLDivElement>(null);
  const focusTitleRef = useRef<HTMLSpanElement>(null);
  const focusYearRef  = useRef<HTMLSpanElement>(null);
  const focusDescRef  = useRef<HTMLSpanElement>(null);
  const focusCaretRef = useRef<HTMLSpanElement>(null);
  const liveRef       = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduce = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    /* ------- Motion state ------- */
    let offset          = { x: 0, y: 0 };
    let targetOffset    = { x: 0, y: 0 };
    let inertia         = { x: 0, y: 0 };
    let velocity        = { x: 0, y: 0 };
    let mouseOffset     = { x: 0, y: 0 };
    let targetMouseOff  = { x: 0, y: 0 };
    let currentCellSize = cellSize;
    let targetCellSize  = cellSize;
    const root = rootRef.current!;
    const stage = stageRef.current!;
    const grid  = gridRef.current!;
    let viewport        = { w: root.clientWidth || 1, h: root.clientHeight || 1 };
    let isPressing      = false;
    let isDragging      = false;
    let inertiaActive   = false;
    let pressPos        = { x: 0, y: 0 };
    let startOffset     = { x: 0, y: 0 };
    let lastMove        = { x: 0, y: 0, t: performance.now() };
    let pressTimer: number | null = null;
    let lastTime = performance.now();
    let rafId = 0;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => { timers.push(window.setTimeout(fn, ms)); };

    /* start in the middle so the first view is a full grid */
    offset = { x: viewport.w / 2 - cellSize / 2, y: viewport.h / 2 - cellSize / 2 };
    targetOffset = { ...offset };

    /* ------- Cell cache ------- */
    const cellCache: Record<string, HTMLDivElement> = {};

    function ensureCell(gx: number, gy: number) {
      const key = `${gx}-${gy}`;
      let el = cellCache[key];
      if (!el) {
        el = document.createElement("div");
        el.className = "pg-cell";
        el.setAttribute("aria-hidden", "true");
        const thumb = document.createElement("div"); thumb.className = "pg-thumb";
        const meta  = document.createElement("div"); meta.className  = "pg-meta";
        const title = document.createElement("span"); title.className = "pg-title";
        const year  = document.createElement("span"); year.className  = "pg-year";
        meta.appendChild(title); meta.appendChild(year);
        el.appendChild(thumb); el.appendChild(meta);
        grid.appendChild(el);
        cellCache[key] = el;
      }
      return el;
    }

    function render() {
      const cellWithGap = currentCellSize;
      const startX = Math.floor(-offset.x / cellWithGap) - 5;
      const startY = Math.floor(-offset.y / cellWithGap) - 5;
      const active = new Set<string>();
      const list = itemsRef.current;

      for (let y = startY; y < startY + CFG.GRID_SIZE; y++) {
        for (let x = startX; x < startX + CFG.GRID_SIZE; x++) {
          const idx  = Math.abs((x + y * 3) % list.length);
          const item = list[idx];
          const key  = `${x}-${y}`;
          active.add(key);
          const el = ensureCell(x, y);

          const tileLeft = x * cellWithGap + offset.x + mouseOffset.x + inertia.x;
          const tileTop  = y * cellWithGap + offset.y + mouseOffset.y + inertia.y;
          const cx = tileLeft + currentCellSize / 2;
          const cy = tileTop  + currentCellSize / 2;

          const { z, yawDeg, pitchDeg, edgeFactor } = calcArcTransform({
            cellCenterX: cx, cellCenterY: cy,
            viewportW: viewport.w, viewportH: viewport.h,
            arcAxis: CFG.arcAxis,
            arcMaxAngleDeg: CFG.arcMaxAngleDeg,
            arcAmount: CFG.arcAmount,
          });
          const scale   = 1 - CFG.edgeFade * (edgeFactor * edgeFactor);
          const opacity = 1 - 0.4 * (edgeFactor * CFG.arcAmount);

          el.style.left    = tileLeft + "px";
          el.style.top     = tileTop  + "px";
          el.style.width   = currentCellSize + "px";
          el.style.height  = currentCellSize + "px";
          el.style.padding = CFG.cellPadding + "px";
          el.style.transform =
            `translate3d(0, 0, ${z}px) rotateY(${yawDeg}deg) rotateX(${pitchDeg}deg) scale(${scale})`;
          el.style.opacity = String(opacity);

          if (el.dataset.idx !== String(idx) || el.dataset.n !== String(list.length)) {
            el.dataset.idx = String(idx); el.dataset.n = String(list.length);
            const thumb = el.querySelector<HTMLDivElement>(".pg-thumb")!;
            thumb.innerHTML = artHtml(item.seed);
            thumb.style.marginBottom = CFG.gap + "px";
            const [titleEl, yearEl] = el.querySelectorAll<HTMLSpanElement>(".pg-meta span");
            titleEl.textContent = item.title;
            yearEl.textContent  = String(item.year);
          }
        }
      }
      for (const key in cellCache) {
        if (!active.has(key)) { cellCache[key].remove(); delete cellCache[key]; }
      }
    }

    /* ------- rAF loop: runs only while something moves ------- */
    const busy = () =>
      isPressing || isDragging || inertiaActive ||
      Math.abs(currentCellSize - targetCellSize) > 0.05 ||
      Math.abs(offset.x - targetOffset.x) > 0.1 || Math.abs(offset.y - targetOffset.y) > 0.1 ||
      Math.abs(mouseOffset.x - targetMouseOff.x) > 0.05 || Math.abs(mouseOffset.y - targetMouseOff.y) > 0.05;

    function tick() {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      currentCellSize += (targetCellSize - currentCellSize) * 0.15;
      if (Math.abs(currentCellSize - targetCellSize) < 0.05) currentCellSize = targetCellSize;

      if (!isDragging) {
        offset.x += (targetOffset.x - offset.x) * 0.15;
        offset.y += (targetOffset.y - offset.y) * 0.15;
        if (Math.abs(offset.x - targetOffset.x) < 0.1) offset.x = targetOffset.x;
        if (Math.abs(offset.y - targetOffset.y) < 0.1) offset.y = targetOffset.y;
      }
      if (CFG.inertiaEnabled && inertiaActive) {
        const f = Math.pow(CFG.throwFriction, dt * 60);
        velocity.x *= f; velocity.y *= f;
        inertia.x += velocity.x * dt;
        inertia.y += velocity.y * dt;
        if (Math.hypot(velocity.x, velocity.y) < 1) {
          // settled: fold the throw into the resting position
          offset = { x: offset.x + inertia.x, y: offset.y + inertia.y };
          targetOffset = { x: targetOffset.x + inertia.x, y: targetOffset.y + inertia.y };
          inertia = { x: 0, y: 0 }; velocity = { x: 0, y: 0 }; inertiaActive = false;
        }
      }
      const applyPa = CFG.parallaxEnabled && !reduce && (CFG.parallaxWhileDragging || !isDragging);
      const paTx = applyPa ? targetMouseOff.x : 0;
      const paTy = applyPa ? targetMouseOff.y : 0;
      mouseOffset.x += (paTx - mouseOffset.x) * CFG.parallaxEase;
      mouseOffset.y += (paTy - mouseOffset.y) * CFG.parallaxEase;
      if (Math.abs(mouseOffset.x - paTx) < 0.05) mouseOffset.x = paTx;
      if (Math.abs(mouseOffset.y - paTy) < 0.05) mouseOffset.y = paTy;

      render();
      rafId = busy() ? requestAnimationFrame(tick) : 0;
    }
    const kick = () => { if (!rafId) { lastTime = performance.now(); rafId = requestAnimationFrame(tick); } };
    render(); kick();

    /* ------- Interaction: pointer + veil ------- */
    function commitInertiaToBase() {
      offset = { x: offset.x + inertia.x, y: offset.y + inertia.y };
      targetOffset = { ...offset };
      inertia = { x: 0, y: 0 };
      inertiaActive = false;
    }

    const veilEl = veilRef.current!;
    function updateVeil(x: number, y: number) {
      veilEl.style.setProperty("--mx", x + "px");
      veilEl.style.setProperty("--my", y + "px");
    }
    updateVeil(viewport.w / 2, viewport.h / 2);

    const onPointerDown = (e: PointerEvent) => {
      if (inertiaActive || inertia.x !== 0 || inertia.y !== 0) commitInertiaToBase();
      stage.setPointerCapture(e.pointerId);
      isPressing = true;
      isDragging = false;
      stage.classList.remove("dragging");
      lastMove = { x: e.clientX, y: e.clientY, t: performance.now() };
      velocity = { x: 0, y: 0 };
      pressPos = { x: e.clientX, y: e.clientY };
      startOffset = { ...offset };

      if (pressTimer) clearTimeout(pressTimer);
      pressTimer = window.setTimeout(() => {
        if (!isDragging && isPressing) {
          const pivot = { x: viewport.w / 2, y: viewport.h / 2 };
          const newSize = cellSize * CFG.zoomValue;
          const visibleOff = { x: offset.x + inertia.x, y: offset.y + inertia.y };
          const pinned = computePinnedOffset(currentCellSize, newSize, pivot, visibleOff);
          targetCellSize = newSize;
          targetOffset = pinned;
          kick();
        }
      }, CFG.PRESS_ZOOM_DELAY);
      kick();
    };

    const onPointerMove = (e: PointerEvent) => {
      const rr = root.getBoundingClientRect();
      updateVeil(e.clientX - rr.left, e.clientY - rr.top);
      if (isPressing) {
        const now = performance.now();
        const dt = Math.max(0.001, (now - lastMove.t) / 1000);
        const dx = e.clientX - lastMove.x;
        const dy = e.clientY - lastMove.y;
        const vx = clamp(dx / dt * CFG.throwVelocityScale, -CFG.throwMaxSpeed, CFG.throwMaxSpeed);
        const vy = clamp(dy / dt * CFG.throwVelocityScale, -CFG.throwMaxSpeed, CFG.throwMaxSpeed);
        velocity.x = vx * 0.6 + velocity.x * 0.4;
        velocity.y = vy * 0.6 + velocity.y * 0.4;
        lastMove = { x: e.clientX, y: e.clientY, t: now };
      }
      const suppressPa = isPressing || isDragging;
      if (CFG.parallaxEnabled && !reduce && (CFG.parallaxWhileDragging || !isDragging) && !suppressPa) {
        const mx = e.clientX - rr.left;
        const my = e.clientY - rr.top;
        const cx = rr.width / 2, cy = rr.height / 2;
        targetMouseOff.x = (cx - mx) * CFG.parallaxStrength;
        targetMouseOff.y = (cy - my) * CFG.parallaxStrength;
        kick();
      }
      if (!isPressing) return;
      const dx = e.clientX - pressPos.x;
      const dy = e.clientY - pressPos.y;
      if (!isDragging && Math.hypot(dx, dy) > CFG.DRAG_THRESHOLD) {
        isDragging = true;
        stage.classList.add("dragging");
        startOffset = { ...offset };
      }
      if (isDragging) {
        offset.x = startOffset.x + dx;
        offset.y = startOffset.y + dy;
        targetOffset = { ...offset };
        kick();
      }
    };

    const endPress = (e?: PointerEvent) => {
      const wasDragging = isDragging;
      isPressing = false;
      if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
      const speed = Math.hypot(velocity.x, velocity.y);
      if (CFG.inertiaEnabled && !reduce && wasDragging && speed >= CFG.throwMinSpeed) inertiaActive = true;
      else { inertiaActive = false; inertia = { x: 0, y: 0 }; }
      isDragging = false;
      stage.classList.remove("dragging");

      const pivot = { x: viewport.w / 2, y: viewport.h / 2 };
      const visibleOff = { x: offset.x + inertia.x, y: offset.y + inertia.y };
      const pinnedBack = computePinnedOffset(currentCellSize, cellSize, pivot, visibleOff);
      targetMouseOff = { x: 0, y: 0 };
      targetCellSize = cellSize;
      targetOffset = pinnedBack;
      kick();

      if (!wasDragging && e && e.type === "pointerup") handleClick(e);
    };

    /* ------- Focus mode + typewriter + 3D tilt ------- */
    const focusDim   = focusDimRef.current!;
    const focusCard  = focusCardRef.current!;
    const focusArt   = focusArtRef.current!;
    const focusTitle = focusTitleRef.current!;
    const focusYear  = focusYearRef.current!;
    const focusDesc  = focusDescRef.current!;
    const focusCaret = focusCaretRef.current!;
    const live       = liveRef.current!;
    let focusOn = false;
    let focusCell: HTMLDivElement | null = null;
    let openTimer: number | null = null, closeTimer: number | null = null, tiltRaf = 0;

    let typeTimer: number | null = null;
    const stopTypewriter = () => {
      if (typeTimer) { clearTimeout(typeTimer); typeTimer = null; }
      focusCaret.hidden = true;
    };
    const typewriter = (snap: { title: string; year: string; desc: string }) => {
      stopTypewriter();
      if (reduce) {
        focusTitle.textContent = snap.title; focusYear.textContent = snap.year; focusDesc.textContent = snap.desc;
        return;
      }
      focusTitle.textContent = "";
      focusYear.textContent  = "";
      focusDesc.textContent  = "";
      focusCaret.hidden = false;
      const parts = [
        { el: focusTitle, text: snap.title, speed: 60 },
        { el: focusYear,  text: snap.year,  speed: 45 },
        { el: focusDesc,  text: snap.desc,  speed: 22 },
      ];
      let pi = 0, ci = 0;
      const step = () => {
        if (pi >= parts.length) {
          typeTimer = window.setTimeout(() => { focusCaret.hidden = true; }, 400);
          return;
        }
        const p = parts[pi];
        if (ci < p.text.length) {
          p.el.textContent += p.text[ci++];
          typeTimer = window.setTimeout(step, p.speed + Math.random() * 20);
        } else {
          pi++; ci = 0;
          typeTimer = window.setTimeout(step, 180);
        }
      };
      step();
    };

    function computeFinalSize() {
      const w = Math.min(currentCellSize * 1.5, viewport.w * 0.45, (viewport.h * 0.9) / 1.3);
      return { w, h: w * 1.3 };
    }

    function openFocus(cell: HTMLDivElement) {
      if (focusOn) return;
      const rr = root.getBoundingClientRect();
      const rect = cell.getBoundingClientRect();
      const cx = rect.left - rr.left + rect.width  / 2;
      const cy = rect.top  - rr.top  + rect.height / 2;
      const { w: finalW, h: finalH } = computeFinalSize();
      const initScale = rect.width / finalW;
      const picked = itemsRef.current[Number(cell.dataset.idx)];
      if (!picked) return;
      const snap = { title: picked.title, year: String(picked.year), desc: picked.desc };
      focusArt.innerHTML = artHtml(picked.seed);
      focusTitle.textContent = "";
      focusYear.textContent  = "";
      focusDesc.textContent  = "";

      focusCard.style.width  = finalW + "px";
      focusCard.style.height = finalH + "px";
      focusCard.style.transition = "none";
      focusCard.style.left = cx + "px";
      focusCard.style.top  = cy + "px";
      focusCard.style.transform = `translate(-50%, -50%) scale(${initScale})`;
      focusCard.style.opacity = "0";
      void focusCard.offsetHeight;   /* force reflow */
      focusCard.style.transition = reduce
        ? "opacity 0.01ms"
        : "left 0.55s cubic-bezier(0.22, 1, 0.36, 1), top 0.55s cubic-bezier(0.22, 1, 0.36, 1), transform 0.6s cubic-bezier(0.34, 1.25, 0.64, 1), opacity 0.3s ease";
      focusCard.style.opacity = "1";
      focusCard.style.left = (viewport.w / 2) + "px";
      focusCard.style.top  = (viewport.h / 2) + "px";
      focusCard.style.transform = "translate(-50%, -50%) scale(1)";

      if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
      focusDim.classList.add("on");
      focusCard.classList.add("on");
      root.classList.add("pg-focused");
      focusOn = true;
      focusCell = cell;
      onSelectRef.current?.(picked);
      live.textContent = `${picked.title}, ${picked.year}. ${picked.desc}`;

      openTimer = window.setTimeout(() => { if (focusOn) typewriter(snap); }, reduce ? 0 : 550);
      if (!reduce) { tiltRX = tiltRY = tiltTX = tiltTY = 0; tiltRaf = requestAnimationFrame(tiltTick); }
    }
    function closeFocus() {
      if (!focusOn) return;
      stopTypewriter();
      if (openTimer) { clearTimeout(openTimer); openTimer = null; }
      cancelAnimationFrame(tiltRaf);
      const rr = root.getBoundingClientRect();
      const finalW = parseFloat(focusCard.style.width);
      let toLeft: number, toTop: number, toScale: number;
      if (focusCell && root.contains(focusCell)) {
        const rect = focusCell.getBoundingClientRect();
        toLeft  = rect.left - rr.left + rect.width  / 2;
        toTop   = rect.top  - rr.top  + rect.height / 2;
        toScale = rect.width / finalW;
      } else {
        toLeft  = viewport.w / 2;
        toTop   = viewport.h / 2;
        toScale = 0.3;
      }
      focusCard.style.left = toLeft + "px";
      focusCard.style.top  = toTop  + "px";
      focusCard.style.transform = `translate(-50%, -50%) scale(${toScale})`;
      focusCard.style.opacity = "0";
      focusDim.classList.remove("on");
      root.classList.remove("pg-focused");
      closeTimer = window.setTimeout(() => focusCard.classList.remove("on"), 450);
      focusOn = false;
      focusCell = null;
      live.textContent = "";
    }
    function handleClick(e: PointerEvent) {
      if (focusOn) { closeFocus(); return; }
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const cell = hit && (hit as HTMLElement).closest && (hit as HTMLElement).closest(".pg-cell");
      if (cell) openFocus(cell as HTMLDivElement);
    }

    /* 3D tilt on focus card */
    let tiltRX = 0, tiltRY = 0, tiltTX = 0, tiltTY = 0;
    function tiltTick() {
      if (!focusOn) return;
      tiltRX += (tiltTX - tiltRX) * 0.14;
      tiltRY += (tiltTY - tiltRY) * 0.14;
      focusCard.style.transform =
        `translate(-50%, -50%) rotateX(${tiltRX}deg) rotateY(${tiltRY}deg) scale(1)`;
      tiltRaf = requestAnimationFrame(tiltTick);
    }
    const onTiltMove = (e: PointerEvent) => {
      if (!focusOn || reduce) return;
      const rect = focusCard.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top  + rect.height / 2;
      const dx = (e.clientX - cx) / (rect.width  / 2);
      const dy = (e.clientY - cy) / (rect.height / 2);
      const cl = (v: number) => Math.max(-1.4, Math.min(1.4, v));
      tiltTY =  cl(dx) * 10;
      tiltTX = -cl(dy) * 10;
    };
    root.addEventListener("pointermove", onTiltMove);

    /* keyboard: arrows pan, Enter opens the middle tile, Escape closes */
    const onKey = (e: KeyboardEvent) => {
      const step = cellSize * 0.6;
      if (e.key === "Escape") { closeFocus(); return; }
      if (focusOn) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); closeFocus(); } return; }
      const mv: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
      if (mv[e.key]) {
        e.preventDefault();
        targetOffset = { x: targetOffset.x + mv[e.key][0], y: targetOffset.y + mv[e.key][1] };
        kick();
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        let best: HTMLDivElement | null = null, bd = Infinity;
        const rr = root.getBoundingClientRect();
        grid.querySelectorAll<HTMLDivElement>(".pg-cell").forEach((c) => {
          const r = c.getBoundingClientRect();
          const d = Math.hypot(r.left + r.width / 2 - rr.left - viewport.w / 2, r.top + r.height / 2 - rr.top - viewport.h / 2);
          if (d < bd) { bd = d; best = c; }
        });
        if (best) openFocus(best);
      }
    };
    root.addEventListener("keydown", onKey);

    const onLeave = () => { targetMouseOff = { x: 0, y: 0 }; kick(); };
    stage.addEventListener("pointerdown",   onPointerDown);
    stage.addEventListener("pointermove",   onPointerMove);
    stage.addEventListener("pointerup",     endPress);
    stage.addEventListener("pointercancel", endPress);
    stage.addEventListener("pointerleave",  onLeave);
    focusCard.addEventListener("click", closeFocus);
    focusDim.addEventListener("click",  closeFocus);

    const ro = new ResizeObserver(() => { viewport = { w: root.clientWidth || 1, h: root.clientHeight || 1 }; render(); kick(); });
    ro.observe(root);

    return () => {
      cancelAnimationFrame(rafId); cancelAnimationFrame(tiltRaf);
      stopTypewriter();
      if (pressTimer) clearTimeout(pressTimer);
      if (openTimer) clearTimeout(openTimer);
      if (closeTimer) clearTimeout(closeTimer);
      timers.forEach(clearTimeout);
      ro.disconnect();
      stage.removeEventListener("pointerdown",   onPointerDown);
      stage.removeEventListener("pointermove",   onPointerMove);
      stage.removeEventListener("pointerup",     endPress);
      stage.removeEventListener("pointercancel", endPress);
      stage.removeEventListener("pointerleave",  onLeave);
      focusCard.removeEventListener("click", closeFocus);
      focusDim.removeEventListener("click",  closeFocus);
      root.removeEventListener("pointermove", onTiltMove);
      root.removeEventListener("keydown", onKey);
      for (const key in cellCache) cellCache[key].remove();
    };
  }, [cellSize]);

  return (
    <div ref={rootRef} className={"pg" + (className ? " " + className : "")} style={{ height, ...style }}
      tabIndex={0} role="application" aria-label="Gallery. Arrow keys move, Enter opens the middle tile, Escape closes.">
      <style>{CSS}</style>
      <div className="pg-stage" ref={stageRef}>
        <div className="phg-grid" ref={gridRef}></div>
      </div>
      <div className="pg-veil" ref={veilRef}></div>
      <div className="pg-vignette"></div>

      <div className="pg-focus-dim" ref={focusDimRef}></div>
      <div className="pg-focus-card" ref={focusCardRef}>
        <div className="pg-focus-art" ref={focusArtRef}></div>
        <div className="pg-cap">
          <div className="pg-cap-head">
            <span ref={focusTitleRef}></span>
            <span ref={focusYearRef}></span>
          </div>
          <div className="pg-cap-desc">
            <span ref={focusDescRef}></span>
            <span ref={focusCaretRef} className="pg-caret" hidden></span>
          </div>
        </div>
      </div>
      <div className="pg-sr" ref={liveRef} aria-live="polite"></div>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ height: "100vh" }}>
      <PhantomGallery />
    </div>
  );
}

const CSS = `
.pg, .pg *, .pg *::before, .pg *::after { box-sizing: border-box; }
.pg { position: relative; width: 100%; overflow: hidden; background: var(--ql-bg, #f3f2ee); color: var(--ql-text, #111110); font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; outline: none; }
.pg:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: -4px; }
.pg-stage { position: absolute; inset: 0; z-index: 1; overflow: hidden; touch-action: none; cursor: grab; user-select: none; -webkit-user-select: none; perspective: 1000px; transform-style: preserve-3d; }
.pg-stage.dragging { cursor: grabbing; }
.phg-grid { position: absolute; width: 100%; height: 100%; transform-style: preserve-3d; }
.pg-cell { position: absolute; background-color: transparent; border-radius: var(--ql-r-3, 16px); cursor: pointer; transition: background-color var(--ql-m-move, 400ms) ease; display: flex; flex-direction: column; transform-style: preserve-3d; will-change: transform, opacity; }
.pg-cell:hover { background-color: var(--ql-surface-3, #e5e3dc); }
.pg-thumb { flex: 1; min-height: 0; border-radius: var(--ql-r-2, 12px); overflow: hidden; box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09), 0 8px 24px -8px rgba(17,17,16,.12)); }
.pg-meta { display: flex; justify-content: space-between; align-items: center; color: var(--ql-text-3, #6d6b64); font-size: var(--ql-t-12, .75rem); font-variant-numeric: tabular-nums; }
.pg-meta span:first-child { font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: var(--ql-text-2, #4a4944); }

/* a soft veil: clear under the cursor, dimmer away from it */
.pg-veil { position: absolute; inset: 0; pointer-events: none; z-index: 9;
  background: radial-gradient(circle 340px at var(--mx, 50%) var(--my, 50%),
    transparent 0%, transparent 25%,
    color-mix(in srgb, var(--ql-bg, #f3f2ee) 22%, transparent) 60%,
    color-mix(in srgb, var(--ql-bg, #f3f2ee) 45%, transparent) 100%);
  transition: opacity var(--ql-m-move, 400ms) ease; }
.pg-vignette { position: absolute; inset: 0; pointer-events: none; z-index: 10;
  background: radial-gradient(ellipse at center, transparent 45%, color-mix(in srgb, var(--ql-bg, #f3f2ee) 40%, transparent) 78%, var(--ql-bg, #f3f2ee) 100%); }
.pg.pg-focused .pg-veil { opacity: 0; }

.pg-focus-dim { position: absolute; inset: 0; pointer-events: none; z-index: 11; background: color-mix(in srgb, var(--ql-bg, #f3f2ee) 82%, transparent); opacity: 0; transition: opacity calc(var(--ql-m-move, 400ms) * 1.1) cubic-bezier(0.22, 1, 0.36, 1); }
.pg-focus-dim.on { opacity: 1; pointer-events: auto; cursor: pointer; }

.pg-focus-card { position: absolute; z-index: 12; display: flex; flex-direction: column; border-radius: var(--ql-r-3, 16px); overflow: hidden; background: var(--ql-surface-1, #faf9f6); opacity: 0; pointer-events: none; box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); transform-style: preserve-3d; }
.pg-focus-card.on { pointer-events: auto; cursor: pointer; }
.pg-focus-art { flex: 1; min-height: 0; transform: translateZ(0); }
.pg-cap { padding: 14px 18px 18px; display: flex; flex-direction: column; gap: 6px; min-height: 96px; font-size: var(--ql-t-12, .75rem); letter-spacing: .01em; color: var(--ql-text, #111110); }
.pg-cap-head { display: flex; justify-content: space-between; align-items: baseline; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
.pg-cap-desc { font-size: var(--ql-t-12, .75rem); line-height: 1.55; color: var(--ql-text-2, #4a4944); }
.pg-caret { display: inline-block; width: 6px; height: 12px; background: var(--ql-text, #111110); vertical-align: middle; margin-left: 2px; animation: pg-caret-blink calc(var(--ql-m-move, 400ms) * 2) steps(1) infinite; }
@keyframes pg-caret-blink { 50% { opacity: 0; } }
.pg-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

@media (prefers-reduced-motion: reduce) {
  .pg-cell, .pg-veil, .pg-focus-dim { transition: none !important; }
  .pg-caret { animation: none; }
}
`;
