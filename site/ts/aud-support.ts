/**
 * aud-support.ts — support.html, the page for donors, foundations and champions.
 *
 * The story runs top to bottom, and every beat has a moving picture:
 *   hero        real footage of four student projects; the headline's words rise in one at a time, and the reel at
 *               the foot lights the project on screen (its shot times are in the HTML) and opens its story below
 *   possible    a spotlight across seven projects, each opening on who it helped. The four with footage play their own
 *               clip from the first shot when opened, and on a wide screen the spotlight moves on when the clip ends
 *   growing     a map that lights the founding chapter, draws out to UC Berkeley and NC State, then pops in today's
 *               other chapters from the live feed (unlabelled); the member count climbs 20 → 600+. The 2031 goal lives
 *               in the next section only.
 *   accelerant  campuses: the line draws on its own and reaches the 600-campus goal "later" (past a break in the
 *               x-axis); then the amber "with support" line climbs through the plan's goals and reaches it in 2031.
 *               The goals are the plan's; the on-its-own line is illustrative. A two-way switch flips between them.
 *   help        four photo cards on silent loops, stepping up like stairs; a line draws along their tops
 *               (a snake through a 2×2 grid on tablets, down the left edge on phones)
 *   close       talk with us: the email to hello@ being written; the mock is the mailto link itself
 *
 * Reveals, counters and tilt come from page.ts. Reduced motion: every graphic shows its end state, no loops play.
 */
import "./page";
import { mountLoops, mountFilmButtons } from "./film-loop";
import { mountHired } from "./hired";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
const SVG_NS = "http://www.w3.org/2000/svg";

/** Today's chapters on the map, from the same public feed Find a Chapter reads. Positions are campus locations,
 *  pre-projected into the map's 300×180 space (conic equal-area, the same projection as the outline; tools in the
 *  support worktree folder). The founding chapter, UC Berkeley and NC State are already pinned in the HTML. */
const FEED = "https://dashboard.all-ai-network.org/api/public/network-stats";
const HOME: [number, number] = [192.3, 58.8];
const PLACES: Array<{ re: RegExp; at: [number, number] | null }> = [
  { re: /milwaukee school of engineering|\bmsoe\b/i, at: null },
  { re: /california,?\s*berkeley|\buc\s*berkeley\b/i, at: null },
  { re: /nc state|north carolina state/i, at: null },
  { re: /winona/i, at: [173.9, 53.3] },
  { re: /rose-hulman/i, at: [197.3, 82.4] },
  { re: /platteville/i, at: [180.0, 61.8] },
  { re: /\b(?:uw|wisconsin)[\s,–-]*madison\b/i, at: [185.0, 59.2] },
  { re: /illinois tech|illinois institute of technology/i, at: [194.4, 66.8] },
  { re: /\biona\b/i, at: [263.3, 61.8] },
  { re: /university of florida/i, at: [232.1, 145.0] },
];
/** Lower-48 state centroids in the same space, for a chapter the table above doesn't know yet (by state FIPS). */
const STATES: Record<string, [number, number]> = { "01": [203.8, 127.1], "04": [70.3, 114.9], "05": [175.9, 115.6], "06": [30.1, 87.4], "08": [104.2, 85.3], "09": [267, 56.2], "10": [257.7, 76.4], "11": [250.3, 78.7], "12": [239, 157.8], "13": [223.2, 129], "16": [65.2, 44.1], "17": [186.2, 75.8], "18": [203, 76.4], "19": [167.3, 67.3], "20": [140.1, 90.9], "21": [214.1, 92.1], "22": [176.4, 139.8], "23": [276.4, 27.9], "24": [252.2, 77.6], "25": [272.2, 50.7], "26": [207.8, 48.7], "27": [159, 35.9], "28": [190.7, 131.6], "29": [174.7, 90], "30": [87.5, 30.4], "31": [134.6, 70.5], "32": [48.5, 77.8], "33": [269.2, 41.1], "34": [261.6, 67.9], "35": [97.4, 115.1], "36": [254.8, 49.4], "37": [244.1, 102.5], "38": [132.6, 30.2], "39": [220, 74.3], "40": [144.9, 111.3], "41": [36.7, 39.6], "42": [244.6, 68.1], "44": [273.1, 54], "45": [235.9, 115.6], "46": [133, 50.9], "47": [203, 107.6], "48": [136, 138], "49": [72.9, 79.1], "50": [263.4, 39.8], "51": [246, 89.1], "53": [42.7, 17], "54": [232.4, 84], "55": [183.5, 50.3], "56": [98, 58.8] };
/** If the feed can't be reached, these (all in the feed today) keep the map from going thin. */
const FALLBACK_AT: Array<[number, number]> = [[173.9, 53.3], [197.3, 82.4], [180.0, 61.8], [185.0, 59.2], [194.4, 66.8], [263.3, 61.8], [232.1, 145.0]];

async function chapterSpots(): Promise<Array<[number, number]>> {
  try {
    const ctl = new AbortController(); const t = window.setTimeout(() => ctl.abort(), 5000);
    const res = await fetch(FEED, { headers: { Accept: "application/json" }, signal: ctl.signal });
    window.clearTimeout(t);
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json() as { chapters?: Array<{ university?: string | null; name?: string | null; stateId?: string | null }> };
    const out: Array<[number, number]> = [];
    const seen = new Set<string>();
    for (const c of data.chapters ?? []) {
      const text = `${c.university ?? ""} ${c.name ?? ""}`;
      const place = PLACES.find((p) => p.re.test(text));
      const at = place ? place.at : (c.stateId ? STATES[c.stateId] : undefined);
      if (!at) continue;                       // pinned already, outside the lower 48, or no location yet
      let [x, y] = at;
      const key = `${x},${y}`;
      if (seen.has(key)) { x += 3; y += 2; }    // two chapters on one spot: nudge the second
      seen.add(key);
      out.push([x, y]);
    }
    return out;
  } catch { return FALLBACK_AT; }
}

/** Run fn once, the first time el is at least `threshold` on screen (at once without IntersectionObserver). */
function onceVisible(el: Element, fn: () => void, threshold = 0.3): void {
  if (!("IntersectionObserver" in window)) { fn(); return; }
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); fn(); }
  }, { threshold });
  io.observe(el);
}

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

/* ─────────────── buttons lean a few pixels toward the cursor ─────────────── */
function mountMagnets(): void {
  if (REDUCED || !FINE) return;
  document.querySelectorAll<HTMLElement>("[data-su-magnet]").forEach((b) => {
    let raf = 0, x = 0, y = 0;
    const paint = () => { raf = 0; b.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`; };
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      x = ((e.clientX - r.left) / r.width - 0.5) * 8;
      y = ((e.clientY - r.top) / r.height - 0.5) * 6;
      if (!raf) raf = requestAnimationFrame(paint);
    }, { passive: true });
    b.addEventListener("pointerleave", () => { x = y = 0; if (!raf) raf = requestAnimationFrame(paint); });
  });
}

/* ─────────────── the spotlight: one project open at a time ───────────────
   Wide screens walk it on their own, the same rules as the shared sequencer (ts/sequence.ts): one rAF clock over a
   single predicate, hover read from real pointer movement, a click or an arrow stops it for good, below 900px it
   stays manual. What differs is the clock: a card with footage stays open for its whole clip (the clip is the story,
   in order), and its progress bar is the clip's playhead. Only the open card's clip plays; on a phone, where every
   card is open in a swiped row, whichever clips are on screen play. Photo cards hold for PHOTO_MS. */
type Spot = { show: (i: number) => void };

function mountSpot(): Spot | null {
  const root = document.querySelector<HTMLElement>("[data-su-spot]");
  if (!root) return null;
  const cards = Array.from(root.querySelectorAll<HTMLElement>(".su-card"));
  if (!cards.length) return null;
  const counter = document.querySelector<HTMLElement>("[data-su-cur]");
  const clips = cards.map((c) => c.querySelector<HTMLVideoElement>("video[data-su-clip]"));
  const bars = cards.map((c) => {
    const b = document.createElement("span"); b.className = "seq__bar"; b.setAttribute("aria-hidden", "true"); c.appendChild(b); return b;
  });
  const PHOTO_MS = 6500, MIN_W = 900;
  let cur = 0, elapsed = 0, last = 0, prevT = 0;
  let manual = false, narrow = innerWidth < MIN_W, inView = false, hovering = false;
  const onPhone = new Set<HTMLVideoElement>();

  clips.forEach((v) => { if (v) { v.muted = true; v.playsInline = true; v.loop = true; } });
  /** may footage play at all */
  const live = () => !REDUCED && inView && !document.hidden;
  /** does the spotlight move on by itself */
  const auto = () => live() && !manual && !narrow && !hovering;
  const syncClips = () => clips.forEach((v, i) => {
    if (!v) return;
    const want = live() && (narrow ? onPhone.has(v) : i === cur);
    if (want && v.paused) void v.play().catch(() => {});
    else if (!want && !v.paused) v.pause();
  });
  const setBar = (i: number, p: number) => bars[i].style.setProperty("--p", p.toFixed(3));
  const open = (i: number) => {
    const fresh = i !== cur || !cards[i].classList.contains("is-open");
    cur = i; elapsed = 0; prevT = 0;
    cards.forEach((c, j) => c.classList.toggle("is-open", j === i));
    bars.forEach((_, j) => setBar(j, 0));
    if (counter) counter.textContent = String(i + 1).padStart(2, "0");
    // a card opened on a wide screen starts its clip from the first shot
    const v = clips[i];
    if (v && fresh && !narrow) { try { v.currentTime = 0; } catch { /* not loaded yet: it starts at 0 anyway */ } }
    syncClips();
  };
  const stop = () => { manual = true; root.classList.remove("is-auto"); bars.forEach((_, j) => setBar(j, 0)); };

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = last ? Math.min(now - last, 250) : 0; last = now;
    if (manual || narrow || REDUCED) return;
    const v = clips[cur];
    if (!auto()) {
      // paused by a hover: the clip keeps playing and looping, the bar keeps showing where it is
      if (v && live() && v.duration > 0) setBar(cur, v.currentTime / v.duration);
      if (v) prevT = v.currentTime;
      return;
    }
    root.classList.add("is-auto");
    elapsed += dt;
    if (v) {
      const d = v.duration, t = v.currentTime;
      // the clip has looped back to its start: its story is told, open the next one
      const wrapped = d > 0 && prevT > d * 0.6 && t < prevT - 0.5;
      // a clip that never gets going (blocked, or a slow network) still hands on after a while
      const stalled = elapsed > (d > 0 ? d * 1000 + 4000 : 14000);
      prevT = t;
      if (wrapped || stalled) { open((cur + 1) % cards.length); return; }
      if (d > 0) setBar(cur, t / d);
    } else {
      if (elapsed >= PHOTO_MS) { open((cur + 1) % cards.length); return; }
      setBar(cur, elapsed / PHOTO_MS);
    }
  };

  if (!REDUCED && "IntersectionObserver" in window) {
    new IntersectionObserver((entries) => { inView = entries[entries.length - 1].isIntersecting; syncClips(); }, { threshold: 0.2 }).observe(root);
    const phoneIO = new IntersectionObserver((entries) => {
      for (const e of entries) { const v = e.target as HTMLVideoElement; if (e.isIntersecting) onPhone.add(v); else onPhone.delete(v); }
      syncClips();
    }, { threshold: 0.5 });
    clips.forEach((v) => { if (v) phoneIO.observe(v); });
    // real movement only: a card widening under a still cursor must not count as hovering
    window.addEventListener("mousemove", (e) => { hovering = root.contains(e.target as Node); }, { passive: true });
    document.addEventListener("visibilitychange", () => { last = 0; syncClips(); });
    requestAnimationFrame(frame);
  }
  window.addEventListener("resize", () => {
    const n = innerWidth < MIN_W; if (n === narrow) return;
    narrow = n;
    if (narrow) root.classList.remove("is-auto");
    syncClips();
  }, { passive: true });

  // a click on a card is a choice: it opens and the walk stops for good
  cards.forEach((c, i) => c.addEventListener("click", () => { stop(); if (i !== cur) open(i); }));
  // a keyboard reader tabbing into the row stops the walk (so the focused link never fades out under them),
  // and tabbing onto a closed card's link opens that card
  cards.forEach((c, i) => c.addEventListener("focusin", () => { stop(); if (!c.classList.contains("is-open")) open(i); }));
  const scrollRowTo = (i: number, instant = false) => {
    if (innerWidth < MIN_W) root.scrollTo({ left: cards[i].offsetLeft - cards[0].offsetLeft, behavior: instant || REDUCED ? "auto" : "smooth" });
  };
  // the arrows beside the heading: on a wide screen they open the next card; on a phone they swipe the row
  document.querySelectorAll<HTMLButtonElement>("[data-su-step]").forEach((b) => b.addEventListener("click", () => {
    const n = (cur + Number(b.dataset.suStep) + cards.length) % cards.length;
    stop(); open(n); scrollRowTo(n);
  }));
  // on a phone the row is swiped by hand; the counter follows whichever card is in front
  let sraf = 0;
  root.addEventListener("scroll", () => {
    if (sraf || innerWidth >= MIN_W) return;
    sraf = requestAnimationFrame(() => {
      sraf = 0;
      const x = root.scrollLeft + cards[0].offsetLeft;
      let best = 0;
      cards.forEach((c, i) => { if (Math.abs(c.offsetLeft - x) < Math.abs(cards[best].offsetLeft - x)) best = i; });
      if (best !== cur) { cur = best; if (counter) counter.textContent = String(best + 1).padStart(2, "0"); }
    });
  }, { passive: true });
  // pointing at a closed card opens it, after a beat, without stopping the walk
  let pending = 0, want = -1;
  root.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || innerWidth < MIN_W) return;
    const card = (e.target as Element).closest<HTMLElement>(".su-card");
    const i = card ? cards.indexOf(card) : -1;
    if (i < 0 || card!.classList.contains("is-open") || i === want) return;
    want = i; window.clearTimeout(pending);
    pending = window.setTimeout(() => { open(i); want = -1; }, 130);
  });
  root.addEventListener("pointerleave", () => { window.clearTimeout(pending); want = -1; });

  open(0);
  return {
    /** from the hero's reel: bring the section up and open that story, as a deliberate choice */
    show(i: number) {
      stop(); open(i);
      // on a phone, put the card at the front of its row at once (the row is off screen, and a second smooth scroll
      // started alongside the page's is dropped by the browser), then bring the section up
      scrollRowTo(i, true);
      document.getElementById("possible")?.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
    },
  };
}

/* ─────────────── hero: the reel names the project on screen ───────────────
   Each item carries its shots as "start-end" seconds (data-at). While the footage plays, a frame callback finds the
   shot under the playhead, lights its project and fills that item's line through the shot. */
function mountReel(spot: Spot | null): void {
  const reel = document.querySelector<HTMLElement>("[data-su-reel]");
  const video = document.querySelector<HTMLVideoElement>("[data-su-reel-video]");
  if (!reel) return;
  const items = Array.from(reel.querySelectorAll<HTMLAnchorElement>("[data-at]"));
  const shots = items.map((a) => (a.dataset.at ?? "").trim().split(/\s+/).map((r) => r.split("-").map(Number) as [number, number]));
  let on = -1;
  const paint = () => {
    const t = video ? video.currentTime : 0;
    let hit = -1, p = 0;
    shots.forEach((list, i) => list.forEach(([a, b]) => { if (t >= a && t < b) { hit = i; p = (t - a) / (b - a); } }));
    if (hit < 0) { hit = on >= 0 ? on : 0; p = 1; }
    if (hit !== on) {
      items.forEach((a, i) => { a.classList.toggle("is-on", i === hit); if (i !== hit) a.style.setProperty("--p", "0"); });
      on = hit;
    }
    items[hit].style.setProperty("--p", p.toFixed(3));
  };
  paint();
  items.forEach((a) => a.addEventListener("click", (e) => {
    if (!spot) return;
    e.preventDefault();
    spot.show(Number(a.dataset.suStory) || 0);
  }));
  // no footage running (reduced motion): the poster's project stays lit with its line full
  if (!video || REDUCED) { items[on]?.style.setProperty("--p", "1"); return; }
  // paint on every video frame while it plays (rAF where the frame callback isn't supported)
  type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
  const v = video as FrameVideo;
  // one chain of callbacks at a time: a callback left waiting through a pause picks the chain up again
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

/* ─────────────── the map: founding chapter → coast to coast → today's chapters ─────────────── */
function mountMap(): void {
  const fig = document.querySelector<HTMLElement>("[data-su-map]");
  if (!fig) return;
  const g = fig.querySelector<SVGGElement>("[data-su-dots]");
  const startedAt = { t: 0 };
  if (g) {
    void chapterSpots().then((spots) => {
      const frag = document.createDocumentFragment();
      const late = startedAt.t > 0 && performance.now() - startedAt.t > 1800;
      const made: SVGCircleElement[] = [];
      for (const [x, y] of spots) {
        const c = document.createElementNS(SVG_NS, "circle");
        c.setAttribute("cx", String(x)); c.setAttribute("cy", String(y)); c.setAttribute("r", "2.1");
        const d = Math.min(1, Math.hypot(x - HOME[0], y - HOME[1]) / 120);
        c.style.setProperty("--d", d.toFixed(3));
        // the sequence has already reached the coasts: pop in now, nearest first
        if (late) c.style.setProperty("--dl", `${(d * 0.6).toFixed(2)}s`);
        if (!REDUCED) c.classList.add("is-pre");
        made.push(c); frag.appendChild(c);
      }
      g.appendChild(frag);
      if (!REDUCED) requestAnimationFrame(() => requestAnimationFrame(() => made.forEach((c) => c.classList.remove("is-pre"))));
    });
  }
  // the member count holds its final width, so the word after it never moves
  const count = document.querySelector<HTMLElement>("[data-su-count]");
  const box = count?.closest<HTMLElement>(".su-count");
  if (REDUCED) { fig.classList.add("is-on"); return; }
  fig.classList.add("is-live");
  onceVisible(fig, () => { startedAt.t = performance.now(); fig.classList.add("is-on"); }, 0.3);
  if (!count || !box) return;
  const hold = () => {
    count.style.minWidth = "";
    const fs = parseFloat(getComputedStyle(count).fontSize) || 1;
    const was = count.textContent; count.textContent = count.dataset.suCount || "600";
    count.style.minWidth = `${(count.getBoundingClientRect().width / fs).toFixed(3)}em`;
    count.textContent = was;
  };
  hold();
  void document.fonts?.ready.then(hold);
  count.textContent = "20";
  box.classList.add("is-counting");
  // it climbs when the number itself comes into view (on a phone it sits above the map)
  onceVisible(count, () => {
    const to = parseFloat(count.dataset.suCount || "600"), from = 20, t0 = performance.now() + 200, dur = 1700;
    const tick = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - t0) / dur)), k = 1 - Math.pow(1 - p, 3);
      count.textContent = String(Math.round(from + (to - from) * k));
      if (p < 1) requestAnimationFrame(tick);
      else box.classList.remove("is-counting");
    };
    requestAnimationFrame(tick);
  }, 0.8);
}

/* ─────────────── the accelerant: on its own, then with support ─────────────── */
function mountChart(): void {
  const fig = document.querySelector<HTMLElement>("[data-su-chart]");
  if (!fig) return;
  const toggle = document.querySelector<HTMLElement>(".su-toggle");
  const btns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-su-mode]"));
  const set = (mode: string) => {
    const fuel = mode === "fuel";
    fig.classList.toggle("is-fuel", fuel); fig.classList.toggle("is-own", !fuel);
    toggle?.classList.toggle("is-fuel", fuel);
    btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.suMode === mode)));
  };
  let timer = 0;
  btns.forEach((b) => b.addEventListener("click", () => {
    window.clearTimeout(timer);
    fig.classList.add("is-drawn", "is-touched");
    set(b.dataset.suMode || "fuel");
  }));
  // The HTML ships the finished picture (no script, or reduced motion, sees "with support").
  if (REDUCED) { set("fuel"); return; }
  fig.classList.remove("is-drawn");
  set("own");
  onceVisible(fig, () => {
    fig.classList.add("is-drawn");
    // let the reader watch it grow on its own, then show what support does to the same line
    timer = window.setTimeout(() => { if (!fig.classList.contains("is-touched")) set("fuel"); }, 2900);
  }, 0.45);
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

/* ─────────────── the close: the note to hello@, typed out ─────────────── */
function mountMail(): void {
  const mail = document.querySelector<HTMLElement>("[data-su-mail]");
  const line = mail?.querySelector<HTMLElement>("[data-su-type]");
  if (!mail || !line) return;
  if (REDUCED) { mail.classList.add("is-sent"); return; }
  const text = line.dataset.suType || line.textContent || "";
  mail.classList.add("is-live");
  line.textContent = "";
  onceVisible(mail, () => {
    mail.classList.add("is-typing");
    let n = 0;
    const type = () => {
      n += 1;
      line.textContent = text.slice(0, n);
      if (n < text.length) window.setTimeout(type, text[n - 1] === "." ? 260 : 24);
      else window.setTimeout(() => mail.classList.add("is-sent"), 250);
    };
    window.setTimeout(type, 500);
  }, 0.45);
}

/* ─────────────── copy this page's link ─────────────── */
async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:-1000px;opacity:0";
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch { ok = false; }
    ta.remove(); return ok;
  }
}
function mountCopy(): void {
  document.querySelectorAll<HTMLButtonElement>("[data-su-copy]").forEach((b) => {
    const label = b.querySelector<HTMLElement>("[data-su-copy-label]");
    const was = label?.textContent ?? "";
    b.addEventListener("click", async () => {
      const ok = await copyText(b.dataset.suCopy || location.href.split("#")[0]);
      if (!label) return;
      label.textContent = ok ? "Link copied" : "Press Ctrl+C to copy";
      b.classList.add("is-copied");
      window.setTimeout(() => { label.textContent = was; b.classList.remove("is-copied"); }, 2200);
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  mountWords();
  mountMagnets();
  mountReel(mountSpot());
  const hired = document.querySelector<HTMLElement>("[data-hired]");
  if (hired) mountHired(hired, REDUCED);
  mountMap();
  mountChart();
  mountTrack();
  mountMail();
  mountCopy();
  mountLoops();
  mountFilmButtons();
});
