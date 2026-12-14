/**
 * aud-support.ts — supporters.html, the page for donors, foundations and champions.
 *
 *   hero    real footage of four student projects, played through in order (hero-supporters.mp4). The chapter bar at
 *           the foot follows the playhead: the project on screen is lit, its line fills through its footage, and it
 *           opens to tell what the students did. A click on a chapter plays that project. While the pointer or the
 *           keyboard focus is on the bar, the footage stays on the open project, so its link never slides away.
 *           The headline's words rise in one at a time; Build the Future with Us launches its rocket and scrolls to #help.
 *   reach   the network today (chapters and members, live from the dashboard's public feed, counted up on arrival),
 *           then the shared outcomes card (ts/impact-stats.ts) and the hired-at logo band.
 *   help    four cards on silent loops, stepping up like stairs; a line draws along their tops
 *           (a snake through a 2×2 grid on tablets, down the left edge on phones)
 *   doors   the other readers' pages, the same doors as the schools page.
 *
 * Reveals and tilt come from page.ts. Reduced motion: no footage plays (the poster stays, and a chapter click shows a
 * still of its project), numbers show their final values, the rocket doesn't fly.
 */
import "./page";
import { mountLoops } from "./film-loop";
import { mountHired } from "./hired";
import { mountImpactStats } from "./impact-stats";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FEED = "https://dashboard.all-ai-network.org/api/public/network-stats";

/* ─────────────── hero: the headline arrives a word at a time ─────────────── */
function mountWords(): void {
  const h = document.querySelector<HTMLElement>("[data-su-words]");
  if (!h || REDUCED) return;
  let i = 0;
  const wrap = (node: Node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        for (const part of (child.textContent ?? "").split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { frag.append(part); continue; }
          const s = document.createElement("span");
          s.className = "su-w";
          s.style.setProperty("--i", String(i++));
          s.textContent = part;
          frag.append(s);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) wrap(child);
    }
  };
  wrap(h);
  h.classList.add("su-words");
  // two frames so the hidden state paints before the transition starts
  requestAnimationFrame(() => requestAnimationFrame(() => h.classList.add("is-in")));
}

/* ─────────────── hero: Build the Future with Us ───────────────
   The rocket flies out of its well and a fresh one rises in behind it while the page scrolls to the ways to help. */
function mountGo(): void {
  document.querySelectorAll<HTMLAnchorElement>("[data-su-go]").forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = (a.getAttribute("href") || "").replace(/^#/, "");
      const target = id ? document.getElementById(id) : null;
      if (!target) return;
      e.preventDefault();
      if (!REDUCED) {
        a.classList.remove("is-launch");
        void a.offsetWidth; // restart the flight on a second click
        a.classList.add("is-launch");
        window.setTimeout(() => a.classList.remove("is-launch"), 900);
      }
      target.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
      history.replaceState(null, "", `#${id}`);
    });
  });
}

/* ─────────────── hero: the chapter bar follows the footage ───────────────
   Each chapter carries its stretch of the clip as "start-end" seconds (data-at). A frame callback finds the chapter
   under the playhead, opens it and fills its line and its hatching through its footage (--p). The chapter it leaves
   keeps its fill while they fade (as the home hero's readers do, ts/hero-words.ts); a chapter starts from empty
   each time it opens. */
function mountReel(): void {
  const reel = document.querySelector<HTMLElement>("[data-su-reel]");
  const video = document.querySelector<HTMLVideoElement>("[data-su-reel-video]");
  if (!reel || !video) return;
  const items = Array.from(reel.querySelectorAll<HTMLElement>(".su-reel__i"));
  const tabs = items.map((el) => el.querySelector<HTMLButtonElement>(".su-reel__tab"));
  const spans = items.map((el) => (el.dataset.at ?? "0-0").split("-").map(Number) as [number, number]);
  if (!items.length) return;
  /** the last chapter runs to the clip's real end */
  const endOf = (i: number) => (i === spans.length - 1 && video.duration > 0 ? video.duration : spans[i][1]);
  const at = (t: number) => {
    for (let i = 0; i < spans.length; i++) if (t >= spans[i][0] && t < endOf(i)) return i;
    return t >= spans[spans.length - 1][0] ? spans.length - 1 : 0;
  };
  let on = 0, hold = false;

  const open = (i: number) => {
    if (i === on) return;
    on = i;
    items[i].style.setProperty("--p", REDUCED ? "1" : "0");
    items.forEach((el, j) => {
      el.classList.toggle("is-on", j === i);
      tabs[j]?.setAttribute("aria-current", String(j === i));
    });
  };
  const paint = () => {
    const t = video.currentTime;
    const i = at(t);
    // held: the footage has run past the open project (or looped round), so play that project again
    if (hold && i !== on && !REDUCED) { video.currentTime = spans[on][0] + 0.02; return; }
    open(i);
    const [a] = spans[i], b = endOf(i);
    items[i].style.setProperty("--p", Math.max(0, Math.min(1, (t - a) / (b - a))).toFixed(4));
  };

  // a chapter is a choice: open it at once and play its project from the start
  tabs.forEach((tab, i) => tab?.addEventListener("click", () => {
    open(i);
    items[i].style.setProperty("--p", "0");
    // reduced motion plays nothing: show a still from a moment into the project instead of its first frame
    try { video.currentTime = spans[i][0] + (REDUCED ? 0.8 : 0.02); } catch { /* not loaded yet */ }
    if (REDUCED) items[i].style.setProperty("--p", "1");
  }));
  // hold the open project while someone is reading it: a mouse over the bar, or keyboard focus in it (a click
  // also focuses its button, but that focus doesn't hold, so after a click the footage plays on in order)
  let pointer = false, keys = false;
  const sync = () => { hold = pointer || keys; };
  reel.addEventListener("pointerenter", (e) => { pointer = e.pointerType === "mouse"; sync(); });
  reel.addEventListener("pointerleave", () => { pointer = false; sync(); });
  reel.addEventListener("focusin", (e) => { keys = (e.target as HTMLElement).matches(":focus-visible"); sync(); });
  reel.addEventListener("focusout", (e) => { if (!reel.contains(e.relatedTarget as Node | null)) { keys = false; sync(); } });

  if (REDUCED) { items[on].style.setProperty("--p", "1"); video.addEventListener("seeked", () => { open(at(video.currentTime)); items[on].style.setProperty("--p", "1"); }); return; }
  items[on].style.setProperty("--p", "0");
  // paint on every video frame while it plays (rAF where the frame callback isn't supported)
  type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
  const v = video as FrameVideo;
  let running = false, waiting = false;
  const tick = () => {
    waiting = false;
    paint();
    if (!running) return;
    waiting = true;
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(tick); else requestAnimationFrame(tick);
  };
  v.addEventListener("playing", () => { running = true; if (!waiting) tick(); });
  v.addEventListener("pause", () => { running = false; });
  v.addEventListener("seeked", paint);
}

/* ─────────────── the reach: count the network's numbers up as they arrive ─────────────── */
type Stats = { chapters_active?: number; members_total?: number };

async function liveStats(): Promise<Stats | null> {
  try {
    const ctl = new AbortController(); const t = window.setTimeout(() => ctl.abort(), 6000);
    const res = await fetch(FEED, { headers: { Accept: "application/json" }, signal: ctl.signal });
    window.clearTimeout(t);
    if (!res.ok) return null;
    const data = await res.json() as { stats?: Stats };
    return data.stats ?? null;
  } catch { return null; }
}

function mountKpis(): void {
  const tiers = Array.from(document.querySelectorAll<HTMLElement>("[data-su-kpis]"));
  const nums = Array.from(document.querySelectorAll<HTMLElement>("[data-su-kpis] [data-to]"));
  if (!nums.length) return;
  const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
  /** each number holds its final width from the start, so nothing beside it moves while it counts */
  const hold = (el: HTMLElement) => {
    const was = el.textContent;
    el.style.minWidth = "";
    el.textContent = fmt(Number(el.dataset.to));
    const fs = parseFloat(getComputedStyle(el).fontSize) || 1;
    el.style.minWidth = `${(el.getBoundingClientRect().width / fs).toFixed(3)}em`;
    el.textContent = was;
  };
  const run = (el: HTMLElement, from: number, delay = 0) => {
    const to = Number(el.dataset.to);
    if (REDUCED || from === to) { el.textContent = fmt(to); return; }
    const t0 = performance.now() + delay, dur = 1500;
    const step = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - t0) / dur)), k = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(from + (to - from) * k);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const started = new Set<HTMLElement>();
  const startTier = (tier: HTMLElement) => {
    tier.querySelectorAll<HTMLElement>("[data-to]").forEach((el, i) => { started.add(el); run(el, 0, 250 + i * 120); });
  };

  // the live feed: a number already counted re-counts from where it stands to the new value
  void liveStats().then((s) => {
    if (!s) return;
    document.querySelectorAll<HTMLElement>("[data-su-kpi]").forEach((el) => {
      const v = s[el.dataset.suKpi as keyof Stats];
      if (typeof v !== "number" || !(v > 0)) return;
      const from = Number((el.textContent || "0").replace(/[^\d]/g, "")) || 0;
      el.dataset.to = String(v);
      hold(el);
      if (started.has(el) || REDUCED) run(el, from);
      else el.textContent = fmt(v);
    });
  });

  if (REDUCED || !("IntersectionObserver" in window)) return;
  nums.forEach((el) => { hold(el); el.textContent = "0"; });
  void document.fonts?.ready.then(() => nums.forEach(hold));
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); startTier(e.target as HTMLElement); }
  }, { threshold: 0.45 });
  tiers.forEach((t) => io.observe(t));
}

/* ─────────────── ways to help: a stepped line along the card tops ───────────────
   Wide screens: the line runs along the tops of the four cards, stepping up in each gap, through a node on each
   card, and ends in an arrow past the biggest step. Tablets (two across, row two laid out right to left): it runs
   along the first row, turns down the right edge and comes back along the second row to the biggest step.
   Phones: it runs down the left edge of the stack. Redrawn from the real card positions whenever the layout moves. */
function mountTrack(): void {
  const wrap = document.querySelector<HTMLElement>("[data-su-ways]");
  const svg = wrap?.querySelector<SVGSVGElement>(".su-track");
  const line = svg?.querySelector<SVGPathElement>(".su-track__line");
  const head = svg?.querySelector<SVGPathElement>(".su-track__head");
  const grad = svg?.querySelector<SVGLinearGradientElement>("[data-su-track-g]");
  if (!wrap || !svg || !line || !head || !grad) return;
  const steps = Array.from(wrap.querySelectorAll<HTMLElement>(".su-step"));
  const nodes = steps.map((s) => s.querySelector<HTMLElement>(".su-step__node"));
  const ol = wrap.querySelector<HTMLElement>(".su-ways__grid");
  const f = (n: number) => n.toFixed(1);
  const draw = () => {
    if (!ol || getComputedStyle(svg).display === "none" || nodes.some((n) => !n)) return;
    // layout boxes (offset*), not screen rects: the steps rise in with `translate`, and the line must sit where they land
    const S = steps.map((s) => { const l = ol.offsetLeft + s.offsetLeft, t = ol.offsetTop + s.offsetTop; return { l, r: l + s.offsetWidth, t, b: t + s.offsetHeight }; });
    const N = nodes.map((n, i) => ({ cx: S[i].l + n!.offsetLeft, cy: S[i].t + n!.offsetTop }));
    const box = { width: wrap.offsetWidth, height: wrap.offsetHeight };
    // one column: every node shares an x. Two across: the second card sits beside the first, the third below
    const vertical = N.every((p) => Math.abs(p.cx - N[0].cx) < 4);
    const snake = !vertical && N.length === 4 && N[2].cy - N[1].cy > 40;
    svg.setAttribute("viewBox", `0 0 ${f(box.width)} ${f(box.height)}`);
    const stop0 = grad.querySelector("stop");
    stop0?.setAttribute("stop-opacity", snake ? ".45" : ".25");
    let d: string, tip: [number, number], dir: [number, number];
    if (snake) {
      // row one left to right, down the right edge, row two right to left (its cards sit in reverse)
      const r = 10, ya = N[0].cy, yb = N[2].cy;
      const x0 = Math.min(S[0].l, S[3].l) + 2, xR = Math.max(S[1].r, S[2].r) + 12, xEnd = Math.min(S[0].l, S[3].l) - 2;
      d = `M${f(x0)} ${f(ya)} H${f(xR - r)} Q${f(xR)} ${f(ya)} ${f(xR)} ${f(ya + r)} V${f(yb - r)} Q${f(xR)} ${f(yb)} ${f(xR - r)} ${f(yb)} H${f(xEnd)}`;
      tip = [xEnd - 9, yb]; dir = [-1, 0];
      grad.setAttribute("x1", "0"); grad.setAttribute("x2", "0"); grad.setAttribute("y1", f(ya)); grad.setAttribute("y2", f(yb));
    } else if (vertical) {
      const x = N[0].cx, y0 = N[0].cy - 20, y1 = S[S.length - 1].b + 8;
      d = `M${f(x)} ${f(y0)} V${f(y1)}`;
      tip = [x, y1 + 8]; dir = [0, 1];
      grad.setAttribute("x1", f(x)); grad.setAttribute("x2", f(x)); grad.setAttribute("y1", f(y0)); grad.setAttribute("y2", f(y1));
    } else {
      // along each top, up in each gap; corners rounded by r
      const r = 7;
      const x0 = S[0].l + 2, xEnd = S[S.length - 1].r + 2;
      d = `M${f(x0)} ${f(N[0].cy)}`;
      for (let i = 0; i < N.length - 1; i++) {
        const gx = (S[i].r + S[i + 1].l) / 2, ya = N[i].cy, yb = N[i + 1].cy, up = yb < ya ? -1 : 1;
        d += ` H${f(gx - r)} Q${f(gx)} ${f(ya)} ${f(gx)} ${f(ya + up * r)} V${f(yb - up * r)} Q${f(gx)} ${f(yb)} ${f(gx + r)} ${f(yb)}`;
      }
      d += ` H${f(xEnd)}`;
      tip = [xEnd + 9, N[N.length - 1].cy]; dir = [1, 0];
      grad.setAttribute("x1", f(x0)); grad.setAttribute("x2", f(xEnd)); grad.setAttribute("y1", "0"); grad.setAttribute("y2", "0");
    }
    line.setAttribute("d", d);
    // a small solid arrowhead at the end of the line
    const [tx, ty] = tip, [dx, dy] = dir, L = 9, W = 5;
    const bx = tx - dx * L, by = ty - dy * L;
    head.setAttribute("d", `M${f(tx)} ${f(ty)} L${f(bx - dy * W)} ${f(by + dx * W)} L${f(bx + dy * W)} ${f(by - dx * W)} Z`);
  };
  draw();
  if ("ResizeObserver" in window) new ResizeObserver(() => draw()).observe(wrap);
  else addEventListener("resize", draw);
  void document.fonts?.ready.then(draw);
}

document.addEventListener("DOMContentLoaded", () => {
  mountWords();
  mountGo();
  mountReel();
  mountKpis();
  mountImpactStats();
  const hired = document.querySelector<HTMLElement>("[data-hired]");
  if (hired) mountHired(hired, REDUCED);
  mountTrack();
  mountLoops();
});
