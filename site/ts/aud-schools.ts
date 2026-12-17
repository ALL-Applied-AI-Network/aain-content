/**
 * aud-schools.ts — the Schools page (schools.html, styles in aud-schools.css).
 *
 * Reveals and tilt come from page.ts; silent loops and the film dialog from film-loop.ts; the outcomes card
 * from impact-stats.ts. This file adds what is particular to the page:
 *
 *   • the hero headline, arriving a word at a time (the neon line's words each carry their slice of the gradient)
 *   • the overview, why an ALL chapter: our network's mark, a wire from it down into each of its two cards
 *     (01 organize events, 02 connect students), whose rows come in as the wire lands; the $2,000 counts up
 *   • each part's tab (01 organize, 02 connect): it holds under the header while its part is read, its line
 *     filling as it goes (the card's wire comes down into its node; CSS)
 *   • 01 organize: the platform, a dashboard scene assembling itself when it scrolls in, scaled as one piece on
 *     narrower screens, each piece named with what it does and what our team does with you: the attendance count
 *     goes up by one each time the QR's scan line passes, and the sponsored events card runs a Lab from
 *     Organize with ALL to the day on a loop; then the $2,000 counts up
 *   • 02 connect: an arrow from Direct Supply's logo to what its Applied AI Director said, in the part's
 *     colour, and the 70%
 *   • the map: live chapters from the dashboard's public endpoint, each wired back to the founding chapter, and
 *     the section's chapter count from the same feed (the About page's number)
 *   • the close: the hero's Lab footage again, held to its audience shots (one file, looped by hand)
 *
 * Every piece shows its end state under prefers-reduced-motion, and the page reads in full without JS.
 */
import "./page";
import { mountLoops, mountFilmButtons } from "./film-loop";
import { mountImpactStats } from "./impact-stats";
import { geoAlbers, geoContains } from "d3";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
document.documentElement.classList.add("sc-js");
// page.ts counts every [data-count] up from zero, even under reduced motion. The HTML already holds the
// final figures, so here they simply stay put (this runs before page.ts's DOMContentLoaded handler).
if (REDUCED) document.querySelectorAll("main [data-count], section [data-count]").forEach((el) => el.removeAttribute("data-count"));

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
type RGB = [number, number, number];
type Pt = [number, number];

/** The brand gradient, violet to pink, as stops we can sample. */
const GRAD: Array<[number, RGB]> = [[0, [192, 132, 252]], [.42, [168, 85, 247]], [1, [236, 72, 153]]];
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

/** Count a figure up from zero, keeping whatever sits around the number ("70%", "$2,000"). */
function countUp(el: HTMLElement, ms = 1000): void {
  const target = Number(el.dataset.scN);
  const m = (el.textContent || "").match(/^([^\d]*)(\d[\d,.]*)(.*)$/);
  if (!m || !target || REDUCED) return;
  const [, pre, , suf] = m; const t0 = performance.now();
  const tick = (now: number) => {
    const p = Math.min(1, (now - t0) / ms), k = 1 - Math.pow(1 - p, 3);
    el.textContent = pre + Math.round(target * k).toLocaleString("en-US") + suf;
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
/** Hold a figure at zero ("$0", "0%") until its count starts, so the final number never shows first and then
 *  drops back to zero. Only for figures that are on screen before they count; never under reduced motion. */
function prime(el: HTMLElement): void {
  const m = (el.textContent || "").match(/^([^\d]*)(\d[\d,.]*)(.*)$/);
  if (m && !REDUCED) el.textContent = m[1] + "0" + m[3];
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

/* ───────────────────────────── why an ALL chapter: our network and its two cards ───────────────────────────── */
/** A wire from the network's mark down into each card: straight down, a rounded turn, across, a rounded turn,
 *  and down onto the card's top edge at its middle. Stacked (a phone), one wire straight into the first card.
 *  The rows of both cards arrive as the wires land (CSS delays on .is-on). */
function mountNetwork(): void {
  const net = document.querySelector<HTMLElement>("[data-sc-net]");
  const svg = net?.querySelector<SVGSVGElement>(".sc-netw__wires");
  const hub = net?.querySelector<HTMLElement>(".sc-hub");
  const arms = net ? Array.from(net.querySelectorAll<HTMLElement>("[data-sc-arm]")) : [];
  if (!net || !svg || !hub || arms.length !== 2) return;
  const HUB = "#a855f7";
  const colors = arms.map((a) => a.style.getPropertyValue("--a").trim() || HUB);
  const tab = document.querySelector<HTMLElement>("#organize [data-sc-tab]");
  const node = tab?.querySelector<HTMLElement>(".sc-tab__node") ?? null;
  let on = false, fed = false;

  const build = () => {
    const N = net.getBoundingClientRect();
    if (!N.width) return;
    const rel = (el: Element) => { const r = el.getBoundingClientRect(); return { l: r.left - N.left, t: r.top - N.top, b: r.bottom - N.top, cx: (r.left + r.right) / 2 - N.left }; };
    const H = rel(hub), A = arms.map(rel);
    const stacked = A[1].t > A[0].b - 1;
    const sx = H.cx, sy = H.b + 12;
    svg.setAttribute("viewBox", `0 0 ${f1(N.width)} ${f1(N.height)}`);
    let defs = "", wires = "", ghosts = "", socks = "";
    const sock = (x: number, y: number, col: string) => { socks += `<circle class="sc-sock" cx="${f1(x)}" cy="${f1(y)}" r="4.5" style="color:${col};stroke:${col}"/>`; };
    const targets = stacked ? [0] : [0, 1];
    targets.forEach((k) => {
      const ex = A[k].cx, ey = A[k].t;
      let d: string;
      if (Math.abs(ex - sx) < 2) d = `M ${f1(sx)} ${f1(sy)} L ${f1(sx)} ${f1(ey)}`;
      else {
        const ym = (sy + ey) / 2, dir = Math.sign(ex - sx), r = Math.min(16, (ey - sy) / 2 - 1, Math.abs(ex - sx) / 2);
        d = `M ${f1(sx)} ${f1(sy)} L ${f1(sx)} ${f1(ym - r)} Q ${f1(sx)} ${f1(ym)} ${f1(sx + dir * r)} ${f1(ym)} L ${f1(ex - dir * r)} ${f1(ym)} Q ${f1(ex)} ${f1(ym)} ${f1(ex)} ${f1(ym + r)} L ${f1(ex)} ${f1(ey)}`;
      }
      defs += `<linearGradient id="sc-arm-w${k}" gradientUnits="userSpaceOnUse" x1="${f1(sx)}" y1="${f1(sy)}" x2="${f1(ex)}" y2="${f1(ey)}"><stop offset="0" stop-color="${HUB}"/><stop offset="1" stop-color="${colors[k]}"/></linearGradient>`;
      ghosts += `<path class="sc-wire--ghost" d="${d}"/>`;
      wires += `<path class="sc-wire" d="${d}" stroke="url(#sc-arm-w${k})"/>`;
      sock(ex, ey, colors[k]);
    });
    sock(sx, sy, HUB);
    // side by side, the first card's wire carries on out of its foot and down into the node of its section's tab
    // (01 organize opens right under the overview), so the card and its section read as one line
    let feed = "";
    tab?.classList.toggle("has-wire", !stacked && !!node);
    if (!stacked && node) {
      const T = rel(node), x0 = A[0].cx, y0 = A[0].b, x1 = T.cx, y1 = T.t;
      if (y1 > y0 + 24) {
        const ym = y0 + Math.min(40, (y1 - y0) / 2), dir = Math.sign(x1 - x0) || 1, r = Math.min(16, (ym - y0) - 1, (y1 - ym) - 1, Math.abs(x1 - x0) / 2);
        const d = Math.abs(x1 - x0) < 2 ? `M ${f1(x0)} ${f1(y0)} L ${f1(x1)} ${f1(y1)}`
          : `M ${f1(x0)} ${f1(y0)} L ${f1(x0)} ${f1(ym - r)} Q ${f1(x0)} ${f1(ym)} ${f1(x0 + dir * r)} ${f1(ym)} L ${f1(x1 - dir * r)} ${f1(ym)} Q ${f1(x1)} ${f1(ym)} ${f1(x1)} ${f1(ym + r)} L ${f1(x1)} ${f1(y1)}`;
        feed = `<path class="sc-wire--ghost" d="${d}"/><path class="sc-wire sc-wire--feed" d="${d}" stroke="${colors[0]}"/>`;
        socks += `<circle class="sc-sock sc-sock--feed" cx="${f1(x0)}" cy="${f1(y0)}" r="4.5" style="color:${colors[0]};stroke:${colors[0]}"/>`;
      }
    }
    svg.innerHTML = `<defs>${defs}</defs><g>${ghosts}</g><g>${wires}</g><g>${feed}</g><g>${socks}</g>`;
    svg.querySelectorAll<SVGPathElement>(".sc-wire").forEach((p) => {
      const L = p.getTotalLength();
      p.style.strokeDasharray = `${L} ${L + 1}`;
      const drawn = p.classList.contains("sc-wire--feed") ? fed : on;
      p.style.strokeDashoffset = drawn || REDUCED ? "0" : `${L}`;
    });
  };

  const go = () => {
    if (on) return;
    on = true;
    net.classList.add("is-on");
    svg.querySelectorAll<SVGPathElement>(".sc-wire").forEach((p) => {
      p.style.transition = REDUCED ? "none" : "stroke-dashoffset .8s cubic-bezier(.6,0,.2,1)";
      p.style.strokeDashoffset = "0";
    });
    window.setTimeout(() => net.classList.add("is-wired"), REDUCED ? 0 : 760);
    // the $2,000 counts as its row starts to come in (the second row: .6s + 120ms, aud-schools.css)
    net.querySelectorAll<HTMLElement>("[data-sc-n]").forEach((el) => window.setTimeout(() => countUp(el, 1100), REDUCED ? 0 : 720));
  };

  // the feed into the tab draws as the tab comes on screen
  const feedIn = () => {
    if (fed) return;
    fed = true;
    svg.querySelectorAll<SVGPathElement>(".sc-wire--feed").forEach((p) => {
      p.style.transition = REDUCED ? "none" : "stroke-dashoffset .9s cubic-bezier(.6,0,.2,1)";
      p.style.strokeDashoffset = "0";
    });
  };

  build();
  if (typeof ResizeObserver === "function") new ResizeObserver(() => build()).observe(net);
  else addEventListener("resize", build);
  document.fonts?.ready.then(build);
  if (REDUCED || !("IntersectionObserver" in window)) { go(); feedIn(); return; }
  if (node) new IntersectionObserver((es, o) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); feedIn(); } }, { threshold: 1, rootMargin: "0px 0px -12% 0px" }).observe(node);
  net.querySelectorAll<HTMLElement>("[data-sc-n]").forEach(prime);
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); build(); go(); } }, { threshold: .3 });
  io.observe(net);
}

/* ───────────────────────────── the parts' tabs: where you are, and the way to the other part ───────────────────────────── */
/** Each part (01 organize, 02 connect) opens on a tab that sticks under the header while its part is on screen.
 *  Here: --p, how far through its part the reader is (its line fills), and .is-stuck while it holds (its frosted
 *  backing). One passive scroll listener, its work done once per frame. Reduced motion changes nothing here: the
 *  line simply follows the scroll. */
function mountTabs(): void {
  const tabs = Array.from(document.querySelectorAll<HTMLElement>("[data-sc-tab]"));
  if (!tabs.length) return;
  const navH = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-height")) || 56;
  let raf = 0;
  const frame = () => {
    raf = 0;
    const top = navH(), vh = innerHeight;
    for (const tab of tabs) {
      const part = tab.parentElement;
      if (!part) continue;
      const r = part.getBoundingClientRect(), t = tab.getBoundingClientRect();
      // through the part: 0 as it reaches the header, 1 as its foot reaches the bottom of the window
      const p = clamp((top - r.top) / Math.max(1, r.height - (vh - top)));
      tab.style.setProperty("--p", p.toFixed(4));
      tab.classList.toggle("is-stuck", t.top <= top + .5 && r.top < top - 1 && r.bottom > t.bottom + 1);
    }
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener("scroll", kick, { passive: true });
  addEventListener("resize", kick, { passive: true });
  kick();
}

/* ───────────────────────────── 01 organize: an Innovation Lab, from Organize with ALL to the day ───────────────────────────── */
/** The sponsored events card in the scene runs a Lab on a loop while it's on screen: the line travels stop to stop
 *  (Organize with ALL, sponsors, problem statement, prizes, Lab day), each stop lights as it's reached and pulses while it's
 *  the current one, and the card's latest row says what just happened (the stop's data-row and data-when). After the
 *  Lab day it rests, then starts again from Organize with ALL. Off screen or in a hidden tab it waits where it is.
 *  Reduced motion (or no IntersectionObserver): it holds on Sponsor confirmed, the first two stops lit. */
function mountTeam(): void {
  const team = document.querySelector<HTMLElement>("[data-sc-team]");
  const track = team?.querySelector<HTMLElement>("[data-sc-track]");
  const row = team?.querySelector<HTMLElement>("[data-sc-row]");
  const rowT = row?.querySelector<HTMLElement>("[data-sc-row-t]");
  const rowW = row?.querySelector<HTMLElement>("[data-sc-row-w]");
  if (!team || !track) return;
  const stops = Array.from(track.querySelectorAll<HTMLElement>(":scope > li"));
  const legs = Math.max(1, stops.length - 1);
  const show = (k: number, fresh: boolean) => {
    stops.forEach((s, i) => { s.classList.toggle("is-lit", i <= k); s.classList.toggle("is-now", i === k); });
    track.style.setProperty("--p", String(Math.max(0, k) / legs));
    const s = stops[k];
    if (!row || !rowT || !rowW || !s) return;
    rowT.textContent = s.dataset.row ?? "";
    rowW.textContent = s.dataset.when ?? "";
    if (fresh) { row.classList.remove("is-new"); void row.offsetWidth; row.classList.add("is-new"); }
  };
  if (REDUCED || !("IntersectionObserver" in window)) { show(1, false); return; }
  const HOLD = 1700, REST = 3200;
  let k = -1, timer = 0, seen = false;
  const step = () => {
    timer = 0;
    if (!seen || document.hidden) return;
    k = k >= stops.length - 1 ? 0 : k + 1;
    show(k, true);
    timer = window.setTimeout(step, k === stops.length - 1 ? REST : HOLD);
  };
  const wake = () => { if (!timer && seen && !document.hidden) timer = window.setTimeout(step, k < 0 ? 450 : 600); };
  // before it first plays: the line at the start, nothing lit
  track.style.setProperty("--p", "0");
  new IntersectionObserver((es) => { seen = es.some((e) => e.isIntersecting); if (seen) wake(); }, { threshold: .5 }).observe(track);
  document.addEventListener("visibilitychange", wake);
}

/** The ask under the statement: its $2,000 counts up once, as it scrolls in. */
function mountCash(): void {
  const cash = document.querySelector<HTMLElement>("[data-sc-cash]");
  const n = cash?.querySelector<HTMLElement>("[data-sc-n]");
  if (!cash || !n || REDUCED || !("IntersectionObserver" in window)) return;
  prime(n);
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); window.setTimeout(() => countUp(n, 1100), 250); } }, { threshold: .6 });
  io.observe(cash);
}

/* ───────────────────────────── 02 connect: Direct Supply, and what its director said ───────────────────────────── */
/** An arrow from Direct Supply's tile to the quote card: Direct Supply's blue at the tile, the part's own colour
 *  (its section's --c) at the head. */
function mountCompanies(): void {
  const co = document.querySelector<HTMLElement>("[data-sc-co]");
  const svg = co?.querySelector<SVGSVGElement>(".sc-co__arrow");
  const ds = co?.querySelector<HTMLElement>("[data-sc-ds]");
  const q = co?.querySelector<HTMLElement>("[data-sc-q]");
  if (!co || !svg || !ds || !q) return;
  const END = getComputedStyle(co).getPropertyValue("--c").trim() || "#a855f7";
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
    svg.innerHTML = `<defs><linearGradient id="sc-co-g" gradientUnits="userSpaceOnUse" x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}"><stop offset="0" stop-color="#3898ec"/><stop offset="1" stop-color="${END}"/></linearGradient></defs>`
      + `<circle cx="${f1(a[0])}" cy="${f1(a[1])}" r="4" fill="#3898ec"/><path class="sc-co__line" d="${d}" stroke="url(#sc-co-g)"/><path class="sc-co__head" d="${head}" stroke="${END}"/>`;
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
  // the quote card shows faintly before it lands, so its 70% waits at 0% rather than reading 70% first
  co.querySelectorAll<HTMLElement>("[data-sc-n]").forEach(prime);
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); build(); go(); } }, { threshold: .45 });
  io.observe(co);
}

/* ───────────────────────────── 01 organize · the platform: the dashboard scene assembles itself ───────────────────────────── */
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
  mountAttendance(desk);
}

/** Attendance: the QR's scan line (mocks.css, mock-scan, one sweep every 2.6s) passes the middle of the code
 *  halfway through each sweep, and that's when one more person is checked in. It counts only while the scene
 *  is on screen, and rests after a dozen or so. */
function mountAttendance(desk: HTMLElement): void {
  const att = desk.querySelector<HTMLElement>("[data-sc-att]");
  const num = att?.querySelector<HTMLElement>("[data-sc-att-n]");
  const qr = desk.querySelector<HTMLElement>(".qr-mock__qr");
  if (!att || !num || !qr || REDUCED) return;
  let n = Number(num.textContent) || 0, seen = false;
  const last = n + 13;
  new IntersectionObserver((es) => { seen = es.some((e) => e.isIntersecting); }, { threshold: .2 }).observe(att);
  const sweep = (e: AnimationEvent) => {
    if (e.animationName !== "mock-scan" || n >= last) return;
    window.setTimeout(() => {
      if (!seen || document.hidden || n >= last) return;
      num.textContent = String(++n);
      att.classList.remove("is-tick"); void att.offsetWidth; att.classList.add("is-tick");
    }, 1250);
  };
  qr.addEventListener("animationstart", sweep);
  qr.addEventListener("animationiteration", sweep);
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
    const data = await res.json() as { stats?: { chapters_active?: number }; chapters?: Array<{ university?: string; name?: string }> };
    const list = (data.chapters ?? []).map((c) => `${c.university ?? ""} ${c.name ?? ""}`.trim()).filter(Boolean);
    // the section's count is the About page's (about-page.ts): chapters_active, used only alongside a real list
    const n = data.stats?.chapters_active;
    if (list.length && typeof n === "number" && n > 0) document.querySelectorAll<HTMLElement>("[data-sc-chapters]").forEach((el) => { el.textContent = String(n); });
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
  mountImpactStats();
  mountNetwork();
  mountTabs();
  mountTeam();
  mountCash();
  mountCompanies();
  mountDesk();
  void mountMap();
});
