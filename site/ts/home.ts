/**
 * home.ts — the landing page as one story.
 * Mounts the hero mark (untouched) and the hero that follows its footage (ts/hero-words.ts), the reveals, the
 * two-number impact card (shared: ts/impact-stats.ts), How it works (the Lab film, then three steps on one line,
 * the last of them the résumé pile), the Where it's going map that plays by itself with its support ask
 * (ts/home-going.ts), the supporter tiers' picker (ts/tier-picker.ts), and the effects (the rail, tilt).
 */
import { mountFx } from "./fx";
import { storiesByDate, fmtDate } from "./stories";
import { mountHired } from "./hired";
import { mountSequencer } from "./sequence";
import { mountTour } from "./tour";
import { mountLoops, mountFilmButtons } from "./film-loop";
import { mountHeroWords } from "./hero-words";
import { mountGoing } from "./home-going";
import { mountImpactStats } from "./impact-stats";
import { mountShareAll } from "./share-all";
import { mountTierPickers } from "./tier-picker";
import { mountTierTurns } from "./tier-turn";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

function initHeroMark(): void {
  const hero3d = document.getElementById("hero-3d");
  if (hero3d) import("./hero-mark").then((m) => m.initHeroMark(hero3d));
}

/** Reveals: html.js-rv gates the hidden state so no-JS (and crawlers) see everything. */
function initReveal(): void {
  const els = document.querySelectorAll<HTMLElement>(".rv, .rv-group");
  if (!els.length) return;
  if (!("IntersectionObserver" in window) || REDUCED) { els.forEach((el) => el.classList.add("in")); return; }
  document.documentElement.classList.add("js-rv");
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
  els.forEach((el) => io.observe(el));
}

/** Count-up for the impact numbers. The page carries the real figures (no-JS, crawlers and reduced motion
 *  read them as they are); with motion they start from zero and count up as they come into view.
 *  data-count="38" on "+38%" keeps the text around the number; data-count-range="5,10" counts both ends. */
function initCounters(): void {
  const els = Array.from(document.querySelectorAll<HTMLElement>("[data-count], [data-count-range]"));
  if (!els.length || REDUCED || !("IntersectionObserver" in window)) return;
  type Run = (k: number) => string;
  const runs = new Map<HTMLElement, Run>();
  els.forEach((el) => {
    const text = el.textContent || "";
    if (el.dataset.countRange) {
      const [a, b] = el.dataset.countRange.split(",").map(Number);
      const dash = text.match(/[^\d]+/)?.[0] ?? "\u2013";
      runs.set(el, (k) => `${Math.round(a * k)}${dash}${Math.round(b * k)}`);
    } else {
      const target = parseFloat(el.dataset.count || "0");
      const m = text.match(/^([^\d]*)(\d[\d,.]*)(.*)$/); const pre = m ? m[1] : "", suf = m ? m[3] : "";
      runs.set(el, (k) => pre + Math.round(target * k).toLocaleString() + suf);
    }
    el.textContent = runs.get(el)!(0);
  });
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target as HTMLElement; io.unobserve(el);
      const run = runs.get(el)!; const t0 = performance.now(), dur = 1300;
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / dur), k = 1 - Math.pow(1 - p, 3);
        el.textContent = run(k);
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }, { threshold: 0.6 });
  els.forEach((el) => io.observe(el));
}

/** How it works: one line runs through the three numbered steps and draws itself as the steps scroll into
 *  view; each step's node lights when the line reaches it, and its picture comes up (the chapter's site types
 *  its address and the poster's code is scanned once its step is lit: .in, mocks.css). Across on wide screens,
 *  down the left on phones. Reduced motion: drawn and lit from the start. */
function initSteps(): void {
  const root = document.querySelector<HTMLElement>("[data-hw-steps]");
  if (!root) return;
  const steps = Array.from(root.querySelectorAll<HTMLElement>(".hw-step"));
  const nodes = steps.map((s) => s.querySelector<HTMLElement>(".hw-step__node"));
  if (steps.length < 2 || nodes.some((n) => !n)) return;
  let vertical = false, len = 1, y0 = 0, stops: number[] = [];
  const layout = () => {
    const r = root.getBoundingClientRect();
    const c = nodes.map((n) => { const b = n!.getBoundingClientRect(); return { x: b.left + b.width / 2 - r.left, y: b.top + b.height / 2 - r.top }; });
    vertical = Math.abs(c[1].x - c[0].x) < 4;
    root.classList.toggle("is-v", vertical);
    const last = c[c.length - 1];
    len = Math.max(1, vertical ? last.y - c[0].y : last.x - c[0].x);
    y0 = c[0].y;
    root.style.setProperty("--x0", `${c[0].x.toFixed(1)}px`);
    root.style.setProperty("--y0", `${c[0].y.toFixed(1)}px`);
    root.style.setProperty("--len", `${len.toFixed(1)}px`);
    stops = c.map((q) => (vertical ? q.y - c[0].y : q.x - c[0].x) / len);
  };
  const progress = () => {
    if (REDUCED) return 1;
    const r = root.getBoundingClientRect(), vh = innerHeight;
    // across: drawn while the row rises from near the bottom of the screen to a third of the way down;
    // down: the line keeps pace with the reader, filled to 60% of the screen's height
    return vertical ? Math.max(0, Math.min(1, (vh * 0.6 - (r.top + y0)) / len)) : Math.max(0, Math.min(1, (vh * 0.9 - r.top) / (vh * 0.52)));
  };
  const paint = () => {
    const p = progress();
    root.style.setProperty("--p", p.toFixed(4));
    steps.forEach((s, i) => {
      const on = p > 0.001 && p >= stops[i] - 0.002;
      s.classList.toggle("is-on", on);
      if (on) s.querySelector(".hw-vis")?.classList.add("in");
    });
  };
  layout(); paint();
  root.classList.add("is-ready");
  let raf = 0;
  const frame = () => { raf = 0; paint(); };
  window.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(frame); }, { passive: true });
  if (typeof ResizeObserver === "function") new ResizeObserver(() => { layout(); paint(); }).observe(root);
  else window.addEventListener("resize", () => { layout(); paint(); });
}

/* ── Companies hire them: the students page's résumé pile (aud-students.ts initPile), ported and made quieter.
      A ream of look-alike résumés on a canvas, seen from a little above, with a new one landing now and then.
      A moment after the card is seen, one slides out, turns to face you and lights in this step's pink, with
      YOU across its top and a project where the lines were, and floats there while the pile keeps growing
      slowly behind it (the view rises with the pile, so it can grow for as long as the card is open). The
      clock only runs while the card is on screen. Reduced motion: the still with yours already out and lit. ── */
type Aff = { a: number; b: number; c: number; d: number; e: number; f: number };
type Pt = [number, number];
type RGB = [number, number, number];

function initHirePile(): void {
  const card = document.querySelector<HTMLElement>("[data-hw-pile]");
  const cv = card?.querySelector<HTMLCanvasElement>("canvas") ?? null;
  const ctx = cv?.getContext("2d") ?? null;
  if (!card || !cv || !ctx) return;

  const BW = 520, BH = 430;                        // the design box; it is scaled to fit the card
  const SW = 150, SH = 194, TH = 1.04;             // a sheet (8.5 × 11) and its thickness in the pile
  const BX = 196, BY = 322;                        // the pile's centre on the table
  const TOP_Y = 196;                               // the highest the pile's top climbs before the view rises
  const INIT = 64;                                 // sheets already in the pile
  const MS_PER = 620;                              // a new sheet lands about this often (the students page rains far faster)
  const START = 300, FALL = 620;
  const ME = INIT + 3;                             // which sheet is yours
  const T_SLIDE = 2400, SLIDE = 780, T_TURN = T_SLIDE + SLIDE * 0.8, TURN = 1000, T_IDLE = T_TURN + TURN;
  const turnA = (-30 * Math.PI) / 180, SY = 0.52;  // sheets turned 30°, seen from about 31° up
  const ISO = { a: Math.cos(turnA), b: SY * Math.sin(turnA), c: -Math.sin(turnA), d: SY * Math.cos(turnA) };
  const ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
  const mix = (p: RGB, q: RGB, t: number): RGB => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const rgba = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

  // every sheet sits a little askew, the same way on every visit (a hash of its number, so the pile can grow forever)
  const hash = (i: number, s: number) => { let t = Math.imul(i + 1, 374761393) ^ Math.imul(s + 7, 668265263); t = Math.imul(t ^ (t >>> 13), 1274126177); t ^= t >>> 16; return (t >>> 0) / 4294967296; };
  type Sheet = { du: number; dv: number; rot: number; tone: number; fu: number; fv: number; fr: number };
  const cache: Sheet[] = [];
  const sheet = (i: number): Sheet => {
    let s = cache[i];
    if (!s) {
      const loose = i % 11 === 4 ? 2.2 : 1;
      s = cache[i] = {
        du: (hash(i, 1) - 0.5) * 6.4 * loose, dv: (hash(i, 2) - 0.5) * 6.4 * loose, rot: (hash(i, 3) - 0.5) * 0.055 * loose, tone: (hash(i, 4) - 0.5) * 18,
        fu: (hash(i, 5) - 0.5) * 90, fv: (hash(i, 6) - 0.5) * 40 - 22, fr: (hash(i, 7) - 0.5) * 0.7,
      };
    }
    return s;
  };
  // when the j-th new sheet lands: steady on average, each one a little early or late
  const landT = (j: number) => START + FALL + j * MS_PER + (hash(j, 9) - 0.5) * MS_PER * 0.8;
  const landedAt = (t: number) => {
    let j = Math.max(0, Math.floor((t - START - FALL) / MS_PER));
    while (j > 0 && landT(j - 1) > t) j--;
    while (landT(j) <= t) j++;
    return j;
  };

  // grey paper for the pile; yours lights in the step's pink
  const PAPER: RGB = [222, 222, 227], LIT_PAPER: RGB = [255, 240, 248];
  const INK: RGB = [152, 152, 163], LIT_INK: RGB = [157, 23, 77];
  const FRONT: RGB = [150, 150, 158], LEFT: RGB = [104, 104, 113];
  const ME_FRONT: RGB = [236, 96, 168], ME_LEFT: RGB = [168, 44, 112];
  const GLOW = "236,72,153";

  let W = 0, H = 0, dpr = 1, k = 1, ox = 0, oy = 0, cam = 0;
  const size = () => {
    const r = card.getBoundingClientRect();
    W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    k = Math.min(W / BW, H / BH);
    ox = (W - BW * k) / 2; oy = (H - BH * k) / 2;
  };
  const view = () => ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy);
  const onSheet = (m: Aff) => ctx.setTransform(dpr * k * m.a, dpr * k * m.b, dpr * k * m.c, dpr * k * m.d, dpr * (ox + k * m.e), dpr * (oy + k * m.f));
  const at = (m: Aff, u: number, v: number): Pt => [m.a * u + m.c * v + m.e, m.b * u + m.d * v + m.f];
  const turned = (m: { a: number; b: number; c: number; d: number }, r: number, e: number, f: number): Aff => {
    const cs = Math.cos(r), sn = Math.sin(r);
    return { a: m.a * cs + m.c * sn, b: m.b * cs + m.d * sn, c: -m.a * sn + m.c * cs, d: -m.b * sn + m.d * cs, e, f };
  };
  // a sheet lying in the pile: its centre moved (du, dv) across the table and z up from it; the view sits cam above the table
  const lying = (du: number, dv: number, z: number, r: number): Aff => turned(ISO, r, BX + ISO.a * du + ISO.c * dv, BY + ISO.b * du + ISO.d * dv - z + cam);

  // the printed side of a sheet: a photo, a name, four sections of lines. Yours, lit, has YOU across the top and a
  // project where the second section's lines were.
  const face = (m: Aff, lit: number, alpha: number, glow = 0, you = false) => {
    onSheet(m);
    ctx.globalAlpha = alpha;
    if (glow > 0) { ctx.shadowColor = `rgba(${GLOW},${(0.85 * glow).toFixed(3)})`; ctx.shadowBlur = 42 * dpr * k * glow; }
    ctx.fillStyle = rgba(mix(PAPER, LIT_PAPER, lit));
    ctx.fillRect(-SW / 2, -SH / 2, SW, SH);
    ctx.shadowBlur = 0; ctx.shadowColor = "transparent";
    const ink = mix(INK, LIT_INK, lit), L = -SW / 2 + 16, T = -SH / 2 + 16;
    const y = you ? clamp01((lit - 0.32) / 0.5) : 0;   // how far YOU has replaced the grey name (only once it turns to you)
    // the grey name fades out first, then YOU prints in, so the two never sit on top of each other
    ctx.globalAlpha = alpha * (1 - clamp01(y / 0.45));
    ctx.fillStyle = rgba(ink, 0.55);
    ctx.beginPath(); ctx.arc(L + 11, T + 11, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgba(ink, 0.95); ctx.fillRect(L + 30, T + 4, 62, 8);
    ctx.fillStyle = rgba(ink, 0.6); ctx.fillRect(L + 30, T + 16, 42, 4.5);
    if (y > 0.45) {
      ctx.globalAlpha = alpha * clamp01((y - 0.45) / 0.55);
      ctx.fillStyle = "#0b0b0e";
      ctx.font = '700 31px "Space Grotesk", system-ui, sans-serif';
      ctx.textBaseline = "alphabetic";
      ctx.fillText("YOU", L - 1, T + 23);
    }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = rgba(ink, 0.45); ctx.fillRect(L, T + 32, SW - 32, 1.2);
    for (let s = 0; s < 4; s++) {
      const yy = T + 44 + s * 31;
      ctx.fillStyle = rgba(ink, 0.85); ctx.fillRect(L, yy, 24, 4.5);
      if (s === 1 && lit > 0.01) {
        // the project: a chart where the lines would be
        ctx.fillStyle = rgba(ink, 0.08 + 0.12 * lit); ctx.fillRect(L + 34, yy - 2, 86, 23);
        ctx.strokeStyle = rgba(ink, 0.95 * lit); ctx.lineWidth = 1.6; ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(L + 39, yy + 16); ctx.lineTo(L + 53, yy + 11); ctx.lineTo(L + 64, yy + 13); ctx.lineTo(L + 79, yy + 5); ctx.lineTo(L + 92, yy + 8); ctx.lineTo(L + 113, yy + 1); ctx.stroke();
        ctx.globalAlpha = alpha * (1 - lit);
      }
      ctx.fillStyle = rgba(ink, 0.5);
      ctx.fillRect(L + 34, yy, 84, 3.5); ctx.fillRect(L + 34, yy + 8, 74, 3.5); ctx.fillRect(L + 34, yy + 16, 58, 3.5);
      ctx.globalAlpha = alpha;
    }
    ctx.globalAlpha = 1;
  };

  // one sheet in the pile: its two visible edges, then its top (printed only if it is the top sheet; deep in the
  // pile only the edges show, so the top is skipped there)
  const quad = (p: Pt, q: Pt, h: number) => { ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0], q[1] + h); ctx.lineTo(p[0], p[1] + h); ctx.closePath(); ctx.fill(); };
  const inPile = (i: number, m: Aff, top: boolean, sliver: boolean) => {
    const s = sheet(i), tl = at(m, -SW / 2, -SH / 2), tr = at(m, SW / 2, -SH / 2), br = at(m, SW / 2, SH / 2), bl = at(m, -SW / 2, SH / 2);
    const low = 6 + 10 * hash(i, 11);   // a little shade, sheet by sheet
    const shade = (c: RGB): RGB => [c[0] + s.tone - low, c[1] + s.tone - low, c[2] + s.tone - low];
    view();
    ctx.fillStyle = rgba(i === ME ? ME_LEFT : shade(LEFT));
    quad(tl, bl, TH + 0.2);
    ctx.fillStyle = rgba(i === ME ? ME_FRONT : shade(FRONT));
    quad(bl, br, TH + 0.2);
    if (top) { face(m, 0, 1); view(); }
    else if (sliver) { ctx.fillStyle = rgba(PAPER); ctx.beginPath(); ctx.moveTo(tl[0], tl[1]); ctx.lineTo(tr[0], tr[1]); ctx.lineTo(br[0], br[1]); ctx.lineTo(bl[0], bl[1]); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = "rgba(24,24,30,.3)"; ctx.lineWidth = 0.35;
    ctx.beginPath(); ctx.moveTo(tl[0], tl[1]); ctx.lineTo(bl[0], bl[1]); ctx.lineTo(br[0], br[1]); ctx.stroke();
  };

  // where yours is: lying in the pile, sliding out toward you, then turning up to face you, lit. The turn starts
  // at 80% of the slide: by then the sheet is clear of the pile, so drawing it last never pops.
  const FRONT_ON = { a: 1.12 * Math.cos(0.07), b: 1.12 * Math.sin(0.07), c: -1.12 * Math.sin(0.07), d: 1.12 * Math.cos(0.07) };
  const FX = 368, FY = 200;
  const yours = (t: number): { m: Aff; lit: number; glow: number; out: boolean } => {
    const s = sheet(ME), z = ME * TH;
    const a = ease((t - T_SLIDE) / SLIDE), b = ease((t - T_TURN) / TURN);
    const du = s.du + 30 * a, dv = s.dv + (SH + 26) * a;
    const flat = lying(du, dv, z, s.rot);
    if (b <= 0) return { m: flat, lit: 0.3 * a, glow: 0, out: a > 0 };   // it brightens a little as it comes out
    const bob = t > T_IDLE && !REDUCED ? Math.sin((t - T_IDLE) / 1300) * 3.5 * clamp01((t - T_IDLE) / 900) : 0;
    const sway = t > T_IDLE && !REDUCED ? Math.sin((t - T_IDLE) / 1800) * 0.012 * clamp01((t - T_IDLE) / 900) : 0;
    const up = turned(FRONT_ON, sway, FX, FY + bob);
    const lerp = (p: number, q: number) => p + (q - p) * b;
    return { m: { a: lerp(flat.a, up.a), b: lerp(flat.b, up.b), c: lerp(flat.c, up.c), d: lerp(flat.d, up.d), e: lerp(flat.e, up.e), f: lerp(flat.f, up.f) - Math.sin(b * Math.PI) * 32 }, lit: 0.3 + 0.7 * b, glow: b, out: true };
  };

  const draw = (t: number, still = false) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    const landed = landedAt(t);
    const count = INIT + landed;
    const pull = ease((t - T_TURN) / TURN);   // the sheets above yours settle into its place
    // the view rises with the pile once its top passes TOP_Y (read from a smooth count, so it glides)
    const smooth = INIT + Math.max(0, (t - START - FALL) / MS_PER) - pull;
    cam = Math.max(0, smooth * TH - (BY - TOP_Y));

    // the shadow the pile throws on the table, while the table is still in view
    const tableY = BY + 26 + cam;
    if (tableY < BH + 200) {
      view();
      ctx.save(); ctx.translate(BX, tableY); ctx.scale(1, 0.42);
      const sh = ctx.createRadialGradient(0, 0, 10, 0, 0, 190);
      sh.addColorStop(0, "rgba(0,0,0,.6)"); sh.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(0, 0, 190, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }

    const me = yours(t);
    // sheets below the bottom edge are skipped
    const lowest = Math.max(0, Math.floor((cam + BY - BH - 90) / TH));
    for (let i = lowest; i < count; i++) {
      if (i === ME && me.out) { if (me.glow <= 0) face(me.m, me.lit, 1, 0, true); continue; }
      const s = sheet(i), z = (i > ME && me.out ? i - pull : i) * TH;
      inPile(i, lying(s.du, s.dv, z, s.rot), i === count - 1, i > count - 40);
    }

    // the sheets still falling, highest last (none in the still picture)
    for (let j = landed; !still; j++) {
      const lt = landT(j), p = (t - (lt - FALL)) / FALL;
      if (p <= 0) break;
      const i = INIT + j, s = sheet(i), q = 1 - p, drop = 240;
      const z = (i - (me.out ? pull : 0)) * TH;
      const m = lying(s.du + s.fu * q * q, s.dv + s.fv * q * q, z + drop * q * q, s.rot + s.fr * q * q + Math.sin(p * Math.PI * 2) * 0.05 * q);
      face(m, 0, clamp01(p * 3.5));
    }

    // yours, out of the pile and lit, with its light on the card behind it
    if (me.glow > 0) {
      view();
      const c = at(me.m, 0, 0), g = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], 220);
      g.addColorStop(0, `rgba(${GLOW},${(0.18 * me.glow).toFixed(3)})`); g.addColorStop(1, `rgba(${GLOW},0)`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, BW, BH);
      face(me.m, me.lit, 1, me.glow, true);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    card.classList.toggle("is-lit", me.glow > 0.5);
  };

  size();
  const STILL = T_IDLE + 4000;   // the reduced-motion picture: yours out and lit, the pile grown a little
  if (REDUCED || !("IntersectionObserver" in window)) {
    draw(STILL, true);
    window.addEventListener("resize", () => { size(); draw(STILL, true); }, { passive: true });
    void document.fonts?.ready.then(() => draw(STILL, true));
    return;
  }

  // the clock runs only while the card is on screen, and only once most of it has been seen
  let clock = 0, last = 0, raf = 0, started = false, visible = false;
  const frame = (now: number) => {
    raf = 0;
    if (!visible || !started || document.hidden) { last = 0; draw(clock); return; }
    clock += last ? Math.min(now - last, 100) : 0;
    last = now;
    draw(clock);
    raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf && visible) { last = 0; raf = requestAnimationFrame(frame); } };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); }, { rootMargin: "60px 0px" }).observe(card);
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); started = true; kick(); } }, { threshold: 0.55 }).observe(card);
  document.addEventListener("visibilitychange", kick);
  if (typeof ResizeObserver === "function") new ResizeObserver(() => { size(); if (!raf) draw(clock); }).observe(card);
  else window.addEventListener("resize", () => { size(); if (!raf) draw(clock); }, { passive: true });
  void document.fonts?.ready.then(() => { if (!raf) draw(clock); });
  draw(0);
}

/** A loop that should stop short of its file's end (data-loop-end, in seconds) goes back to its start there,
 *  checked on every frame so no frame past that point shows. Step 2's Lab clip cuts to the judges at 4.4 s;
 *  this keeps it on the students showing their work. */
function initLoopEnds(): void {
  type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number };
  document.querySelectorAll<HTMLVideoElement>("video[data-loop-end]").forEach((v) => {
    const end = Number(v.dataset.loopEnd);
    if (!(end > 0)) return;
    const back = (t: number) => { if (t >= end) v.currentTime = 0; };
    const fv = v as FrameVideo;
    if (fv.requestVideoFrameCallback) {
      const tick = (_: number, meta: { mediaTime: number }) => { back(meta.mediaTime); fv.requestVideoFrameCallback!(tick); };
      fv.requestVideoFrameCallback(tick);
    } else v.addEventListener("timeupdate", () => back(v.currentTime));
  });
}

/** The pipeline: one step open at a time, sequencing until someone clicks. Shared sequencer; the only extra
 *  is that on a phone the detail panel moves to sit under the open card. */
function initPipeline(): void {
  const steps = Array.from(document.querySelectorAll<HTMLButtonElement>(".pipe__step"));
  if (!steps.length) return;
  const panes = Array.from(document.querySelectorAll<HTMLElement>("[data-detail]"));
  const panel = document.getElementById("pipe-detail"); const grid = steps[0].parentElement as HTMLElement | null;
  if (!grid) return;
  const place = (i?: number) => {
    if (!panel) return;
    const k = i ?? Math.max(0, steps.findIndex((s) => s.classList.contains("is-open")));
    if (innerWidth < 760) { if (panel.previousElementSibling !== steps[k]) steps[k].insertAdjacentElement("afterend", panel); }
    else if (panel.previousElementSibling !== grid) grid.insertAdjacentElement("afterend", panel);
  };
  mountSequencer({ root: grid, tabs: steps, panes, interval: 3600, hoverZones: panel ? [panel] : [], viewTargets: panel ? [grid, panel] : [grid], onOpen: place });
  window.addEventListener("resize", () => place(), { passive: true });
}

/** The photo strip under the hero is the stories feed: every tile is a real piece of coverage, and links to it. */
function initStories(): void {
  const track = document.querySelector<HTMLElement>(".photo-ticker__track"); const ticker = track?.parentElement;
  const stories = storiesByDate(); if (!track || !ticker || stories.length < 4) return;
  const tile = (s: typeof stories[number]) => `<a class="photo-ticker__item" href="${s.url}" target="_blank" rel="noopener"><img src="${s.image}" alt="" loading="lazy"${s.pos ? ` style="object-position:${s.pos}"` : ""} /><span class="photo-ticker__cap"><b>${s.outlet} &middot; ${fmtDate(s.date)}${s.kind === "video" ? " &middot; video" : ""}</b><span>${s.title}</span></span></a>`;
  track.innerHTML = stories.map(tile).join("") + stories.map(tile).join("");
  ticker.classList.add("photo-ticker--stories");
}

/** The closer's sheet: grey until you reach it, then it lights up (and so does the headline's neon word);
 *  once lit it floats and twinkles (CSS), paused while off-screen; a click spins it and throws sparks. */
function initSheet(): void {
  const sheet = document.querySelector<HTMLElement>(".close-band__sheet"); if (!sheet) return;
  const band = sheet.closest<HTMLElement>(".close-band");
  const word = band?.querySelector<HTMLElement>(".close-band__neon");
  // The word is neon at rest. It is held in plain ink only after an observer has actually reported it
  // off-screen, and any of three things lets it go: the sheet lighting, the word itself coming into view, or JS never running.
  const unpend = () => band?.classList.remove("is-pending");
  const light = () => { sheet.classList.add("is-lit"); unpend(); };
  if ("IntersectionObserver" in window && !REDUCED) {
    let first = true;
    new IntersectionObserver(([e]) => {
      if (first) { first = false; if (!e.isIntersecting && !sheet.classList.contains("is-lit")) band?.classList.add("is-pending"); }
      if (e.isIntersecting) setTimeout(light, 400);
    }, { threshold: 0.6 }).observe(sheet);
    // failsafe: the word in view with the sheet still dark (landed below it) lights the word on its own
    if (word) new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); setTimeout(unpend, 900); } }, { threshold: 1 }).observe(word);
    // the idle float and twinkle cost nothing while the sheet is scrolled away
    new IntersectionObserver(([e]) => sheet.classList.toggle("is-away", !e.isIntersecting), { rootMargin: "80px 0px" }).observe(sheet);
  } else light();
  const colors = ["#22d3ee", "#ec4899", "#a855f7", "#f4f4f6", "#67e8f9"];
  sheet.addEventListener("click", () => {
    light(); if (REDUCED) return;
    sheet.classList.remove("is-spin"); void sheet.offsetWidth; sheet.classList.add("is-spin");
    for (let i = 0; i < 36; i++) {
      const sp = document.createElement("span"); sp.className = "spark" + (i % 3 === 0 ? " spark--gem" : "");
      const a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 140;
      sp.style.setProperty("--dx", `${(Math.cos(a) * r).toFixed(1)}px`); sp.style.setProperty("--dy", `${(Math.sin(a) * r - 30).toFixed(1)}px`); sp.style.setProperty("--c", colors[i % colors.length]);
      sp.style.animationDuration = `${Math.round(650 + Math.random() * 550)}ms`; sp.style.animationDelay = `${Math.round(Math.random() * 80)}ms`;
      sheet.appendChild(sp); sp.addEventListener("animationend", () => sp.remove());
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initSheet();
  initStories();
  const hired = document.querySelector<HTMLElement>("[data-hired]");
  if (hired) mountHired(hired, REDUCED);
  initHeroMark();
  initReveal();
  initCounters();
  mountImpactStats();
  initSteps();
  initHirePile();
  initLoopEnds();
  mountGoing();
  initPipeline();
  mountTour();
  mountLoops();
  mountHeroWords();
  mountShareAll();
  mountTierPickers();
  mountTierTurns();
  mountFilmButtons();
  mountFx();
});
