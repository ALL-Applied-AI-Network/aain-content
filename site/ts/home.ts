/**
 * home.ts — the landing page as one story.
 * Mounts the hero mark (untouched), the typed hero title and its doors, the featured film under them, the
 * reveals, the two-number impact card (shared: ts/impact-stats.ts), the How it works line, the Where it's going
 * map with its support ask, and the effects (the rail, tilt).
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
 *  view; each step's node lights when the line reaches it. Across on wide screens, down the left on phones.
 *  Reduced motion: drawn and lit from the start. */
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
    steps.forEach((s, i) => s.classList.toggle("is-on", p > 0.001 && p >= stops[i] - 0.002));
  };
  layout(); paint();
  root.classList.add("is-ready");
  let raf = 0;
  const frame = () => { raf = 0; paint(); };
  window.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(frame); }, { passive: true });
  if (typeof ResizeObserver === "function") new ResizeObserver(() => { layout(); paint(); }).observe(root);
  else window.addEventListener("resize", () => { layout(); paint(); });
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
  mountGoing();
  initPipeline();
  mountTour();
  mountLoops();
  mountHeroWords();
  mountFilmButtons();
  mountFx();
});
