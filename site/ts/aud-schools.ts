/**
 * aud-schools.ts — the Schools page (schools.html, styles in aud-schools.css).
 *
 * Reveals and tilt come from page.ts; silent loops and the film dialog from film-loop.ts. This file adds
 * what is particular to the page:
 *
 *   • the hero headline, arriving a word at a time (the neon line's words each carry their slice of the gradient)
 *   • why an ALL chapter: one diagram. Its wires draw, the typical club's twenty members travel through the
 *     network's three supports (each takes its support's colour on the way through), land one by one as the
 *     first twenty of our founding chapter's field, and the field blooms to 600. Then a wire drops into the
 *     outcomes and they count up. Left to right on a desktop; down a rail on a phone.
 *   • connections: an arrow from Direct Supply's logo to what its Applied AI Director said, and the 70%
 *   • tracking: the dashboard scene, assembling itself when it scrolls in, scaled as one piece on narrower screens
 *   • the map: live chapters from the dashboard's public endpoint, each wired back to the founding chapter
 *   • the close: the hero's Lab footage again, held to its audience shots (one file, looped by hand)
 *
 * Every piece shows its end state under prefers-reduced-motion, and the page reads in full without JS.
 */
import "./page";
import { mountLoops, mountFilmButtons } from "./film-loop";
import { geoAlbers, geoContains } from "d3";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
document.documentElement.classList.add("sc-js");
// page.ts counts every [data-count] up from zero, even under reduced motion. The HTML already holds the
// final figures, so here they simply stay put (this runs before page.ts's DOMContentLoaded handler).
if (REDUCED) document.querySelectorAll("main [data-count], section [data-count]").forEach((el) => el.removeAttribute("data-count"));

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const SVGNS = "http://www.w3.org/2000/svg";
type RGB = [number, number, number];
type Pt = [number, number];

/** The brand gradient, violet to pink, as stops we can sample. */
const GRAD: Array<[number, RGB]> = [[0, [192, 132, 252]], [.42, [168, 85, 247]], [1, [236, 72, 153]]];
/** Cyan → violet → pink for the member field: the earliest members cyan, the newest pink. */
const FIELD: Array<[number, RGB]> = [[0, [34, 211, 238]], [.5, [168, 85, 247]], [1, [236, 72, 153]]];
function sample(stops: typeof GRAD, t: number): RGB {
  t = clamp(t);
  for (let i = 1; i < stops.length; i++) {
    const [t1, c1] = stops[i], [t0, c0] = stops[i - 1];
    if (t <= t1) { const k = (t - t0) / (t1 - t0); return [0, 1, 2].map((j) => Math.round(c0[j] + (c1[j] - c0[j]) * k)) as RGB; }
  }
  return stops[stops.length - 1][1];
}
const rgb = (c: RGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const f1 = (n: number) => n.toFixed(1);

/** Count a figure up from zero, keeping whatever sits around the number ("+38%", "50+"). */
function countUp(el: HTMLElement, ms = 1000): void {
  const target = Number(el.dataset.scN);
  const m = (el.textContent || "").match(/^([^\d]*)(\d[\d,.]*)(.*)$/);
  if (!m || !target || REDUCED) return;
  const [, pre, , suf] = m; const t0 = performance.now();
  const tick = (now: number) => {
    const p = Math.min(1, (now - t0) / ms), k = 1 - Math.pow(1 - p, 3);
    el.textContent = pre + Math.round(target * k) + suf;
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ───────────────────────────── hero: the headline, a word at a time ───────────────────────────── */
function splitHeadline(): void {
  const h = document.querySelector<HTMLElement>("[data-sc-words]");
  if (!h) return;
  let i = 0;
  const wrap = (text: string, inEm: boolean, emWords: HTMLElement[]): DocumentFragment => {
    const frag = document.createDocumentFragment();
    text.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
      const s = document.createElement("span");
      s.className = "sc-w"; s.textContent = part; s.style.setProperty("--i", String(i++));
      if (inEm) emWords.push(s);
      frag.appendChild(s);
    });
    return frag;
  };
  Array.from(h.childNodes).forEach((n) => {
    if (n.nodeType === Node.TEXT_NODE) { h.replaceChild(wrap(n.textContent || "", false, []), n); return; }
    if (n instanceof HTMLElement) {
      const words: HTMLElement[] = [];
      const frag = wrap(n.textContent || "", n.tagName === "EM", words);
      n.textContent = ""; n.appendChild(frag);
      // each em word gets its own slice of the gradient, so the whole line still reads as one sweep
      words.forEach((w, k) => {
        const a = sample(GRAD, k / words.length), b = sample(GRAD, (k + 1) / words.length);
        w.style.backgroundImage = `linear-gradient(90deg, ${rgb(a)}, ${rgb(b)})`;
      });
    }
  });
  h.setAttribute("aria-label", h.textContent?.replace(/\s+/g, " ").trim() || "");
  Array.from(h.querySelectorAll(".sc-w")).forEach((w) => w.setAttribute("aria-hidden", "true"));
  h.classList.add("is-split");
}

/* ───────────────────────────── the field: our founding chapter's members ───────────────────────────── */
type Field = {
  /** where seed i (one of the first twenty) sits, in CSS px inside the canvas */
  seedAt(i: number): Pt;
  /** light seed i: it pops in as a member lands on it */
  light(i: number): void;
  /** the other 580 arrive, spreading out from the twenty; done() runs as the last ones land */
  bloom(done: () => void): void;
  /** the end state at once */
  full(): void;
};

function makeField(canvas: HTMLCanvasElement): Field | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const N = 600, START = 20;
  const BLOOM = 1500, POP = 420; // ms: the spread to 600, each dot's own arrival
  type Dot = { x: number; y: number; rank: number; at: number; c: RGB };
  let dots: Dot[] = [], byRank: Dot[] = [], W = 0, H = 0, dpr = 1, cell = 10;
  const litAt = new Array<number>(START).fill(-1);
  let t0 = -1, done = false, raf = 0, onDone: (() => void) | null = null;
  const rand = (i: number) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

  const layout = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const cols = W / H > 2 ? 40 : 30, rows = N / cols;
    cell = Math.min(W / cols, H / rows);
    const ox = (W - cell * cols) / 2 + cell / 2, oy = (H - cell * rows) / 2 + cell / 2;
    // the first members sit near the middle of the field and the chapter grows outward from them
    const sx = (cols - 1) * .5, sy = (rows - 1) * .5;
    const order = Array.from({ length: N }, (_, i) => {
      const cx = i % cols, cy = Math.floor(i / cols);
      const d = Math.hypot((cx - sx) / cols, (cy - sy) / rows * (rows / cols) * 1.35);
      return { i, s: d + rand(i) * .13 };
    }).sort((p, q) => p.s - q.s);
    const last = order[order.length - 1].s, first = order[START].s;
    dots = new Array(N); byRank = new Array(N);
    order.forEach(({ i, s: sc }, rank) => {
      const cx = i % cols, cy = Math.floor(i / cols);
      // arrival time across the bloom: by distance from the seed, eased so it starts slow and opens out
      const u = rank < START ? 0 : clamp((sc - first) / Math.max(1e-6, last - first));
      const d: Dot = { x: ox + cx * cell, y: oy + cy * cell, rank, at: rank < START ? -1 : Math.pow(u, .8) * (BLOOM - POP), c: sample(FIELD, rank / N) };
      dots[i] = d; byRank[rank] = d;
    });
  };

  const paint = (now = performance.now()) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const r = Math.max(1.4, cell * .26);
    const el = done ? Infinity : t0 < 0 ? -Infinity : now - t0;
    let busy = false;
    for (const d of dots) {
      let a: number;
      if (d.rank < START) { const at = litAt[d.rank]; a = done ? 1 : at < 0 ? 0 : clamp((now - at) / POP); }
      else a = clamp((el - d.at) / POP);
      if (a <= 0) { ctx.fillStyle = "rgba(255,255,255,.085)"; ctx.beginPath(); ctx.arc(d.x, d.y, r * .72, 0, 6.283); ctx.fill(); continue; }
      if (a < 1) { // just arrived: a short bloom ring
        busy = true;
        ctx.fillStyle = rgb(d.c, (1 - a) * .38); ctx.beginPath(); ctx.arc(d.x, d.y, r * (1 + (1 - a) * 2.2), 0, 6.283); ctx.fill();
      }
      ctx.fillStyle = rgb(d.c, .25 + a * .75); ctx.beginPath(); ctx.arc(d.x, d.y, r * (.72 + a * .28), 0, 6.283); ctx.fill();
    }
    return busy;
  };

  const loop = (now: number) => {
    raf = 0;
    const busy = paint(now);
    if (t0 >= 0 && !done && now - t0 >= BLOOM) { done = true; paint(); const cb = onDone; onDone = null; cb?.(); return; }
    if (busy || (t0 >= 0 && !done)) raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

  layout();
  if ("ResizeObserver" in window) new ResizeObserver(() => { layout(); paint(); }).observe(canvas);
  paint();
  return {
    seedAt: (i) => { const d = byRank[clamp(i, 0, START - 1)]; return d ? [d.x, d.y] : [W / 2, H / 2]; },
    light: (i) => { if (i >= 0 && i < START && litAt[i] < 0) { litAt[i] = performance.now(); kick(); } },
    bloom: (cb) => { if (done) { cb(); return; } onDone = cb; t0 = performance.now(); kick(); },
    full: () => { if (raf) cancelAnimationFrame(raf); raf = 0; done = true; litAt.fill(0); paint(); const cb = onDone; onDone = null; cb?.(); },
  };
}

/* ───────────────────────────── why an ALL chapter: the diagram ───────────────────────────── */
function mountFlow(): void {
  const flow = document.querySelector<HTMLElement>("[data-sc-flow]");
  const svg = flow?.querySelector<SVGSVGElement>(".sc-flow__wires");
  const from = flow?.querySelector<HTMLElement>("[data-sc-from]");
  const to = flow?.querySelector<HTMLElement>("[data-sc-to]");
  const wins = flow?.querySelector<HTMLElement>("[data-sc-wins]");
  const canvas = to?.querySelector<HTMLCanvasElement>(".sc-dots");
  if (!flow || !svg || !from || !to || !wins || !canvas) return;
  const nodes = Array.from(flow.querySelectorAll<HTMLElement>("[data-sc-node]"));
  const field = makeField(canvas);
  if (!field || nodes.length !== 3) return;
  const nodeRGB: RGB[] = nodes.map((n) => (getComputedStyle(n).getPropertyValue("--c-rgb") || "168,85,247").split(",").map((v) => Number(v.trim())) as RGB);

  // the club's twenty people (members, then officers): each one's spot in the drawing, and which support it goes through
  const people = [
    ...Array.from(from.querySelectorAll<SVGCircleElement>(".sc-club__m circle")),
    ...Array.from(from.querySelectorAll<SVGCircleElement>(".sc-club__o circle:not(.sc-club__ring)")),
  ];
  const byY = people.map((c, i) => ({ c, i, y: Number(c.getAttribute("cy")) })).sort((a, b) => a.y - b.y);
  const route = new Array<number>(people.length);
  byY.forEach((p, k) => { route[p.i] = Math.min(2, Math.floor(k / (people.length / 3))); });
  // leave in turns, one from each support's group at a time, so all three wires carry people at once
  const queue: number[] = [];
  const groups = [0, 1, 2].map((k) => byY.filter((p) => route[p.i] === k).map((p) => p.i));
  for (let j = 0; queue.length < people.length; j++) groups.forEach((g) => { if (g[j] !== undefined) queue.push(g[j]); });

  let state: "idle" | "running" | "done" = "idle";
  let horizontal = true;
  type Trip = { d: string; events: Array<{ at: number; hide?: boolean; color?: number; hot?: number }>; to: Pt };
  let trips: Trip[] = [];

  const box = (el: Element) => {
    const f = flow.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { l: r.left - f.left, t: r.top - f.top, r: r.right - f.left, b: r.bottom - f.top, cx: (r.left + r.right) / 2 - f.left, cy: (r.top + r.bottom) / 2 - f.top, w: r.width, h: r.height };
  };
  const len = (d: string) => { const p = document.createElementNS(SVGNS, "path"); p.setAttribute("d", d); measure.appendChild(p); const L = p.getTotalLength(); p.remove(); return L; };
  const measure = document.createElementNS(SVGNS, "g");
  measure.setAttribute("visibility", "hidden");

  const build = () => {
    const F = flow.getBoundingClientRect();
    if (!F.width) return;
    if (!measure.isConnected) svg.appendChild(measure); // paths are measured inside the drawing, never detached
    const A = box(from), B = box(to), Wn = box(wins), N = nodes.map(box);
    horizontal = B.l > A.r;
    svg.setAttribute("viewBox", `0 0 ${f1(F.width)} ${f1(F.height)}`);
    const cv = box(canvas);
    const seedPt = (i: number): Pt => { const [x, y] = field.seedAt(i); return [cv.l + x, cv.t + y]; };
    const personPt = (i: number): Pt => { const r = box(people[i]); return [r.cx, r.cy]; };
    let wires = "", ghosts = "", socks = "", grads = "";
    const sock = (x: number, y: number, col: string) => { socks += `<circle class="sc-sock" cx="${f1(x)}" cy="${f1(y)}" r="4.5" style="color:${col};stroke:${col}"/>`; };
    const colOf = (k: number) => rgb(nodeRGB[k]);
    trips = [];
    // the outcomes: the wire drops from the chapter's box onto their rule, which then draws out both ways
    const capB = B.b;

    if (horizontal) {
      const ex: Pt = [A.r, A.cy];
      N.forEach((n, k) => {
        const inP: Pt = [n.l, n.cy], outP: Pt = [n.r, n.cy], en: Pt = [B.l, B.cy + (k - 1) * 16];
        const dx1 = (inP[0] - ex[0]) * .55, dx2 = (en[0] - outP[0]) * .55;
        const din = `M ${f1(ex[0])} ${f1(ex[1])} C ${f1(ex[0] + dx1)} ${f1(ex[1])}, ${f1(inP[0] - dx1)} ${f1(inP[1])}, ${f1(inP[0])} ${f1(inP[1])}`;
        const dout = `M ${f1(outP[0])} ${f1(outP[1])} C ${f1(outP[0] + dx2)} ${f1(outP[1])}, ${f1(en[0] - dx2)} ${f1(en[1])}, ${f1(en[0])} ${f1(en[1])}`;
        grads += `<linearGradient id="sc-wi${k}" gradientUnits="userSpaceOnUse" x1="${f1(ex[0])}" y1="0" x2="${f1(inP[0])}" y2="0"><stop offset="0" stop-color="rgba(255,255,255,.35)"/><stop offset="1" stop-color="${colOf(k)}"/></linearGradient>`;
        ghosts += `<path class="sc-wire--ghost" d="${din}"/><path class="sc-wire--ghost" d="${dout}"/>`;
        wires += `<path class="sc-wire" data-w="${k}" d="${din}" stroke="url(#sc-wi${k})"/><path class="sc-wire" data-w="${k + 3}" d="${dout}" stroke="${colOf(k)}"/>`;
        sock(inP[0], inP[1], colOf(k)); sock(outP[0], outP[1], colOf(k)); sock(en[0], en[1], colOf(k));
      });
      sock(ex[0], ex[1], "rgba(255,255,255,.5)");
      // each person: out of the club, along its support's wire, through the card (hidden), on to its seed
      people.forEach((_, i) => {
        const k = route[i], n = N[k], p = personPt(i), s = seedPt(i);
        const inP: Pt = [n.l, n.cy], outP: Pt = [n.r, n.cy], en: Pt = [B.l, B.cy + (k - 1) * 16];
        const dx1 = (inP[0] - ex[0]) * .55, dx2 = (en[0] - outP[0]) * .55;
        const s0 = `M ${f1(p[0])} ${f1(p[1])} L ${f1(ex[0])} ${f1(ex[1])}`;
        const s1 = ` C ${f1(ex[0] + dx1)} ${f1(ex[1])}, ${f1(inP[0] - dx1)} ${f1(inP[1])}, ${f1(inP[0])} ${f1(inP[1])}`;
        const s2 = ` L ${f1(outP[0])} ${f1(outP[1])}`;
        const s3 = ` C ${f1(outP[0] + dx2)} ${f1(outP[1])}, ${f1(en[0] - dx2)} ${f1(en[1])}, ${f1(en[0])} ${f1(en[1])} L ${f1(s[0])} ${f1(s[1])}`;
        const L01 = len(s0 + s1), L012 = L01 + (n.r - n.l);
        trips[i] = { d: s0 + s1 + s2 + s3, to: s, events: [{ at: L01, hide: true, hot: k }, { at: L012, hide: false, color: k }] };
      });
      // into the outcomes: straight down from under the chapter's caption
      const x = B.cx;
      wires += `<path class="sc-wire sc-wire--out" data-w="6" d="M ${f1(x)} ${f1(capB)} L ${f1(x)} ${f1(Wn.t)}" stroke="url(#sc-wo)"/>`;
      sock(x, capB, "#a855f7"); sock(x, Wn.t, "#ec4899");
      grads += `<linearGradient id="sc-wo" gradientUnits="userSpaceOnUse" x1="0" y1="${f1(capB)}" x2="0" y2="${f1(Wn.t)}"><stop offset="0" stop-color="#a855f7"/><stop offset="1" stop-color="#ec4899"/></linearGradient>`;
      wins.style.setProperty("--land", `${(((x - Wn.l) / Math.max(1, Wn.w)) * 100).toFixed(1)}%`);
    } else {
      // a phone: one rail down the left, a stop beside each box, the people riding it down
      const rx = Math.max(6, A.l - 14);
      const stops = [A, ...N, B];
      const y0 = A.cy, y1 = Wn.t + 2;
      grads += `<linearGradient id="sc-rail" gradientUnits="userSpaceOnUse" x1="0" y1="${f1(y0)}" x2="0" y2="${f1(B.cy)}"><stop offset="0" stop-color="rgba(255,255,255,.35)"/><stop offset=".22" stop-color="${colOf(0)}"/><stop offset=".55" stop-color="${colOf(1)}"/><stop offset=".85" stop-color="${colOf(2)}"/><stop offset="1" stop-color="#ec4899"/></linearGradient>`;
      const rail = `M ${f1(rx)} ${f1(y0)} L ${f1(rx)} ${f1(y1)}`;
      ghosts += `<path class="sc-wire--ghost" d="${rail}"/>`;
      wires += `<path class="sc-wire" data-w="0" d="${rail}" stroke="url(#sc-rail)"/>`;
      stops.forEach((s, k) => {
        const col = k === 0 ? "rgba(255,255,255,.5)" : k <= 3 ? colOf(k - 1) : "#ec4899";
        ghosts += `<path class="sc-wire--ghost" d="M ${f1(rx)} ${f1(s.cy)} L ${f1(s.l)} ${f1(s.cy)}"/>`;
        wires += `<path class="sc-wire" data-w="${k + 1}" d="M ${f1(rx)} ${f1(s.cy)} L ${f1(s.l)} ${f1(s.cy)}" stroke="${col}"/>`;
        sock(rx, s.cy, col);
      });
      sock(rx, y1, "#ec4899");
      people.forEach((_, i) => {
        const p = personPt(i), s = seedPt(i);
        const d = `M ${f1(p[0])} ${f1(p[1])} L ${f1(A.l)} ${f1(A.cy)} L ${f1(rx)} ${f1(A.cy)} L ${f1(rx)} ${f1(B.cy)} L ${f1(B.l)} ${f1(B.cy)} L ${f1(s[0])} ${f1(s[1])}`;
        const base = Math.hypot(A.l - p[0], A.cy - p[1]) + (A.l - rx);
        trips[i] = { d, to: s, events: N.map((n, k) => ({ at: base + (n.cy - A.cy), color: k, hot: k })) };
      });
      wins.style.setProperty("--land", "0%");
    }

    const drawn = state !== "idle" || REDUCED;
    svg.innerHTML = `<defs>${grads}</defs><g class="sc-ghosts">${ghosts}</g><g class="sc-wires">${wires}</g><g class="sc-socks">${socks}</g><g class="sc-motes"></g>`;
    svg.appendChild(measure);
    svg.querySelectorAll<SVGPathElement>(".sc-wire").forEach((p) => {
      const L = p.getTotalLength();
      p.style.strokeDasharray = `${L} ${L + 1}`;
      p.style.strokeDashoffset = drawn ? "0" : `${L}`;
    });
  };

  const drawWires = (which: (w: number) => boolean, delay: (w: number) => number, ms = 700) => {
    svg.querySelectorAll<SVGPathElement>(".sc-wire").forEach((p) => {
      const w = Number(p.dataset.w);
      if (!which(w)) return;
      p.style.transition = `stroke-dashoffset ${ms}ms cubic-bezier(.6,0,.2,1) ${delay(w)}ms`;
      p.style.strokeDashoffset = "0";
    });
  };

  // the outcomes show once, either when the journey reaches them or when a reader scrolls down to them
  // first (the journey takes about five seconds, and the row shouldn't sit empty while it plays)
  let out = false;
  const showOutcomes = () => {
    if (out) return;
    out = true;
    flow.classList.add("is-out");
    wins.querySelectorAll<HTMLElement>("[data-sc-n]").forEach((el) => countUp(el, 1100));
  };
  const finishAll = () => {
    if (state === "done") return;
    state = "done";
    nodes.forEach((n) => { n.classList.add("is-lit"); n.classList.remove("is-hot"); });
    svg.querySelector(".sc-motes")!.innerHTML = "";
    svg.querySelectorAll<SVGPathElement>(".sc-wire").forEach((p) => { p.style.transition = "none"; p.style.strokeDashoffset = "0"; });
    field.full();
    out = true;
    flow.classList.add("is-wired", "is-full", "is-out");
  };

  const toOutcomes = () => {
    drawWires((w) => horizontal ? w === 6 : false, () => 0, 450);
    window.setTimeout(() => { showOutcomes(); state = "done"; }, horizontal ? 380 : 120);
  };

  const run = () => {
    if (state !== "idle") return;
    state = "running";
    // the wires: into the supports, then out of them to the chapter (a phone: the rail, then each stop)
    if (horizontal) drawWires((w) => w < 6, (w) => (w < 3 ? w * 110 : 320 + (w - 3) * 110));
    else drawWires((w) => w >= 0, (w) => (w === 0 ? 0 : 120 + (w - 1) * 140), 900);
    nodes.forEach((n, k) => window.setTimeout(() => n.classList.add("is-lit"), (horizontal ? 480 : 380) + k * 150));
    window.setTimeout(() => flow.classList.add("is-wired"), 700);
    window.setTimeout(travel, 760);
  };

  // the twenty travel: one rAF loop moves every mote along its trip
  const travel = () => {
    if (state !== "running") return;
    const motes = svg.querySelector<SVGGElement>(".sc-motes")!;
    const DUR = 1450, GAP = 52;
    const t0 = performance.now();
    const ms = trips.map((tr, i) => {
      const path = document.createElementNS(SVGNS, "path"); path.setAttribute("d", tr.d); measure.appendChild(path);
      const c = document.createElementNS(SVGNS, "circle"); c.setAttribute("r", "3.8"); c.setAttribute("class", "sc-mote"); c.setAttribute("fill", "rgba(255,255,255,.92)"); c.setAttribute("opacity", "0");
      motes.appendChild(c);
      return { i, path, L: path.getTotalLength(), c, start: queue.indexOf(i) * GAP, ev: 0, landed: false, hidden: false };
    });
    const ease = (t: number) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const step = (now: number) => {
      if (state !== "running") return;
      let left = 0;
      for (const m of ms) {
        if (m.landed) continue;
        left++;
        const t = (now - t0 - m.start) / DUR;
        if (t <= 0) continue;
        if (t >= 1) {
          m.landed = true; m.c.remove(); m.path.remove();
          field.light(m.i);
          continue;
        }
        if (m.ev === 0) people[m.i].classList.add("is-gone");
        const l = ease(t) * m.L;
        const evs = trips[m.i].events;
        while (m.ev < evs.length && l >= evs[m.ev].at) {
          const e = evs[m.ev++];
          if (e.hide !== undefined) m.hidden = e.hide;
          if (e.color !== undefined) m.c.setAttribute("fill", rgb(nodeRGB[e.color]));
          if (e.hot !== undefined) { const n = nodes[e.hot]; n.classList.add("is-hot"); window.setTimeout(() => n.classList.remove("is-hot"), 260); }
        }
        const q = m.path.getPointAtLength(l);
        m.c.setAttribute("cx", f1(q.x)); m.c.setAttribute("cy", f1(q.y));
        const fadeIn = clamp(t / .06), fadeOut = clamp((1 - t) / .05);
        m.c.setAttribute("opacity", m.hidden ? "0" : (Math.min(fadeIn, fadeOut)).toFixed(2));
      }
      if (left) { requestAnimationFrame(step); return; }
      people.forEach((p) => p.classList.remove("is-gone"));
      // all twenty are in: the chapter grows to 600, the meter's "→ 600+" lands with the last of them
      window.setTimeout(() => {
        window.setTimeout(() => flow.classList.add("is-full"), 1250);
        field.bloom(() => { flow.classList.add("is-full"); window.setTimeout(toOutcomes, 120); });
      }, 180);
    };
    requestAnimationFrame(step);
  };

  build();
  let raf = 0;
  const rebuild = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (state === "running") finishAll(); // a resize mid-journey: land everyone at once rather than redraw under them
      build();
    });
  };
  if (typeof ResizeObserver === "function") new ResizeObserver(rebuild).observe(flow);
  else addEventListener("resize", rebuild);
  // the canvas sizes itself after the fonts settle the boxes, so measure again once they're in
  document.fonts?.ready.then(() => { if (state === "idle") build(); });

  if (REDUCED || !("IntersectionObserver" in window)) { finishAll(); return; }
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { io.disconnect(); build(); requestAnimationFrame(run); }
  }, { threshold: .38 });
  io.observe(flow);
  const ioWins = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { ioWins.disconnect(); window.setTimeout(showOutcomes, 250); }
  }, { threshold: .6 });
  ioWins.observe(wins);
  // a tab hidden mid-journey would stall rAF and leave it half done: just finish
  document.addEventListener("visibilitychange", () => { if (document.hidden && state === "running") finishAll(); });
}

/* ───────────────────────────── connections: Direct Supply, and what its director said ───────────────────────────── */
function mountCompanies(): void {
  const co = document.querySelector<HTMLElement>("[data-sc-co]");
  const svg = co?.querySelector<SVGSVGElement>(".sc-co__arrow");
  const ds = co?.querySelector<HTMLElement>("[data-sc-ds]");
  const q = co?.querySelector<HTMLElement>("[data-sc-q]");
  if (!co || !svg || !ds || !q) return;
  let on = false;
  const build = () => {
    const C = co.getBoundingClientRect(), D = ds.getBoundingClientRect(), Q = q.getBoundingClientRect();
    if (!C.width) return;
    const x = (v: number) => v - C.left, y = (v: number) => v - C.top;
    svg.setAttribute("viewBox", `0 0 ${f1(C.width)} ${f1(C.height)}`);
    let d: string, head: string, a: Pt, b: Pt;
    if (Q.left > D.right) {
      a = [x(D.right) + 8, y(D.top + D.height / 2)];
      b = [x(Q.left) - 12, clamp(a[1], y(Q.top) + 48, y(Q.bottom) - 48)];
      const dx = (b[0] - a[0]) * .5;
      d = `M ${f1(a[0])} ${f1(a[1])} C ${f1(a[0] + dx)} ${f1(a[1])}, ${f1(b[0] - dx)} ${f1(b[1])}, ${f1(b[0])} ${f1(b[1])}`;
      head = `M ${f1(b[0] - 9)} ${f1(b[1] - 7)} L ${f1(b[0])} ${f1(b[1])} L ${f1(b[0] - 9)} ${f1(b[1] + 7)}`;
    } else {
      a = [x(D.left + D.width / 2), y(D.bottom) + 8];
      b = [clamp(a[0], x(Q.left) + 48, x(Q.right) - 48), y(Q.top) - 12];
      const dy = (b[1] - a[1]) * .5;
      d = `M ${f1(a[0])} ${f1(a[1])} C ${f1(a[0])} ${f1(a[1] + dy)}, ${f1(b[0])} ${f1(b[1] - dy)}, ${f1(b[0])} ${f1(b[1])}`;
      head = `M ${f1(b[0] - 7)} ${f1(b[1] - 9)} L ${f1(b[0])} ${f1(b[1])} L ${f1(b[0] + 7)} ${f1(b[1] - 9)}`;
    }
    svg.innerHTML = `<defs><linearGradient id="sc-co-g" gradientUnits="userSpaceOnUse" x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}"><stop offset="0" stop-color="#3898ec"/><stop offset="1" stop-color="#a855f7"/></linearGradient></defs>`
      + `<circle cx="${f1(a[0])}" cy="${f1(a[1])}" r="4" fill="#3898ec"/><path class="sc-co__line" d="${d}" stroke="url(#sc-co-g)"/><path class="sc-co__head" d="${head}" stroke="#a855f7"/>`;
    const line = svg.querySelector<SVGPathElement>(".sc-co__line")!;
    const L = line.getTotalLength();
    line.style.strokeDasharray = `${L} ${L + 1}`;
    line.style.strokeDashoffset = on || REDUCED ? "0" : `${L}`;
  };
  const go = () => {
    if (on) return;
    on = true;
    co.classList.add("is-ds");
    const line = svg.querySelector<SVGPathElement>(".sc-co__line");
    if (line && !REDUCED) { line.style.transition = "stroke-dashoffset .95s cubic-bezier(.6,0,.2,1) .25s"; line.style.strokeDashoffset = "0"; }
    window.setTimeout(() => {
      co.classList.add("is-on");
      co.querySelectorAll<HTMLElement>("[data-sc-n]").forEach((el) => countUp(el, 1000));
    }, REDUCED ? 0 : 1050);
  };
  build();
  if (typeof ResizeObserver === "function") new ResizeObserver(() => build()).observe(co);
  else addEventListener("resize", build);
  if (REDUCED || !("IntersectionObserver" in window)) { go(); return; }
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); build(); go(); } }, { threshold: .45 });
  io.observe(co);
}

/* ───────────────────────────── tracking: the dashboard scene assembles itself ───────────────────────────── */
function mountDesk(): void {
  const desk = document.querySelector<HTMLElement>("[data-sc-desk]");
  if (!desk) return;
  // below 1228px the 1180 x 610 scene shrinks as one piece, so nothing in it moves relative to anything else
  const fit = () => desk.style.setProperty("--k", Math.min(1, desk.clientWidth / 1180).toFixed(4));
  fit();
  if (typeof ResizeObserver === "function") new ResizeObserver(fit).observe(desk);
  else addEventListener("resize", fit);
  const go = () => { desk.classList.add("is-in"); desk.querySelectorAll(".mockwrap").forEach((m) => m.classList.add("in")); };
  if (REDUCED || !("IntersectionObserver" in window)) { go(); return; }
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { go(); io.disconnect(); } }, { threshold: .28 });
  io.observe(desk);
}

/* ───────────────────────────── spreading: live chapters, wired back to the founding chapter ───────────────────────────── */
type Place = { re: RegExp; at: [number, number]; key?: "home" | "berkeley" | "ncstate" };
/** Where each chapter's school is, matched on the university name the dashboard returns. A chapter
 *  the list doesn't know yet simply isn't drawn. Outside the lower 48 isn't drawn either. */
const PLACES: Place[] = [
  { re: /milwaukee school of engineering|\bmsoe\b/i, at: [-87.908, 43.044], key: "home" },
  { re: /california,?\s*berkeley|\buc\s*berkeley\b/i, at: [-122.259, 37.872], key: "berkeley" },
  { re: /nc state|north carolina state/i, at: [-78.672, 35.785], key: "ncstate" },
  { re: /winona/i, at: [-91.645, 44.047] },
  { re: /rose-hulman/i, at: [-87.322, 39.483] },
  { re: /platteville/i, at: [-90.478, 42.734] },
  { re: /\b(?:uw|wisconsin)[\s,–-]*madison\b/i, at: [-89.401, 43.075] },
  { re: /illinois tech|illinois institute of technology/i, at: [-87.627, 41.835] },
  { re: /\biona\b/i, at: [-73.787, 40.927] },
  { re: /university of florida/i, at: [-82.346, 29.646] },
];
const FALLBACK = ["Milwaukee School of Engineering", "University of California, Berkeley", "NC State University"];
/** Rough outlines of the Great Lakes' US waters, so Lake Michigan isn't drawn as land at 1:110m. */
const LAKES: Array<Array<[number, number]>> = [
  [[-87.8, 41.62], [-87.2, 41.62], [-86.6, 41.85], [-86.25, 42.4], [-86.2, 43.1], [-86.45, 43.9], [-86.25, 44.6], [-85.6, 45.15], [-85.0, 45.75], [-85.6, 45.95], [-86.6, 45.85], [-87.15, 45.35], [-87.6, 44.75], [-87.55, 44.2], [-87.75, 43.6], [-87.85, 42.9], [-87.8, 42.2]],
  [[-92.0, 46.7], [-91.0, 46.95], [-90.1, 46.75], [-88.5, 47.1], [-87.6, 46.85], [-86.2, 46.65], [-84.9, 46.7], [-84.6, 46.95], [-86.5, 47.5], [-89.0, 47.95], [-91.0, 47.6]],
  [[-84.7, 45.85], [-83.6, 45.8], [-82.5, 45.3], [-82.4, 44.2], [-82.5, 43.1], [-83.4, 43.95], [-83.9, 43.95], [-83.4, 44.9], [-84.2, 45.5]],
  [[-83.45, 41.75], [-82.5, 41.4], [-81.2, 41.75], [-80.1, 42.15], [-78.9, 42.8], [-79.6, 42.4], [-81.4, 42.1], [-83.1, 42.0]],
];
function inPoly([x, y]: [number, number], poly: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

async function liveSchools(): Promise<string[]> {
  try {
    const ctl = new AbortController(); const t = window.setTimeout(() => ctl.abort(), 5000);
    const res = await fetch("https://dashboard.all-ai-network.org/api/public/network-stats", { headers: { Accept: "application/json" }, signal: ctl.signal });
    window.clearTimeout(t);
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json() as { chapters?: Array<{ university?: string; name?: string }> };
    const list = (data.chapters ?? []).map((c) => `${c.university ?? ""} ${c.name ?? ""}`.trim()).filter(Boolean);
    return list.length ? list : FALLBACK;
  } catch { return FALLBACK; }
}

async function mountMap(): Promise<void> {
  const fig = document.querySelector<HTMLElement>("[data-sc-map]");
  const svg = fig?.querySelector<SVGSVGElement>("svg");
  if (!fig || !svg) return;
  const [topo, schools] = await Promise.all([
    fetch("./public/world-110m.json").then((r) => r.json() as Promise<Topology>).catch(() => null),
    liveSchools(),
  ]);
  // the frame holds the map's space while this loads (aud-schools.css); with no land to draw, give it back
  const giveUp = () => { svg.style.display = "none"; };
  if (!topo) { giveUp(); return; }
  const countries = feature(topo, topo.objects.countries as GeometryCollection) as unknown as GeoJSON.FeatureCollection;
  const usa = countries.features.find((f) => String(f.id) === "840");
  if (!usa || usa.geometry.type !== "MultiPolygon") { giveUp(); return; }
  // the lower 48 only: Alaska and Hawaii would shrink the map, and no chapter is there yet
  const lower48: GeoJSON.Feature = { type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: (usa.geometry as GeoJSON.MultiPolygon).coordinates.filter((poly) => {
    const ring = poly[0]; const lon = ring.reduce((s, p) => s + p[0], 0) / ring.length, lat = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    return lon > -126 && lon < -65 && lat > 23 && lat < 50;
  }) } };
  const VW = 960, VH = 560;
  const proj = geoAlbers().fitExtent([[24, 30], [VW - 24, VH - 24]], lower48);

  // land, as a field of dots
  const STEP = 10.5;
  let land = "";
  let x0 = VW, x1 = 0, y0 = VH, y1 = 0; // the land's own bounds, for the phone crop
  for (let y = STEP / 2; y < VH; y += STEP) {
    for (let x = STEP / 2; x < VW; x += STEP) {
      const ll = proj.invert?.([x, y]);
      if (!ll || !geoContains(lower48, ll)) continue;
      if (LAKES.some((l) => inPoly(ll as [number, number], l))) continue;
      land += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.1"/>`;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }

  // chapters
  type Pin = { x: number; y: number; key?: Place["key"] };
  const seen = new Set<Place>();
  const pins: Pin[] = [];
  schools.forEach((s) => {
    const p = PLACES.find((q) => q.re.test(s));
    if (!p || seen.has(p)) return; seen.add(p);
    const xy = proj(p.at); if (!xy) return;
    pins.push({ x: xy[0], y: xy[1], key: p.key });
  });
  let home = pins.find((p) => p.key === "home");
  if (!home) { const xy = proj(PLACES[0].at)!; home = { x: xy[0], y: xy[1], key: "home" }; pins.unshift(home); }
  const away = pins.filter((p) => p !== home).sort((a, b) => Math.hypot(a.x - home!.x, a.y - home!.y) - Math.hypot(b.x - home!.x, b.y - home!.y));

  const arc = (b: Pin) => {
    const a = home!; const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; const d = Math.hypot(b.x - a.x, b.y - a.y);
    return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${mx.toFixed(1)} ${(my - d * .32 - 6).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  };
  // labels and pins are drawn in map units, so on a phone they are scaled up to stay readable
  const scaleNow = () => clamp(640 / Math.max(1, fig.clientWidth), 1, 2);
  let K = scaleNow(), played = false;
  // a redraw after the pins have landed (a resize) shows them still: the ripple belongs to the landing
  const pin = (p: Pin, k: number) => {
    const r = (p.key === "home" ? 7 : 5.5) * Math.sqrt(K), hr = (p.key === "home" ? 14 : 10) * Math.sqrt(K);
    return `<g class="sc-pin${p.key === "home" ? " sc-pin--home" : ""}${played ? " is-on" : ""}" data-k="${k}">${played ? "" : `<circle class="sc-pin__halo" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${hr.toFixed(1)}"/>`}<circle class="sc-pin__dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r.toFixed(1)}" style="stroke-width:${(3 * Math.sqrt(K)).toFixed(1)}"/></g>`;
  };
  const label = (p: Pin | undefined, text: string, sub: string, dx: number, dy: number, anchor = "start") => {
    if (!p) return "";
    const x = (p.x + dx * K).toFixed(1), y = (p.y + dy * K).toFixed(1);
    const subSize = (K > 1.4 ? 14 : 12) * K; // phones: the mono sub-labels stay readable
    return `<text class="sc-lbl${played ? " is-on" : ""}" x="${x}" y="${y}" text-anchor="${anchor}" style="font-size:${(18 * K).toFixed(1)}px;stroke-width:${(6 * K).toFixed(1)}px">${text}<tspan class="sc-lbl__sub" x="${x}" dy="${(19 * K).toFixed(1)}" style="font-size:${subSize.toFixed(1)}px">${sub}</tspan></text>`;
  };
  const byKey = (k: Place["key"]) => pins.find((p) => p.key === k);
  const nc = byKey("ncstate");
  const marks = () => `<g class="sc-pins">${pin(home!, 0)}${away.map((p, k) => pin(p, k + 1)).join("")}</g>`
    + `<g class="sc-lbls">${label(home, "Founding chapter", "Milwaukee, WI", -16, 38, "end")}`
    + label(byKey("berkeley"), "UC Berkeley", "Berkeley, CA", 4, 30)
    + (K > 1.4 ? label(nc, "NC State", "Raleigh, NC", -5, 24) : label(nc, "NC State", "Raleigh, NC", 16, 6)) + `</g>`;

  const grads = away.map((p, k) => `<linearGradient id="sc-arc-g${k}" gradientUnits="userSpaceOnUse" x1="${home!.x.toFixed(1)}" y1="${home!.y.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}"><stop offset="0" stop-color="#a855f7"/><stop offset=".6" stop-color="#d946ef"/><stop offset="1" stop-color="#ec4899"/></linearGradient>`).join("");
  // On a phone the full 960-wide frame leaves empty margins either side of the lower 48: crop the view to
  // the land (plus room on the right for the NC State label) so the whole map draws about 10% larger.
  const frame = () => {
    if (fig.clientWidth >= 600) { svg.setAttribute("viewBox", `0 0 ${VW} ${VH}`); return; }
    const l = x0 - 26, w = Math.min(VW, x1 + 58) - l, h = Math.max(w * VH / VW, y1 - y0 + 24);
    svg.setAttribute("viewBox", `${l.toFixed(0)} ${(y0 - 12).toFixed(0)} ${w.toFixed(0)} ${h.toFixed(0)}`);
  };
  frame();
  svg.innerHTML = `<defs>${grads}</defs>`
    + `<g class="sc-land">${land}</g>`
    + `<g class="sc-arcs">${away.map((p, k) => `<path class="sc-arc" data-k="${k}" d="${arc(p)}" stroke="url(#sc-arc-g${k})" style="stroke-width:${(1.8 * Math.sqrt(K)).toFixed(2)}"/>`).join("")}</g>`
    + `<g class="sc-marks">${marks()}</g>`;
  const marksG = svg.querySelector<SVGGElement>(".sc-marks")!;
  const arcs = Array.from(svg.querySelectorAll<SVGPathElement>(".sc-arc"));
  arcs.forEach((p) => { const L = p.getTotalLength(); p.style.strokeDasharray = `${L}`; p.style.strokeDashoffset = REDUCED ? "0" : `${L}`; });
  window.addEventListener("resize", () => {
    frame();
    const k = scaleNow(); if (Math.abs(k - K) < .12) return;
    K = k; marksG.innerHTML = marks();
    arcs.forEach((p) => { p.style.strokeWidth = (1.8 * Math.sqrt(K)).toFixed(2); });
  });
  const play = () => {
    const pinEls = Array.from(svg.querySelectorAll<SVGGElement>(".sc-pin"));
    const labels = Array.from(svg.querySelectorAll<SVGTextElement>(".sc-lbl"));
    fig.classList.add("is-on");
    pinEls[0]?.classList.add("is-on");
    labels[0]?.classList.add("is-on");
    arcs.forEach((p, k) => {
      const delay = REDUCED ? 0 : 300 + k * 260;
      p.style.transition = REDUCED ? "none" : `stroke-dashoffset 1.1s cubic-bezier(.6,0,.2,1) ${delay}ms`;
      p.style.strokeDashoffset = "0";
      window.setTimeout(() => svg.querySelectorAll<SVGGElement>(".sc-pin")[k + 1]?.classList.add("is-on"), REDUCED ? 0 : delay + 950);
    });
    window.setTimeout(() => { played = true; svg.querySelectorAll(".sc-pin, .sc-lbl").forEach((l) => l.classList.add("is-on")); }, REDUCED ? 0 : 300 + arcs.length * 260 + 900);
  };
  if (REDUCED || !("IntersectionObserver" in window)) { play(); return; }
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { play(); io.disconnect(); } }, { threshold: .35 });
  io.observe(fig);
}

/* ───────────────────────────── close: the hero's footage, held to its audience shots ───────────────────────────── */
/** The close reuses the hero's clip (one file, already cached) but plays only from data-sc-seg on: the Q&A,
 *  the room, the packed hall. data-sc-seg is a cut in the clip, so going back to it is a hard cut like every
 *  other shot change. The browser's own loop would go back to the hero's whiteboard, so this loops by hand.
 *  Under reduced motion it never plays and rests on one frame of the packed hall (data-sc-still). */
function mountCloseLoop(): void {
  const v = document.querySelector<HTMLVideoElement>("video[data-sc-seg]");
  if (!v) return;
  const SEG = Number(v.dataset.scSeg) || 0;
  const STILL = Number(v.dataset.scStill) || SEG;
  v.loop = false; // mountLoops (run first) turns loop on for every [data-loop]
  const ready = () => v.classList.add("is-ready");
  if (REDUCED) {
    const still = () => { v.currentTime = STILL; };
    v.addEventListener("seeked", ready, { once: true });
    if (v.readyState >= 1) still(); else v.addEventListener("loadedmetadata", still, { once: true });
    return;
  }
  const toSeg = () => { if (v.readyState >= 1 && (v.ended || v.currentTime < SEG - .05)) v.currentTime = SEG; };
  v.addEventListener("seeked", () => { if (v.currentTime >= SEG - .05) ready(); });
  v.addEventListener("loadedmetadata", toSeg);
  v.addEventListener("play", toSeg); // play() on an ended video rewinds it to 0 first
  v.addEventListener("ended", () => {
    v.currentTime = SEG;
    if ("loop" in v.dataset && !document.hidden) void v.play().catch(() => {});
  });
  toSeg();
}

/* ───────────────────────────── go ───────────────────────────── */
splitHeadline();
document.addEventListener("DOMContentLoaded", () => {
  mountLoops();
  mountCloseLoop();
  mountFilmButtons();
  mountFlow();
  mountCompanies();
  mountDesk();
  void mountMap();
});
