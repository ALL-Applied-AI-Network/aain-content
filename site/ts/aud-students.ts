/**
 * aud-students.ts: the student's page (students.html) as one story.
 *   hero     the headline lands word by word over a silent loop; Join a Chapter scrolls to Find your chapter
 *   problem  a live count of resumes sent on LinkedIn since the page opened (LinkedIn's own rate, about
 *            11,000 a minute), beside a pile of look-alike résumés that never stops growing; yours, with YOU
 *            across the top, lifts out of it and lights. Then "real experience" and "real connections" each
 *            draw a wire to the film that shows them (the UN talk on Vimeo, the Physical AI Lab film)
 *   join     the two films' lines braid together into "combines" in the heading, which takes both colours; one
 *            line runs on from under it, forks into the two ways in, runs down every step of each as you scroll
 *            (each step lights as it passes), and meets again at the profile both paths fill. Each step's title
 *            is its benefit; on the start path the Lab step's run sheet ticks itself off and the $2,000 card
 *            lights as the line reaches them (CSS keys both off the lit node)
 *   hired    lines from the profile card to the logos sliding by in the hired-at marquee (hired.ts), then the
 *            two-number card (impact-stats.ts, shared with the home page)
 *   find     every chapter on ALL (live from the dashboard) on a turning dotted globe beside a list to search,
 *            each with a way to join; Start a Chapter and the free account close it
 * Every effect is off under prefers-reduced-motion: the end state shows.
 */
import { mountFx } from "./fx";
import { mountHired } from "./hired";
import { mountLoops, mountFilmButtons } from "./film-loop";
import { mountImpactStats } from "./impact-stats";
import { START_A_CHAPTER } from "./start-chapter";
import { brandStyle, dropLogo, markHtml } from "./chapter-brand";
import type { GeoPermissibleObjects } from "d3";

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

/* ── the live count: resumes sent on LinkedIn since this page opened, at LinkedIn's rate. performance.now()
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

/* ── how can I join: two lines leave the bottoms of the two films above, "real experience" in its blues and "real
      connections" in its violet and pink. They swing in toward "combines" in the heading and braid together on the
      way down (they cross four times, over and under in turn), meeting at a point just over the word. When both
      arrive the word fills with both colours from its middle out, and the line under it lights. From under the
      heading one line runs to the question, where it forks; each branch runs down its path through every step and,
      side by side, the two meet again at the profile. On one column (phones) the two lines leave the bottom of the
      lower film, the join branch ends at its button and the start path's line runs on into the profile. Every line
      is drawn as you scroll (its tip a little under the middle of the screen) and every node it passes lights.
      Reduced motion: all drawn, the heading lit. ── */
type Line = {
  path: SVGPathElement; tip: SVGGElement | null; len: number; ys: number[]; drawn: number; nodes: { el: HTMLElement; y: number }[];
  /** the braid: short copies of the strand where it passes over the other, each over a gap cut in the one under */
  over: { halo: SVGPathElement; path: SVGPathElement; l0: number; len: number }[]; start: SVGCircleElement | null; strand: boolean;
};
/** a document-relative box (from the offset chain, so entrance transforms don't move it) */
function docBox(el: HTMLElement): Box {
  let x = 0, y = 0, e: HTMLElement | null = el;
  while (e) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement | null; }
  const w = el.offsetWidth, h = el.offsetHeight;
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2, b: y + h, r: x + w };
}
function initJoin(): void {
  const sec = document.querySelector<HTMLElement>("[data-st-join]");
  const svg = sec?.querySelector<SVGSVGElement>("[data-st-lines]");
  const bridge = sec?.querySelector<HTMLElement>("[data-st-bridge]");
  const mix = sec?.querySelector<HTMLElement>("[data-st-mix]");
  const q = sec?.querySelector<HTMLElement>("[data-st-q]");
  const meet = sec?.querySelector<HTMLElement>("[data-st-meet]");
  const join = sec?.querySelector<HTMLElement>('[data-st-path="join"]');
  const start = sec?.querySelector<HTMLElement>('[data-st-path="start"]');
  const films = Array.from(document.querySelectorAll<HTMLElement>("[data-st-card]"));
  if (!sec || !svg || !bridge || !mix || !q || !meet || !join || !start) return;
  const STEP = 6, R = 22;
  const BG = "#111113";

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
  const poly = (pts: Pt[]) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");

  /** The two strands, as point lists in the section's own coordinates: a short drop from the film, a swing in toward
   *  the word, then the braid: each strand waves about the word's centre line, half a turn out of step with the
   *  other, the wave narrowing to nothing at the meeting point. Every point is lower than the one before, which the
   *  scroll drawing relies on. Also returns, for each crossing, which strand is on top and the stretch around it. */
  const braid = (s0: Pt, s1: Pt, T: Pt) => {
    const top = Math.max(s0[1], s1[1]) + 10;
    const room = T[1] - top;
    const BL = Math.max(90, Math.min(170, room * 0.46)), A = Math.min(18, BL * 0.11), n = BL > 130 ? 4 : 3;
    const yb = T[1] - BL;
    const strand = (s: Pt, side: number): { pts: Pt[]; at: number[] } => {
      const pts: Pt[] = [s, [s[0], top]];
      const q: Pt = [T[0] + side * A, yb], h = (yb - top) / 2;
      for (let i = 1; i <= 36; i++) {
        const t = i / 36, u = 1 - t;
        // a cubic from straight down to straight down: (s.x, top) → (q.x, yb)
        const x = u * u * u * s[0] + 3 * u * u * t * s[0] + 3 * u * t * t * q[0] + t * t * t * q[0];
        const y = u * u * u * top + 3 * u * u * t * (top + h) + 3 * u * t * t * (yb - h) + t * t * t * yb;
        pts.push([x, y]);
      }
      const at: number[] = [];   // the index where the braid begins, for the crossings below
      at.push(pts.length - 1);
      const K = Math.ceil(BL / 3);
      for (let k = 1; k <= K; k++) {
        const v = k / K;
        pts.push([T[0] + side * A * Math.cos(Math.PI * n * v) * (1 - v * v), yb + v * BL]);
      }
      return { pts, at };
    };
    const L = strand(s0, -1), Rr = strand(s1, 1);
    const cross: { over: 0 | 1; from: number; to: number }[] = [];
    for (let k = 0; k < n; k++) {
      const v = (k + 0.5) / n, w = 0.3 / n;
      cross.push({ over: (k % 2) as 0 | 1, from: yb + (v - w) * BL, to: yb + (v + w) * BL });
    }
    return { L: L.pts, R: Rr.pts, cross };
  };

  let lines: Line[] = [];
  let merge: SVGGElement | null = null;
  let lit = false;
  const meetNode = { el: meet, y: 0 };
  const build = () => {
    const keep = new Map(lines.map((l, i) => [i, l.drawn]));
    svg.innerHTML = "";
    const W = sec.clientWidth, H = sec.clientHeight;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const br = boxIn(bridge, sec), qb = boxIn(q, sec), mt = boxIn(meet, sec), mx = boxIn(mix, sec);
    meetNode.y = mt.cy;
    const jb = boxIn(join, sec), sb = boxIn(start, sec);
    const side = Math.abs(jb.y - sb.y) < 4;
    const nodesOf = (p: HTMLElement) => Array.from(p.querySelectorAll<HTMLElement>("[data-st-node]")).map((el) => ({ el, b: boxIn(el, sec) }));
    const jn = nodesOf(join), sn = nodesOf(start);
    const forkY = qb.b + (jb.y - qb.b) / 2;
    const mergeY = Math.max(jb.b, sb.b) + (mt.y - Math.max(jb.b, sb.b)) / 2;
    type Spec = { d: string; color: string; grad?: [string, string, Pt, Pt]; nodes: { el: HTMLElement; y: number }[]; tip: boolean; over?: Pt[][]; start?: Pt };
    const specs: Spec[] = [];
    const defs = document.createElementNS(SVGNS, "defs");
    svg.appendChild(defs);

    // the two strands, from the films to "combines" (or, when the word has wrapped below the heading's first line,
    // to a point just over the heading's middle)
    const sb0 = docBox(sec);
    const fb = films.map((f) => { const b = docBox(f); return { cx: b.cx - sb0.x, b: b.b - sb0.y, w: b.w, y: b.y - sb0.y }; });
    const onFirstLine = Math.abs(mx.y - br.y) < mx.h * 0.6;
    const T: Pt = onFirstLine ? [mx.cx, mx.y - 4] : [br.cx, br.y - 14];
    if (fb.length >= 2) {
      const twoUp = Math.abs(fb[0].y - fb[1].y) < 4;
      const low = fb.reduce((a, b) => (b.b > a.b ? b : a));
      const s0: Pt = twoUp ? [fb[0].cx, fb[0].b + 2] : [low.cx - low.w * 0.2, low.b + 2];
      const s1: Pt = twoUp ? [fb[1].cx, fb[1].b + 2] : [low.cx + low.w * 0.2, low.b + 2];
      if (T[1] - Math.max(s0[1], s1[1]) > 140) {
        const bd = braid(s0, s1, T);
        const overOf = (pts: Pt[], cross: { from: number; to: number }[]) => cross.map((c) => pts.filter((p) => p[1] >= c.from && p[1] <= c.to));
        specs.push({ d: poly(bd.L), color: "#22d3ee", grad: ["#60a5fa", "#22d3ee", s0, T], nodes: [], tip: true, over: overOf(bd.L, bd.cross.filter((c) => c.over === 0)), start: s0 });
        specs.push({ d: poly(bd.R), color: "#a855f7", grad: ["#ec4899", "#a855f7", s1, T], nodes: [], tip: true, over: overOf(bd.R, bd.cross.filter((c) => c.over === 1)), start: s1 });
      }
    }
    const strands = specs.length;
    // the trunk: from under the heading to the question
    specs.push({ d: route([[br.cx, br.b + 18], [qb.cx, qb.y]]), color: "rgba(244,244,246,.55)", nodes: [], tip: false });
    const jx = jn[0].b.cx, sx = sn[0].b.cx;
    const toMeet: Pt[] = [[mt.cx, mergeY], [mt.cx, mt.y]];
    if (side) {
      specs.push({ d: route([[qb.cx, qb.b], [qb.cx, forkY], [jx, forkY], [jx, jb.b], [jx, mergeY], ...toMeet]), color: "#22d3ee", nodes: jn.map((n) => ({ el: n.el, y: n.b.cy })), tip: true });
      specs.push({ d: route([[qb.cx, qb.b], [qb.cx, forkY], [sx, forkY], [sx, sb.b], [sx, mergeY], ...toMeet]), color: "#a855f7", nodes: sn.map((n) => ({ el: n.el, y: n.b.cy })), tip: true });
    } else {
      const jEnd = jn[jn.length - 1].b;
      specs.push({ d: route([[qb.cx, qb.b], [qb.cx, forkY], [jx, forkY], [jx, jEnd.cy]]), color: "#22d3ee", nodes: jn.map((n) => ({ el: n.el, y: n.b.cy })), tip: true });
      specs.push({ d: route([[sx, sb.y - 1], [sx, sb.b], [sx, mergeY], ...toMeet]), color: "#a855f7", nodes: sn.map((n) => ({ el: n.el, y: n.b.cy })), tip: true });
    }
    // a faint copy of the whole route underneath, so the way is there before it is drawn
    specs.forEach((s) => {
      const base = document.createElementNS(SVGNS, "path");
      base.setAttribute("d", s.d); base.setAttribute("class", "st-line st-line--base");
      svg.appendChild(base);
    });
    const strokeOf = (s: Spec, i: number) => {
      if (!s.grad) return s.color;
      const [c0, c1, a, b] = s.grad, g = document.createElementNS(SVGNS, "linearGradient");
      g.id = `st-sg-${i}`; g.setAttribute("gradientUnits", "userSpaceOnUse");
      g.setAttribute("x1", String(a[0])); g.setAttribute("y1", String(a[1])); g.setAttribute("x2", String(b[0])); g.setAttribute("y2", String(b[1]));
      g.innerHTML = `<stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/>`;
      defs.appendChild(g);
      return `url(#st-sg-${i})`;
    };
    const strokes = specs.map(strokeOf);
    lines = specs.map((s, i) => {
      const path = document.createElementNS(SVGNS, "path");
      path.setAttribute("d", s.d); path.setAttribute("class", "st-line"); path.setAttribute("stroke", strokes[i]);
      svg.appendChild(path);
      const len = path.getTotalLength();
      const ys: number[] = [];
      for (let l = 0; l <= len; l += STEP) ys.push(path.getPointAtLength(l).y);
      ys.push(path.getPointAtLength(len).y);
      path.style.strokeDasharray = `${len} ${len + 10}`;
      return { path, tip: null, len, ys, drawn: REDUCED ? len : Math.min(len, keep.get(i) ?? 0), nodes: s.nodes, over: [], start: null, strand: i < strands } as Line;
    });
    // the crossings: drawn after both strands, so each passes over the other in turn
    specs.forEach((s, i) => {
      const l = lines[i];
      (s.over ?? []).forEach((pts) => {
        if (pts.length < 2) return;
        // where this stretch starts along the strand: the first sample at or below its top
        let k = 0; while (k < l.ys.length - 1 && l.ys[k] < pts[0][1]) k++;
        const mk = (cls: string, stroke: string) => {
          const p = document.createElementNS(SVGNS, "path");
          p.setAttribute("d", poly(pts)); p.setAttribute("class", cls); p.setAttribute("stroke", stroke);
          svg.appendChild(p);
          return p;
        };
        const halo = mk("st-line st-line--halo", BG), path = mk("st-line", strokes[i]);
        const len = path.getTotalLength();
        halo.style.strokeDasharray = path.style.strokeDasharray = `${len} ${len + 10}`;
        l.over.push({ halo, path, l0: k * STEP, len });
      });
      if (s.start) {
        const c = document.createElementNS(SVGNS, "circle");
        c.setAttribute("cx", String(s.start[0])); c.setAttribute("cy", String(s.start[1])); c.setAttribute("r", "4");
        c.setAttribute("fill", s.grad ? s.grad[0] : s.color); c.setAttribute("class", "st-strand-end");
        svg.appendChild(c);
        l.start = c;
      }
    });
    // the meeting point over the word
    if (strands) {
      merge = document.createElementNS(SVGNS, "g") as SVGGElement;
      merge.setAttribute("class", "st-merge");
      merge.setAttribute("transform", `translate(${T[0].toFixed(1)} ${T[1].toFixed(1)})`);
      merge.innerHTML = `<circle r="12" fill="#a855f7" opacity=".2"/><circle r="4.6" fill="#fff"/>`;
      svg.appendChild(merge);
    } else merge = null;
    lines.forEach((l, i) => {
      if (REDUCED || !specs[i].tip) return;
      const tip = document.createElementNS(SVGNS, "g") as SVGGElement;
      tip.innerHTML = `<circle r="11" fill="${specs[i].color}" opacity=".18"/><circle r="4.5" fill="${specs[i].color}"/>`;
      tip.style.opacity = "0";
      svg.appendChild(tip);
      l.tip = tip;
    });
    paint();
  };
  // the length of line whose y is still above y (every route only ever runs down or across)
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
      l.over.forEach((o) => {
        const off = `${(o.len - Math.max(0, Math.min(o.len, l.drawn - o.l0))).toFixed(1)}`;
        o.path.style.strokeDashoffset = off; o.halo.style.strokeDashoffset = off;
      });
      if (l.start) l.start.style.opacity = l.drawn > 1 ? "1" : "0";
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
    // both strands in: the point over the word lands, the word takes both colours and the line under it lights.
    // Once lit the heading stays lit until the strands are scrolled back under half drawn, so a scroll that hovers
    // about the meeting point never flickers the words between grey and neon.
    const strands = lines.filter((l) => l.strand);
    const full = strands.length ? strands.every((l) => l.drawn >= l.len - 2) : bridge.getBoundingClientRect().top < innerHeight * 0.62;
    const half = strands.length ? strands.every((l) => l.drawn >= l.len * 0.5) : full;
    lit = REDUCED || (lit ? half : full);
    bridge.classList.toggle("is-lit", lit);
    merge?.classList.toggle("is-on", REDUCED || full);
  };

  build();
  let rq = 0;
  const rebuild = () => { cancelAnimationFrame(rq); rq = requestAnimationFrame(build); };
  if ("ResizeObserver" in window) { const ro = new ResizeObserver(rebuild); ro.observe(sec); films.forEach((f) => ro.observe(f)); }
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
  new IntersectionObserver(([e]) => { active = e.isIntersecting; kick(); }, { rootMargin: "600px 0px" }).observe(sec);
  window.addEventListener("scroll", () => { if (active) kick(); }, { passive: true });
  window.addEventListener("resize", kick, { passive: true });
}

/* ── from you to the companies: once the "Don't believe us?" heading is on screen, lines run from the bottom edge of
      the profile card down to the logos sliding by in the first row, each landing on a company with a small arrow
      and lighting its tile. A line keeps its company as it slides, and when the next one comes nearer to the line's
      place it swings over to it. Now and then a light runs down a line from the card to the company. Only while on
      screen. Reduced motion: the rows hold still, so do the lines (they follow a row scrolled sideways). ── */
function initAim(): void {
  const sec = document.querySelector<HTMLElement>("#hired");
  const svg = sec?.querySelector<SVGSVGElement>("[data-st-aim]");
  const card = document.querySelector<HTMLElement>("[data-st-prof]");
  const head = sec?.querySelector<HTMLElement>(".st-hired__h");
  const row = sec?.querySelector<HTMLElement>(".hired__row");
  if (!sec || !svg || !card || !head || !row) return;
  const chips = Array.from(row.querySelectorAll<HTMLElement>(".hired__chip"));
  if (!chips.length) return;
  type Aim = { g: SVGGElement; line: SVGPathElement; tipA: SVGPathElement; port: SVGCircleElement; glint: SVGCircleElement; cur: HTMLElement | null; from: HTMLElement | null; fromX: number; t0: number; ph: number };
  let aims: Aim[] = [], grad: SVGLinearGradientElement | null = null;
  let started = REDUCED || !IO, t0 = 0, visible = !IO, raf = 0;

  const make = () => {
    const n = innerWidth < 700 ? 2 : innerWidth < 1100 ? 4 : 5;
    if (aims.length === n) return;
    aims.forEach((a) => a.cur?.classList.remove("is-aimed"));
    svg.innerHTML = `<defs><linearGradient id="st-aim-g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset=".55" stop-color="#a855f7"/><stop offset="1" stop-color="#ec4899"/></linearGradient></defs>`;
    grad = svg.querySelector("linearGradient");
    aims = Array.from({ length: n }, (_, i) => {
      const g = document.createElementNS(SVGNS, "g") as SVGGElement;
      g.innerHTML = `<path class="st-aim__line" stroke="url(#st-aim-g)" pathLength="1"/><path class="st-aim__head" d="M-5,-7 L0,0 L5,-7"/><circle class="st-aim__port" r="3"/><circle class="st-aim__glint" r="2.4"/>`;
      svg.appendChild(g);
      return { g, line: g.querySelector<SVGPathElement>(".st-aim__line")!, tipA: g.querySelector<SVGPathElement>(".st-aim__head")!, port: g.querySelector<SVGCircleElement>(".st-aim__port")!, glint: g.querySelector<SVGCircleElement>(".st-aim__glint")!, cur: null, from: null, fromX: 0, t0: 0, ph: i * 0.23 };
    });
  };
  const ease = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

  const frame = (now: number) => {
    raf = 0;
    const s = sec.getBoundingClientRect(), c = card.getBoundingClientRect(), r = row.getBoundingClientRect();
    const W = s.width, n = aims.length;
    const py = c.bottom - s.top - 1, ty = r.top - s.top - 3;
    if (grad) { grad.setAttribute("y1", String(py)); grad.setAttribute("y2", String(ty)); }
    // the edges of the band fade out (its mask): lines land only inside them
    const edge = W < 700 ? 46 : 150, lo = edge + (W < 700 ? 24 : 70), hi = W - lo;
    const centres = chips.map((el) => { const b = el.getBoundingClientRect(); return { el, x: (b.left + b.right) / 2 - s.left }; });
    const taken = new Set<HTMLElement>();
    const shown = REDUCED || !IO ? 99 : started ? (now - t0) / 1000 : 0;
    aims.forEach((a, i) => {
      const slot = n === 1 ? W / 2 : lo + ((hi - lo) * i) / (n - 1);
      let best: { el: HTMLElement; x: number } | null = null;
      for (const ch of centres) if (!taken.has(ch.el) && ch.x > lo - 40 && ch.x < hi + 40 && (!best || Math.abs(ch.x - slot) < Math.abs(best.x - slot))) best = ch;
      const cur = a.cur ? centres.find((ch) => ch.el === a.cur) : null;
      const ok = !!cur && !taken.has(cur.el) && cur.x >= edge + 10 && cur.x <= W - edge - 10;
      if (best && (!ok || Math.abs(best.x - slot) + 14 < Math.abs(cur!.x - slot))) {
        if (a.cur && cur && ok) { a.from = a.cur; a.fromX = cur.x; a.t0 = now; } else a.from = null;
        a.cur?.classList.remove("is-aimed");
        a.cur = best.el;
      } else if (!ok) { a.cur?.classList.remove("is-aimed"); a.cur = null; a.from = null; }
      // with no company in reach the line fades until one slides in
      a.g.style.opacity = a.cur ? "1" : "0";
      if (!a.cur) return;
      taken.add(a.cur);
      const x1 = centres.find((ch) => ch.el === a.cur)!.x;
      let ex = x1;
      if (a.from) {
        const k = REDUCED ? 1 : ease((now - a.t0) / 520);
        const fx = centres.find((ch) => ch.el === a.from)?.x ?? a.fromX;
        ex = fx + (x1 - fx) * k;
        if (k >= 1) a.from = null;
      }
      const px = c.left - s.left + c.width * (n === 1 ? 0.5 : 0.18 + (0.64 * i) / (n - 1));
      const k1 = (ty - py) * 0.55, k2 = (ty - py) * 0.5;
      a.line.setAttribute("d", `M${px.toFixed(1)},${py.toFixed(1)} C${px.toFixed(1)},${(py + k1).toFixed(1)} ${ex.toFixed(1)},${(ty - k2).toFixed(1)} ${ex.toFixed(1)},${ty.toFixed(1)}`);
      a.port.setAttribute("cx", px.toFixed(1)); a.port.setAttribute("cy", py.toFixed(1));
      a.tipA.setAttribute("transform", `translate(${ex.toFixed(1)} ${ty.toFixed(1)})`);
      // drawn in, one after another, once the heading is reached; the arrow and the lit tile come at the end
      const p = Math.max(0, Math.min(1, (shown - i * 0.12) / 0.9));
      a.line.style.strokeDashoffset = String(1 - ease(p));
      a.port.style.opacity = p > 0 ? "1" : "0";
      a.tipA.style.opacity = p >= 1 ? "1" : "0";
      a.cur.classList.toggle("is-aimed", p >= 1);
      // the light running down the line
      if (!REDUCED && p >= 1) {
        const t = ((now / 1000) / 2.8 + a.ph) % 1, L = a.line.getTotalLength(), q = a.line.getPointAtLength(t * L);
        a.glint.setAttribute("cx", q.x.toFixed(1)); a.glint.setAttribute("cy", q.y.toFixed(1));
        a.glint.style.opacity = (Math.sin(Math.PI * t) * 0.95).toFixed(2);
      } else a.glint.style.opacity = "0";
    });
    if (visible && !document.hidden && !REDUCED) raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  make();
  window.addEventListener("resize", () => { make(); kick(); }, { passive: true });
  if (REDUCED) {
    row.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("scroll", kick, { passive: true });
  }
  if (IO) {
    // runs while the stretch from the card to the logos is on screen
    const seen = new Map<Element, boolean>();
    const io = new IntersectionObserver((es) => { for (const e of es) seen.set(e.target, e.isIntersecting); visible = [...seen.values()].some(Boolean); if (visible) kick(); }, { rootMargin: "60px 0px" });
    io.observe(card); io.observe(row);
    if (!started) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); started = true; t0 = performance.now(); kick(); } }, { threshold: 1, rootMargin: "0px 0px -18% 0px" }).observe(head);
  }
  document.addEventListener("visibilitychange", kick);
  kick();
}

/* ── Find your chapter: every chapter on ALL (the dashboard's public feed, network-stats) on a dotted globe beside a
      list you can search. The list shows each chapter's name, school, town and members, with a Join button to its
      own site (where its sign-up form and invites are); opening a row adds when it was founded, its events in the
      last 90 days and the free account. Each row carries the chapter's own logo and brand colour when its site
      settings have them (ts/chapter-brand.ts), and its initials in the network's cyan when they don't.
      Hovering a row (or opening it, or tapping its pin) turns the globe to it.
      The globe turns slowly on its own, and a drag turns it by hand. Until the live feed answers, and if it never
      does, the page shows the feed as it was on 2026-12-13. Reduced motion: no turning on its own, no glints; it
      still turns straight to a chapter you pick. ── */
type Chapter = {
  slug: string; name: string; university: string; city?: string | null; state?: string | null; stateName?: string | null; stateId?: string | null;
  founded?: string | null; url?: string | null; members_count: number; events_90d?: number;
  /** from the chapter's site settings (the feed carries them from Dec 2026; absent before) */
  logo_url?: string | null; theme_primary?: string | null; theme_accent?: string | null;
};
type Feed = { stats?: { chapters_active?: number; members_total?: number }; chapters?: Chapter[] };
const FEED = "https://dashboard.all-ai-network.org/api/public/network-stats";
const SIGN_UP = "https://dashboard.all-ai-network.org/sign-up";
/** the feed as it was on 2026-12-13 */
const SNAPSHOT: Feed = {
  stats: { chapters_active: 13, members_total: 939 },
  chapters: [
    { slug: "msoe-ai-club", name: "MSOE AI Club", university: "Milwaukee School of Engineering", city: "Milwaukee", state: "WI", url: "https://msoe-maic.com", members_count: 747, events_90d: 12 },
    { slug: "mliit", name: "ML@IIT", university: "Illinois Tech", city: "Chicago", state: "IL", url: "https://mliit.all-ai-network.org", members_count: 100, events_90d: 0 },
    { slug: "roar", name: "ROAR", university: "Rose-Hulman Institute of Technology", url: "https://roar.all-ai-network.org", members_count: 51, events_90d: 3 },
    { slug: "wsu-ai-club", name: "WSU AI Club", university: "Winona State University", city: "Winona", state: "MINNESOTA", url: "https://wsu-ai-club.all-ai-network.org", members_count: 22, events_90d: 4 },
    { slug: "uw-platt-ai-club", name: "UW-Platt AI Club", university: "University of Wisconsin Platteville", city: "Platteville", state: "WI", url: "https://bradybartel.github.io/uw-platt-ai-club-hub/#home", members_count: 10, events_90d: 7 },
    { slug: "iona-airl", name: "Iona AIRL", university: "Iona University", url: "https://iona-airl.all-ai-network.org", members_count: 9, events_90d: 5 },
    { slug: "agentic-ai-club", name: "Agentic AI Club", university: "UW Madison", url: "https://agentic-ai-club.all-ai-network.org", members_count: 0, events_90d: 0 },
    { slug: "gator-ai", name: "Gator AI", university: "University of Florida", url: "https://gator-ai.all-ai-network.org", members_count: 0, events_90d: 0 },
    { slug: "ncsu-ai-club", name: "NCSU AI-Club", university: "NC State University", url: "https://acm-ncsu.github.io/", members_count: 0, events_90d: 1 },
    { slug: "ntua-ai-club", name: "NTUA AI Club", university: "National Technical University of Athens", url: "https://ntua-ai-club.all-ai-network.org", members_count: 0, events_90d: 0 },
    { slug: "student-association-of-applied-statistics", name: "Student Association of Applied Statistics", university: "University of California, Berkeley", url: "https://student-association-of-applied-statistics.all-ai-network.org", members_count: 0, events_90d: 0 },
    { slug: "uacs", name: "UACS", university: "University of Alberta", url: "https://uacs.all-ai-network.org", members_count: 0, events_90d: 0 },
    { slug: "urjc-ai-club", name: "URJC AI club", university: "Universidad Rey Juan Carlos", url: "https://urjc-ai-club.all-ai-network.org", members_count: 0, events_90d: 0 },
  ],
};
/** where each chapter's school is (its main campus: latitude, longitude, the town as the list prints it). The feed
 *  has a town for only a few chapters, so the globe reads its pins from here; a chapter missing from this table
 *  falls back to its state's middle (from the feed's state code) and, without that, has no pin. */
const PLACES: Record<string, [number, number, string]> = {
  "msoe-ai-club": [43.0445, -87.909, "Milwaukee, WI"],
  "wsu-ai-club": [44.0473, -91.6418, "Winona, MN"],
  "roar": [39.4833, -87.3242, "Terre Haute, IN"],
  "ntua-ai-club": [37.9786, 23.7829, "Athens, Greece"],
  "urjc-ai-club": [40.3355, -3.877, "Madrid, Spain"],
  "uw-platt-ai-club": [42.733, -90.4877, "Platteville, WI"],
  "ncsu-ai-club": [35.7847, -78.6821, "Raleigh, NC"],
  "agentic-ai-club": [43.0766, -89.4125, "Madison, WI"],
  "mliit": [41.8349, -87.627, "Chicago, IL"],
  "iona-airl": [40.926, -73.7867, "New Rochelle, NY"],
  "student-association-of-applied-statistics": [37.8719, -122.2585, "Berkeley, CA"],
  "gator-ai": [29.6436, -82.3549, "Gainesville, FL"],
  "uacs": [53.5232, -113.5263, "Edmonton, Canada"],
};
/** a US state's middle by FIPS code (the feed's stateId), for a chapter not in PLACES yet: [latitude, longitude] */
const STATE_MID: Record<string, [number, number]> = {
  "01": [32.8, -86.9], "04": [34, -111.1], "05": [34.8, -91.8], "06": [36.8, -119.4], "08": [39, -105.5], "09": [41.6, -72.8], "10": [39, -75.5],
  "11": [38.9, -77], "12": [27.6, -81.5], "13": [32.2, -83.5], "16": [44.2, -114.5], "17": [40.6, -89.4], "18": [40.3, -86.1], "19": [42, -93.1],
  "20": [38.5, -98.5], "21": [37.8, -84.3], "22": [31.2, -91.9], "23": [45.3, -69.4], "24": [39, -76.6], "25": [42.2, -71.5], "26": [44.3, -84.5],
  "27": [46.7, -94.7], "28": [32.3, -89.3], "29": [38.6, -91.8], "30": [46.8, -110.3], "31": [41.5, -99.7], "32": [38.8, -116.4], "33": [43.7, -71.6],
  "34": [40.1, -74.4], "35": [34.5, -106.2], "36": [43, -74.9], "37": [35.6, -79], "38": [47.5, -100.5], "39": [40.3, -82.7], "40": [35.5, -97.5],
  "41": [43.9, -120.5], "42": [40.6, -77.7], "44": [41.7, -71.5], "45": [33.9, -80.9], "46": [44.4, -100.2], "47": [35.7, -86.7], "48": [31.5, -99],
  "49": [39.3, -111.7], "50": [44.1, -72.7], "51": [37.5, -78.2], "53": [47.4, -120.5], "54": [38.6, -80.6], "55": [44.4, -89.6], "56": [42.8, -107.3],
};
/** US state names by postal code, so a search for "Wisconsin" finds a chapter the feed or the table places in "WI" */
const US_STATES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware",
  DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
  KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon",
  PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
  VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
/** "WI" stays WI; a state typed out in capitals ("MINNESOTA") reads as Minnesota */
const placeName = (s: string) => (s.length > 2 && s === s.toUpperCase() ? s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : s);
/** obvious typos in the feed's school names, mended for the page (the dashboard's record keeps its spelling) */
const school = (s: string) => s.replace(/\bInsitute\b/g, "Institute");
const placeOf = (c: Chapter) => PLACES[c.slug]?.[2] ?? [c.city, c.state ? placeName(c.state) : ""].filter(Boolean).join(", ");
const coordsOf = (c: Chapter): [number, number] | null => {
  const p = PLACES[c.slug];
  if (p) return [p[0], p[1]];
  return (c.stateId && STATE_MID[c.stateId]) || null;
};
/** founding years the page leaves out: the feed gives the founding chapter 2020, but every page of the site tells
 *  its story from 2022 (20 members), so the row shows no year for it until the record and the story agree */
const NO_FOUNDED = new Set(["msoe-ai-club"]);
const siteOf = (c: Chapter) => (c.url && /^https?:\/\//i.test(c.url) ? c.url : null);
/** the chapter's short mark: an acronym it goes by (MSOE, ROAR, ML), or the initials of its name */
const markOf = (name: string) => {
  const parts = name.split(/[\s\-@]+/).filter(Boolean);
  if (parts[0] && /^[A-Z0-9]{2,5}$/.test(parts[0])) return parts[0];
  return parts.filter((w) => !/^(of|the|and|&)$/i.test(w)).slice(0, 3).map((w) => w[0]).join("").toUpperCase() || "?";
};
let feedReq: Promise<Feed | null> | null = null;
const loadFeed = () => (feedReq ??= fetch(FEED, { headers: { Accept: "application/json" } })
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
  .then((d: Feed) => (d && Array.isArray(d.chapters) && d.chapters.length ? d : null))
  .catch(() => null));

type V3 = [number, number, number];
const RAD = Math.PI / 180;
const toV = (lat: number, lon: number): V3 => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
type GPin = { slug: string; name: string; place: string; lat: number; lon: number; v: V3; sx: number; sy: number; z: number };
type Globe = { setPins: (p: { slug: string; name: string; place: string; lat: number; lon: number }[]) => void; show: (slug: string | null) => void; setMatch: (m: Set<string> | null) => void };

/** The globe: an orthographic view of the earth in dots (land only, from public/world-110m.json), the chapters as
 *  lit pins with the land around them tinted, and thin arcs joining each chapter to its nearest neighbours (a
 *  spanning tree, so the network reads as one). Drawn on a canvas, only while it is on screen. */
function makeGlobe(box: HTMLElement, onPick: (slug: string) => void, onHot: (slug: string | null) => void): Globe {
  const cv = box.querySelector<HTMLCanvasElement>("canvas")!;
  const ctx = cv.getContext("2d")!;
  const tag = box.querySelector<HTMLElement>("[data-st-globe-tag]")!;
  let size = 0, dpr = 1, R = 0, cx = 0, cy = 0;
  let lon0 = -86, lat0 = 30;                     // the centre of the view
  const HOME_LAT = 30;
  let pins: GPin[] = [];
  let edges: { a: GPin; b: GPin; pts: V3[]; lift: number[]; ph: number }[] = [];
  let dots: Float32Array | null = null, tint: Uint8Array | null = null, dotsAt = 0;
  let shown: string | null = null, hot: string | null = null, match: Set<string> | null = null;
  let fly: { flon: number; flat: number; tlon: number; tlat: number; t0: number; dur: number } | null = null;
  let dragging = false, moved = 0, lastX = 0, lastY = 0, vel = 0, hold = 0, visible = false, raf = 0, last = 0;
  const sprites: HTMLCanvasElement[] = [];
  let spriteFor = 0;

  const resize = () => {
    const r = box.getBoundingClientRect();
    size = r.width; dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(size * dpr); cv.height = Math.round(size * dpr);
    R = size * 0.4; cx = size / 2; cy = size / 2;
    spriteFor = 0;
  };
  // round dot sprites in four tints (plain lilac-grey, then three steps toward cyan near a chapter)
  const TINTS: [number, number, number][] = [[176, 180, 214], [120, 200, 232], [72, 214, 240], [34, 211, 238]];
  const dotR = () => Math.max(1.05, R * 0.0056);
  const makeSprites = () => {
    const r = dotR() * dpr, n = Math.ceil(r * 2) + 2;
    sprites.length = 0;
    for (const [rr, gg, bb] of TINTS) {
      const c = document.createElement("canvas"); c.width = c.height = n;
      const x = c.getContext("2d")!;
      x.fillStyle = `rgb(${rr},${gg},${bb})`; x.beginPath(); x.arc(n / 2, n / 2, r, 0, Math.PI * 2); x.fill();
      sprites.push(c);
    }
    spriteFor = R;
  };

  // the view's axes: E (east, screen right), N (north, screen up) and C (toward the viewer)
  const basis = () => {
    const a = lon0 * RAD, b = lat0 * RAD;
    const E: V3 = [-Math.sin(a), Math.cos(a), 0];
    const N: V3 = [-Math.sin(b) * Math.cos(a), -Math.sin(b) * Math.sin(a), Math.cos(b)];
    const C: V3 = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
    return { E, N, C };
  };

  // land: the countries drawn flat onto a hidden canvas, then sampled at points spread evenly over the sphere
  const loadLand = async () => {
    try {
      const [d3, topo, world] = await Promise.all([import("d3"), import("topojson-client"), fetch("./public/world-110m.json").then((r) => r.json())]);
      const MW = 1440, MH = 720;
      const off = document.createElement("canvas"); off.width = MW; off.height = MH;
      const o = off.getContext("2d", { willReadFrequently: true })!;
      const land = topo.feature(world, world.objects.countries);
      const path = d3.geoPath(d3.geoEquirectangular().scale(MW / (2 * Math.PI)).translate([MW / 2, MH / 2]), o);
      o.fillStyle = "#fff"; o.beginPath(); path(land as unknown as GeoPermissibleObjects); o.fill();
      const px = o.getImageData(0, 0, MW, MH).data;
      const N = 30000, golden = Math.PI * (3 - Math.sqrt(5)), out: number[] = [];
      for (let i = 0; i < N; i++) {
        const z = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - z * z), t = golden * i;
        const x = r * Math.cos(t), y = r * Math.sin(t);
        const lat = Math.asin(z) / RAD, lon = Math.atan2(y, x) / RAD;
        if (lat < -58) continue;
        const ix = Math.min(MW - 1, Math.floor(((lon + 180) / 360) * MW)), iy = Math.min(MH - 1, Math.floor(((90 - lat) / 180) * MH));
        if (px[(iy * MW + ix) * 4] > 127) out.push(x, y, z);
      }
      dots = new Float32Array(out);
      retint();
      dotsAt = performance.now();
      kick(true);
    } catch { /* no land: the sphere, the arcs and the pins still draw */ }
  };
  // land within a few degrees of a chapter takes its cyan, more the nearer it is
  const retint = () => {
    if (!dots) return;
    const n = dots.length / 3;
    tint = new Uint8Array(n);
    const pv = pins.map((p) => p.v);
    for (let i = 0; i < n; i++) {
      let best = -1;
      for (const v of pv) { const d = dots[i * 3] * v[0] + dots[i * 3 + 1] * v[1] + dots[i * 3 + 2] * v[2]; if (d > best) best = d; }
      const ang = Math.acos(Math.min(1, best)) / RAD;
      tint[i] = ang < 1.6 ? 3 : ang < 3.2 ? 2 : ang < 5.5 ? 1 : 0;
    }
  };
  // great-circle arcs between chapters: a spanning tree over the pins (each joins the nearest one already in it)
  const rebuildEdges = () => {
    edges = [];
    if (pins.length < 2) return;
    const inTree = [pins[0]], rest = pins.slice(1);
    while (rest.length) {
      let bi = 0, bj = 0, bd = -2;
      rest.forEach((p, i) => inTree.forEach((q, j) => { const d = dot3(p.v, q.v); if (d > bd) { bd = d; bi = i; bj = j; } }));
      const a = inTree[bj], b = rest.splice(bi, 1)[0];
      inTree.push(b);
      const ang = Math.acos(Math.max(-1, Math.min(1, bd)));
      if (ang < 0.004) continue;
      const pts: V3[] = [], lift: number[] = [], K = Math.max(12, Math.round(ang / RAD / 1.5));
      for (let k = 0; k <= K; k++) {
        const t = k / K, s1 = Math.sin((1 - t) * ang) / Math.sin(ang), s2 = Math.sin(t * ang) / Math.sin(ang);
        pts.push([a.v[0] * s1 + b.v[0] * s2, a.v[1] * s1 + b.v[1] * s2, a.v[2] * s1 + b.v[2] * s2]);
        lift.push(1 + Math.min(0.22, ang * 0.32) * Math.sin(Math.PI * t));
      }
      edges.push({ a, b, pts, lift, ph: (edges.length * 0.37) % 1 });
    }
  };

  const active = () => hot ?? shown;
  const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const flyTo = (p: GPin) => {
    const tlat = Math.max(-45, Math.min(58, p.lat - 4));
    let dl = p.lon - lon0; dl = ((dl + 540) % 360) - 180;
    const dist = Math.hypot(dl, tlat - lat0);
    if (REDUCED || dist < 0.5) { lon0 = lon0 + dl; lat0 = tlat; fly = null; kick(true); return; }
    fly = { flon: lon0, flat: lat0, tlon: lon0 + dl, tlat, t0: performance.now(), dur: Math.min(1500, 650 + dist * 7) };
    kick();
  };

  const draw = (now: number) => {
    if (!size) return;
    if (spriteFor !== R) makeSprites();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    // the air around it, then the sphere and its rim
    const air = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.24);
    air.addColorStop(0, "rgba(34,211,238,0.13)"); air.addColorStop(0.45, "rgba(168,85,247,0.06)"); air.addColorStop(1, "rgba(168,85,247,0)");
    ctx.fillStyle = air; ctx.beginPath(); ctx.arc(cx, cy, R * 1.24, 0, Math.PI * 2); ctx.fill();
    const sea = ctx.createRadialGradient(cx - R * 0.38, cy - R * 0.42, R * 0.05, cx, cy, R);
    sea.addColorStop(0, "#1c1d34"); sea.addColorStop(0.7, "#111120"); sea.addColorStop(1, "#0a0a12");
    ctx.fillStyle = sea; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(150,160,255,0.2)"; ctx.lineWidth = 1; ctx.stroke();

    const { E, N, C } = basis();
    // the land
    if (dots && tint) {
      const fade = REDUCED ? 1 : Math.min(1, (now - dotsAt) / 700);
      const r = dotR(), n = dots.length / 3;
      for (let i = 0; i < n; i++) {
        const x = dots[i * 3], y = dots[i * 3 + 1], z = dots[i * 3 + 2];
        const d = x * C[0] + y * C[1] + z * C[2];
        if (d < 0.04) continue;
        const sx = cx + R * (x * E[0] + y * E[1] + z * E[2]), sy = cy - R * (x * N[0] + y * N[1] + z * N[2]);
        const t = tint[i];
        ctx.globalAlpha = (t ? 0.3 + 0.62 * d : 0.1 + 0.5 * d) * fade;
        ctx.drawImage(sprites[t], sx - r - 1, sy - r - 1, (r + 1) * 2, (r + 1) * 2);
      }
      ctx.globalAlpha = 1;
    }
    // where a point (lifted off the surface by h) lands on screen, and whether it is in front of the globe
    const proj = (v: V3, h: number): [number, number, boolean] => {
      const d = dot3(v, C);
      const sx = cx + R * h * dot3(v, E), sy = cy - R * h * dot3(v, N);
      return [sx, sy, d > 0 || h * Math.sqrt(Math.max(0, 1 - d * d)) > 1.002];
    };
    // the arcs, and a light running along each now and then
    const act = active();
    ctx.lineWidth = 1.1; ctx.lineCap = "round";
    for (const e of edges) {
      const on = act !== null && (e.a.slug === act || e.b.slug === act);
      const dim = match && !(match.has(e.a.slug) && match.has(e.b.slug));
      ctx.strokeStyle = on ? "rgba(34,211,238,0.75)" : dim ? "rgba(168,85,247,0.1)" : "rgba(168,85,247,0.34)";
      ctx.beginPath();
      let pen = false;
      e.pts.forEach((v, k) => {
        const [sx, sy, vis] = proj(v, e.lift[k]);
        if (!vis) { pen = false; return; }
        if (pen) ctx.lineTo(sx, sy); else { ctx.moveTo(sx, sy); pen = true; }
      });
      ctx.stroke();
      if (!REDUCED && !dim) {
        const t = ((now / 1000) / 3.6 + e.ph) % 1, k = Math.min(e.pts.length - 1, Math.floor(t * (e.pts.length - 1)));
        const [sx, sy, vis] = proj(e.pts[k], e.lift[k]);
        if (vis) {
          ctx.globalAlpha = Math.sin(Math.PI * t) * 0.9;
          ctx.fillStyle = on ? "#a5f3fc" : "#e9d5ff";
          ctx.beginPath(); ctx.arc(sx, sy, 1.5, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }
    // the pins: a soft light on the land, the dot, its ring; the one in view gets a wider ring and its name
    for (const p of pins) {
      p.z = dot3(p.v, C);
      p.sx = cx + R * dot3(p.v, E); p.sy = cy - R * dot3(p.v, N);
    }
    const order = pins.filter((p) => p.z > 0).sort((a, b) => (a.slug === act ? 1 : b.slug === act ? -1 : 0));
    for (const p of order) {
      const isAct = p.slug === act;
      const a = Math.min(1, p.z * 3) * (match && !match.has(p.slug) ? 0.25 : 1);
      const glow = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, isAct ? 26 : 15);
      glow.addColorStop(0, `rgba(34,211,238,${(0.55 * a).toFixed(3)})`); glow.addColorStop(1, "rgba(34,211,238,0)");
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.sx, p.sy, isAct ? 26 : 15, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = a;
      ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = isAct ? 1.8 : 1.2;
      ctx.beginPath(); ctx.arc(p.sx, p.sy, isAct ? 10 : 6, 0, Math.PI * 2); ctx.stroke();
      if (isAct) { ctx.globalAlpha = a * 0.3; ctx.beginPath(); ctx.arc(p.sx, p.sy, 17, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = a; }
      ctx.fillStyle = isAct ? "#ffffff" : "#cffafe";
      ctx.beginPath(); ctx.arc(p.sx, p.sy, isAct ? 3.8 : 3, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // the name beside the pin in view
    const ap = act ? pins.find((p) => p.slug === act) : null;
    if (ap && ap.z > 0.12) {
      if (tag.dataset.slug !== ap.slug) { tag.innerHTML = `<b>${esc(ap.name)}</b>${ap.place ? `<span>${esc(ap.place)}</span>` : ""}`; tag.dataset.slug = ap.slug; }
      tag.hidden = false;
      // beside the pin, on whichever side keeps it inside the globe's box
      const tw = tag.offsetWidth, th = tag.offsetHeight;
      const left = ap.sx + 18 + tw > size - 4 && ap.sx - 18 - tw >= 4 ? true : ap.sx > cx + R * 0.25 && ap.sx - 18 - tw >= 4;
      const tx = Math.max(4, Math.min(size - tw - 4, left ? ap.sx - 18 - tw : ap.sx + 18));
      const ty = Math.max(4, Math.min(size - th - 4, ap.sy - th / 2));
      tag.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`;
      tag.style.opacity = String(Math.min(1, (ap.z - 0.12) * 5));
    } else tag.hidden = true;
  };

  const frame = (now: number) => {
    raf = 0;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    let moving = false;
    if (fly) {
      const t = Math.min(1, (now - fly.t0) / fly.dur), k = ease(t);
      lon0 = fly.flon + (fly.tlon - fly.flon) * k; lat0 = fly.flat + (fly.tlat - fly.flat) * k;
      if (t >= 1) fly = null;
      moving = true;
    } else if (!dragging && Math.abs(vel) > 0.05) {
      lon0 -= (vel / R) / RAD; vel *= 0.92; moving = true;
    } else if (!dragging && !active() && now > hold && !REDUCED) {
      lon0 -= 3.2 * dt;                                    // the slow turn: the land runs left to right
      lat0 += (HOME_LAT - lat0) * Math.min(1, dt * 0.6);
      moving = true;
    }
    draw(now);
    if (visible && !document.hidden && (moving || !REDUCED)) raf = requestAnimationFrame(frame);
  };
  const kick = (once = false) => {
    if (raf) return;
    if (once && (!visible || REDUCED)) { draw(performance.now()); if (!REDUCED) return; }
    if (visible) { last = 0; raf = requestAnimationFrame(frame); }
  };

  // pointer: drag to turn (sideways only on touch, so the page still scrolls), tap or click a pin to open it
  const pinAt = (x: number, y: number) => {
    let best: GPin | null = null, bd = 18;
    for (const p of pins) { if (p.z <= 0.05) continue; const d = Math.hypot(p.sx - x, p.sy - y); if (d < bd) { bd = d; best = p; } }
    return best;
  };
  const local = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
  cv.addEventListener("pointerdown", (e) => {
    dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY; vel = 0; fly = null;
    cv.setPointerCapture?.(e.pointerId); box.classList.add("is-drag");
  });
  cv.addEventListener("pointermove", (e) => {
    if (dragging) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      lon0 -= (dx / R) / RAD;
      lat0 = Math.max(-50, Math.min(68, lat0 + (dy / R) / RAD));
      vel = dx; hold = performance.now() + 2600;
      if (REDUCED) draw(performance.now()); else kick();
      return;
    }
    if (e.pointerType !== "mouse") return;
    const [x, y] = local(e), p = pinAt(x, y);
    cv.style.cursor = p ? "pointer" : "";
    const s = p ? p.slug : null;
    if (s !== hot) { hot = s; onHot(s); if (REDUCED) draw(performance.now()); else kick(); }
  });
  const end = (e: PointerEvent, click: boolean) => {
    if (!dragging) return;
    dragging = false; box.classList.remove("is-drag");
    hold = performance.now() + 2600;
    if (click && moved < 6) {
      const [x, y] = local(e), p = pinAt(x, y);
      if (p) { vel = 0; onPick(p.slug); }
    }
    if (REDUCED) vel = 0;
    kick();
  };
  cv.addEventListener("pointerup", (e) => end(e, true));
  cv.addEventListener("pointercancel", (e) => end(e, false));
  cv.addEventListener("pointerleave", () => { if (!dragging && hot) { hot = null; onHot(null); kick(true); } });

  resize();
  if ("ResizeObserver" in window) new ResizeObserver(() => { resize(); kick(true); }).observe(box);
  if (IO) new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }, { rootMargin: "80px 0px" }).observe(box);
  else visible = true;
  document.addEventListener("visibilitychange", () => kick());
  // the land loads once the globe is near the screen
  if (IO) new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); void loadLand(); } }, { rootMargin: "900px 0px" }).observe(box);
  else void loadLand();

  return {
    setPins(list) {
      pins = list.map((p) => ({ ...p, v: toV(p.lat, p.lon), sx: 0, sy: 0, z: 0 }));
      rebuildEdges(); retint(); kick(true);
    },
    show(slug) {
      if (slug === shown) return;
      shown = slug;
      const p = slug ? pins.find((q) => q.slug === slug) : null;
      if (p) flyTo(p); else { hold = performance.now() + 1400; kick(true); }
    },
    setMatch(m) { match = m; kick(true); },
  };
}

function initChapters(): void {
  const root = document.querySelector<HTMLElement>("[data-st-chapters]");
  const list = root?.querySelector<HTMLElement>("[data-st-fc-list]");
  const input = root?.querySelector<HTMLInputElement>("[data-st-fc-q]");
  const count = root?.querySelector<HTMLElement>("[data-st-fc-count]");
  const live = root?.querySelector<HTMLElement>("[data-st-fc-live]");
  const globeBox = root?.querySelector<HTMLElement>("[data-st-globe]");
  if (!root || !list || !input || !count || !live || !globeBox) return;
  const fmt = new Intl.NumberFormat("en-US");
  let sel: string | null = null, prev: string | null = null, total = 0;
  const rowOf = (slug: string | null) => (slug ? list.querySelector<HTMLElement>(`.st-ch[data-slug="${CSS.escape(slug)}"]`) : null);

  const globe = makeGlobe(globeBox, (slug) => {
    if (sel !== slug) select(slug);
    const row = rowOf(slug);
    if (row) {
      const r = row.getBoundingClientRect();
      if (r.top < 70 || r.bottom > innerHeight - 20) row.scrollIntoView({ block: "nearest", behavior: REDUCED ? "auto" : "smooth" });
    }
  }, (slug) => {
    list.querySelectorAll(".st-ch.is-hot").forEach((el) => el.classList.remove("is-hot"));
    rowOf(slug)?.classList.add("is-hot");
  });
  const sync = () => globe.show(prev ?? sel);
  const select = (slug: string | null) => {
    sel = slug;
    list.querySelectorAll<HTMLElement>(".st-ch").forEach((row) => {
      const on = row.dataset.slug === slug;
      row.classList.toggle("is-sel", on);
      row.querySelector(".st-ch__pick")?.setAttribute("aria-expanded", String(on));
    });
    sync();
  };
  const preview = (slug: string | null) => { if (prev === slug) return; prev = slug; sync(); };

  const render = (feed: Feed) => {
    const chs = (feed.chapters ?? []).slice().sort((a, b) => (b.members_count - a.members_count) || a.name.localeCompare(b.name));
    total = chs.length;
    const members = feed.stats?.members_total ?? chs.reduce((n, c) => n + c.members_count, 0);
    const nCh = feed.stats?.chapters_active ?? chs.length;
    live.innerHTML = `<b>${fmt.format(members)}</b> members in <b>${fmt.format(nCh)}</b> chapters, live from the&nbsp;dashboard.`;
    const arrow = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>`;
    list.innerHTML = chs.map((c, i) => {
      const uni = school(c.university || ""), place = placeOf(c), url = siteOf(c);
      const code = (place.match(/, ([A-Z]{2})$/) ?? [])[1] ?? (c.state && c.state.length === 2 ? c.state : "");
      const q = [c.name, uni, c.city, c.state, c.state ? placeName(c.state) : "", c.stateName, US_STATES[code.toUpperCase()], place].filter(Boolean).join(" ").toLowerCase();
      const facts = [
        `<div><dt>Members</dt><dd>${c.members_count > 0 ? fmt.format(c.members_count) : "Setting up"}</dd></div>`,
        c.founded && !NO_FOUNDED.has(c.slug) ? `<div><dt>Founded</dt><dd>${esc(c.founded)}</dd></div>` : "",
        (c.events_90d ?? 0) > 0 ? `<div><dt>Events, last 90 days</dt><dd>${c.events_90d}</dd></div>` : "",
      ].join("");
      const brand = brandStyle(c);
      return `<li class="st-ch${brand ? " st-ch--brand" : ""}" data-slug="${esc(c.slug)}" data-q="${esc(q)}"${brand ? ` style="${brand}"` : ""}>
        <button type="button" class="st-ch__pick" aria-expanded="false" aria-controls="st-ch-more-${i}">
          ${markHtml(c, markOf(c.name))}
          <span class="st-ch__txt"><b class="st-ch__name">${esc(c.name)}</b><span class="st-ch__sub">${esc(uni)}${place ? ` &middot; ${esc(place)}` : ""}</span></span>
          <span class="st-ch__n">${c.members_count > 0 ? `<b>${fmt.format(c.members_count)}</b>members` : "Setting up"}</span>
        </button>
        ${url ? `<a class="st-ch__join" href="${esc(url)}" target="_blank" rel="noopener" aria-label="Join ${esc(c.name)} on its site (opens in a new tab)">Join${arrow}</a>` : `<span class="st-ch__join st-ch__join--off">Soon</span>`}
        <div class="st-ch__more" id="st-ch-more-${i}"><div class="st-ch__more-in">
          <dl class="st-ch__facts">${facts}</dl>
          <a class="st-ch__acct" href="${SIGN_UP}" rel="noopener">Create your free account<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></a>
        </div></div>
      </li>`;
    }).join("") + `<li class="st-ch st-ch--none" data-st-none hidden></li>`;
    globe.setPins(chs.flatMap((c) => { const k = coordsOf(c); return k ? [{ slug: c.slug, name: c.name, place: placeOf(c), lat: k[0], lon: k[1] }] : []; }));
    if (sel && !rowOf(sel)) sel = null;
    select(sel);
    filter();
  };

  // the search: every word typed must appear in the chapter's name, school, town or state
  const filter = () => {
    const raw = input.value.trim(), words = raw.toLowerCase().split(/\s+/).filter(Boolean);
    const rows = Array.from(list.querySelectorAll<HTMLElement>(".st-ch[data-slug]"));
    const hits = new Set<string>();
    rows.forEach((row) => {
      const on = !words.length || words.every((w) => (row.dataset.q ?? "").includes(w));
      row.hidden = !on;
      if (on) hits.add(row.dataset.slug!);
    });
    count.textContent = words.length ? `${hits.size} of ${total}` : `${total} chapters`;
    input.parentElement?.classList.toggle("is-typing", !!words.length);
    const none = list.querySelector<HTMLElement>("[data-st-none]");
    if (none) {
      none.hidden = !!hits.size || !words.length;
      if (!none.hidden) none.innerHTML = `<p class="st-ch__none-t">No chapter at &ldquo;${esc(raw)}&rdquo; yet.</p><a class="st-ch__none-go" href="${esc(START_A_CHAPTER)}" rel="noopener">Start one there in about 30&nbsp;minutes<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></a>`;
    }
    globe.setMatch(words.length ? hits : null);
    if (words.length && hits.size === 1) preview([...hits][0]);
    else if (prev && (!words.length || !hits.has(prev))) preview(null);
  };
  input.addEventListener("input", filter);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const first = list.querySelector<HTMLElement>(".st-ch[data-slug]:not([hidden])");
      if (first && first.dataset.slug) { select(first.dataset.slug); first.querySelector<HTMLElement>(".st-ch__pick")?.focus(); }
    }
    if (e.key === "Escape") { input.value = ""; filter(); }
  });

  // a logo that fails to load gives its tile back to the chapter's initials (error doesn't bubble: caught on the way down)
  list.addEventListener("error", (e) => { const t = e.target; if (t instanceof HTMLImageElement && t.classList.contains("st-ch__logo")) dropLogo(t); }, true);

  // a row: hovering (or focusing) it turns the globe to it; pressing it opens its details and keeps it there
  list.addEventListener("pointerover", (e) => {
    if ((e as PointerEvent).pointerType !== "mouse") return;
    const row = (e.target as HTMLElement).closest<HTMLElement>(".st-ch[data-slug]");
    if (row) preview(row.dataset.slug!);
  });
  list.addEventListener("pointerleave", () => preview(null));
  list.addEventListener("focusin", (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>(".st-ch[data-slug]");
    if (row && (e.target as HTMLElement).matches(".st-ch__pick")) preview(row.dataset.slug!);
  });
  list.addEventListener("focusout", (e) => { if (!list.contains(e.relatedTarget as Node)) preview(null); });
  list.addEventListener("click", (e) => {
    const pick = (e.target as HTMLElement).closest<HTMLElement>(".st-ch__pick");
    const row = pick?.closest<HTMLElement>(".st-ch[data-slug]");
    if (!row) return;
    select(sel === row.dataset.slug ? null : row.dataset.slug!);
  });

  render(SNAPSHOT);
  // the live feed: fetched once the section is near, so a visit that never scrolls this far never asks
  const go = () => { void loadFeed().then((d) => { if (d) render(d); }); };
  if (IO) new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); go(); } }, { rootMargin: "1200px 0px" }).observe(root);
  else go();
}

/* ── the $2,000 card: the braided line a cheque prints its amount on, running from the number toward the card's edge.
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

/* ── the profile: while the stage is on screen it fills in on a loop. Seven things happen (data-st-at 1 to 7: events,
      LinkedIn, GitHub, a Lab project, an award); each turns on whatever carries its number, the ring and the percentage
      climb, and the line down the record reaches the newest entry. Full, it glows and holds, then clears and starts
      over. Off screen or in a hidden tab it waits where it is. No observer or reduced motion: the finished card. ── */
function initProfile(): void {
  const stage = document.querySelector<HTMLElement>(".st-walk__stage");
  const card = stage?.querySelector<HTMLElement>("[data-st-prof]");
  if (!stage || !card || !IO || REDUCED) return;
  const steps = Array.from(card.querySelectorAll<HTMLElement>("[data-st-at]"));
  const feed = card.querySelector<HTMLElement>(".st-prof__feed");
  const ring = card.querySelector<HTMLElement>(".st-prof__av");
  const num = card.querySelector<HTMLElement>("[data-st-pct]");
  const word = card.querySelector<HTMLElement>("[data-st-pct-l]");
  if (!steps.length || !feed || !ring || !num || !word) return;
  const at = (el: HTMLElement) => Number(el.dataset.stAt);
  const entries = Array.from(feed.querySelectorAll<HTMLElement>("li")).map(at);
  const LAST = Math.max(...steps.map(at));
  const START = 10, GAP = 1050, HOLD = 4200, CLEAR = 650;
  let step = 0, shown = START, timer = 0, raf = 0, visible = false;

  const count = (to: number) => {
    cancelAnimationFrame(raf);
    const from = shown, t0 = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 700);
      shown = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      num.textContent = `${shown}%`;
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };
  const draw = () => {
    const full = step >= LAST;
    const pct = Math.round(START + ((100 - START) * step) / LAST);
    steps.forEach((el) => el.classList.toggle("is-on", at(el) <= step));
    const done = entries.filter((n) => n <= step).length;
    feed.style.setProperty("--fp", String(entries.length > 1 ? Math.max(0, (done - 1) / (entries.length - 1)) : done));
    ring.style.setProperty("--pct", String(pct));
    card.classList.toggle("is-full", full);
    word.textContent = full ? "Great profile" : "Profile";
    count(pct);
  };
  const next = () => {
    timer = 0;
    if (!visible || document.hidden) return;
    if (step >= LAST) {
      stage.classList.add("is-reset");
      step = 0;
      draw();
      timer = window.setTimeout(() => { stage.classList.remove("is-reset"); next(); }, CLEAR);
      return;
    }
    step += 1;
    draw();
    timer = window.setTimeout(next, step >= LAST ? HOLD : GAP);
  };
  const wake = () => { if (visible && !document.hidden && !timer) timer = window.setTimeout(next, 450); };
  const rest = () => { window.clearTimeout(timer); timer = 0; stage.classList.remove("is-reset"); };

  stage.classList.add("is-live");
  draw();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); else rest(); }, { threshold: 0.35 }).observe(stage);
  document.addEventListener("visibilitychange", () => (document.hidden ? rest() : wake()));
}

document.addEventListener("DOMContentLoaded", () => {
  initWords();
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
  initAim();
  initChapters();
  mountLoops();
  mountFilmButtons();
  mountFx();
});
