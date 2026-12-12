/**
 * aud-students.ts: the student's page (students.html) as one story.
 *   hero     the headline lands word by word over a silent loop; the school box searches the live chapter list
 *   problem  a live count of applications sent on LinkedIn since the page opened (LinkedIn's own rate, about
 *            11,000 a minute), beside a pile of look-alike résumés that never stops growing; yours, with YOU
 *            across the top, lifts out of it and lights. Then "real experience" and "real connections" each
 *            draw a wire to the film that shows them (the UN talk on Vimeo, the Physical AI Lab film)
 *   join     the line that leaves "lights up" forks into the two ways in, runs down every step of each as you
 *            scroll (each step lights as it passes), and meets again at the profile both paths fill. Each step's
 *            title is its benefit; on the start path the Lab step's run sheet ticks itself off and the $4,000
 *            card lights as the line reaches them (CSS keys both off the lit node)
 *   hired    the hired-at marquee (hired.ts), then the two-number card (impact-stats.ts, shared with the home page)
 * Every effect is off under prefers-reduced-motion: the end state shows.
 */
import { mountFx } from "./fx";
import { mountHired } from "./hired";
import { mountLoops, mountFilmButtons } from "./film-loop";
import { mountImpactStats } from "./impact-stats";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const IO = "IntersectionObserver" in window;
/** LinkedIn's rate: about 11,000 job applications a minute (LinkedIn to The New York Times, June 2025) */
const APPS_PER_SEC = 11000 / 60;

/* ── reveals: html.js-rv gates the hidden state, so no-JS and crawlers see everything ── */
function initReveal(): void {
  const els = document.querySelectorAll<HTMLElement>(".rv, .rv-group");
  if (!els.length) return;
  if (!IO || REDUCED) { els.forEach((el) => el.classList.add("in")); return; }
  document.documentElement.classList.add("js-rv");
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
  els.forEach((el) => io.observe(el));
}

/* ── the hero headline: each word is wrapped and lands in turn (CSS reads --i) ── */
function initWords(): void {
  const h = document.querySelector<HTMLElement>("[data-st-words]");
  if (!h) return;
  let i = 0;
  h.querySelectorAll<HTMLElement>(".st-hero__l1, .st-hero__l2").forEach((line) => {
    // split on ordinary spaces only: a no-break space would keep two words together as one piece
    const words = (line.textContent || "").trim().split(/[ \t\n\r]+/);
    line.textContent = "";
    words.forEach((w, j) => {
      const s = document.createElement("span");
      s.className = "st-w"; s.style.setProperty("--i", String(i++)); s.textContent = w;
      line.appendChild(s);
      if (j < words.length - 1) line.appendChild(document.createTextNode(" "));
    });
  });
  h.setAttribute("aria-label", "Build real AI projects with the people hiring.");
  // The second line is one gradient across its words. Each word moves on its own, so each word paints
  // its own slice of a line-wide gradient: sized to the widest visual line, shifted by the word's left edge.
  const l2 = h.querySelector<HTMLElement>(".st-hero__l2");
  const paint = () => {
    if (!l2) return;
    const words = Array.from(l2.querySelectorAll<HTMLElement>(".st-w"));
    // offsetLeft is layout position, so the words' entrance transforms don't skew it
    const left = Math.min(...words.map((w) => w.offsetLeft));
    const width = Math.max(1, ...words.map((w) => w.offsetLeft + w.offsetWidth - left));
    words.forEach((w) => {
      w.style.backgroundSize = `${width}px 100%`;
      w.style.backgroundPosition = `${-(w.offsetLeft - left)}px 0`;
    });
  };
  paint();
  document.fonts?.ready.then(paint);
  window.addEventListener("resize", paint, { passive: true });
  requestAnimationFrame(() => requestAnimationFrame(() => h.classList.add("is-in")));
}

/* ── the live count: applications sent on LinkedIn since this page opened, at LinkedIn's rate. performance.now()
      is the time since the page was opened. It ticks at uneven moments (every 70-180 ms), so each step is a
      different size, the way a real feed lands, while the total always matches the rate. Reduced motion: once a
      second. Off screen it stops writing, and catches up when it is back. ── */
function initApps(): void {
  const el = document.querySelector<HTMLElement>("[data-st-apps]");
  if (!el) return;
  const fmt = new Intl.NumberFormat("en-US");
  let shown = -1, visible = true;
  const update = () => {
    const v = Math.floor((performance.now() / 1000) * APPS_PER_SEC);
    if (v === shown) return;
    shown = v;
    el.textContent = fmt.format(v);
    el.classList.toggle("is-long", v >= 1e6);
  };
  update();
  if (IO) new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) update(); }).observe(el);
  if (REDUCED) { window.setInterval(() => { if (visible) update(); }, 1000); return; }
  const tick = () => { if (visible && !document.hidden) update(); window.setTimeout(tick, 70 + Math.random() * 110); };
  tick();
}

/* ── the résumé pile. A ream of look-alike résumés on a canvas, seen from a little above. Sheets keep raining onto
      it, one for every 24 applications at LinkedIn's rate (about seven a second), each landing a little early or
      late. Once its top reaches the upper third of the card the view rises with it, so the pile runs off the
      bottom of the card and never stops growing. Yours lands among the first few; a moment later it slides out,
      turns to face you, lights up with YOU across the top, and floats there while the pile keeps growing behind
      it. The clock only runs while the card is on screen. Reduced motion: the picture with yours already out. ── */
type Aff = { a: number; b: number; c: number; d: number; e: number; f: number };
type Pt = [number, number];
type RGB = [number, number, number];

function initPile(): void {
  const card = document.querySelector<HTMLElement>("[data-st-pile]");
  const cv = card?.querySelector<HTMLCanvasElement>("canvas") ?? null;
  const ctx = cv?.getContext("2d") ?? null;
  if (!card || !cv || !ctx) return;

  const BW = 560, BH = 540;                        // the design box; it is scaled to fit the card
  const SW = 150, SH = 194, TH = 1.04;             // a sheet (8.5 × 11) and its thickness in the pile
  const BX = 236, BY = 418;                        // the pile's centre on the table
  const TOP_Y = 232;                               // the highest the pile's top climbs on the card before the view rises
  const INIT = 64;                                 // sheets already in the pile
  const PER_SHEET = 24;                            // applications per sheet
  const MS_PER = (PER_SHEET / APPS_PER_SEC) * 1000;
  const START = 300, FALL = 560;
  const ME = INIT + 4;                             // which sheet is yours
  const T_SLIDE = 2700, SLIDE = 760, T_TURN = T_SLIDE + SLIDE * 0.8, TURN = 980, T_IDLE = T_TURN + TURN;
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

  const PAPER: RGB = [222, 222, 227], LIT_PAPER: RGB = [228, 252, 255];
  const INK: RGB = [152, 152, 163], LIT_INK: RGB = [14, 116, 144];
  const FRONT: RGB = [150, 150, 158], LEFT: RGB = [104, 104, 113];
  const ME_FRONT: RGB = [56, 196, 220], ME_LEFT: RGB = [30, 132, 152];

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
    if (glow > 0) { ctx.shadowColor = `rgba(34,211,238,${(0.9 * glow).toFixed(3)})`; ctx.shadowBlur = 46 * dpr * k * glow; }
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
  const FRONT_ON = { a: 1.16 * Math.cos(0.07), b: 1.16 * Math.sin(0.07), c: -1.16 * Math.sin(0.07), d: 1.16 * Math.cos(0.07) };
  const FX = 420, FY = 300;
  const yours = (t: number): { m: Aff; lit: number; glow: number; out: boolean } => {
    const s = sheet(ME), z = ME * TH;
    const a = ease((t - T_SLIDE) / SLIDE), b = ease((t - T_TURN) / TURN);
    const du = s.du + 30 * a, dv = s.dv + (SH + 26) * a;
    const flat = lying(du, dv, z, s.rot);
    if (b <= 0) return { m: flat, lit: 0.3 * a, glow: 0, out: a > 0 };   // it brightens a little as it comes out
    const bob = t > T_IDLE && !REDUCED ? Math.sin((t - T_IDLE) / 1000) * 5 * clamp01((t - T_IDLE) / 800) : 0;
    const sway = t > T_IDLE && !REDUCED ? Math.sin((t - T_IDLE) / 1400) * 0.018 * clamp01((t - T_IDLE) / 800) : 0;
    const up = turned(FRONT_ON, sway, FX, FY + bob);
    const lerp = (p: number, q: number) => p + (q - p) * b;
    return { m: { a: lerp(flat.a, up.a), b: lerp(flat.b, up.b), c: lerp(flat.c, up.c), d: lerp(flat.d, up.d), e: lerp(flat.e, up.e), f: lerp(flat.f, up.f) - Math.sin(b * Math.PI) * 36 }, lit: 0.3 + 0.7 * b, glow: b, out: true };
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
      const i = INIT + j, s = sheet(i), q = 1 - p, drop = 260;
      const z = (i - (me.out ? pull : 0)) * TH;
      const m = lying(s.du + s.fu * q * q, s.dv + s.fv * q * q, z + drop * q * q, s.rot + s.fr * q * q + Math.sin(p * Math.PI * 2) * 0.05 * q);
      face(m, 0, clamp01(p * 3.5));
    }

    // yours, out of the pile and lit, with its light on the card behind it
    if (me.glow > 0) {
      view();
      const c = at(me.m, 0, 0), g = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], 240);
      g.addColorStop(0, `rgba(34,211,238,${(0.2 * me.glow).toFixed(3)})`); g.addColorStop(1, "rgba(34,211,238,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, BW, BH);
      face(me.m, me.lit, 1, me.glow, true);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    card.classList.toggle("is-lit", me.glow > 0.5);
  };

  size();
  const STILL = T_IDLE + 6000;   // the reduced-motion picture: yours out and lit, the pile grown a while
  if (REDUCED || !IO) { draw(STILL, true); window.addEventListener("resize", () => { size(); draw(STILL, true); }, { passive: true }); document.fonts?.ready.then(() => draw(STILL, true)); return; }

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
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); started = true; kick(); } }, { threshold: 0.45 }).observe(card);
  document.addEventListener("visibilitychange", kick);
  window.addEventListener("resize", () => { size(); if (!raf) draw(clock); }, { passive: true });
  document.fonts?.ready.then(() => { if (!raf) draw(clock); });
  draw(0);
}

/* ── layout positions inside a positioned ancestor, from the offset chain: entrance transforms (.rv) don't move them ── */
type Box = { x: number; y: number; w: number; h: number; cx: number; cy: number; b: number; r: number };
function boxIn(el: HTMLElement, root: HTMLElement): Box {
  let x = 0, y = 0, e: HTMLElement | null = el;
  while (e && e !== root) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement | null; }
  const w = el.offsetWidth, h = el.offsetHeight;
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2, b: y + h, r: x + w };
}
const SVGNS = "http://www.w3.org/2000/svg";

/* ── what gets you hired: each phrase draws a wire down to its film once the section is reached; hovering a card
      lights its phrase and wire. The whole card opens its film: the UN talk plays from Vimeo in the site's film
      dialog (with a way out to Vimeo itself), the Lab film in the same dialog (film-loop.ts). ── */
function initAnswer(): void {
  const root = document.querySelector<HTMLElement>("[data-st-answer]");
  const svg = root?.querySelector<SVGSVGElement>("[data-st-wires]");
  if (!root || !svg) return;
  const keys = ["x", "c"] as const;
  const colors = { x: ["#22d3ee", "#60a5fa"], c: ["#a855f7", "#ec4899"] };
  const marks = Object.fromEntries(keys.map((k) => [k, root.querySelector<HTMLElement>(`[data-st-mark="${k}"]`)])) as Record<(typeof keys)[number], HTMLElement | null>;
  const cards = Object.fromEntries(keys.map((k) => [k, root.querySelector<HTMLElement>(`[data-st-card="${k}"]`)])) as Record<(typeof keys)[number], HTMLElement | null>;
  let on = REDUCED || !IO;

  const build = () => {
    svg.innerHTML = "";
    const W = root.clientWidth, H = root.clientHeight;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    // one column of cards (narrow screens): the colours on the phrases and card labels tie them; no wires
    const a = cards.x, b = cards.c;
    if (!a || !b || Math.abs(boxIn(a, root).y - boxIn(b, root).y) > 4) return;
    const defs = document.createElementNS(SVGNS, "defs");
    svg.appendChild(defs);
    keys.forEach((k, n) => {
      const m = marks[k], c = cards[k];
      if (!m || !c) return;
      const mb = boxIn(m, root), cb = boxIn(c, root);
      const sx = mb.cx, sy = mb.b + 10, ex = cb.cx, ey = cb.y - 2, my = (sy + ey) / 2;
      const g = document.createElementNS(SVGNS, "linearGradient");
      g.id = `st-wg-${k}`; g.setAttribute("gradientUnits", "userSpaceOnUse");
      g.setAttribute("x1", String(sx)); g.setAttribute("y1", String(sy)); g.setAttribute("x2", String(ex)); g.setAttribute("y2", String(ey));
      g.innerHTML = `<stop offset="0" stop-color="${colors[k][0]}"/><stop offset="1" stop-color="${colors[k][1]}"/>`;
      defs.appendChild(g);
      const p = document.createElementNS(SVGNS, "path");
      p.setAttribute("d", `M${sx},${sy} C${sx},${my} ${ex},${my} ${ex},${ey}`);
      p.setAttribute("class", "st-wire"); p.setAttribute("stroke", `url(#st-wg-${k})`); p.dataset.k = k;
      svg.appendChild(p);
      const len = p.getTotalLength();
      p.style.strokeDasharray = `${len}`;
      p.style.strokeDashoffset = on ? "0" : `${len}`;
      p.style.transition = on ? "none" : `stroke-dashoffset 1.1s cubic-bezier(.45,0,.2,1) ${0.55 + n * 0.25}s, stroke-width .3s ease`;
      const dot = document.createElementNS(SVGNS, "circle");
      dot.setAttribute("cx", String(ex)); dot.setAttribute("cy", String(ey)); dot.setAttribute("r", "4.5");
      dot.setAttribute("fill", colors[k][1]); dot.setAttribute("class", "st-wire-end"); dot.dataset.k = k;
      dot.style.opacity = on ? "1" : "0";
      dot.style.transition = on ? "none" : `opacity .3s ease ${1.55 + n * 0.25}s`;
      svg.appendChild(dot);
    });
  };
  const fire = () => {
    on = true; root.classList.add("is-on");
    svg.querySelectorAll<SVGElement>(".st-wire").forEach((p) => { p.style.strokeDashoffset = "0"; });
    svg.querySelectorAll<SVGElement>(".st-wire-end").forEach((d) => { d.style.opacity = "1"; });
  };
  if (on) root.classList.add("is-on");
  build();
  let rq = 0;
  const rebuild = () => { cancelAnimationFrame(rq); rq = requestAnimationFrame(() => { const was = on; build(); if (was) fire(); }); };
  if ("ResizeObserver" in window) new ResizeObserver(rebuild).observe(root);
  document.fonts?.ready.then(rebuild);
  if (!on) new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); requestAnimationFrame(fire); } }, { threshold: 0.35 }).observe(root);

  keys.forEach((k) => {
    const c = cards[k], m = marks[k];
    if (!c) return;
    const hot = (v: boolean) => {
      c.classList.toggle("is-hot", v); m?.classList.toggle("is-hot", v);
      svg.querySelectorAll<SVGElement>(`[data-k="${k}"]`).forEach((el) => {
        if (el.tagName === "path") el.style.strokeWidth = v ? "3.5" : "";
        else el.setAttribute("r", v ? "6" : "4.5");
      });
    };
    c.addEventListener("pointerenter", () => hot(true));
    c.addEventListener("pointerleave", () => hot(false));
    // the whole card opens its film (the button inside is the keyboard and screen-reader way in)
    c.addEventListener("click", (e) => {
      const btn = c.querySelector<HTMLButtonElement>("button");
      if (btn && !btn.contains(e.target as Node)) btn.click();
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-st-vimeo]").forEach((b) => {
    b.addEventListener("click", () => openVimeo(b.dataset.stVimeo!, b.dataset.title ?? "Video"));
  });
}

let vdlg: HTMLDialogElement | null = null;
/** The talk from Vimeo, in the site's film dialog (styles.css .film-dlg), with a link out to Vimeo itself. */
function openVimeo(id: string, title: string): void {
  const page = `https://vimeo.com/${id}`;
  if (typeof HTMLDialogElement !== "function") { window.open(page, "_blank", "noopener"); return; }
  if (!vdlg) {
    const d = document.createElement("dialog");
    d.className = "film-dlg st-vdlg";
    d.innerHTML = `
      <div class="film-dlg__box">
        <div class="film-dlg__bar"><b class="film-dlg__t st-vdlg__t"></b><a class="st-vdlg__open" target="_blank" rel="noopener">Open on Vimeo &#8599;</a><button type="button" class="film-dlg__x" aria-label="Close the video">&times;</button></div>
        <div class="st-vdlg__slot"></div>
      </div>`;
    document.body.appendChild(d);
    d.querySelector(".film-dlg__x")!.addEventListener("click", () => d.close());
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
    d.addEventListener("close", () => { d.querySelector(".st-vdlg__slot")!.innerHTML = ""; });
    vdlg = d;
  }
  vdlg.querySelector(".st-vdlg__t")!.textContent = title;
  vdlg.querySelector<HTMLAnchorElement>(".st-vdlg__open")!.href = page;
  const f = document.createElement("iframe");
  f.className = "st-vdlg__f";
  f.src = `https://player.vimeo.com/video/${encodeURIComponent(id)}?autoplay=1&dnt=1&title=0&byline=0&portrait=0`;
  f.title = title;
  f.allow = "autoplay; fullscreen; picture-in-picture";
  f.setAttribute("allowfullscreen", "");
  vdlg.querySelector(".st-vdlg__slot")!.replaceChildren(f);
  vdlg.showModal();
}

/* ── how can I join: one line from "lights up" to the question, where it forks; each branch runs down its path
      through every step and, side by side, the two meet again at the profile. On one column (phones) the join
      branch ends at its button and the start path's line runs on into the profile. The line is drawn as you scroll
      (its tip a little under the middle of the screen) and every node it passes lights. Reduced motion: drawn. ── */
type Line = { path: SVGPathElement; tip: SVGGElement | null; len: number; ys: number[]; drawn: number; nodes: { el: HTMLElement; y: number }[] };
function initJoin(): void {
  const sec = document.querySelector<HTMLElement>("[data-st-join]");
  const svg = sec?.querySelector<SVGSVGElement>("[data-st-lines]");
  const bridge = sec?.querySelector<HTMLElement>("[data-st-bridge]");
  const q = sec?.querySelector<HTMLElement>("[data-st-q]");
  const meet = sec?.querySelector<HTMLElement>("[data-st-meet]");
  const join = sec?.querySelector<HTMLElement>('[data-st-path="join"]');
  const start = sec?.querySelector<HTMLElement>('[data-st-path="start"]');
  if (!sec || !svg || !bridge || !q || !meet || !join || !start) return;
  const STEP = 6, R = 22;

  // the bridge's word lights once it is on screen
  if (IO && !REDUCED) new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); setTimeout(() => bridge.classList.add("is-lit"), 250); } }, { threshold: 0.7 }).observe(bridge);
  else bridge.classList.add("is-lit");

  // an orthogonal route with rounded corners
  const route = (pts: Pt[]) => {
    const p = pts.filter((v, i) => i === 0 || Math.hypot(v[0] - pts[i - 1][0], v[1] - pts[i - 1][1]) > 0.5);
    let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
    for (let i = 1; i < p.length - 1; i++) {
      const [x0, y0] = p[i - 1], [x1, y1] = p[i], [x2, y2] = p[i + 1];
      const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1), r = Math.min(R, l1 / 2, l2 / 2);
      const ax = x1 - ((x1 - x0) / l1) * r, ay = y1 - ((y1 - y0) / l1) * r, bx = x1 + ((x2 - x1) / l2) * r, by = y1 + ((y2 - y1) / l2) * r;
      d += ` L${ax.toFixed(1)},${ay.toFixed(1)} Q${x1.toFixed(1)},${y1.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`;
    }
    const e = p[p.length - 1];
    return d + ` L${e[0].toFixed(1)},${e[1].toFixed(1)}`;
  };

  let lines: Line[] = [];
  const meetNode = { el: meet, y: 0 };
  const build = () => {
    const keep = new Map(lines.map((l, i) => [i, l.drawn]));
    svg.innerHTML = "";
    const W = sec.clientWidth, H = sec.clientHeight;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const br = boxIn(bridge, sec), qb = boxIn(q, sec), mt = boxIn(meet, sec);
    meetNode.y = mt.cy;
    const jb = boxIn(join, sec), sb = boxIn(start, sec);
    const side = Math.abs(jb.y - sb.y) < 4;
    const nodesOf = (p: HTMLElement) => Array.from(p.querySelectorAll<HTMLElement>("[data-st-node]")).map((el) => ({ el, b: boxIn(el, sec) }));
    const jn = nodesOf(join), sn = nodesOf(start);
    const forkY = qb.b + (jb.y - qb.b) / 2;
    const mergeY = Math.max(jb.b, sb.b) + (mt.y - Math.max(jb.b, sb.b)) / 2;
    const specs: { pts: Pt[]; color: string; nodes: { el: HTMLElement; y: number }[] }[] = [];
    // the trunk: from under the bridge to the question
    specs.push({ pts: [[br.cx, br.b + 18], [qb.cx, qb.y]], color: "rgba(244,244,246,.55)", nodes: [] });
    const jx = jn[0].b.cx, sx = sn[0].b.cx;
    const toMeet: Pt[] = [[mt.cx, mergeY], [mt.cx, mt.y]];
    if (side) {
      specs.push({ pts: [[qb.cx, qb.b], [qb.cx, forkY], [jx, forkY], [jx, jb.b], [jx, mergeY], ...toMeet], color: "#22d3ee", nodes: jn.map((n) => ({ el: n.el, y: n.b.cy })) });
      specs.push({ pts: [[qb.cx, qb.b], [qb.cx, forkY], [sx, forkY], [sx, sb.b], [sx, mergeY], ...toMeet], color: "#a855f7", nodes: sn.map((n) => ({ el: n.el, y: n.b.cy })) });
    } else {
      const jEnd = jn[jn.length - 1].b;
      specs.push({ pts: [[qb.cx, qb.b], [qb.cx, forkY], [jx, forkY], [jx, jEnd.cy]], color: "#22d3ee", nodes: jn.map((n) => ({ el: n.el, y: n.b.cy })) });
      specs.push({ pts: [[sx, sb.y - 1], [sx, sb.b], [sx, mergeY], ...toMeet], color: "#a855f7", nodes: sn.map((n) => ({ el: n.el, y: n.b.cy })) });
    }
    // a faint copy of the whole route underneath, so the way is there before it is drawn
    specs.forEach((s) => {
      const base = document.createElementNS(SVGNS, "path");
      base.setAttribute("d", route(s.pts)); base.setAttribute("class", "st-line st-line--base");
      svg.appendChild(base);
    });
    lines = specs.map((s, i) => {
      const path = document.createElementNS(SVGNS, "path");
      path.setAttribute("d", route(s.pts)); path.setAttribute("class", "st-line"); path.setAttribute("stroke", s.color);
      svg.appendChild(path);
      const len = path.getTotalLength();
      const ys: number[] = [];
      for (let l = 0; l <= len; l += STEP) ys.push(path.getPointAtLength(l).y);
      ys.push(path.getPointAtLength(len).y);
      path.style.strokeDasharray = `${len} ${len + 10}`;
      let tip: SVGGElement | null = null;
      if (!REDUCED && i > 0) {
        tip = document.createElementNS(SVGNS, "g") as SVGGElement;
        tip.innerHTML = `<circle r="11" fill="${s.color}" opacity=".18"/><circle r="4.5" fill="${s.color}"/>`;
        tip.style.opacity = "0";
        svg.appendChild(tip);
      }
      const drawn = REDUCED ? len : Math.min(len, keep.get(i) ?? 0);
      return { path, tip, len, ys, drawn, nodes: s.nodes };
    });
    paint();
  };
  // the length of line whose y is still above y (the route only ever runs down or across)
  const lengthAt = (l: Line, y: number) => {
    let lo = 0, hi = l.ys.length - 1;
    if (l.ys[0] > y) return 0;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (l.ys[mid] <= y) lo = mid; else hi = mid - 1; }
    return Math.min(l.len, lo * STEP);
  };
  const yAt = (l: Line, len: number) => l.ys[Math.min(l.ys.length - 1, Math.round(len / STEP))];
  const paint = () => {
    let meetOn = false;
    lines.forEach((l) => {
      l.path.style.strokeDashoffset = `${(l.len - l.drawn).toFixed(1)}`;
      const y = yAt(l, l.drawn);
      l.nodes.forEach((n) => n.el.classList.toggle("is-on", l.drawn > 2 && y >= n.y - 6));
      if (l.drawn >= l.len - 2 && l.nodes.length) meetOn = meetOn || Math.abs(yAt(l, l.len) - meetNode.y) < 30;
      if (l.tip) {
        const pt = l.path.getPointAtLength(l.drawn);
        l.tip.setAttribute("transform", `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
        l.tip.style.opacity = l.drawn > 4 && l.drawn < l.len - 4 ? "1" : "0";
      }
    });
    meetNode.el.classList.toggle("is-on", meetOn || REDUCED);
  };

  build();
  let rq = 0;
  const rebuild = () => { cancelAnimationFrame(rq); rq = requestAnimationFrame(build); };
  if ("ResizeObserver" in window) new ResizeObserver(rebuild).observe(sec);
  document.fonts?.ready.then(rebuild);
  if (REDUCED || !IO) return;

  // follow the scroll: the tip sits 62% of the way down the screen; the drawn length eases toward it
  // Off screen (scrolled fast past it, or back above it) the line jumps to where the scroll puts it, unanimated.
  let raf = 0, active = false;
  const frame = () => {
    raf = 0;
    const probe = innerHeight * 0.62 - sec.getBoundingClientRect().top;
    let moving = false;
    lines.forEach((l) => {
      const target = lengthAt(l, probe);
      const next = l.drawn + (target - l.drawn) * 0.16;
      l.drawn = !active || Math.abs(target - next) < 0.6 ? target : next;
      if (l.drawn !== target) moving = true;
    });
    paint();
    if (moving && active) raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  new IntersectionObserver(([e]) => { active = e.isIntersecting; kick(); }, { rootMargin: "120px 0px" }).observe(sec);
  window.addEventListener("scroll", () => { if (active) kick(); }, { passive: true });
  window.addEventListener("resize", kick, { passive: true });
}

/* ── the school boxes (the hero's and the join path's): each narrows the live chapter list as you type (the same
      public feed Find a Chapter reads). A match goes to that chapter's own site; no match goes to Start a Chapter
      with the school typed in. Enter (or the button) follows the first line the list shows. If the feed can't be
      reached the box still sends you to Find a Chapter. Arrow keys move through the list. ── */
type Chapter = { name: string; university: string; city?: string | null; state?: string | null; stateName?: string | null; url?: string | null; members_count: number };
const FEED = "https://dashboard.all-ai-network.org/api/public/network-stats";
const FIND_ALL = "./impact.html#chapters";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
const placeName = (s: string) => (s.length > 2 && s === s.toUpperCase() ? s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : s);
const siteOf = (c: Chapter) => (c.url && /^https?:\/\//i.test(c.url) ? c.url : FIND_ALL);
let chapters: Chapter[] | null = null;
let loading: Promise<void> | null = null;
const loadChapters = () => (loading ??= fetch(FEED, { headers: { Accept: "application/json" } })
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
  .then((d: { chapters?: Chapter[] }) => { chapters = d.chapters ?? []; })
  .catch(() => { chapters = null; }));

function initFind(): void {
  document.querySelectorAll<HTMLFormElement>("[data-st-find]").forEach((form, n) => {
    const input = form.querySelector<HTMLInputElement>("input");
    const out = form.querySelector<HTMLElement>(".st-find__out");
    if (!input || !out) return;
    input.id = `st-q-${n}`;
    out.id = `st-find-out-${n}`;
    form.querySelector("label")?.setAttribute("for", input.id);
    input.setAttribute("aria-controls", out.id);
    const close = () => { out.hidden = true; form.classList.remove("is-open"); input.setAttribute("aria-expanded", "false"); };
    const links = () => Array.from(out.querySelectorAll<HTMLAnchorElement>("a"));
    const render = () => {
      const raw = input.value.trim();
      const words = raw.toLowerCase().split(/\s+/).filter(Boolean);
      if (!words.length || !chapters) { close(); return; }
      const text = (c: Chapter) => [c.name, c.university, c.city, c.state, c.stateName].filter(Boolean).join(" ").toLowerCase();
      const all = chapters.filter((c) => words.every((w) => text(c).includes(w))).sort((a, b) => b.members_count - a.members_count);
      const hits = all.slice(0, 3);
      const go = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`;
      out.innerHTML = hits.length
        ? hits.map((c) => {
            const where = [c.city, c.state ? placeName(c.state) : ""].filter(Boolean).join(", ");
            const live = c.members_count > 0;
            return `<a class="st-find__hit" href="${esc(siteOf(c))}"><span class="st-find__dot${live ? " is-live" : ""}" aria-hidden="true"></span><span class="st-find__name"><b>${esc(c.name)}</b><span>${esc(c.university)}${where ? ` &middot; ${esc(where)}` : ""}</span></span><span class="st-find__tag">${live ? "On ALL" : "Setting up"}</span>${go}</a>`;
          }).join("") + (all.length > hits.length ? `<a class="st-find__more" href="${FIND_ALL}">See all ${all.length} on Find a Chapter</a>` : "")
        : `<a class="st-find__hit st-find__hit--none" href="./start-a-chapter.html?school=${encodeURIComponent(raw)}"><span class="st-find__name"><b>No chapter at &ldquo;${esc(raw)}&rdquo; yet</b><span>Start one in about thirty minutes. It&rsquo;s free.</span></span>${go}</a>`;
      out.hidden = false; form.classList.add("is-open"); input.setAttribute("aria-expanded", "true");
      requestAnimationFrame(reveal);
    };
    // The list can open below the fold and look like one match. Scroll just enough to show all of it, never so
    // far that the box itself leaves the screen.
    const reveal = () => {
      if (out.hidden) return;
      const vh = window.visualViewport?.height ?? innerHeight;
      const over = out.getBoundingClientRect().bottom - (vh - 16);
      const room = form.getBoundingClientRect().top - 76;
      const by = Math.min(over + 8, room);
      if (over > 0 && by > 0) window.scrollBy({ top: by, behavior: REDUCED ? "auto" : "smooth" });
    };
    input.setAttribute("aria-expanded", "false");
    input.addEventListener("focus", () => { void loadChapters(); }, { once: true });
    input.addEventListener("input", () => { void loadChapters().then(render); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { close(); input.blur(); }
      if (e.key === "ArrowDown" && !out.hidden) { const l = links(); if (l.length) { e.preventDefault(); l[0].focus(); } }
    });
    out.addEventListener("keydown", (e) => {
      const l = links(), i = l.indexOf(document.activeElement as HTMLAnchorElement);
      if (i < 0) return;
      if (e.key === "ArrowDown") { e.preventDefault(); l[Math.min(i + 1, l.length - 1)].focus(); }
      if (e.key === "ArrowUp") { e.preventDefault(); if (i === 0) input.focus(); else l[i - 1].focus(); }
      if (e.key === "Escape") { e.preventDefault(); close(); input.focus(); }
    });
    document.addEventListener("pointerdown", (e) => { if (!form.contains(e.target as Node)) close(); });
    form.addEventListener("focusout", (e) => { if (e.relatedTarget && !form.contains(e.relatedTarget as Node)) close(); });
    // Enter and the button follow what the list shows: one match goes to that chapter, none goes to Start a Chapter
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      void loadChapters().then(() => {
        render();
        const first = !out.hidden ? out.querySelector<HTMLAnchorElement>("a") : null;
        location.href = first ? first.href : FIND_ALL;
      });
    });
  });
}

/* ── the $4,000 card: the braided line a cheque prints its amount on, running from the number toward the card's edge.
      Six fine waves of one length, each a sixth of a turn behind the next, plait into the rope. It is drawn in the
      card's own pixels (redrawn when the card changes size), so the braid keeps its size at every width and sits
      on the number's middle. pathLength="1" lets the CSS draw it in (stroke-dashoffset 1 → 0) when the join line
      lights step 04. ── */
function initCash(): void {
  const svg = document.querySelector<SVGSVGElement>("[data-st-cash-lines]");
  const card = svg?.closest<HTMLElement>(".st-cash");
  const num = card?.querySelector<HTMLElement>(".st-cash__n");
  if (!svg || !card || !num) return;
  const N = 6, AMP = 8, WAVE = 30;
  const build = () => {
    const W = card.clientWidth, H = card.clientHeight;
    if (!W || !H) return;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("preserveAspectRatio", "none");
    // from just past the number to the card's inner edge, level with the middle of the figures; where the card
    // leaves too little room beside the number (phones), no braid
    const x0 = num.offsetLeft + num.offsetWidth + 12, x1 = W - 22, cy = num.offsetTop + num.offsetHeight * 0.45;
    if (x1 - x0 < 90) { svg.innerHTML = ""; return; }
    let html = `<defs><linearGradient id="st-cash-g" gradientUnits="userSpaceOnUse" x1="${x0}" y1="0" x2="${x1}" y2="0"><stop offset="0" stop-color="#a855f7" stop-opacity="0"/><stop offset=".2" stop-color="#a855f7" stop-opacity=".6"/><stop offset=".85" stop-color="#ec4899" stop-opacity=".7"/><stop offset="1" stop-color="#ec4899" stop-opacity="0"/></linearGradient></defs>`;
    for (let k = 0; k < N; k++) {
      let d = "";
      for (let x = x0; x <= x1; x += 1.5) d += `${d ? "L" : "M"}${x.toFixed(1)},${(cy + AMP * Math.sin(((x - x0) / WAVE) * 2 * Math.PI + (k * 2 * Math.PI) / N)).toFixed(2)}`;
      html += `<path class="st-cash__line" d="${d}" pathLength="1" stroke="url(#st-cash-g)" style="--i:${k}"/>`;
    }
    svg.innerHTML = html;
  };
  build();
  document.fonts?.ready.then(build);
  if ("ResizeObserver" in window) new ResizeObserver(build).observe(card);
}

/* ── the profile: its feed fills in once the stage is on screen ── */
function initProfile(): void {
  const stage = document.querySelector<HTMLElement>(".st-walk__stage");
  if (!stage) return;
  if (!IO || REDUCED) { stage.classList.add("is-run"); return; }
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); stage.classList.add("is-run"); } }, { threshold: 0.45 }).observe(stage);
}

document.addEventListener("DOMContentLoaded", () => {
  initWords();
  initFind();
  initApps();
  initPile();
  const hired = document.querySelector<HTMLElement>("[data-hired]");
  if (hired) mountHired(hired, REDUCED);
  mountImpactStats();
  initReveal();
  initAnswer();
  initCash();
  initJoin();
  initProfile();
  mountLoops();
  mountFilmButtons();
  mountFx();
});
