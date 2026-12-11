/**
 * aud-students.ts: the student's page (students.html) as one story.
 *   hero     the headline lands word by word over a silent loop; the school box searches the live chapter list
 *   problem  the résumé pile grows from 116 to 244 sheets with the counter, then yours pulls out lit;
 *            then the hired-at marquee answers it
 *   how      the four-step pipe, each step opening onto tilt cards; on a phone every step shows in turn
 *   walk     the profile fills in a semester, beside count-ups
 *   close    the floating résumé lights up as you reach it (the old home's closer)
 * Every effect is off under prefers-reduced-motion: the end state shows.
 */
import { mountFx } from "./fx";
import { mountHired } from "./hired";
import { mountLoops, mountFilmButtons } from "./film-loop";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const IO = "IntersectionObserver" in window;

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

/* ── count-ups: data-st-count is the end value; data-from, data-pre and data-suf frame it ── */
function initCounters(): void {
  const els = Array.from(document.querySelectorAll<HTMLElement>("[data-st-count]"));
  if (!els.length || !IO || REDUCED) return;
  const fmt = (el: HTMLElement, v: number) => `${el.dataset.pre ?? ""}${Math.round(v).toLocaleString()}${el.dataset.suf ?? ""}`;
  els.forEach((el) => { el.textContent = fmt(el, parseFloat(el.dataset.from || "0")); });
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target as HTMLElement; io.unobserve(el);
      const from = parseFloat(el.dataset.from || "0"), to = parseFloat(el.dataset.stCount || "0");
      const t0 = performance.now(), dur = 1300;
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / dur), k = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(el, from + (to - from) * k);
        if (p < 1) requestAnimationFrame(tick); else el.classList.add("is-done");
      };
      requestAnimationFrame(tick);
    }
  }, { threshold: 0.6 });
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

/* ── the résumé pile. A ream of look-alike résumés on a canvas, seen from a little above. It starts at 116
      sheets, the 2022 figure, with a dashed line round the pile at that height. Once the card is on screen,
      128 more drop onto it and the counter by the heading climbs with them, one per sheet, to 244 (2025); the
      top of the pile carries the live count up with it. Yours lands among them, its edge a cyan line in the
      side of the pile; when the pile is full it slides out, turns to face you and lights up (the closer's
      lit résumé). The clock only runs while the card is on screen. Reduced motion: the finished picture. ── */
type Aff = { a: number; b: number; c: number; d: number; e: number; f: number };
type Pt = [number, number];
type RGB = [number, number, number];

function initPile(): void {
  const card = document.querySelector<HTMLElement>("[data-st-pile]");
  const cv = card?.querySelector<HTMLCanvasElement>("canvas") ?? null;
  const ctx = cv?.getContext("2d") ?? null;
  if (!card || !cv || !ctx) return;
  const counter = document.querySelector<HTMLElement>("[data-pile-count]");
  const tagThen = card.querySelector<HTMLElement>('[data-pile-tag="then"]');
  const tagNow = card.querySelector<HTMLElement>('[data-pile-tag="now"]');
  const tagN = card.querySelector<HTMLElement>("[data-pile-n]");

  const FROM = 116, TO = 244, ME = 181;            // ME: which sheet is yours (one of the 2025 arrivals)
  const BW = 560, BH = 540;                        // the design box; it is scaled to fit the card
  const SW = 150, SH = 194, TH = 1.04;             // a sheet (8.5 × 11) and its thickness in the pile
  const BX = 296, BY = 404;                        // the pile's centre on the table
  const TAGX = 132;                                // the tags' right edge
  const turnA = (-30 * Math.PI) / 180, SY = 0.52;  // sheets turned 30°, seen from about 31° up
  const ISO = { a: Math.cos(turnA), b: SY * Math.sin(turnA), c: -Math.sin(turnA), d: SY * Math.cos(turnA) };
  const ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
  const mix = (p: RGB, q: RGB, t: number): RGB => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const rgba = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

  // every sheet sits a little askew, the same way on every visit
  let seed = 0x5eed;
  const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const sheets = Array.from({ length: TO }, (_, i) => {
    const loose = i % 11 === 4 ? 2.2 : 1;
    return {
      du: (rnd() - 0.5) * 6.4 * loose, dv: (rnd() - 0.5) * 6.4 * loose, rot: (rnd() - 0.5) * 0.055 * loose, tone: (rnd() - 0.5) * 18,
      // how each new sheet falls: from where, how far turned
      fu: (rnd() - 0.5) * 90, fv: (rnd() - 0.5) * 40 - 22, fr: (rnd() - 0.5) * 0.7,
    };
  });

  // the timeline, in ms of on-screen time after the card comes into view
  // The first sheets float down one at a time; then they come faster, from lower, in less time each, so the
  // air above the pile never fills with more than a handful.
  const N = TO - FROM, START = 350, FALL = 640, RAIN = 2800;
  const land = Array.from({ length: N }, (_, k) => START + FALL + RAIN * Math.pow((k + 1) / N, 0.62));
  // each fall lasts about five landings, so roughly five sheets are ever in the air
  const fall = land.map((l, k) => Math.max(130, Math.min(FALL, 5 * (l - (k ? land[k - 1] : START + FALL)))));
  const drop = fall.map((f) => 90 + 240 * ((f - 130) / (FALL - 130)));
  const T_SLIDE = START + FALL + RAIN + 320, SLIDE = 760, T_TURN = T_SLIDE + SLIDE * 0.8, TURN = 980, T_IDLE = T_TURN + TURN;

  const PAPER: RGB = [222, 222, 227], LIT_PAPER: RGB = [228, 252, 255];
  const INK: RGB = [152, 152, 163], LIT_INK: RGB = [14, 116, 144];
  const FRONT: RGB = [150, 150, 158], LEFT: RGB = [104, 104, 113];
  const ME_FRONT: RGB = [56, 196, 220], ME_LEFT: RGB = [30, 132, 152];

  let W = 0, H = 0, dpr = 1, k = 1, ox = 0, oy = 0, tagH = 21;
  const PAD = 14, RIGHT = 535;                     // the card's inner margin (px); the lit sheet's right edge (design)
  const size = () => {
    const r = card.getBoundingClientRect();
    tagH = tagThen?.offsetHeight || 21;
    // the tags are CSS pixels, not scaled with the drawing: on a narrow card the drawing shrinks and moves
    // right just enough that "244 2025" keeps a margin from the card's left edge
    const tagW = Math.max(tagThen?.offsetWidth || 0, tagNow?.offsetWidth || 0, 60);
    W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    k = Math.min(W / BW, H / BH, (W - 2 * PAD - tagW) / (RIGHT - TAGX));
    ox = Math.max((W - BW * k) / 2, PAD + tagW - TAGX * k); oy = (H - BH * k) / 2;
  };
  const view = () => ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy);
  const onSheet = (m: Aff) => ctx.setTransform(dpr * k * m.a, dpr * k * m.b, dpr * k * m.c, dpr * k * m.d, dpr * (ox + k * m.e), dpr * (oy + k * m.f));
  const at = (m: Aff, u: number, v: number): Pt => [m.a * u + m.c * v + m.e, m.b * u + m.d * v + m.f];
  const turned = (m: { a: number; b: number; c: number; d: number }, r: number, e: number, f: number): Aff => {
    const cs = Math.cos(r), sn = Math.sin(r);
    return { a: m.a * cs + m.c * sn, b: m.b * cs + m.d * sn, c: -m.a * sn + m.c * cs, d: -m.b * sn + m.d * cs, e, f };
  };
  // a sheet lying in the pile: its centre moved (du, dv) across the table and z up from it
  const lying = (du: number, dv: number, z: number, r: number): Aff => turned(ISO, r, BX + ISO.a * du + ISO.c * dv, BY + ISO.b * du + ISO.d * dv - z);

  // the printed side of a sheet: a photo, a name, four sections of lines. Yours, lit, has a project on it.
  const face = (m: Aff, lit: number, alpha: number, glow = 0) => {
    onSheet(m);
    ctx.globalAlpha = alpha;
    if (glow > 0) { ctx.shadowColor = `rgba(34,211,238,${(0.9 * glow).toFixed(3)})`; ctx.shadowBlur = 46 * dpr * k * glow; }
    ctx.fillStyle = rgba(mix(PAPER, LIT_PAPER, lit));
    ctx.fillRect(-SW / 2, -SH / 2, SW, SH);
    ctx.shadowBlur = 0; ctx.shadowColor = "transparent";
    const ink = mix(INK, LIT_INK, lit), L = -SW / 2 + 16, T = -SH / 2 + 16;
    ctx.fillStyle = rgba(ink, 0.55);
    ctx.beginPath(); ctx.arc(L + 11, T + 11, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgba(ink, 0.95); ctx.fillRect(L + 30, T + 4, 62, 8);
    ctx.fillStyle = rgba(ink, 0.6); ctx.fillRect(L + 30, T + 16, 42, 4.5);
    ctx.fillStyle = rgba(ink, 0.45); ctx.fillRect(L, T + 32, SW - 32, 1.2);
    for (let s = 0; s < 4; s++) {
      const y = T + 44 + s * 31;
      ctx.fillStyle = rgba(ink, 0.85); ctx.fillRect(L, y, 24, 4.5);
      if (s === 1 && lit > 0.01) {
        // the project: a chart where the lines would be
        ctx.fillStyle = rgba(ink, 0.08 + 0.12 * lit); ctx.fillRect(L + 34, y - 2, 86, 23);
        ctx.strokeStyle = rgba(ink, 0.95 * lit); ctx.lineWidth = 1.6; ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(L + 39, y + 16); ctx.lineTo(L + 53, y + 11); ctx.lineTo(L + 64, y + 13); ctx.lineTo(L + 79, y + 5); ctx.lineTo(L + 92, y + 8); ctx.lineTo(L + 113, y + 1); ctx.stroke();
        ctx.globalAlpha = alpha * (1 - lit);
      }
      ctx.fillStyle = rgba(ink, 0.5);
      ctx.fillRect(L + 34, y, 84, 3.5); ctx.fillRect(L + 34, y + 8, 74, 3.5); ctx.fillRect(L + 34, y + 16, 58, 3.5);
      ctx.globalAlpha = alpha;
    }
    ctx.globalAlpha = 1;
  };

  // one sheet in the pile: its two visible edges, then its face (printed only if it is on top)
  const quad = (p: Pt, q: Pt, h: number) => { ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0], q[1] + h); ctx.lineTo(p[0], p[1] + h); ctx.closePath(); ctx.fill(); };
  const inPile = (i: number, m: Aff, top: boolean) => {
    const s = sheets[i], tl = at(m, -SW / 2, -SH / 2), tr = at(m, SW / 2, -SH / 2), br = at(m, SW / 2, SH / 2), bl = at(m, -SW / 2, SH / 2);
    const low = (1 - i / TO) * 16;   // the bottom of the pile sits a little in shadow
    const shade = (c: RGB): RGB => [c[0] + s.tone - low, c[1] + s.tone - low, c[2] + s.tone - low];
    view();
    ctx.fillStyle = rgba(i === ME ? ME_LEFT : shade(LEFT));
    quad(tl, bl, TH + 0.2);
    ctx.fillStyle = rgba(i === ME ? ME_FRONT : shade(FRONT));
    quad(bl, br, TH + 0.2);
    if (top) { face(m, 0, 1); view(); }
    else { ctx.fillStyle = rgba(PAPER); ctx.beginPath(); ctx.moveTo(tl[0], tl[1]); ctx.lineTo(tr[0], tr[1]); ctx.lineTo(br[0], br[1]); ctx.lineTo(bl[0], bl[1]); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = "rgba(24,24,30,.3)"; ctx.lineWidth = 0.35;
    ctx.beginPath(); ctx.moveTo(tl[0], tl[1]); ctx.lineTo(bl[0], bl[1]); ctx.lineTo(br[0], br[1]); ctx.stroke();
  };

  // where yours is: lying in the pile, sliding out toward you, then turning up to face you, lit. The turn starts
  // at 80% of the slide: by then the sheet is clear of the pile (eased 97% of SH + 26), so drawing it last never pops.
  const FRONT_ON = { a: 1.16 * Math.cos(0.07), b: 1.16 * Math.sin(0.07), c: -1.16 * Math.sin(0.07), d: 1.16 * Math.cos(0.07) };
  const FX = 436, FY = 292;
  const yours = (t: number): { m: Aff; lit: number; glow: number; out: boolean } => {
    const s = sheets[ME], z = ME * TH;
    const a = ease((t - T_SLIDE) / SLIDE), b = ease((t - T_TURN) / TURN);
    const du = s.du + 26 * a, dv = s.dv + (SH + 26) * a;
    const flat = lying(du, dv, z, s.rot);
    if (b <= 0) return { m: flat, lit: 0.3 * a, glow: 0, out: a > 0 };   // it brightens a little as it comes out
    const bob = t > T_IDLE && !REDUCED ? Math.sin((t - T_IDLE) / 1000) * 5 * clamp01((t - T_IDLE) / 800) : 0;
    const sway = t > T_IDLE && !REDUCED ? Math.sin((t - T_IDLE) / 1400) * 0.018 * clamp01((t - T_IDLE) / 800) : 0;
    const up = turned(FRONT_ON, sway, FX, FY + bob);
    const lerp = (p: number, q: number) => p + (q - p) * b;
    return { m: { a: lerp(flat.a, up.a), b: lerp(flat.b, up.b), c: lerp(flat.c, up.c), d: lerp(flat.d, up.d), e: lerp(flat.e, up.e), f: lerp(flat.f, up.f) - Math.sin(b * Math.PI) * 36 }, lit: 0.3 + 0.7 * b, glow: b, out: true };
  };

  const place = (el: HTMLElement | null, x: number, y: number, o: number) => {
    if (!el) return;
    el.style.transform = `translate(${(ox + x * k).toFixed(1)}px, ${(oy + y * k).toFixed(1)}px) translate(-100%, -50%)`;
    el.style.opacity = o.toFixed(3);
  };
  const leader = (tl: Pt, color: string, dashed: boolean) => {
    view();
    ctx.strokeStyle = color; ctx.lineWidth = 1 / k; ctx.setLineDash(dashed ? [4 / k, 4 / k] : []);
    ctx.beginPath(); ctx.moveTo(TAGX + 10, tl[1]); ctx.lineTo(tl[0] - 4, tl[1]); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(tl[0] - 4, tl[1], 2.4, 0, Math.PI * 2); ctx.fill();
  };

  let shown = -1;
  const draw = (t: number) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    let landed = 0;
    while (landed < N && land[landed] <= t) landed++;
    const count = FROM + landed;
    const pull = ease((t - T_TURN) / TURN);   // the sheets above yours settle into its place

    // the shadow the pile throws on the table
    view();
    ctx.save(); ctx.translate(BX, BY + 26); ctx.scale(1, 0.42);
    const sh = ctx.createRadialGradient(0, 0, 10, 0, 0, 190);
    sh.addColorStop(0, "rgba(0,0,0,.6)"); sh.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(0, 0, 190, 0, Math.PI * 2); ctx.fill(); ctx.restore();

    const me = yours(t);
    for (let i = 0; i < count; i++) {
      if (i === ME && me.out) { if (me.glow <= 0) face(me.m, me.lit, 1); continue; }
      const s = sheets[i], z = (i > ME ? i - pull : i) * TH;
      inPile(i, lying(s.du, s.dv, z, s.rot), i === count - 1);
    }

    // 2022: a dashed line round the pile at 116 sheets, out to its tag
    const lvl = lying(0, 0, FROM * TH, 0), l1 = at(lvl, -SW / 2, -SH / 2), l2 = at(lvl, -SW / 2, SH / 2), l3 = at(lvl, SW / 2, SH / 2);
    view();
    ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(l1[0], l1[1]); ctx.lineTo(l2[0], l2[1]); ctx.lineTo(l3[0], l3[1]);
    ctx.strokeStyle = "rgba(12,12,16,.75)"; ctx.lineWidth = 3.2 / k; ctx.stroke();
    ctx.strokeStyle = "rgba(244,244,246,.95)"; ctx.lineWidth = 1.2 / k; ctx.setLineDash([5 / k, 3 / k]); ctx.stroke(); ctx.setLineDash([]);
    leader(l1, "rgba(244,244,246,.62)", false);
    place(tagThen, TAGX, l1[1], 1);

    // the top of the pile carries the live count
    const topZ = (count - (me.out && pull > 0 ? pull : 0)) * TH;
    const top = at(lying(0, 0, topZ, 0), -SW / 2, -SH / 2);
    // it fades in only once it has climbed clear of the 2022 tag (measured in screen pixels), never over it
    const rise = clamp01(((l1[1] - top[1]) * k - tagH - 6) / 14);
    if (rise > 0) { ctx.globalAlpha = rise; leader(top, "rgba(34,211,238,.85)", false); ctx.globalAlpha = 1; }
    place(tagNow, TAGX, top[1], rise);
    tagNow?.classList.toggle("is-done", count === TO);
    if (count !== shown) {
      shown = count;
      if (counter) counter.textContent = String(count);
      if (tagN) tagN.textContent = String(count);
    }

    // the sheets still falling, highest last
    for (let j = landed; j < N; j++) {
      const p = (t - (land[j] - fall[j])) / fall[j];
      if (p <= 0) break;
      const i = FROM + j, s = sheets[i], q = 1 - p;
      const m = lying(s.du + s.fu * q * q, s.dv + s.fv * q * q, i * TH + drop[j] * q * q, s.rot + s.fr * q * q + Math.sin(p * Math.PI * 2) * 0.05 * q);
      face(m, 0, clamp01(p * 3.5));
    }

    // yours, out of the pile and lit, with its light on the card behind it
    if (me.glow > 0) {
      view();
      const c = at(me.m, 0, 0), g = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], 240);
      g.addColorStop(0, `rgba(34,211,238,${(0.2 * me.glow).toFixed(3)})`); g.addColorStop(1, "rgba(34,211,238,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, BW, BH);
      face(me.m, me.lit, 1, me.glow);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    card.classList.toggle("is-lit", me.glow > 0.5);
  };

  size();
  if (REDUCED || !IO) { draw(1e9); window.addEventListener("resize", () => { size(); draw(1e9); }, { passive: true }); return; }

  // the clock runs only while the card is on screen, and only once most of it has been seen;
  // after the pull-out it keeps running so yours can float, and stops again when the card leaves
  let clock = 0, last = 0, raf = 0, started = false, visible = false;
  const frame = (now: number) => {
    raf = 0;
    if (!visible || !started) { last = 0; draw(clock); return; }
    clock += last ? Math.min(now - last, 200) : 0;
    last = now;
    draw(clock);
    raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf && visible) { last = 0; raf = requestAnimationFrame(frame); } };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); }, { rootMargin: "60px 0px" }).observe(card);
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); started = true; kick(); } }, { threshold: 0.45 }).observe(card);
  window.addEventListener("resize", () => { size(); if (!raf) draw(clock); }, { passive: true });
  draw(0);
}

/* ── the school box: narrows the live chapter list as you type (the same public feed Find a Chapter
      reads). A match goes to that chapter's own site; no match goes to Start a Chapter with the school
      typed in. Enter (or the button) follows the first line the list shows. If the feed can't be reached
      the box still sends you to Find a Chapter. Arrow keys move through the list. ── */
type Chapter = { name: string; university: string; city?: string | null; state?: string | null; stateName?: string | null; url?: string | null; members_count: number };
const FEED = "https://dashboard.all-ai-network.org/api/public/network-stats";
const FIND_ALL = "./impact.html#chapters";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
const place = (s: string) => (s.length > 2 && s === s.toUpperCase() ? s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : s);
const siteOf = (c: Chapter) => (c.url && /^https?:\/\//i.test(c.url) ? c.url : FIND_ALL);

function initFind(): void {
  const form = document.querySelector<HTMLFormElement>("[data-st-find]");
  const input = document.getElementById("st-q") as HTMLInputElement | null;
  const out = document.getElementById("st-find-out");
  if (!form || !input || !out) return;
  let chapters: Chapter[] | null = null;
  let loading: Promise<void> | null = null;
  const load = () => (loading ??= fetch(FEED, { headers: { Accept: "application/json" } })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((d: { chapters?: Chapter[] }) => { chapters = d.chapters ?? []; })
    .catch(() => { chapters = null; }));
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
          const where = [c.city, c.state ? place(c.state) : ""].filter(Boolean).join(", ");
          const live = c.members_count > 0;
          return `<a class="st-find__hit" href="${esc(siteOf(c))}"><span class="st-find__dot${live ? " is-live" : ""}" aria-hidden="true"></span><span class="st-find__name"><b>${esc(c.name)}</b><span>${esc(c.university)}${where ? ` &middot; ${esc(where)}` : ""}</span></span><span class="st-find__tag">${live ? "On ALL" : "Setting up"}</span>${go}</a>`;
        }).join("") + (all.length > hits.length ? `<a class="st-find__more" href="${FIND_ALL}">See all ${all.length} on Find a Chapter</a>` : "")
      : `<a class="st-find__hit st-find__hit--none" href="./start-a-chapter.html?school=${encodeURIComponent(raw)}"><span class="st-find__name"><b>No chapter at &ldquo;${esc(raw)}&rdquo; yet</b><span>Start one in about thirty minutes. It&rsquo;s free.</span></span>${go}</a>`;
    out.hidden = false; form.classList.add("is-open"); input.setAttribute("aria-expanded", "true");
    requestAnimationFrame(reveal);
  };
  // The box sits low in the hero, so on a laptop the list can open below the fold and look like one match.
  // Scroll just enough to show all of it, never so far that the box itself leaves the screen.
  const reveal = () => {
    if (out.hidden) return;
    const vh = window.visualViewport?.height ?? innerHeight;
    const over = out.getBoundingClientRect().bottom - (vh - 16);
    const room = form.getBoundingClientRect().top - 76;
    const by = Math.min(over + 8, room);
    if (over > 0 && by > 0) window.scrollBy({ top: by, behavior: REDUCED ? "auto" : "smooth" });
  };
  input.setAttribute("aria-expanded", "false");
  input.addEventListener("focus", () => { void load(); }, { once: true });
  input.addEventListener("input", () => { void load().then(render); });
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
    void load().then(() => {
      render();
      const first = !out.hidden ? out.querySelector<HTMLAnchorElement>("a") : null;
      location.href = first ? first.href : FIND_ALL;
    });
  });
}

/* ── the steps' clock: sequence.ts's sequencer (one step open at a time, advancing until someone touches it,
      hover read from real pointer movement), with one change: each step gets its own dwell, so the step with
      the most to read (the Direct Supply quote, the 70%, Juno's seven) stays up long enough to read it. ── */
type StepsOptions = { root: HTMLElement; tabs: HTMLElement[]; panes: HTMLElement[]; dwell: number[]; minWidth: number; hoverZones: HTMLElement[]; viewTargets: HTMLElement[]; onOpen: (i: number) => void };
function mountSteps(o: StepsOptions): void {
  const { root, tabs, panes, dwell } = o;
  const zones = [root, ...o.hoverZones];
  const bars = tabs.map((t) => { const b = document.createElement("span"); b.className = "seq__bar"; b.setAttribute("aria-hidden", "true"); t.appendChild(b); return b; });
  let cur = 0, elapsed = 0, last = 0, raf = 0;
  const supported = !REDUCED && IO;
  let manual = false, narrow = innerWidth < o.minWidth, inView = false, hovering = false;
  const setBar = (i: number, p: number) => bars[i].style.setProperty("--p", p.toFixed(3));
  const open = (i: number) => {
    cur = i; elapsed = 0;
    tabs.forEach((t, j) => { t.classList.toggle("is-open", j === i); t.setAttribute("aria-selected", String(j === i)); });
    panes.forEach((p, j) => { p.hidden = j !== i; });
    bars.forEach((_, j) => setBar(j, 0));
    o.onOpen(i);
  };
  const idle = () => { root.classList.remove("is-auto"); bars.forEach((_, j) => setBar(j, 0)); };
  const stop = () => { manual = true; if (raf) cancelAnimationFrame(raf); raf = 0; idle(); };
  const running = () => supported && !manual && !narrow && inView && !hovering && !document.hidden;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(now - last, 250) : 0; last = now;
    if (!running()) return;
    if (!root.classList.contains("is-auto")) { root.classList.add("is-auto"); elapsed = 0; }
    elapsed += dt;
    const span = dwell[cur] ?? 6000;
    if (elapsed >= span) open((cur + 1) % tabs.length);
    setBar(cur, Math.min(1, elapsed / (dwell[cur] ?? 6000)));
  };
  if (supported) {
    const showing = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) { if (e.isIntersecting) showing.add(e.target); else showing.delete(e.target); }
      inView = showing.size > 0;
    }, { threshold: 0 });
    o.viewTargets.forEach((t) => io.observe(t));
    window.addEventListener("mousemove", (e) => { hovering = zones.some((z) => z.contains(e.target as Node)); }, { passive: true });
    document.addEventListener("visibilitychange", () => { last = 0; });
    raf = requestAnimationFrame(frame);
  }
  window.addEventListener("resize", () => { const n = innerWidth < o.minWidth; if (n === narrow) return; narrow = n; if (narrow) idle(); }, { passive: true });
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => { stop(); open(i); });
    t.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { stop(); const n = (i + 1) % tabs.length; open(n); tabs[n].focus(); }
      if (e.key === "ArrowLeft") { stop(); const n = (i + tabs.length - 1) % tabs.length; open(n); tabs[n].focus(); }
    });
  });
  open(0);
}

/* ── the pipe. Wide: four photo tabs over one panel that plays itself. Phone (under 760px): the tabs go and
      every step's pane shows in turn, each under its own photo header, so the hiring proof in step 04 is on
      the page without a tap. ── */
const PHONE = 760;
function initPipeline(): void {
  const grid = document.querySelector<HTMLElement>("[data-st-pipe]");
  const panel = document.getElementById("st-pipe-detail");
  if (!grid || !panel) return;
  const steps = Array.from(grid.querySelectorAll<HTMLButtonElement>(".pipe__step"));
  const panes = Array.from(panel.querySelectorAll<HTMLElement>("[data-detail]"));
  const loops = initPaneLoops();
  let cur = 0;
  const layout = () => {
    const phone = innerWidth < PHONE;
    panes.forEach((p, j) => {
      p.hidden = phone ? false : j !== cur;
      if (phone) p.removeAttribute("role"); else p.setAttribute("role", "tabpanel");
    });
    loops();
  };
  mountSteps({
    root: grid, tabs: steps, panes, dwell: [5500, 6500, 7500, 9500], minWidth: PHONE,
    hoverZones: [panel], viewTargets: [grid, panel],
    onOpen: (i) => { cur = i; if (innerWidth < PHONE) layout(); else loops(); },
  });
  layout();
  window.addEventListener("resize", layout, { passive: true });
}

/* ── the loops inside the step panes: they play only while their pane is the open one and on screen.
      (Closed panes stay in the layout, invisible, so the shared film-loop observer would play them unseen.)
      Returns a re-check to run whenever a pane opens. ── */
function initPaneLoops(): () => void {
  const vids = Array.from(document.querySelectorAll<HTMLVideoElement>("video[data-st-loop]"));
  vids.forEach((v) => { v.muted = true; v.loop = true; v.playsInline = true; });
  if (!vids.length || REDUCED || !IO) return () => {};
  const seen = new Set<HTMLVideoElement>();
  const sync = (v: HTMLVideoElement) => {
    const pane = v.closest<HTMLElement>(".pipe__pane");
    if ((!pane || !pane.hidden) && seen.has(v) && !document.hidden) void v.play().catch(() => {});
    else v.pause();
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) { const v = e.target as HTMLVideoElement; if (e.isIntersecting) seen.add(v); else seen.delete(v); sync(v); }
  }, { threshold: 0.25 });
  vids.forEach((v) => io.observe(v));
  document.addEventListener("visibilitychange", () => vids.forEach(sync));
  return () => vids.forEach(sync);
}

/* ── the doors to the other pages: each one's loop plays while a mouse is on it (or it has focus) ── */
function initDoors(): void {
  if (REDUCED) return;
  document.querySelectorAll<HTMLAnchorElement>(".st-next__a").forEach((a) => {
    const v = a.querySelector<HTMLVideoElement>("video");
    if (!v) return;
    v.muted = true;
    const on = () => { void v.play().catch(() => {}); };
    const off = () => { v.pause(); };
    a.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") on(); });
    a.addEventListener("pointerleave", off);
    a.addEventListener("focus", on);
    a.addEventListener("blur", off);
  });
}

/* ── the profile: its feed fills in once the stage is on screen ── */
function initProfile(): void {
  const stage = document.querySelector<HTMLElement>(".st-walk__stage");
  if (!stage) return;
  if (!IO || REDUCED) { stage.classList.add("is-run"); return; }
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); stage.classList.add("is-run"); } }, { threshold: 0.45 }).observe(stage);
}

/* ── the closer's sheet: grey until you reach it, then it lights (and so does the neon word); once lit it
      floats and twinkles, paused while off-screen; a click spins it and throws sparks (the old home's initCloser) ── */
function initSheet(): void {
  const sheet = document.querySelector<HTMLElement>(".close-band__sheet"); if (!sheet) return;
  const band = sheet.closest<HTMLElement>(".close-band");
  const word = band?.querySelector<HTMLElement>(".close-band__neon");
  const unpend = () => band?.classList.remove("is-pending");
  const light = () => { sheet.classList.add("is-lit"); band?.classList.add("is-lit"); unpend(); };
  if (IO && !REDUCED) {
    let first = true;
    new IntersectionObserver(([e]) => {
      if (first) { first = false; if (!e.isIntersecting && !sheet.classList.contains("is-lit")) band?.classList.add("is-pending"); }
      if (e.isIntersecting) setTimeout(light, 400);
    }, { threshold: 0.6 }).observe(sheet);
    if (word) new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); setTimeout(unpend, 900); } }, { threshold: 1 }).observe(word);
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
  initWords();
  initFind();
  initPile();
  initSheet();
  const hired = document.querySelector<HTMLElement>("[data-hired]");
  if (hired) mountHired(hired, REDUCED);
  initReveal();
  initCounters();
  initPipeline();
  initProfile();
  mountLoops();
  initDoors();
  mountFilmButtons();
  mountFx();
});
