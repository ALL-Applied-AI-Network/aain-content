/**
 * aud-companies.ts: companies.html.
 *
 * page.ts brings the reveals (.rv), the count-ups ([data-count]) and fx (tilt). This adds, all off under
 * prefers-reduced-motion (posters, end states and the first photo instead):
 *   mountHero     the hero's real-footage loop (a [data-loop], so film-loop.ts plays it only while it is on
 *                 screen) fades in over its poster once it is actually playing; the neon line's words each
 *                 paint their own slice of one line-wide gradient, so the words can land one at a time
 *   holdLoops     every silent loop on the page waits while the film dialog is open, then picks up again
 *   mountArts     the résumé pile and the career-fair line are CSS loops; they run only while on screen
 *                 (.is-live), so each starts from a still, finished frame when it scrolls in
 *   mountPanel    the "How a Lab runs" panel starts the width of the Labs card above it and widens to the
 *                 page as it scrolls up (--open, 0 to 1; wide screens only)
 *   mountRun      the steps: a line from tile to tile fills as you scroll and lights each tile it reaches;
 *                 each picture opens up as it arrives, and its loop plays only while it is on screen
 *   mountFor      the Labs card's ten figures (its 5 to 10 hires) come on one by one the first time it shows
 *   (mountRun also deals in step 1's example problems and step 2's sponsor logos, and runs the problem
 *   drawings only while they are on screen)
 *   mountSlides   step 3's slideshow from Lab finals: one photo at a time, a slow zoom, a bar per photo that
 *                 fills while it shows; the bars are buttons, and it waits while off screen or behind the film
 *                 (the hire band under it gets .is-seen the first time it shows: its logos land round the
 *                 lit résumé)
 * plus the shared hired-at marquee, silent loops ([data-loop]) and the film dialog ([data-film-open]).
 */
import "./page";
import { mountHired } from "./hired";
import { mountLoops, mountFilmButtons } from "./film-loop";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const filmOpen = () => !!document.querySelector("dialog[open]");

// With motion, the pictures wait half-open until they arrive (CSS keys off html.co-js). Without JS, or under
// reduced motion, they are simply there.
if (!REDUCED && "IntersectionObserver" in window) document.documentElement.classList.add("co-js");

// Reduced motion shows every number at its value. page.ts counts [data-count] up from 0 on its own
// DOMContentLoaded; this module body runs before that event, so taking the attribute off here leaves
// the HTML's real values in place without touching the shared file.
if (REDUCED) document.querySelectorAll("[data-count]").forEach((el) => el.removeAttribute("data-count"));

/** Call `fn` whenever a <dialog> opens or closes anywhere on the page (the film player is made lazily). */
function onDialog(fn: () => void): void {
  new MutationObserver(fn).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
}

/** Run `fn` at most once a frame on scroll and resize, and once now. */
function onFrame(fn: () => void): () => void {
  let raf = 0;
  const req = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; fn(); }); };
  addEventListener("scroll", req, { passive: true });
  addEventListener("resize", req);
  req();
  return req;
}

/** How much of an element is on screen, 0 to 1 of its own height. */
function seenShare(el: Element): number {
  const r = el.getBoundingClientRect();
  if (r.height <= 0) return 0;
  return clamp((Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / r.height);
}

/* ───────────────────────────── the hero ───────────────────────────── */
/** The poster paints first; the loop fades in over it once a real frame is moving (never under reduced
 *  motion, where film-loop.ts never starts it and the poster stays). */
function mountHero(v: HTMLVideoElement | null): void {
  if (v && !REDUCED) {
    const on = () => v.classList.add("is-on");
    if (!v.paused && v.readyState >= 3) on();
    else v.addEventListener("playing", on, { once: true });
  }
  // the neon line: each word moves on its own, so each paints its own slice of a gradient sized to the
  // whole line and shifted by the word's left edge (offsetLeft is layout, so the entrance transforms don't skew it)
  const line = document.querySelector<HTMLElement>("[data-co-neon]");
  if (!line) return;
  const words = Array.from(line.querySelectorAll<HTMLElement>(".co-w"));
  const paint = () => {
    if (!words.length) return;
    // words on a second visual line (phones) start their own run of the gradient
    const rows = new Map<number, HTMLElement[]>();
    words.forEach((w) => { const k = w.offsetTop; rows.set(k, [...(rows.get(k) ?? []), w]); });
    const width = Math.max(1, ...Array.from(rows.values()).map((ws) => {
      const l = Math.min(...ws.map((w) => w.offsetLeft));
      return Math.max(...ws.map((w) => w.offsetLeft + w.offsetWidth)) - l;
    }));
    rows.forEach((ws) => {
      const left = Math.min(...ws.map((w) => w.offsetLeft));
      ws.forEach((w) => {
        w.style.backgroundSize = `${width}px 100%`;
        w.style.backgroundPosition = `${-(w.offsetLeft - left)}px 0`;
      });
    });
  };
  paint();
  document.fonts?.ready.then(paint);
  addEventListener("resize", paint, { passive: true });
}

/** film-loop.ts plays each [data-loop] while it is on screen; while the film dialog is open, hold them all
 *  (the film has the sound and the attention), then restart the ones still on screen when it closes. */
function holdLoops(): void {
  if (REDUCED) return;
  const loops = () => Array.from(document.querySelectorAll<HTMLVideoElement>("video[data-loop][data-loop-on]"));
  let held = false;
  onDialog(() => {
    const open = filmOpen();
    if (open === held) return;
    held = open;
    loops().forEach((v) => {
      if (open) v.pause();
      else if (seenShare(v) >= 0.25 && !document.hidden) void v.play().catch(() => {});
    });
  });
}

/** The two drawn loops in the comparison (CSS keyframes, aud-companies.css) run only while on screen. Each
 *  drawing's pieces pause and resume together, so they stay in step. Under reduced motion CSS holds a still. */
function mountArts(arts: HTMLElement[]): void {
  if (REDUCED || !arts.length || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    (e.target as HTMLElement).classList.toggle("is-live", e.isIntersecting);
  }), { threshold: 0.15 });
  arts.forEach((a) => io.observe(a));
}

/* ───────────────────────────── the panel the Labs card opens into ───────────────────────────── */
function mountPanel(panel: HTMLElement): void {
  const wide = matchMedia("(min-width: 961px)");
  const update = () => {
    if (REDUCED || !wide.matches) { panel.style.removeProperty("--open"); return; }
    const top = panel.getBoundingClientRect().top;
    // it opens while its top edge rises through the bottom 30% of the screen, so it is fully open (and
    // lined up with the cards above) before anyone stops to read it
    const p = clamp((innerHeight - top) / (innerHeight * 0.3));
    const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; // ease in-out
    panel.style.setProperty("--open", e.toFixed(4));
  };
  wide.addEventListener("change", update);
  onFrame(update);
}

/* ───────────────────────────── how a Lab runs ───────────────────────────── */
function mountRun(root: HTMLElement): void {
  const steps = Array.from(root.querySelectorAll<HTMLElement>(".co-st"));
  if (!steps.length) return;
  const tiles = steps.map((s) => s.querySelector<HTMLElement>(".co-st__tile")!);
  const lines = steps.map((s) => s.querySelector<HTMLElement>(".co-st__line"));
  const media = Array.from(root.querySelectorAll<HTMLElement>(".co-st__media, .co-hire, .co-probs, .co-lablogos"));
  const vids = Array.from(root.querySelectorAll<HTMLVideoElement>("video[data-co-vid]"));
  vids.forEach((v) => { v.muted = true; v.loop = true; v.playsInline = true; });

  // the line and the tiles: a probe a little below mid-screen
  const update = () => {
    const probe = innerHeight * 0.6;
    tiles.forEach((t, i) => {
      const r = t.getBoundingClientRect();
      steps[i].classList.toggle("is-lit", REDUCED || r.top + r.height / 2 <= probe);
    });
    lines.forEach((l) => {
      if (!l) return;
      const r = l.getBoundingClientRect();
      l.style.setProperty("--f", (REDUCED ? 1 : clamp((probe - r.top) / Math.max(1, r.height))).toFixed(4));
    });
  };
  onFrame(update);

  if (!("IntersectionObserver" in window)) return;
  // each picture opens up once, the first time a good part of it is on screen
  const reveal = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("is-in");
    if (e.target.classList.contains("co-hire")) e.target.classList.add("is-seen");
    reveal.unobserve(e.target);
  }), { threshold: 0.3, rootMargin: "0px 0px -6% 0px" });
  media.forEach((m) => reveal.observe(m));

  // the problem drawings move only while they are on screen
  const probs = root.querySelector<HTMLElement>("[data-co-probs]");
  if (probs && !REDUCED) {
    new IntersectionObserver((es) => es.forEach((e) => probs.classList.toggle("is-live", e.isIntersecting))).observe(probs);
  }

  // the loops run only while they are on screen (never under reduced motion, or behind the film)
  const seen = new Set<HTMLVideoElement>();
  const sync = () => vids.forEach((v) => {
    const want = seen.has(v) && !REDUCED && !document.hidden && !filmOpen();
    if (want && v.paused) { if (v.preload === "none") v.preload = "auto"; void v.play().catch(() => {}); }
    else if (!want && !v.paused) v.pause();
  });
  const io = new IntersectionObserver((es) => { es.forEach((e) => { const v = e.target as HTMLVideoElement; if (e.isIntersecting) seen.add(v); else seen.delete(v); }); sync(); }, { threshold: 0.35 });
  vids.forEach((v) => io.observe(v));
  document.addEventListener("visibilitychange", sync);
  onDialog(sync);
}

/** The Labs card's ten figures (its 5 to 10 hires) come on one by one the first time the card's cost shows. */
function mountFor(rows: HTMLElement[]): void {
  if (REDUCED || !rows.length || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("is-in");
    io.unobserve(e.target);
  }), { threshold: 1, rootMargin: "0px 0px -8% 0px" });
  rows.forEach((r) => io.observe(r));
}

/* ───────────────────────────── step 3's slideshow ───────────────────────────── */
function mountSlides(root: HTMLElement): void {
  const slides = Array.from(root.querySelectorAll<HTMLElement>(".co-slide"));
  const dots = Array.from(root.querySelectorAll<HTMLButtonElement>(".co-slides__dots button"));
  if (slides.length < 2) return;
  const DUR = 4500;
  root.style.setProperty("--dur", `${DUR}ms`);
  let at = 0, timer = 0, inView = false;

  const show = (i: number) => {
    at = (i + slides.length) % slides.length;
    slides.forEach((s, j) => s.classList.toggle("is-on", j === at));
    dots.forEach((d, j) => {
      d.setAttribute("aria-current", String(j === at));
      d.classList.toggle("is-done", j < at);
    });
    // restart the zoom and the bar on the photo now showing
    const img = slides[at].querySelector("img");
    if (img) { img.style.animation = "none"; void img.offsetWidth; img.style.animation = ""; }
  };
  const running = () => inView && !REDUCED && !document.hidden && !filmOpen();
  const schedule = () => {
    clearTimeout(timer);
    root.classList.toggle("is-play", running());
    if (running()) timer = window.setTimeout(() => { show(at + 1); schedule(); }, DUR);
  };

  dots.forEach((d, j) => d.addEventListener("click", () => { show(j); schedule(); }));
  // the next photos load ahead of time once the slideshow is near
  const warm = () => slides.forEach((s) => { const img = s.querySelector("img"); if (img) img.loading = "eager"; });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((es) => { if (es[0].isIntersecting) warm(); }, { rootMargin: "600px 0px" }).observe(root);
    new IntersectionObserver((es) => {
      const was = inView;
      inView = es[0].isIntersecting;
      if (inView && !was) { show(at); }
      schedule();
    }, { threshold: 0.4 }).observe(root);
  }
  document.addEventListener("visibilitychange", schedule);
  onDialog(schedule);
  show(0);
}

/** The count-ups keep their real value in the HTML (no-JS, reduced motion); with motion they start at 0. */
function zeroCounters(): void {
  if (REDUCED || !("IntersectionObserver" in window)) return;
  document.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => {
    el.textContent = (el.textContent || "").replace(/\d[\d,.]*/, "0");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  zeroCounters();
  const hired = document.querySelector<HTMLElement>("[data-hired]");
  if (hired) mountHired(hired, REDUCED);
  mountHero(document.querySelector<HTMLVideoElement>("video[data-co-hero]"));
  mountLoops();
  mountFilmButtons();
  holdLoops();
  mountArts(Array.from(document.querySelectorAll<HTMLElement>("[data-co-art]")));
  mountFor(Array.from(document.querySelectorAll<HTMLElement>("[data-co-for]")));
  const panel = document.querySelector<HTMLElement>("[data-co-panel]");
  if (panel) mountPanel(panel);
  const run = document.querySelector<HTMLElement>("[data-co-run]");
  if (run) mountRun(run);
  const slides = document.querySelector<HTMLElement>("[data-co-slides]");
  if (slides) mountSlides(slides);
});

/* A source mark opens the Sources toggle it points at, so the citation is one click away. */
document.querySelectorAll<HTMLAnchorElement>('a[href="#co-src"]').forEach((a) =>
  a.addEventListener("click", () => {
    const d = document.getElementById("co-src");
    if (d instanceof HTMLDetailsElement) d.open = true;
  }),
);
