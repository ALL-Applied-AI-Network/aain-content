/**
 * about-page.ts — the About page.
 *
 *   splitHeadline   the hero headline arrives a word at a time, the neon words carrying their slice of the gradient
 *   mountReel       the hero's footage: three real clips cut shot to shot, a caption bar naming what is on screen
 *   mountGrowth     who we are: a field of dots that holds still while the years scroll past (one club in 2020,
 *                   20 members in 2022, 600+ by 2025, today's chapters as clusters sized by live member counts)
 *   mountFlow       how ALL works: the line draws in, then a light runs it station to station
 *   mountStories    Stories About Us: every piece in ts/stories.ts, filterable, the featured one large
 *   live counts     the member and chapter counts read the dashboard's public network stats, the same feed Find a
 *                   Chapter uses. The HTML carries the counts from 2026-12-13 (13 chapters, 939 members), so a reader
 *                   who can't reach the feed still sees real numbers.
 *   settleHash      other pages link to about.html#numbers; land on it again once fonts and images are in
 *
 * Everything that moves holds still under prefers-reduced-motion.
 */
import { mountLoops, mountFilmButtons } from "./film-loop";
import { storiesByDate, fmtDate, type Story } from "./stories";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FEED = "https://dashboard.all-ai-network.org/api/public/network-stats";
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* ───────────────────────────── the live network ───────────────────────────── */
type Chapter = { name: string; members: number };
type Net = { chapters: number; members: number; list: Chapter[] };
/** The dashboard's numbers on 2026-12-13, for a reader who can't reach the feed. */
const FALLBACK: Net = {
  chapters: 13, members: 939,
  list: [["MSOE AI Club", 747], ["ML@IIT", 100], ["ROAR", 51], ["WSU AI Club", 22], ["UW-Platt AI Club", 10], ["Iona AIRL", 9],
    ["NTUA AI Club", 0], ["URJC AI club", 0], ["NCSU AI-Club", 0], ["Agentic AI Club", 0], ["Student Association of Applied Statistics", 0], ["Gator AI", 0], ["UACS", 0]]
    .map(([name, members]) => ({ name: String(name), members: Number(members) })),
};
let netPromise: Promise<Net> | null = null;
function loadNet(): Promise<Net> {
  if (netPromise) return netPromise;
  netPromise = (async () => {
    try {
      const ctl = new AbortController();
      const t = window.setTimeout(() => ctl.abort(), 5000);
      const res = await fetch(FEED, { headers: { Accept: "application/json" }, signal: ctl.signal });
      window.clearTimeout(t);
      if (!res.ok) throw new Error(String(res.status));
      const d = (await res.json()) as { stats?: { chapters_active?: number; members_total?: number }; chapters?: Array<{ name?: string; members_count?: number }> };
      const list = (d.chapters ?? []).map((c) => ({ name: String(c.name ?? ""), members: Math.max(0, Number(c.members_count) || 0) }));
      const chapters = d.stats?.chapters_active, members = d.stats?.members_total;
      if (!list.length || !chapters || !members) return FALLBACK;
      return { chapters, members, list };
    } catch {
      return FALLBACK;
    }
  })();
  return netPromise;
}
async function mountLiveCounts(): Promise<void> {
  const slots = Array.from(document.querySelectorAll<HTMLElement>("[data-live]"));
  if (!slots.length) return;
  const net = await loadNet();
  const live: Record<string, number> = { chapters: net.chapters, members: net.members };
  for (const el of slots) {
    const n = live[el.dataset.live ?? ""];
    if (n > 0) el.textContent = n.toLocaleString("en-US");
  }
}

/* ───────────────────────────── the brand gradient, sampled ───────────────────────────── */
type RGB = [number, number, number];
const GRAD: Array<[number, RGB]> = [[0, [34, 211, 238]], [.55, [168, 85, 247]], [1, [236, 72, 153]]];
function sample(t: number): RGB {
  t = clamp(t);
  for (let i = 1; i < GRAD.length; i++) {
    const [t1, c1] = GRAD[i], [t0, c0] = GRAD[i - 1];
    if (t <= t1) { const k = (t - t0) / (t1 - t0); return [0, 1, 2].map((j) => Math.round(c0[j] + (c1[j] - c0[j]) * k)) as RGB; }
  }
  return GRAD[GRAD.length - 1][1];
}
const rgb = (c: RGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/* ───────────────────────────── hero: the headline, a word at a time ───────────────────────────── */
function splitHeadline(): void {
  const h = document.querySelector<HTMLElement>("[data-ab-words]");
  if (!h || REDUCED) return;
  let i = 0;
  const wrap = (text: string, em: HTMLElement[] | null): DocumentFragment => {
    const frag = document.createDocumentFragment();
    text.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
      const s = document.createElement("span");
      s.className = "ab-w"; s.textContent = part; s.style.setProperty("--i", String(i++));
      em?.push(s);
      frag.appendChild(s);
    });
    return frag;
  };
  const label = h.textContent?.replace(/\s+/g, " ").trim() || "";
  Array.from(h.childNodes).forEach((n) => {
    if (n.nodeType === Node.TEXT_NODE) { h.replaceChild(wrap(n.textContent || "", null), n); return; }
    if (n instanceof HTMLElement) {
      const words: HTMLElement[] = [];
      const frag = wrap(n.textContent || "", n.tagName === "EM" ? words : null);
      n.textContent = ""; n.appendChild(frag);
      words.forEach((w, k) => {
        const a = sample(k / words.length), b = sample((k + 1) / words.length);
        w.style.backgroundImage = `linear-gradient(90deg, ${rgb(a)}, ${rgb(b)})`;
      });
    }
  });
  h.setAttribute("aria-label", label);
  h.querySelectorAll(".ab-w").forEach((w) => w.setAttribute("aria-hidden", "true"));
  h.classList.add("is-split");
}

/* ───────────────────────────── hero: three real clips, cut shot to shot ───────────────────────────── */
function mountReel(): void {
  const root = document.querySelector<HTMLElement>("[data-ab-reel]");
  const hero = root?.closest<HTMLElement>(".ab-hero");
  if (!root || !hero) return;
  const vids = Array.from(root.querySelectorAll<HTMLVideoElement>("video"));
  const caps = Array.from(hero.querySelectorAll<HTMLElement>(".ab-hero__cap li"));
  if (!vids.length) return;
  // data-rate slows a short shot down; data-out ends each shot before the clip's own next cut, so no stray frame of
  // another scene shows (lab-room cuts to a different room at 3.37s, story-nilus at 6.87s, lab-build at 6.37s)
  const rate = (v: HTMLVideoElement) => Number(v.dataset.rate) || 1;
  vids.forEach((v) => { v.muted = true; v.playsInline = true; v.loop = false; v.defaultPlaybackRate = rate(v); v.playbackRate = rate(v); });
  if (REDUCED) return; // the first shot's poster stays, the first label lit

  let cur = 0, inView = true, switching = false;
  const out = (v: HTMLVideoElement) => Math.min(Number(v.dataset.out) || v.duration || 6, v.duration || Infinity);
  const filmOpen = () => !!document.querySelector("dialog[open]");
  const want = () => inView && !document.hidden && !filmOpen();
  const warm = (v: HTMLVideoElement) => { if (v.preload !== "auto") { v.preload = "auto"; v.load(); } };
  const setCaps = () => caps.forEach((c, k) => { c.classList.toggle("is-on", k === cur); c.classList.toggle("is-done", k < cur); if (k !== cur) c.style.setProperty("--p", k < cur ? "1" : "0"); });

  const cut = () => {
    if (switching) return;
    switching = true;
    const prev = vids[cur];
    cur = (cur + 1) % vids.length;
    const next = vids[cur];
    warm(next);
    warm(vids[(cur + 1) % vids.length]);
    next.currentTime = 0;
    next.playbackRate = rate(next);
    const show = () => {
      // the outgoing shot holds its last frame while the next one dissolves in over it
      prev.pause();
      next.classList.add("is-on", "is-zoom");
      prev.classList.remove("is-on");
      window.setTimeout(() => { if (!prev.classList.contains("is-on")) prev.classList.remove("is-zoom"); }, 700);
      setCaps();
      switching = false;
    };
    void next.play().then(show).catch(() => { switching = false; show(); });
  };

  const tick = () => {
    const v = vids[cur];
    if (want()) {
      if (v.paused && !switching) void v.play().catch(() => {});
      const o = out(v);
      if (o && isFinite(o)) caps[cur]?.style.setProperty("--p", String(clamp(v.currentTime / o)));
      if (!switching && (v.ended || (o && v.currentTime >= o - 0.05))) cut();
    } else if (!v.paused) {
      v.pause();
    }
    requestAnimationFrame(tick);
  };
  new IntersectionObserver((es) => { inView = es[0].isIntersecting; }, { threshold: 0.05 }).observe(hero);
  vids[0].addEventListener("playing", () => warm(vids[1]), { once: true });
  setCaps();
  requestAnimationFrame(() => requestAnimationFrame(() => vids[0].classList.add("is-zoom")));
  void vids[0].play().catch(() => {});
  requestAnimationFrame(tick);
}

/* ───────────────────────────── who we are: the field of dots ───────────────────────────── */
type Dot = { x: number; y: number; r: number; a: number; fx: number; fy: number; fr: number; fa: number; tx: number; ty: number; tr: number; ta: number; ph: number; d: number };
type Ring = { x: number; y: number; r: number };
const READ: Array<{ k: string; n: (net: Net) => string; t: (net: Net) => string }> = [
  { k: "2020", n: () => "1", t: () => "club, with a budget of zero" },
  { k: "2022", n: () => "20", t: () => "members at the founding chapter" },
  { k: "2025", n: () => "600+", t: () => "members at the founding chapter" },
  { k: "Today, live from the dashboard", n: (net) => net.members.toLocaleString("en-US"), t: (net) => `members across ${net.chapters} chapters on ALL` },
];

function mountGrowth(): void {
  const stage = document.querySelector<HTMLElement>("[data-ab-grow]");
  const cv = stage?.querySelector<HTMLCanvasElement>("canvas");
  const tl = document.querySelector<HTMLElement>(".ab-tl");
  if (!stage || !cv || !tl) return;
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  const pin = stage.closest<HTMLElement>(".ab-grow__pin");
  const items = Array.from(tl.querySelectorAll<HTMLElement>(".ab-tl__i"));
  const readEl = stage.querySelector<HTMLElement>(".ab-grow__read");
  const kEl = stage.querySelector<HTMLElement>("[data-ab-k]"), nEl = stage.querySelector<HTMLElement>("[data-ab-n]"), tEl = stage.querySelector<HTMLElement>("[data-ab-t]");
  const pips = Array.from(stage.querySelectorAll<HTMLElement>(".ab-grow__dots li"));

  let net: Net = FALLBACK;
  let W = 0, H = 0, dpr = 1;
  let dots: Dot[] = [];
  let rings: Ring[] = [];      // chapters still setting up (no members yet): hollow rings in today's state
  let hubs: Array<{ x: number; y: number; r: number; name: string }> = [];
  let state = -1, t0 = 0, ringA = 0, onScreen = false, raf = 0;
  const DUR = 1500;

  /** A sunflower disc of n points around (cx, cy), spacing c. */
  const disc = (n: number, cx: number, cy: number, c: number): Array<[number, number]> => {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < n; i++) { const r = c * Math.sqrt(i + 0.5), th = i * 2.39996; pts.push([cx + r * Math.cos(th), cy + r * Math.sin(th)]); }
    return pts;
  };
  const field = () => ({ cx: W / 2, cy: H * (W < 520 ? 0.4 : 0.41), R: Math.min(W, H) });

  /** Where every dot sits, and how big and bright, in state s. */
  function targets(s: number): void {
    const { cx, cy, R } = field();
    const total = dots.length;
    const hide = (d: Dot, x: number, y: number) => { d.tx = x; d.ty = y; d.tr = 0.6; d.ta = 0; };
    rings = []; hubs = [];
    if (s <= 0) {
      dots.forEach((d, i) => (i === 0 ? Object.assign(d, { tx: cx, ty: cy, tr: Math.max(6, R * 0.018), ta: 1 }) : hide(d, cx, cy)));
    } else if (s === 1) {
      const pts = disc(20, cx, cy, R * 0.032);
      dots.forEach((d, i) => (i < 20 ? Object.assign(d, { tx: pts[i][0], ty: pts[i][1], tr: Math.max(3.2, R * 0.0095), ta: 1 }) : hide(d, cx, cy)));
    } else if (s === 2) {
      const pts = disc(600, cx, cy, R * 0.0118);
      dots.forEach((d, i) => (i < 600 ? Object.assign(d, { tx: pts[i][0], ty: pts[i][1], tr: Math.max(1.5, R * 0.0042), ta: 1 }) : hide(d, cx, cy)));
    } else {
      // today: the founding chapter in the middle, every other chapter on a ring around it, sized by its members
      const live = [...net.list].filter((c) => c.members > 0).sort((a, b) => b.members - a.members);
      const soon = net.list.filter((c) => c.members === 0);
      const c = R * 0.0074, rx = W * 0.375, ry = H * 0.27;
      const others = live.slice(1);
      const slots = others.length + soon.length;
      // the biggest chapters take the wide left and right of the ring, alternating sides; the rest fill in, top and
      // bottom last (degrees, 0 = right, 90 = down)
      const PREF = [180, 0, 214, -34, 146, 34, 246, -66, 114, 66, 270, 90];
      const order: number[] = [];
      for (let k = 0; k < slots; k++) order.push(((k < PREF.length ? PREF[k] : 15 + (k * 360) / slots) * Math.PI) / 180);
      let i = 0;
      const place = (n: number, x: number, y: number, name: string) => {
        const pts = disc(n, x, y, c);
        for (let k = 0; k < n && i < total; k++, i++) Object.assign(dots[i], { tx: pts[k][0], ty: pts[k][1], tr: Math.max(1.25, R * 0.0033), ta: 1 });
        hubs.push({ x, y, r: c * Math.sqrt(n) + 6, name });
      };
      if (live[0]) place(live[0].members, cx, cy, live[0].name);
      others.forEach((ch, k) => place(ch.members, cx + rx * Math.cos(order[k]), cy + ry * Math.sin(order[k]), ch.name));
      soon.forEach((ch, k) => { const a = order[others.length + k]; rings.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a), r: Math.max(4, R * 0.011) }); });
      for (; i < total; i++) hide(dots[i], cx, cy);
    }
  }

  function setState(s: number, instant = false): void {
    if (s === state) return;
    const prev = state;
    state = s;
    stage!.dataset.state = String(s);
    pips.forEach((p, k) => p.classList.toggle("is-on", k === s));
    // the readout: year, number, words
    const r = READ[clamp(s, 0, 3)];
    if (kEl && nEl && tEl && readEl) {
      kEl.textContent = r.k; tEl.textContent = r.t(net);
      const final = r.n(net);
      const m = final.match(/^(\d[\d,]*)(.*)$/);
      const from = prev >= 0 ? Number((nEl.textContent || "0").replace(/[^\d]/g, "")) || 0 : 0;
      if (m && !REDUCED && !instant && prev >= 0) {
        const to = Number(m[1].replace(/,/g, "")), suf = m[2], ts = performance.now();
        const step = (now: number) => {
          const p = Math.min(1, (now - ts) / 1100), e = 1 - Math.pow(1 - p, 3);
          nEl.textContent = Math.round(from + (to - from) * e).toLocaleString("en-US") + (p >= 1 ? suf : "");
          if (p < 1 && state === s) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      } else nEl.textContent = final;
      readEl.classList.remove("is-swap"); void readEl.offsetWidth; readEl.classList.add("is-swap");
    }
    dots.forEach((d) => { d.fx = d.x; d.fy = d.y; d.fr = d.r; d.fa = d.a; });
    targets(s);
    t0 = performance.now();
    if (REDUCED || instant) { dots.forEach((d) => { d.x = d.tx; d.y = d.ty; d.r = d.tr; d.a = d.ta; }); ringA = s === 3 ? 1 : 0; draw(performance.now()); }
    else kick();
  }

  function size(): void {
    const b = stage!.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = b.width; H = b.height;
    cv!.width = Math.round(W * dpr); cv!.height = Math.round(H * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    const need = Math.max(620, net.members + 4);
    while (dots.length < need) { const cx = W / 2, cy = H * 0.41; dots.push({ x: cx, y: cy, r: 0.6, a: 0, fx: cx, fy: cy, fr: 0.6, fa: 0, tx: cx, ty: cy, tr: 0.6, ta: 0, ph: Math.random() * Math.PI * 2, d: Math.random() * 260 }); }
    if (state >= 0) { targets(state); dots.forEach((d) => { d.x = d.tx; d.y = d.ty; d.r = d.tr; d.a = d.ta; }); }
    draw(performance.now());
  }

  const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  function draw(now: number): void {
    const c = ctx!;
    c.clearRect(0, 0, W, H);
    const { cx, cy } = field();
    let moving = false;
    // the soft light behind the founding chapter
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, Math.min(W, H) * 0.42);
    g.addColorStop(0, "rgba(168,85,247,0.16)"); g.addColorStop(1, "rgba(168,85,247,0)");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const tt = now / 1000;
    // today: the lines between chapters and the rings of the ones setting up
    const want = state === 3 ? 1 : 0;
    if (Math.abs(ringA - want) > 0.01 && !REDUCED) { ringA += (want - ringA) * 0.06; moving = true; } else ringA = want;
    if (ringA > 0.01 && hubs.length) {
      const hub = hubs[0];
      c.lineWidth = 1;
      [...hubs.slice(1), ...rings].forEach((h, k) => {
        const lg = c.createLinearGradient(hub.x, hub.y, h.x, h.y);
        lg.addColorStop(0, `rgba(168,85,247,${0.0})`); lg.addColorStop(0.35, `rgba(168,85,247,${0.32 * ringA})`); lg.addColorStop(1, `rgba(34,211,238,${0.4 * ringA})`);
        c.strokeStyle = lg; c.setLineDash(k < hubs.length - 1 ? [] : [2, 4]);
        c.beginPath(); c.moveTo(hub.x, hub.y); c.lineTo(h.x, h.y); c.stroke();
      });
      c.setLineDash([]);
      rings.forEach((r) => { c.strokeStyle = `rgba(244,244,246,${0.5 * ringA})`; c.lineWidth = 1.2; c.beginPath(); c.arc(r.x, r.y, r.r, 0, Math.PI * 2); c.stroke(); });
    }
    for (const d of dots) {
      if (!REDUCED) {
        const p = clamp((now - t0 - d.d) / DUR);
        if (p < 1) {
          moving = true;
          const e = ease(p);
          d.x = d.fx + (d.tx - d.fx) * e; d.y = d.fy + (d.ty - d.fy) * e; d.r = d.fr + (d.tr - d.fr) * e; d.a = d.fa + (d.ta - d.fa) * e;
        } else { d.x = d.tx; d.y = d.ty; d.r = d.tr; d.a = d.ta; }
      }
      if (d.a < 0.02) continue;
      const jx = REDUCED ? 0 : Math.sin(tt * 0.7 + d.ph) * 0.7, jy = REDUCED ? 0 : Math.cos(tt * 0.6 + d.ph) * 0.7;
      const col = sample((d.x - W * 0.15) / (W * 0.7));
      c.fillStyle = rgb(col, d.a * 0.95);
      c.beginPath(); c.arc(d.x + jx, d.y + jy, d.r, 0, Math.PI * 2); c.fill();
    }
    // the one club, in 2020: a glow around the single dot
    if (state === 0 && dots[0]) {
      const d = dots[0], pulse = REDUCED ? 0.5 : 0.5 + 0.5 * Math.sin(tt * 2);
      const gg = c.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r * 6);
      gg.addColorStop(0, `rgba(34,211,238,${0.35 + 0.2 * pulse})`); gg.addColorStop(1, "rgba(34,211,238,0)");
      c.fillStyle = gg; c.beginPath(); c.arc(d.x, d.y, d.r * 6, 0, Math.PI * 2); c.fill();
    }
    if (!REDUCED && onScreen && !document.hidden) raf = requestAnimationFrame(draw);
    else raf = 0;
    void moving;
  }
  const kick = () => { if (!raf && onScreen && !REDUCED) raf = requestAnimationFrame(draw); };

  // which year is being read: the last one whose top has passed the reading line
  const narrow = matchMedia("(max-width: 900px)");
  const read = () => {
    const pb = pin?.getBoundingClientRect();
    const line = narrow.matches && pb ? pb.bottom + (innerHeight - pb.bottom) * 0.3 : innerHeight * 0.56;
    let s = 0, lit = -1;
    items.forEach((li, k) => { const top = li.getBoundingClientRect().top; if (top < line) { lit = k; s = Number(li.dataset.state) || 0; } });
    items.forEach((li, k) => li.classList.toggle("is-lit", k <= lit));
    const r = tl.getBoundingClientRect();
    tl.style.setProperty("--fill", (clamp((line - r.top) / r.height) * 100).toFixed(1) + "%");
    setState(s);
  };

  size();
  setState(0, true);
  new ResizeObserver(() => { size(); }).observe(stage);
  new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; if (onScreen) kick(); }, { threshold: 0 }).observe(stage);
  document.addEventListener("visibilitychange", kick);
  window.addEventListener("scroll", read, { passive: true });
  window.addEventListener("resize", read);
  read();
  void loadNet().then((n) => { net = n; const s = state; state = -1; size(); setState(s, true); });
}

/* ───────────────────────────── how ALL works: draw the line, then run the light ───────────────────────────── */
function mountFlow(): void {
  const f = document.querySelector<HTMLElement>("[data-ab-flow]");
  if (!f) return;
  if (REDUCED || !("IntersectionObserver" in window)) { f.classList.add("is-in"); return; }
  let timer = 0;
  new IntersectionObserver((es) => {
    const on = es[0].isIntersecting;
    if (on) {
      f.classList.add("is-in");
      window.clearTimeout(timer);
      timer = window.setTimeout(() => f.classList.add("is-run"), f.dataset.ran ? 200 : 1500);
      f.dataset.ran = "1";
    } else {
      window.clearTimeout(timer);
      f.classList.remove("is-run");
    }
  }, { threshold: 0.35 }).observe(f);
}

/* ───────────────────────────── Stories About Us ───────────────────────────── */
type FilterId = "all" | "events" | "research" | "awards" | "video";
const FILTERS: Array<{ id: FilterId; label: string; lead: string }> = [
  { id: "all", label: "All", lead: "Featured story" },
  { id: "events", label: "Events", lead: "Latest event" },
  { id: "research", label: "Research", lead: "Featured research" },
  { id: "awards", label: "Awards", lead: "Latest award" },
  { id: "video", label: "Video", lead: "Video" },
];
const matches = (s: Story, f: FilterId) => f === "all" || (f === "video" ? s.kind === "video" : !!s.tags?.includes(f));
const ICON = {
  article: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 5h12v13a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2V5Z"/><path d="M16 9h3a1 1 0 0 1 1 1v8a2 2 0 0 1-2 2"/><path d="M8 9h4M8 13h4M8 17h2"/></svg>',
  video: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M8 5.5v13l11-6.5z"/></svg>',
  award: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 5v14"/><path d="m6 13 6 6 6-6"/></svg>',
};
/** "Read on MSOE News", "Watch on Vimeo". */
const goLabel = (s: Story) => (s.kind === "video" ? `Watch on ${s.outlet.replace(/^.* on /, "")}` : `Read on ${s.outlet}`);
const srcRow = (s: Story) => {
  const kind = s.award ? "award" : s.kind;
  return `<span class="ab-src"><span class="ab-src__ic${kind !== "article" ? ` ab-src__ic--${kind}` : ""}" title="${s.award ? "Award" : s.kind === "video" ? "Video" : "Press"}">${ICON[kind]}</span><span class="ab-src__o">${esc(s.outlet)}</span><span class="ab-src__d">${fmtDate(s.date)}</span></span>`;
};
const marks = (s: Story) => `${s.award ? `<span class="ab-award">${ICON.award}${esc(s.award)}</span>` : ""}${s.kind === "video" ? `<span class="ab-vid" aria-hidden="true">${ICON.video}</span>` : ""}`;
const pos = (s: Story) => (s.pos ? ` style="object-position:${esc(s.pos)}"` : "");
/** A headline as published, but "man-made" never breaks at its hyphen. */
const headline = (t: string) => esc(t).replace(/(\w)-(\w)/g, "$1\u2011$2");

function mountStories(): void {
  const bar = document.querySelector<HTMLElement>("[data-ab-filters]");
  const leadEl = document.querySelector<HTMLElement>("[data-ab-lead]");
  const grid = document.querySelector<HTMLElement>("[data-ab-grid]");
  const more = document.querySelector<HTMLButtonElement>("[data-ab-more]");
  if (!bar || !leadEl || !grid || !more) return;
  const all = storiesByDate();
  const id = (s: Story) => all.indexOf(s);
  const years = all.map((s) => Number(s.date.slice(0, 4)));
  let filter: FilterId = "all", expanded = false;

  bar.innerHTML = FILTERS.map((f) => {
    const n = all.filter((s) => matches(s, f.id)).length;
    return `<button type="button" class="ab-tab" data-f="${f.id}" aria-pressed="${f.id === filter}">${f.label}<i>${n}</i></button>`;
  }).join("") + `<span class="ab-press__sum">${all.length} stories &middot; ${Math.min(...years)}&ndash;${Math.max(...years)}</span>`;
  const tabs = Array.from(bar.querySelectorAll<HTMLButtonElement>(".ab-tab"));
  const slide = () => {
    const on = tabs.find((t) => t.dataset.f === filter);
    if (!on) return;
    bar.style.setProperty("--x", `${on.offsetLeft}px`);
    bar.style.setProperty("--w", `${on.offsetWidth}px`);
    // on a phone the row scrolls sideways: bring the chosen tab fully into view
    if (bar.scrollWidth > bar.clientWidth + 1) {
      const pad = 20, l = on.offsetLeft - pad, r = on.offsetLeft + on.offsetWidth + pad - bar.clientWidth;
      if (bar.scrollLeft > l) bar.scrollTo({ left: l, behavior: REDUCED ? "auto" : "smooth" });
      else if (bar.scrollLeft < r) bar.scrollTo({ left: r, behavior: REDUCED ? "auto" : "smooth" });
    }
  };

  const render = () => {
    const list = all.filter((s) => matches(s, filter));
    const lead = list.find((s) => s.featured) ?? list[0];
    const rest = list.filter((s) => s !== lead);
    const f = FILTERS.find((x) => x.id === filter)!;
    if (lead) {
      const media = lead.clip && !REDUCED
        ? `<video data-loop muted loop playsinline preload="metadata" poster="${esc(lead.image)}"${pos(lead)} aria-hidden="true"><source src="${esc(lead.clip)}" type="video/mp4" /></video>`
        : `<img src="${esc(lead.image)}" alt="" loading="lazy" decoding="async"${pos(lead)} />`;
      leadEl.innerHTML = `<a class="ab-lead" href="${esc(lead.url)}" target="_blank" rel="noopener">
        <span class="ab-lead__media">${media}${marks(lead)}</span>
        <span class="ab-lead__body"><span class="ab-lead__k">${f.lead}</span>${srcRow(lead)}<h3 class="ab-lead__t${lead.title.length > 64 ? " ab-lead__t--long" : ""}">${headline(lead.title)}</h3><p class="ab-lead__d">${esc(lead.blurb)}</p><span class="ab-lead__go">${goLabel(lead)}${ICON.out}</span></span></a>`;
      mountLoops(leadEl);
    } else leadEl.innerHTML = "";
    const cap = filter === "all" && !expanded ? 6 : rest.length;
    grid.innerHTML = rest.slice(0, cap).map((s, k) => `<li style="--n:${k}"><a class="ab-sc" href="${esc(s.url)}" target="_blank" rel="noopener" style="view-transition-name:ab-s${id(s)}">
      <span class="ab-sc__media"><img src="${esc(s.image)}" alt="" loading="lazy" decoding="async"${pos(s)} />${marks(s)}</span>
      <span class="ab-sc__body">${srcRow(s)}<h3 class="ab-sc__t">${headline(s.title)}</h3><p class="ab-sc__d">${esc(s.blurb)}</p><span class="ab-sc__go">${s.kind === "video" ? "Watch" : "Read"}${ICON.out}</span></span></a></li>`).join("");
    const hidden = rest.length - cap;
    more.hidden = hidden <= 0;
    if (hidden > 0) more.innerHTML = `Show all ${list.length} stories${ICON.down}`;
    tabs.forEach((t) => t.setAttribute("aria-pressed", String(t.dataset.f === filter)));
    slide();
  };

  const swap = (fn: () => void) => {
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (!REDUCED && typeof doc.startViewTransition === "function") { doc.startViewTransition(fn); return; }
    fn();
    if (!REDUCED) { grid.classList.remove("is-new"); void grid.offsetWidth; grid.classList.add("is-new"); }
  };
  tabs.forEach((t) => t.addEventListener("click", () => {
    const f = t.dataset.f as FilterId;
    if (f === filter) return;
    filter = f; expanded = false;
    swap(render);
  }));
  more.addEventListener("click", () => { expanded = true; swap(render); });
  render();
  window.addEventListener("resize", slide);
  void document.fonts?.ready.then(slide);
}

/** Other pages link their number markers here (about.html#numbers, #numbers-salary, ...). The browser jumps to the
 *  anchor before the web fonts arrive, and the text above reflows when they do, so the jump lands short. Once the
 *  fonts and images are in, land on the anchor again, unless the reader has already started scrolling. */
function settleHash(): void {
  const id = decodeURIComponent(location.hash.slice(1));
  const el = id ? document.getElementById(id) : null;
  if (!el) return;
  let moved = false;
  const stop = () => { moved = true; };
  ["wheel", "touchstart", "keydown", "mousedown"].forEach((t) => window.addEventListener(t, stop, { once: true, passive: true }));
  // measured from layout (offsetTop), not the box on screen, so a card still easing in from its reveal doesn't skew it
  const layoutTop = (n: HTMLElement): number => {
    let y = 0;
    for (let e: HTMLElement | null = n; e; e = e.offsetParent as HTMLElement | null) y += e.offsetTop;
    return y;
  };
  const land = () => {
    if (moved) return;
    const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    window.scrollTo({ top: Math.max(0, layoutTop(el) - margin), behavior: "auto" });
  };
  void document.fonts?.ready.then(() => requestAnimationFrame(land));
  window.addEventListener("load", () => window.setTimeout(land, 80), { once: true });
}

splitHeadline();
document.addEventListener("DOMContentLoaded", () => {
  mountReel();
  mountGrowth();
  mountFlow();
  mountStories();
  mountLoops();
  mountFilmButtons();
  void mountLiveCounts();
  settleHash();
});
