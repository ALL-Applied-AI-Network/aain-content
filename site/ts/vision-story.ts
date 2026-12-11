/**
 * vision-story.ts — "Where ALL Is Going" (vision.html): the vision told as one scroll film.
 *
 * Reveals, the scroll rail, tilt and the résumé deck come from page.ts / fx.ts; silent loops and the
 * Lab film's player from film-loop.ts; logo files and sizes from hired.ts. This file adds the scenes
 * that are particular to the vision:
 *
 *   [data-vs-words]   the opening line arrives word by word, like a film's title card
 *   [data-vs-reel]    the opening's silent clips dissolve one into the next
 *   [data-vs-wires]   nodes joined by wires that draw themselves, with light running along them
 *   [data-vs-ba]      a frame that wipes from a "before" drawing to the real "after" as it scrolls by;
 *                     the students' "before" is the résumé deck ([data-vs-bdeck]) counting 116 → 244
 *   [data-vs-people]  the founding chapter as a field of 600 people that fills from the first 20
 *   [data-vs-map]     a U.S. tile map that steps through the plan's three goal frames (Pilot 2027,
 *                     Scale 2028, 2031) while the section is pinned; every number shown is a goal
 *   [data-vs-share]   the close's link card: copies the page's address (shares it, on a phone)
 *   [data-vs-count]   count-ups
 *
 * ?pdf=1 renders every scene in its end state (no motion, posters for video, no pinning) so the PDF can
 * be printed straight from the page; its before/after frames print split down the middle, Before | Now,
 * with the résumé deck drawn lifted. Reduced motion gets the end states, each frame fully "after".
 */
import "./page";
import { mountLoops, mountFilmButtons } from "./film-loop";
import { HIRED } from "./hired";

const QS = new URLSearchParams(location.search);
const PDF = QS.has("pdf");
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const STILL = PDF || REDUCED;
const html = document.documentElement;
if (PDF) html.classList.add("vs-pdf");
// the "already underway" block needs Ben's OK before it's shared: the PDF leaves it out unless ?ok=1
if (PDF && QS.has("ok")) html.classList.add("vs-ok");
if (STILL) html.classList.add("vs-still");

const NS = "http://www.w3.org/2000/svg";
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const commas = (v: number) => Math.round(v).toLocaleString("en-US");
const navH = () => parseFloat(getComputedStyle(html).getPropertyValue("--nav-height")) || 56;

/** Calls fn every frame while el is on screen (and the tab is visible). */
function whileVisible(el: Element, fn: (now: number) => void, margin = "120px"): void {
  let on = false, raf = 0;
  const tick = (now: number) => { if (!on) return; fn(now); raf = requestAnimationFrame(tick); };
  const start = () => { if (on || document.hidden) return; on = true; raf = requestAnimationFrame(tick); };
  const stop = () => { on = false; cancelAnimationFrame(raf); };
  let vis = false;
  new IntersectionObserver((es) => es.forEach((e) => { vis = e.isIntersecting; vis ? start() : stop(); }), { rootMargin: margin }).observe(el);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : vis && start()));
}

/** Runs fn once, the first time el is well inside the viewport. */
function onceSeen(el: Element, fn: () => void, threshold = 0.3): void {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.disconnect(); fn(); } }), { threshold });
  io.observe(el);
}

/* ───────────────────────── the opening ───────────────────────── */

/** Splits the title into words that rise in one after another. The emphasised words take the brand
 *  colours one by one (solid colours, so the PDF prints them as text, not as a gradient box). */
function mountWords(): void {
  const h = document.querySelector<HTMLElement>("[data-vs-words]");
  if (!h) return;
  h.setAttribute("aria-label", (h.textContent || "").replace(/\s+/g, " ").trim());
  const RAMP = ["#22d3ee", "#5fb6f2", "#8a8cf5", "#a855f7", "#c64fca", "#ec4899"];
  let i = 0;
  let last: HTMLElement | null = null;
  const split = (text: string, into: Node, em: boolean, emWords: number, emStart: number) => {
    text.split(/(\s+)/).forEach((tok) => {
      if (!tok) return;
      if (/^\s+$/.test(tok)) {
        // print keeps each space inside the word before it: Chrome drops a space that sits alone
        // between two spans, and the PDF's text layer would read "Everystudent,at"
        if (PDF && last) last.textContent += " ";
        else into.appendChild(document.createTextNode(" "));
        return;
      }
      const s = document.createElement("span");
      s.className = "vs-w";
      s.setAttribute("aria-hidden", "true");
      s.style.setProperty("--i", String(i));
      if (em) { const k = emWords > 1 ? (i - emStart) / (emWords - 1) : 0; s.style.color = RAMP[Math.round(k * (RAMP.length - 1))]; }
      s.textContent = tok;
      into.appendChild(s);
      last = s;
      i++;
    });
  };
  const nodes = Array.from(h.childNodes);
  h.textContent = "";
  nodes.forEach((n) => {
    if (n.nodeType === Node.TEXT_NODE) split(n.textContent || "", h, false, 0, 0);
    else if (n instanceof HTMLElement) {
      const words = (n.textContent || "").trim().split(/\s+/).length;
      const em = document.createElement(n.tagName.toLowerCase());
      split(n.textContent || "", em, true, words, i);
      h.appendChild(em);
    }
  });
  h.style.setProperty("--n", String(i));
}

/** Four silent clips, each dissolving into the next a second before it ends; the thin bars count them. */
function mountReel(): void {
  const box = document.querySelector<HTMLElement>("[data-vs-reel]");
  if (!box) return;
  const vids = Array.from(box.querySelectorAll<HTMLVideoElement>("video"));
  const bars = Array.from(document.querySelectorAll<HTMLElement>("[data-vs-reelbar] i"));
  if (STILL || !vids.length) return;
  const load = (v: HTMLVideoElement) => { if (!v.getAttribute("src") && v.dataset.src) { v.src = v.dataset.src; v.load(); } };
  let cur = 0, changing = false;
  const show = (i: number) => {
    const v = vids[i];
    load(v);
    try { v.currentTime = 0; } catch { /* not loaded yet */ }
    void v.play().catch(() => {});
    vids.forEach((x, k) => x.classList.toggle("is-on", k === i));
    bars.forEach((b, k) => { b.classList.toggle("is-done", k < i); b.style.setProperty("--p", k < i ? "1" : "0"); });
    load(vids[(i + 1) % vids.length]);
    changing = false;
  };
  vids.forEach((v) => { v.muted = true; v.playsInline = true; v.loop = false; v.classList.remove("is-on"); });
  load(vids[0]);
  requestAnimationFrame(() => requestAnimationFrame(() => show(0)));
  whileVisible(box, () => {
    const v = vids[cur];
    if (v.paused && !changing) void v.play().catch(() => {});
    const d = v.duration;
    if (!d || !isFinite(d)) return;
    bars[cur]?.style.setProperty("--p", clamp(v.currentTime / (d - 1)).toFixed(3));
    if (!changing && v.currentTime > d - 1.05) { changing = true; cur = (cur + 1) % vids.length; show(cur); }
  }, "0px");
  // leaving the opening pauses what's playing; the title eases up and out as the page moves on
  new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) vids.forEach((v) => v.pause()); }), { threshold: 0 }).observe(box);
  const hero = box.closest<HTMLElement>(".vs-hero");
  const body = hero?.querySelector<HTMLElement>(".vs-hero__body");
  if (!hero || !body) return;
  // the scroll cue and the reel's bars leave with the title, so nothing floats alone over section 01
  const riders = [body, ...Array.from(hero.querySelectorAll<HTMLElement>(".vs-hero__cue, .vs-hero__reelbar"))];
  let raf = 0;
  const move = () => {
    raf = 0;
    const y = window.scrollY, vh = innerHeight;
    if (y > vh * 1.2) return;
    box.style.transform = `translate3d(0, ${(y * 0.28).toFixed(1)}px, 0)`;
    const o = String(clamp(1 - y / (vh * 0.75)));
    riders.forEach((el) => {
      el.style.opacity = o;
      // the cue is centred with a translateX of its own; keep it
      const x = el.classList.contains("vs-hero__cue") ? "translateX(-50%) " : "";
      el.style.transform = `${x}translate3d(0, ${(-y * 0.12).toFixed(1)}px, 0)`;
    });
  };
  window.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(move); }, { passive: true });
}

/* ───────────────────────── wires: the idea, and how ───────────────────────── */

const WIRE: Record<string, [string, string]> = {
  in: ["#8f8f9c", "#a855f7"],
  nat: ["#22d3ee", "#a855f7"],
  student: ["#a855f7", "#22d3ee"],
  company: ["#a855f7", "#ec4899"],
  community: ["#a855f7", "#f59e0b"],
  school: ["#a855f7", "#c084fc"],
};
let wireUid = 0;

/** Draws the edges in data-vs-wires="a>b:kind, ..." between [data-node] elements, as curves that
 *  leave a node's right edge for the next one's left (side by side) or its bottom for the next
 *  one's top (stacked). data-trunk="id" draws that node's edges as a tree: one line down its left
 *  gutter, branching right into each child. */
function mountWires(root: HTMLElement): void {
  const svg = root.querySelector<SVGSVGElement>("svg.vs-wires");
  if (!svg) return;
  const uid = ++wireUid;
  const edges = (root.dataset.vsWires || "").split(",").map((s) => s.trim()).filter(Boolean).map((s, i) => {
    const [ab, kind = "in"] = s.split(":");
    const [a, b] = ab.split(">");
    return { a, b, kind, i, path: null as SVGPathElement | null, len: 0, dots: [] as SVGCircleElement[], ports: [] as SVGCircleElement[] };
  });
  const node = (id: string) => root.querySelector<HTMLElement>(`[data-node="${id}"]`);
  const anchor = (el: HTMLElement) => el.querySelector<HTMLElement>(".vs-node__img") ?? el;
  const trunks = new Set((root.dataset.trunk || "").split(",").map((s) => s.trim()).filter(Boolean));

  const defs = document.createElementNS(NS, "defs");
  svg.appendChild(defs);
  const gPaths = document.createElementNS(NS, "g");
  const gDots = document.createElementNS(NS, "g");
  svg.append(gPaths, gDots);
  edges.forEach((e) => {
    const [c0, c1] = WIRE[e.kind] ?? WIRE.in;
    const grad = document.createElementNS(NS, "linearGradient");
    grad.id = `vsg-${uid}-${e.i}`;
    grad.setAttribute("gradientUnits", "userSpaceOnUse");
    grad.innerHTML = `<stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/>`;
    defs.appendChild(grad);
    const base = document.createElementNS(NS, "path");
    base.setAttribute("class", "vs-wire__base");
    const p = document.createElementNS(NS, "path");
    p.setAttribute("class", "vs-wire");
    // print draws each wire in its arriving colour (gradient strokes come out grey in the PDF)
    if (PDF) { p.setAttribute("stroke", c1); p.setAttribute("stroke-opacity", "0.8"); }
    else p.setAttribute("stroke", `url(#${grad.id})`);
    p.style.setProperty("--d", `${(e.kind === "in" || e.kind === "nat" ? 0 : 0.65) + (e.i % 5) * 0.12}s`);
    gPaths.append(base, p);
    e.path = p;
    (e as unknown as { base: SVGPathElement }).base = base;
    for (const end of [0, 1]) {
      const port = document.createElementNS(NS, "circle");
      port.setAttribute("r", "3.5");
      port.setAttribute("class", "vs-wire__port");
      port.setAttribute("fill", end ? c1 : c0);
      gDots.appendChild(port);
      e.ports.push(port);
    }
    for (let k = 0; k < 2; k++) {
      const halo = document.createElementNS(NS, "circle");
      halo.setAttribute("r", "7");
      halo.setAttribute("class", "vs-wire__halo");
      halo.setAttribute("fill", c1);
      const dot = document.createElementNS(NS, "circle");
      dot.setAttribute("r", "2.8");
      dot.setAttribute("class", "vs-wire__dot");
      dot.setAttribute("fill", "#f4f4f6");
      gDots.append(halo, dot);
      e.dots.push(halo, dot);
    }
  });

  const layout = () => {
    const R = root.getBoundingClientRect();
    svg.setAttribute("viewBox", `0 0 ${R.width.toFixed(1)} ${R.height.toFixed(1)}`);
    edges.forEach((e) => {
      const A = node(e.a), B = node(e.b);
      if (!A || !B || !e.path) return;
      // side by side, wires meet the pictures; stacked, they leave below the caption and arrive at the top
      const na = A.getBoundingClientRect(), nb = B.getBoundingClientRect();
      const side = nb.left >= na.right - 2;
      const a = side ? anchor(A).getBoundingClientRect() : na, b = side ? anchor(B).getBoundingClientRect() : nb;
      const ax = a.left - R.left, ay = a.top - R.top, bx = b.left - R.left, by = b.top - R.top;
      let d: string, sx: number, sy: number, ex: number, ey: number;
      if (side) {                                        // side by side: right edge to left edge
        sx = ax + a.width; sy = ay + a.height / 2; ex = bx; ey = by + b.height / 2;
        const k = (ex - sx) * 0.5;
        d = `M${sx} ${sy} C${sx + k} ${sy} ${ex - k} ${ey} ${ex} ${ey}`;
      } else if (trunks.has(e.a) && bx > ax + 26) {      // a tree: down the gutter, then right
        sx = ax + 16; sy = ay + a.height; ex = bx; ey = by + b.height / 2;
        const r = Math.min(14, (ex - sx) / 2);
        d = `M${sx} ${sy} L${sx} ${ey - r} Q${sx} ${ey} ${sx + r} ${ey} L${ex} ${ey}`;
      } else {                                           // stacked: bottom edge to top edge
        sx = ax + a.width / 2; sy = ay + a.height; ex = bx + b.width / 2; ey = by;
        const k = (ey - sy) * 0.5;
        d = `M${sx} ${sy} C${sx} ${sy + k} ${ex} ${ey - k} ${ex} ${ey}`;
      }
      e.path.setAttribute("d", d);
      (e as unknown as { base: SVGPathElement }).base.setAttribute("d", d);
      const grad = defs.querySelector<SVGLinearGradientElement>(`#vsg-${uid}-${e.i}`)!;
      grad.setAttribute("x1", String(sx)); grad.setAttribute("y1", String(sy));
      grad.setAttribute("x2", String(ex === sx ? ex + 0.01 : ex)); grad.setAttribute("y2", String(ey));
      e.len = e.path.getTotalLength();
      e.path.style.setProperty("--len", e.len.toFixed(1));
      e.ports[0].setAttribute("cx", String(sx)); e.ports[0].setAttribute("cy", String(sy));
      e.ports[1].setAttribute("cx", String(ex)); e.ports[1].setAttribute("cy", String(ey));
      if (STILL) place(e, 0);
    });
  };
  // light along a wire: two dots per edge, out of phase; in a still they sit a third and two thirds along
  const place = (e: (typeof edges)[number], now: number) => {
    if (!e.path || !e.len) return;
    for (let k = 0; k < 2; k++) {
      const t = STILL ? (k + 1) / 3 : ((now / 1000) * (70 / e.len) + k / 2 + e.i * 0.17) % 1;
      const pt = e.path.getPointAtLength(t * e.len);
      const fade = STILL ? 1 : Math.min(1, t * 6, (1 - t) * 6);
      for (const c of [e.dots[k * 2], e.dots[k * 2 + 1]]) { c.setAttribute("cx", pt.x.toFixed(1)); c.setAttribute("cy", pt.y.toFixed(1)); c.style.opacity = fade.toFixed(2); }
    }
  };
  layout();
  new ResizeObserver(() => layout()).observe(root);
  root.querySelectorAll("img").forEach((img) => { if (!img.complete) img.addEventListener("load", layout, { once: true }); });
  if (STILL) { root.classList.add("is-drawn", "is-flowing"); return; }
  onceSeen(root, () => {
    layout();
    root.classList.add("is-drawn");
    window.setTimeout(() => root.classList.add("is-flowing"), 1700);
  }, 0.25);
  // on a phone the region → chapter wires are short: light on them would sit on the chapter dots
  const narrow = matchMedia("(max-width: 600px)");
  whileVisible(root, (now) => {
    if (!root.classList.contains("is-flowing")) return;
    edges.forEach((e) => {
      if (narrow.matches && e.kind === "school") e.dots.forEach((c) => { c.style.opacity = "0"; });
      else place(e, now);
    });
  });
}

/** Chapter clusters in the "how" picture: the chapter's photo where its wire lands, then a few members
 *  as dots. --wd is when that cluster's wire starts drawing (mountWires: 0.65s + 0.12s per edge), so the
 *  dots light one by one just as the wire reaches them. */
function fillClusters(): void {
  document.querySelectorAll<HTMLElement>("[data-dots]").forEach((el, idx) => {
    const n = parseInt(el.dataset.dots || "6", 10);
    const photo = el.dataset.photo ? `<img class="vs-net__ph" src="${el.dataset.photo}" alt="" loading="lazy" width="40" height="40" />` : "";
    el.style.setProperty("--wd", `${(0.65 + idx * 0.12).toFixed(2)}s`);
    el.innerHTML = `${photo}<span class="vs-net__dots">${Array.from({ length: n }, (_, i) => `<i style="--k:${i}"></i>`).join("")}</span>`;
  });
}

/* ───────────────────────── before → after ───────────────────────── */

/** The students' "before": fx.ts mountDeck's résumé deck, rebuilt to take its progress from the band.
 *  Eleven sheets fan in from the top right, the seventh lifts out lit cyan, and the count runs 116 → 244. */
type BandDeck = { box: HTMLElement; sheets: HTMLImageElement[]; n: HTMLElement | null };
const DECK_N = 11, DECK_ME = 6;
function makeBandDeck(frame: HTMLElement): BandDeck | null {
  const box = frame.querySelector<HTMLElement>("[data-vs-bdeck]");
  if (!box) return null;
  const srcs = (box.dataset.vsBdeck || "").split(",").map((x) => x.trim()).filter(Boolean);
  const sheets = Array.from({ length: DECK_N }, (_, i) => {
    const img = document.createElement("img");
    img.src = srcs[(i * 2) % srcs.length]; img.alt = ""; img.draggable = false;
    if (i === DECK_ME) img.className = "is-me";
    img.style.opacity = "0";
    box.appendChild(img);
    return img;
  });
  return { box, sheets, n: frame.querySelector<HTMLElement>("[data-vs-bdeck-n]") };
}
function drawBandDeck(d: BandDeck, progress: number, now: number, print = false): void {
  const W = d.box.clientWidth, H = d.box.clientHeight, narrow = W < 520;
  // print: the deck has the left half of the frame to itself, the count sits under it
  const sw = W * (print ? 0.3 : 0.235), sh = sw * 1.3, x0 = W * (print ? 0.08 : narrow ? 0.42 : 0.36), y0 = H * (print ? 0.13 : 0.1), dx = W * (print ? 0.03 : narrow ? 0.022 : 0.026), dy = H * (print ? 0.024 : 0.032);
  d.sheets.forEach((el, i) => {
    const p = easeOut((progress - (i / DECK_N) * 0.58) / 0.3);
    const rr = -13 + i * 1.5;
    let x = x0 + i * dx + (1 - p) * W * 0.3, y = y0 + i * dy - (1 - p) * H * 0.5, r = rr + (1 - p) * 20, sc = 1, z = i;
    if (i === DECK_ME) {
      const q = easeOut((progress - 0.7) / 0.3);
      x += q * W * (print ? 0.16 : narrow ? 0.15 : 0.2); y += q * H * 0.05 + (print ? 0 : q * Math.sin(now / 900) * 4); r = rr + q * (5 - rr); sc = 1 + q * 0.14;
      if (q > 0) z = DECK_N + 2;
      el.style.setProperty("--glow", q.toFixed(3));
    }
    el.style.width = `${sw.toFixed(1)}px`; el.style.height = `${sh.toFixed(1)}px`;
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
    el.style.opacity = (p <= 0 ? 0 : 0.6 + 0.4 * p).toFixed(3);
    el.style.zIndex = String(z);
  });
  if (d.n) d.n.textContent = String(Math.round(116 + 128 * Math.min(1, progress / 0.68)));
}

/** Each band's frame wipes from the drawing of "before" to the real loop of "after" as it crosses the
 *  middle of the screen; once it's fully "after", the drawing fades out and the footage has the frame.
 *  data-vs-ba="late" (the students' band) plays its deck first, while the frame comes up the screen,
 *  and wipes after. --wipe lives on the band. */
function mountWipes(): void {
  const frames = Array.from(document.querySelectorAll<HTMLElement>("[data-vs-ba]"));
  if (!frames.length) return;
  const hosts = frames.map((f) => f.closest<HTMLElement>(".vs-band") ?? f);
  if (PDF) {
    // print: every frame split down the middle, the drawing of before on the left, the real after on the right
    hosts.forEach((h) => h.style.setProperty("--wipe", "0.5"));
    frames.forEach((f) => {
      const d = makeBandDeck(f);
      if (d) requestAnimationFrame(() => drawBandDeck(d, 1, 0, true));
    });
    return;
  }
  if (STILL) { hosts.forEach((h) => { h.style.setProperty("--wipe", "1"); h.classList.add("is-after"); }); return; }
  const decks = frames.map(makeBandDeck);
  const cur = frames.map(() => 0), deck = frames.map(() => 0);
  let raf = 0;
  const tick = (now: number) => {
    raf = 0;
    const vh = innerHeight;
    let moving = false;
    frames.forEach((f, i) => {
      const r = f.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const late = f.dataset.vsBa === "late";
      const target = late ? clamp((vh * 0.5 - r.top) / (vh * 0.32)) : clamp((vh * 0.78 - r.top) / (vh * 0.42));
      cur[i] += (target - cur[i]) * 0.16;
      if (Math.abs(target - cur[i]) < 0.002) cur[i] = target; else moving = true;
      hosts[i].style.setProperty("--wipe", cur[i].toFixed(4));
      hosts[i].classList.toggle("is-after", cur[i] > 0.985);
      const d = decks[i];
      if (d) {
        const dt = clamp((vh * 0.95 - r.top) / (vh * 0.4));
        deck[i] += (dt - deck[i]) * 0.12;
        if (Math.abs(dt - deck[i]) < 0.002) deck[i] = dt; else moving = true;
        if (cur[i] < 0.985) drawBandDeck(d, deck[i], now);
      }
    });
    if (moving) raf = requestAnimationFrame(tick);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  window.addEventListener("scroll", kick, { passive: true });
  window.addEventListener("resize", kick);
  kick();
}

/** The "before" drawings that are made of many small parts: 244 applications, a lecture hall of seats. */
function fillBefores(): void {
  document.querySelectorAll<HTMLElement>("[data-vs-heap]").forEach((g) => {
    const n = parseInt(g.dataset.vsHeap || "244", 10);
    g.innerHTML = Array.from({ length: n }, () => "<i></i>").join("");
  });
  document.querySelectorAll<HTMLElement>(".vs-lecture__seats").forEach((s) => {
    s.innerHTML = Array.from({ length: 4 * 14 }, (_, i) => `<i${(i * 7) % 5 === 0 ? ' class="is-empty"' : ""}></i>`).join("");
  });
}

/** A few company logos from hired.ts, at the sizes the hired band uses, scaled down. */
function mountLogos(): void {
  document.querySelectorAll<HTMLElement>("[data-vs-logos]").forEach((box) => {
    const names = (box.dataset.vsLogos || "").split(",").map((s) => s.trim());
    box.innerHTML = names.map((n) => HIRED.find((l) => l.name === n)).filter(Boolean).map((l) => {
      const h = Math.round((l!.size ?? 26) * 0.78);
      const w = Math.round((l!.w / l!.h) * h);
      const filter = l!.mono ? "brightness(0) invert(1)" : l!.lift ? `brightness(${l!.lift})` : "";
      return `<img src="${l!.file}" alt="${l!.name}" width="${w}" height="${h}" style="height:${h}px${filter ? `;filter:${filter}` : ""}" loading="lazy" />`;
    }).join("");
  });
}

/* ───────────────────────── proof: 20 → 600 people ───────────────────────── */

function mountPeople(): void {
  const fig = document.querySelector<HTMLElement>("[data-vs-people]");
  const svg = fig?.querySelector<SVGSVGElement>("svg");
  if (!fig || !svg) return;
  const COLS = 30, ROWS = 20, P = 12, R = 3.7;
  svg.setAttribute("viewBox", `0 0 ${COLS * P} ${ROWS * P}`);
  // the first twenty sit together; everyone after joins outward from them, a little unevenly
  const seed = { c: 6.5, r: 11.5 };
  type Dot = { el: SVGCircleElement; d: number; c: number };
  const dots: Dot[] = [];
  let rnd = 7;
  const rand = () => { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const el = document.createElementNS(NS, "circle");
    el.setAttribute("cx", String(c * P + P / 2)); el.setAttribute("cy", String(r * P + P / 2)); el.setAttribute("r", String(R));
    el.setAttribute("class", "vs-pp");
    svg.appendChild(el);
    dots.push({ el, d: Math.hypot((c - seed.c) * 1, (r - seed.r) * 1.25) + rand() * 3.2, c });
  }
  dots.sort((a, b) => a.d - b.d);
  const RAMP = ["#22d3ee", "#7aa7f4", "#a855f7", "#cf50c4", "#ec4899"];
  dots.forEach((d, i) => {
    d.el.style.setProperty("--c", i < 20 ? "#f4f4f6" : RAMP[Math.min(RAMP.length - 1, Math.floor(((i - 20) / 580) * RAMP.length))]);
    if (i < 20) d.el.classList.add("is-seed");
  });
  const light = (n: number) => dots.forEach((d, i) => d.el.classList.toggle("is-on", i < n));
  if (STILL) { light(600); return; }
  // the field fills without a running number (a passing count would read as a false member count);
  // the right-hand caption, "600+ today", fades in once every dot is lit
  light(0);
  fig.classList.add("is-filling");
  onceSeen(fig, () => {
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = now - t0;
      let n: number;
      if (t < 700) n = Math.ceil((t / 700) * 20);
      else if (t < 1300) n = 20;
      else n = 20 + Math.round(580 * easeOut((t - 1300) / 2600));
      light(n);
      if (n < 600) requestAnimationFrame(tick);
      else fig.classList.remove("is-filling");
    };
    requestAnimationFrame(tick);
  }, 0.45);
}

/* ───────────────────────── the end state: the map ───────────────────────── */

// one tile per state, on an 11 x 8 grid (the strategy site's layout)
const TILES: Record<string, [number, number]> = { AK: [0, 0], ME: [10, 0], WI: [5, 1], VT: [9, 1], NH: [10, 1], WA: [0, 2], ID: [1, 2], MT: [2, 2], ND: [3, 2], MN: [4, 2], IL: [5, 2], MI: [6, 2], NY: [8, 2], MA: [9, 2], OR: [0, 3], NV: [1, 3], WY: [2, 3], SD: [3, 3], IA: [4, 3], IN: [5, 3], OH: [6, 3], PA: [7, 3], NJ: [8, 3], CT: [9, 3], RI: [10, 3], CA: [0, 4], UT: [1, 4], CO: [2, 4], NE: [3, 4], MO: [4, 4], KY: [5, 4], WV: [6, 4], VA: [7, 4], MD: [8, 4], DE: [9, 4], AZ: [1, 5], NM: [2, 5], KS: [3, 5], AR: [4, 5], TN: [5, 5], NC: [6, 5], SC: [7, 5], DC: [8, 5], OK: [3, 6], LA: [4, 6], MS: [5, 6], AL: [6, 6], GA: [7, 6], HI: [0, 7], TX: [3, 7], FL: [8, 7] };
// The 2031 frame: 45 states (plus DC), region by region from home. Which five stay dark, and which
// states make up the pilot and scale frames, is illustrative (the page says so under the map).
const REGIONS: [string, string[]][] = [
  ["Midwest", ["WI", "IL", "MN", "IN", "MI", "OH", "IA", "MO", "KS", "NE"]],
  ["Northeast", ["NY", "PA", "NJ", "MA", "MD", "CT", "DC", "RI", "DE", "NH", "VT", "ME"]],
  ["Southeast", ["NC", "VA", "GA", "FL", "TN", "SC", "AL", "KY", "LA", "AR", "MS", "WV"]],
  ["Southwest", ["TX", "CO", "AZ", "UT", "OK", "NM", "NV"]],
  ["West", ["CA", "WA", "OR", "ID", "HI"]],
];
// rough share of campuses by state (the strategy model's weights): only used for how strong a tile glows
const WEIGHT: Record<string, number> = { CA: 40, TX: 30, NY: 35, PA: 30, OH: 22, IL: 22, MA: 20, FL: 20, MI: 16, NC: 18, VA: 16, GA: 14, IN: 12, WI: 12, MN: 10, MO: 10, NJ: 12, TN: 10, WA: 10, AZ: 6, CO: 8, MD: 10, KY: 7, SC: 7, AL: 8, LA: 7, OK: 6, IA: 7, KS: 6, UT: 5, OR: 6, CT: 7, NE: 4, AR: 5, MS: 5, NM: 4, WV: 4, NV: 3, ID: 3, NH: 4, ME: 3, RI: 3, VT: 3, DE: 2, MT: 3, ND: 2, SD: 2, WY: 1, AK: 1, HI: 2, DC: 5 };
const ORDER = REGIONS.flatMap(([, states]) => states);
const MAXW = Math.max(...ORDER.map((st) => WEIGHT[st]));
// today: the chapters we can name (the founding chapter, and the two ends of the network)
const PINS: [string][] = [["CA"], ["WI"], ["NC"]];
// The plan's three goal frames. The counter only ever shows these numbers, never a value in between.
const FRAMES: { label: string; campuses: number; states: number; lit: string[] }[] = [
  { label: "2027 \u00b7 Pilot", campuses: 34, states: 4, lit: ["WI", "IL", "MN", "IN"] },
  { label: "2028 \u00b7 Scale", campuses: 100, states: 15, lit: ["WI", "IL", "MN", "IN", "MI", "OH", "IA", "MO", "NY", "PA", "NJ", "MA", "NC", "CA", "TX"] },
  { label: "2031 \u00b7 Every region", campuses: 600, states: 45, lit: ORDER },
];

/** A tile's colour runs west to east through the brand ramp: cyan, violet, pink. */
function tileColour(col: number): string {
  const stops = [[34, 211, 238], [168, 85, 247], [236, 72, 153]];
  const t = col / 10, k = t < 0.5 ? t * 2 : (t - 0.5) * 2, [a, b] = t < 0.5 ? [stops[0], stops[1]] : [stops[1], stops[2]];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(",")})`;
}

function tileSvg(opts: { size: number; gap: number; labels: boolean; lit?: Set<string>; pins?: boolean }): string {
  const { size: s, gap, labels } = opts, p = s + gap;
  let g = "";
  Object.entries(TILES).forEach(([st, [c, r]]) => {
    const x = c * p, y = r * p, w = WEIGHT[st] ?? 1;
    const on = opts.lit ? (opts.lit.has(st) ? 1 : 0) : undefined;
    const strength = (0.5 + 0.5 * Math.sqrt(w / MAXW)).toFixed(2);
    g += `<g class="vs-tile${on ? " is-lit" : ""}" data-st="${st}" style="--x:${x + s / 2}px;--y:${y + s / 2}px;--k:${(c + r) * 0.035}s${on !== undefined ? `;--on:${on}` : ""}">`
      + `<rect class="vs-tile__bg" x="${x}" y="${y}" width="${s}" height="${s}" rx="${(s / 5).toFixed(1)}"/>`
      + `<rect class="vs-tile__fill" x="${x}" y="${y}" width="${s}" height="${s}" rx="${(s / 5).toFixed(1)}" fill="${tileColour(c)}" style="--a:${strength}"/>`
      + (labels ? `<text x="${x + s / 2}" y="${y + s / 2 + s * 0.11}" text-anchor="middle" font-size="${(s / 3.3).toFixed(1)}">${st}</text>` : "")
      + `</g>`;
  });
  if (opts.pins) {
    // a pin in the tile's corner (so the state's letters stay readable) and its name in the empty
    // grid cells beside it: the founding chapter above Wisconsin, UC Berkeley under California,
    // NC State below the Southeast, reached down the gap between Alabama and Georgia
    const fs = Math.max(11, s * 0.22);
    PINS.forEach(([st], i) => {
      const [c, r] = TILES[st], px = c * p + s * 0.8, py = r * p + s * 0.2;
      let lbl = "";
      if (st === "WI") lbl = `<path class="vs-pin__lead" d="M${px} ${py} L${6 * p - 3} ${s * 0.5}"/><text class="vs-pin__lbl" x="${6 * p + 1}" y="${s * 0.5 + fs * 0.35}" font-size="${fs}">Our founding chapter</text>`;
      if (st === "CA") lbl = `<text class="vs-pin__lbl" x="0" y="${5 * p + fs}" font-size="${fs}">UC</text><text class="vs-pin__lbl" x="0" y="${5 * p + fs * 2.2}" font-size="${fs}">Berkeley</text>`;
      if (st === "NC") { const gx = 6 * p + s + gap / 2; lbl = `<path class="vs-pin__lead" d="M${px} ${py} L${gx} ${r * p + s * 0.55} L${gx} ${7 * p + s * 0.5}"/><text class="vs-pin__lbl" x="${gx - 5}" y="${7 * p + s * 0.5 + fs * 0.35}" text-anchor="end" font-size="${fs}">NC State</text>`; }
      g += `<g class="vs-pin" style="--k:${0.2 + i * 0.25}s">${lbl}<circle class="vs-pin__ring" cx="${px}" cy="${py}" r="${s * 0.2}"/><circle class="vs-pin__dot" cx="${px}" cy="${py}" r="${Math.max(3.2, s * 0.085)}"/></g>`;
    });
  }
  return `<svg viewBox="-4 -4 ${11 * p + 4} ${8 * p + 4}" xmlns="${NS}" aria-hidden="true">${g}</svg>`;
}

/** The pinned map. Scroll picks the frame (Pilot, Scale, 2031); a new frame lights its tiles west to
 *  east, counts the numbers on from the last frame's, swaps the label and moves the track under the map.
 *  A reader who stops anywhere sees one of the plan's goals. The 2031 frame lights the four goals. */
function mountMap(): void {
  const fig = document.querySelector<HTMLElement>("[data-vs-map]");
  const sec = document.querySelector<HTMLElement>("[data-vs-scrolly]");
  if (!fig || !sec) return;
  fig.innerHTML = tileSvg({ size: 52, gap: 6, labels: true, pins: true });
  const tiles = new Map<string, SVGGElement>();
  fig.querySelectorAll<SVGGElement>(".vs-tile").forEach((t) => tiles.set(t.dataset.st!, t));
  const elC = sec.querySelector<HTMLElement>("[data-vs-map-campuses]");
  const elS = sec.querySelector<HTMLElement>("[data-vs-map-states]");
  const elL = sec.querySelector<HTMLElement>("[data-vs-map-stage]");
  const track = sec.querySelector<HTMLElement>(".vs-end__steps");
  const steps = Array.from(sec.querySelectorAll<HTMLElement>("[data-vs-step]"));
  let stage = -1, shown = { c: FRAMES[0].campuses, s: FRAMES[0].states }, tween = 0, swap = 0;

  const setTiles = (k: number, animate: boolean) => {
    const lit = new Set(FRAMES[k].lit);
    // tiles that change light (or go dark) one after another, west to east, in about a second
    const changing = Array.from(tiles.entries()).filter(([st, t]) => (lit.has(st) ? 1 : 0) !== (t.classList.contains("is-lit") ? 1 : 0));
    changing.sort((a, b) => TILES[a[0]][0] - TILES[b[0]][0] || TILES[a[0]][1] - TILES[b[0]][1]);
    const step = changing.length > 1 ? Math.min(0.06, 1.0 / changing.length) : 0;
    changing.forEach(([st, t], j) => {
      const on = lit.has(st);
      t.style.setProperty("--dl", animate ? `${(on ? j * step : (changing.length - 1 - j) * 0.012).toFixed(3)}s` : "0s");
      t.style.setProperty("--on", on ? "1" : "0");
      t.classList.toggle("is-lit", on);
    });
  };
  const setCount = (k: number, animate: boolean) => {
    const from = { ...shown }, to = { c: FRAMES[k].campuses, s: FRAMES[k].states };
    cancelAnimationFrame(tween);
    const put = (c: number, st: number) => { if (elC) elC.textContent = commas(c); if (elS) elS.textContent = String(Math.round(st)); shown = { c, s: st }; };
    if (!animate) { put(to.c, to.s); return; }
    const t0 = performance.now();
    const run = (now: number) => {
      const e = easeOut((now - t0) / 900);
      put(from.c + (to.c - from.c) * e, from.s + (to.s - from.s) * e);
      if (e < 1) tween = requestAnimationFrame(run); else put(to.c, to.s);
    };
    tween = requestAnimationFrame(run);
  };
  const setLabel = (k: number, animate: boolean) => {
    if (!elL) return;
    window.clearTimeout(swap);
    if (!animate) { elL.textContent = FRAMES[k].label; elL.classList.remove("is-swap"); return; }
    elL.classList.add("is-swap");
    swap = window.setTimeout(() => { elL.textContent = FRAMES[k].label; elL.classList.remove("is-swap"); }, 250);
  };
  const go = (k: number, animate: boolean) => {
    if (k === stage) return;
    stage = k;
    sec.dataset.stage = String(k);
    setTiles(k, animate);
    setCount(k, animate);
    setLabel(k, animate);
    track?.style.setProperty("--sp", String(k));
    steps.forEach((el, i) => { el.classList.toggle("is-on", i <= k); el.classList.toggle("is-cur", i === k); });
  };
  if (STILL) { go(2, false); return; }
  // the pilot frame is there before the section pins (numbers from the start, never dashes);
  // its four tiles light the first time the map comes into view
  setCount(0, false); setLabel(0, false);
  sec.dataset.stage = "0";
  steps.forEach((el, i) => { el.classList.toggle("is-on", i === 0); el.classList.toggle("is-cur", i === 0); });
  let seen = false;
  const pick = () => {
    const r = sec.getBoundingClientRect(), top = navH();
    const span = r.height - (innerHeight - top);
    const p = span > 0 ? clamp((top - r.top) / span) : 1;
    return p < 0.34 ? 0 : p < 0.68 ? 1 : 2;
  };
  onceSeen(fig, () => { seen = true; go(pick(), true); }, 0.35);
  let raf = 0;
  const tick = () => { raf = 0; if (seen) go(pick(), true); };
  window.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
  window.addEventListener("resize", tick);
}

/* ───────────────────────── the close: pass it on ───────────────────────── */

/** The link card's button copies the page's address and says so; on a phone it opens the share sheet. */
function mountShare(): void {
  document.querySelectorAll<HTMLButtonElement>("button[data-vs-share]").forEach((b) => {
    const url = b.dataset.url || location.href, title = b.dataset.title || document.title;
    const lbl = b.querySelector<HTMLElement>("[data-vs-share-l]") ?? b;
    const sheet = matchMedia("(pointer: coarse)").matches && typeof navigator.share === "function";
    const base = sheet ? "Share link" : "Copy link";
    lbl.textContent = base;
    let t = 0;
    const said = (text: string) => {
      lbl.textContent = text;
      b.classList.add("is-done");
      window.clearTimeout(t);
      t = window.setTimeout(() => { lbl.textContent = base; b.classList.remove("is-done"); }, 2200);
    };
    const fallback = () => {
      const ta = document.createElement("textarea");
      ta.value = url; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      ta.remove();
      return ok;
    };
    b.addEventListener("click", async () => {
      if (sheet) { try { await navigator.share({ title, url }); } catch { /* closed the sheet */ } return; }
      try { await navigator.clipboard.writeText(url); said("Copied"); }
      catch { said(fallback() ? "Copied" : "Press \u2318C"); }
    });
  });
}

/* ───────────────────────── counts ───────────────────────── */

function mountCounts(): void {
  const els = Array.from(document.querySelectorAll<HTMLElement>("[data-vs-count]"));
  const fmt = (el: HTMLElement, v: number) => (el.dataset.pre ?? "") + commas(v) + (el.dataset.suf ?? "");
  if (STILL) { els.forEach((el) => { el.textContent = fmt(el, parseFloat(el.dataset.vsCount || "0")); }); return; }
  els.forEach((el) => {
    const to = parseFloat(el.dataset.vsCount || "0");
    el.style.minWidth = `${el.getBoundingClientRect().width}px`;
    el.textContent = fmt(el, 0);
    onceSeen(el, () => {
      const t0 = performance.now();
      const tick = (now: number) => { const k = easeOut((now - t0) / 1500); el.textContent = fmt(el, to * k); if (k < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }, 0.6);
  });
}

/* ───────────────────────── print ───────────────────────── */

const LIVE = "https://all-ai-network.org/";

/** For the PDF: every video becomes its poster, every reveal is shown, every link points at the live
 *  site (never the dev server), the film button becomes a link to the page, and the page says when it's ready. */
function readyForPrint(): void {
  document.querySelectorAll<HTMLAnchorElement>('a[href^="./"]').forEach((a) => { a.href = LIVE + (a.getAttribute("href") || "./").slice(2); });
  // in-page anchors don't survive the page-by-page print, so the footnote marker prints as plain text
  document.querySelectorAll<HTMLAnchorElement>('main a[href^="#"]').forEach((a) => { const sp = document.createElement("span"); sp.textContent = a.textContent; a.replaceWith(sp); });
  document.querySelectorAll<HTMLElement>("button.vs-play").forEach((b) => {
    const a = document.createElement("a");
    a.className = b.className; a.href = `${LIVE}vision#proof`; a.innerHTML = b.innerHTML;
    b.replaceWith(a);
  });
  // the link card's button can't copy on paper: it becomes a link to the page, moving
  document.querySelectorAll<HTMLButtonElement>("button[data-vs-share]").forEach((b) => {
    const a = document.createElement("a");
    a.className = b.className; a.href = b.dataset.url || `${LIVE}vision`; a.textContent = "Open the page";
    b.replaceWith(a);
  });
  document.querySelectorAll<HTMLImageElement>("img[loading]").forEach((i) => { i.loading = "eager"; });
  document.querySelectorAll<HTMLVideoElement>("video").forEach((v) => {
    const img = document.createElement("img");
    img.src = v.getAttribute("poster") || "";
    img.alt = "";
    img.className = `${v.className} vs-poster`.trim();
    v.replaceWith(img);
  });
  document.querySelectorAll(".rv, .rv-group").forEach((el) => el.classList.add("in"));
  const imgs = Array.from(document.images);
  Promise.all([document.fonts.ready, ...imgs.map((i) => (i.complete ? Promise.resolve() : new Promise((res) => { i.addEventListener("load", res, { once: true }); i.addEventListener("error", res, { once: true }); })))])
    .then(() => { (window as unknown as { VS_READY: boolean }).VS_READY = true; });
}

/* ───────────────────────── hero doors: a door's clip plays while it's pointed at ───────────────────────── */
function mountHeroDoors(): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelectorAll<HTMLAnchorElement>(".vs-hero__doors .v-hdoor").forEach((door) => {
    const v = door.querySelector("video");
    if (!v) return;
    const on = () => { v.preload = "auto"; v.play().catch(() => {}); };
    const off = () => { v.pause(); };
    door.addEventListener("pointerenter", on);
    door.addEventListener("focusin", on);
    door.addEventListener("pointerleave", off);
    door.addEventListener("focusout", off);
  });
}

/* ───────────────────────── go ───────────────────────── */

mountWords();
document.addEventListener("DOMContentLoaded", () => {
  fillBefores();
  fillClusters();
  mountLogos();
  if (PDF) readyForPrint();
  else { mountLoops(); mountFilmButtons(); mountHeroDoors(); }
  mountReel();
  document.querySelectorAll<HTMLElement>("[data-vs-wires]").forEach(mountWires);
  mountWipes();
  mountPeople();
  mountMap();
  mountShare();
  mountCounts();
});
