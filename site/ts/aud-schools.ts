/**
 * aud-schools.ts — the Schools page (schools.html, styles in aud-schools.css).
 *
 * Reveals, count-ups and tilt come from page.ts; silent loops and the film dialog from film-loop.ts;
 * the five-weeks film from weeks-film.ts. This file adds what is particular to the page:
 *
 *   • the hero headline, arriving a word at a time (the em words each carry their slice of the gradient)
 *   • the hero's Lab footage, looped past the one shot whose screen names a student team
 *   • the three campus pictures, wired down into the outcomes panel by lines that draw themselves
 *   • the founding chapter's growth: a field of 600 members. It shows only the two counts we have,
 *     20 in 2020 and 600+ now: twenty lit, then one bloom to all 600 when it comes into view
 *   • the five-weeks film, held to its first chapter (Week 0): the film's own intro card carries
 *     growth figures that aren't the page's, so it is never shown; on phones a week opens it full screen
 *   • the dashboard scene, assembling itself when it scrolls in, and scaled as one piece on narrower screens
 *   • the map: live chapters from the dashboard's public endpoint, each wired back to the founding chapter
 *   • the close: the hero's Lab footage again, held to its audience shots (one file, looped by hand)
 *
 * Every piece shows its end state under prefers-reduced-motion, and the page reads in full without JS.
 */
import "./page";
import { mountLoops, mountFilmButtons } from "./film-loop";
import { mountWeeksFilm } from "./weeks-film";
import { geoAlbers, geoContains } from "d3";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
document.documentElement.classList.add("sc-js");
// page.ts counts every [data-count] up from zero, even under reduced motion. The HTML already holds the
// final figures, so here they simply stay put (this runs before page.ts's DOMContentLoaded handler).
if (REDUCED) document.querySelectorAll("main [data-count], section [data-count]").forEach((el) => el.removeAttribute("data-count"));

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** The brand gradient, violet to pink, as stops we can sample. */
const GRAD: Array<[number, [number, number, number]]> = [[0, [192, 132, 252]], [.42, [168, 85, 247]], [1, [236, 72, 153]]];
/** Cyan → violet → pink for the member field: the earliest members cyan, the newest pink. */
const FIELD: Array<[number, [number, number, number]]> = [[0, [34, 211, 238]], [.5, [168, 85, 247]], [1, [236, 72, 153]]];
function sample(stops: typeof GRAD, t: number): [number, number, number] {
  t = clamp(t);
  for (let i = 1; i < stops.length; i++) {
    const [t1, c1] = stops[i], [t0, c0] = stops[i - 1];
    if (t <= t1) { const k = (t - t0) / (t1 - t0); return [0, 1, 2].map((j) => Math.round(c0[j] + (c1[j] - c0[j]) * k)) as [number, number, number]; }
  }
  return stops[stops.length - 1][1];
}
const rgb = (c: [number, number, number], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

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
      // each em word gets its own slice of the gradient, so the whole phrase still reads as one sweep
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

/* ───────────────────────────── campus: three pictures wired down into the outcomes ───────────────────────────── */
function mountWires(): void {
  const web = document.querySelector<HTMLElement>("[data-sc-web]");
  const svg = web?.querySelector<SVGSVGElement>(".sc-wires");
  const hub = web?.querySelector<HTMLElement>("[data-sc-hub]");
  const list = web?.querySelector<HTMLElement>(".sc-pills");
  if (!web || !svg || !hub || !list) return;
  const nodes = Array.from(web.querySelectorAll<HTMLElement>("[data-sc-node]"));
  let drawn = false;

  // offsets, not bounding boxes: the reveal and hover transforms would otherwise bend the wires
  const build = () => {
    if (getComputedStyle(svg).display === "none") return;
    const W = web.offsetWidth, Hh = web.offsetHeight;
    const ex = hub.offsetLeft + hub.offsetWidth / 2, ey = hub.offsetTop - 1;
    const starts = nodes.map((n) => [list.offsetLeft + n.offsetLeft + n.offsetWidth / 2, list.offsetTop + n.offsetTop + n.offsetHeight + 1] as [number, number]);
    svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`);
    const paths = starts.map(([sx, sy], k) => {
      const dy = (ey - sy) * .62;
      const mx = ex + (k - (starts.length - 1) / 2) * 16; // the wires arrive a little apart, then meet at the socket
      return `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${sx.toFixed(1)} ${(sy + dy).toFixed(1)}, ${mx.toFixed(1)} ${(ey - dy).toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    });
    const y0 = starts[0]?.[1] ?? 0;
    svg.innerHTML = `<defs><linearGradient id="sc-wire-g" gradientUnits="userSpaceOnUse" x1="0" y1="${y0.toFixed(0)}" x2="0" y2="${ey.toFixed(0)}"><stop offset="0" stop-color="#22d3ee"/><stop offset=".55" stop-color="#a855f7"/><stop offset="1" stop-color="#ec4899"/></linearGradient></defs>`
      + paths.map((d) => `<path class="sc-wire--ghost" d="${d}"/>`).join("")
      + paths.map((d, k) => `<path class="sc-wire" data-k="${k}" d="${d}"/>`).join("")
      + (REDUCED ? "" : paths.map((d, k) => `<circle class="sc-spark" r="3.2" opacity="0"><animateMotion dur="2.4s" begin="${(1.6 + k * .6).toFixed(1)}s" repeatCount="indefinite" path="${d}" keyPoints="0;1" keyTimes="0;1" calcMode="linear"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.1;.85;1" dur="2.4s" begin="${(1.6 + k * .6).toFixed(1)}s" repeatCount="indefinite"/></circle>`).join(""))
      + starts.map(([sx, sy]) => `<circle class="sc-sock" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="5"/>`).join("");
    svg.querySelectorAll<SVGPathElement>(".sc-wire").forEach((p, k) => {
      const len = p.getTotalLength();
      p.style.strokeDasharray = `${len}`;
      p.style.strokeDashoffset = drawn || REDUCED ? "0" : `${len}`;
      p.style.transition = drawn || REDUCED ? "none" : `stroke-dashoffset 1.1s cubic-bezier(.6,0,.2,1) ${(k * .18).toFixed(2)}s`;
    });
  };
  const draw = () => {
    if (drawn) return;
    drawn = true;
    svg.querySelectorAll<SVGPathElement>(".sc-wire").forEach((p) => { p.style.strokeDashoffset = "0"; });
    window.setTimeout(() => web.classList.add("is-wired"), REDUCED ? 0 : 900);
  };
  build();
  if (typeof ResizeObserver === "function") new ResizeObserver(() => build()).observe(web);
  else addEventListener("resize", build);
  if (REDUCED || !("IntersectionObserver" in window)) { draw(); return; }
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { requestAnimationFrame(() => requestAnimationFrame(draw)); io.disconnect(); }
  }, { threshold: .3 });
  io.observe(hub);
}

/* ───────────────────────────── growth: twenty members, then 600, once ───────────────────────────── */
function mountGrowth(): void {
  const root = document.querySelector<HTMLElement>("[data-sc-grow]");
  const canvas = root?.querySelector<HTMLCanvasElement>(".sc-dots");
  const field = root?.querySelector<HTMLElement>(".sc-field");
  if (!root || !canvas || !field) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const N = 600, START = 20;
  const HOLD = 400, BLOOM = 1600, POP = 420; // ms: the twenty alone, the spread to 600, each dot's own arrival
  type Dot = { x: number; y: number; rank: number; at: number; c: [number, number, number] };
  let dots: Dot[] = [], W = 0, H = 0, dpr = 1, cell = 10;
  let t0 = -1, done = REDUCED, raf = 0;

  // a fixed pseudo-random order, so the field grows the same way every visit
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
    dots = new Array(N);
    order.forEach(({ i, s: sc }, rank) => {
      const cx = i % cols, cy = Math.floor(i / cols);
      // arrival time across the bloom: by distance from the seed, eased so it starts slow and opens out
      const u = rank < START ? 0 : clamp((sc - first) / Math.max(1e-6, last - first));
      dots[i] = { x: ox + cx * cell, y: oy + cy * cell, rank, at: rank < START ? -1 : HOLD + Math.pow(u, .8) * (BLOOM - POP), c: sample(FIELD, rank / N) };
    });
  };

  const paint = (now = performance.now()) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const r = Math.max(1.4, cell * .26);
    const el = done ? Infinity : t0 < 0 ? -Infinity : now - t0;
    for (const d of dots) {
      const a = d.at < 0 ? 1 : clamp((el - d.at) / POP);
      if (a <= 0) { ctx.fillStyle = "rgba(255,255,255,.085)"; ctx.beginPath(); ctx.arc(d.x, d.y, r * .72, 0, 6.283); ctx.fill(); continue; }
      if (a < 1) { // just arrived: a short bloom ring
        ctx.fillStyle = rgb(d.c, (1 - a) * .38); ctx.beginPath(); ctx.arc(d.x, d.y, r * (1 + (1 - a) * 2.2), 0, 6.283); ctx.fill();
      }
      ctx.fillStyle = rgb(d.c, .25 + a * .75); ctx.beginPath(); ctx.arc(d.x, d.y, r * (.72 + a * .28), 0, 6.283); ctx.fill();
    }
  };

  const finish = () => { done = true; root.classList.add("is-full"); paint(); };
  const frame = (now: number) => {
    raf = 0;
    paint(now);
    if (now - t0 >= HOLD + BLOOM) { finish(); return; }
    raf = requestAnimationFrame(frame);
  };
  const start = () => {
    if (t0 >= 0 || done) return;
    t0 = performance.now();
    raf = requestAnimationFrame(frame);
    // the meter's "→ 600+" lands as the last dots do, as one event
    window.setTimeout(() => root.classList.add("is-full"), HOLD + BLOOM - 250);
  };

  layout();
  if ("ResizeObserver" in window) new ResizeObserver(() => { layout(); paint(); }).observe(canvas);
  if (REDUCED || !("IntersectionObserver" in window)) { finish(); return; }
  paint();
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { io.disconnect(); start(); }
  }, { threshold: .4 });
  io.observe(field);
  // a tab hidden mid-bloom would stall rAF and leave it half grown: just finish
  document.addEventListener("visibilitychange", () => { if (document.hidden && t0 >= 0 && !done) { if (raf) cancelAnimationFrame(raf); raf = 0; finish(); } });
}

/* ───────────────────────────── five weeks: hold the film to Week 0 onward; full screen on phones ───────────────────────────── */
/** The film opens on a 21-second intro card with growth figures of its own (a different start year and
 *  total from the brief's 20 → 600+ since 2020). This page starts it at Week 0 and never lets it back
 *  before that: the source carries #t=, and any seek or "Watch again" that lands earlier is sent on. */
function holdWeeksFilm(): void {
  const video = document.querySelector<HTMLVideoElement>("[data-weeks-film] video[data-sc-from]");
  if (!video) return;
  const FROM = Number(video.dataset.scFrom) || 0;
  const hold = () => { if (video.readyState >= 1 && video.currentTime < FROM - .05) video.currentTime = FROM; };
  ["loadedmetadata", "seeking", "play", "timeupdate"].forEach((ev) => video.addEventListener(ev, hold));
}

/** A phone frame is ~350px wide and the film's captions are ~8px tall there: a week, or a tap that
 *  starts it, opens the film full screen so it can be read (landscape where the browser allows). */
function phoneFullscreenFilm(): void {
  const root = document.querySelector<HTMLElement>("[data-weeks-film]");
  const video = root?.querySelector<HTMLVideoElement>("video");
  if (!root || !video) return;
  const phone = matchMedia("(max-width: 600px)");
  type FsVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void; webkitSupportsFullscreen?: boolean };
  const v = video as FsVideo;
  const go = () => {
    if (!phone.matches || video.paused || document.fullscreenElement) return;
    const lock = () => { const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }; o?.lock?.("landscape").catch(() => {}); };
    const ios = () => { try { v.webkitEnterFullscreen?.(); } catch { /* not ready yet: it still plays inline */ } };
    if (typeof video.requestFullscreen === "function") video.requestFullscreen().then(lock).catch(ios);
    else ios();
  };
  // these run after weeks-film.ts's own handlers (mounted first), which have already seeked and called play()
  root.querySelectorAll("a[data-from], [data-weeks-hit]").forEach((el) => el.addEventListener("click", go));
}

/* ───────────────────────────── tools: the dashboard scene assembles itself ───────────────────────────── */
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
  const pin = (p: Pin, k: number) => {
    const r = (p.key === "home" ? 7 : 5.5) * Math.sqrt(K), hr = (p.key === "home" ? 14 : 10) * Math.sqrt(K);
    return `<g class="sc-pin${p.key === "home" ? " sc-pin--home" : ""}${played ? " is-on" : ""}" data-k="${k}" style="--hd:${(k * .35).toFixed(2)}s"><circle class="sc-pin__halo" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${hr.toFixed(1)}"/><circle class="sc-pin__dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r.toFixed(1)}" style="stroke-width:${(3 * Math.sqrt(K)).toFixed(1)}"/></g>`;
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
  holdWeeksFilm();
  mountWeeksFilm();
  phoneFullscreenFilm();
  mountWires();
  mountGrowth();
  mountDesk();
  void mountMap();
});
