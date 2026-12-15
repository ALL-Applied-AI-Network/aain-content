/**
 * states.ts — states.html, the page for leaders in a state.
 *
 *   map     the U.S. drawn from the home map's dot grid (home-going.ts), one group of dots per state. Hovering
 *           a state names it and its chapter count; a click picks it. States with an ALL chapter are tinted, and
 *           each chapter is a pulsing pin where its school is (or at its state's centre).
 *   search  the box beside it picks the same way: type to narrow the list, arrows and Enter to pick, Escape to
 *           close (an ARIA combobox). States with an ALL chapter show their count in the list.
 *   panel   speaks to the chosen state: its ALL chapters today (the dashboard's live list, with a fallback),
 *           one line on where it stands, "Talk about <state>" and "Copy a link for this state".
 *   link    ?state=OH opens the page on Ohio, and picking a state updates the address, so a link can be sent
 *           for one state. Wisconsin, where ALL started, is the default.
 *   numbers the Wisconsin numbers count up as they scroll in, beside small pictures of themselves.
 *   steps   the line beside the three steps fills as they scroll past (--st-fill on [data-st-steps]).
 *   print   no button; a browser print (Ctrl+P) still gives a clean two-page brief (states.css @media print).
 *
 * Reveals come from page.ts. Reduced motion: no pulsing pins, the line is drawn in full, loops stay posters.
 */
import "./page";
import { mountLoops } from "./film-loop";
import { GRID_WIDE, GRID_NARROW, CODES, ABC, AT, CENTROID, PLACES, VB, type Grid } from "./home-going";
import { HIRED } from "./hired";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const STATS = "https://dashboard.all-ai-network.org/api/public/network-stats";
const PAGE = "https://all-ai-network.org/states.html";
const HOME_STATE = "WI";
const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);

/** the state each known school place (home-going.ts PLACES / AT) is in */
const AT_STATE: Record<string, string> = {
  home: "WI", platteville: "WI", madison: "WI", winona: "MN", rose: "IN", iit: "IL", ncstate: "NC", iona: "NY", berkeley: "CA", uf: "FL",
};
/** The U.S. chapters on the dashboard when this was written (2026-12-15): used only if the live list can't be reached. */
const FALLBACK: Chapter[] = [
  ["Milwaukee School of Engineering", "WI"], ["University of Wisconsin Platteville", "WI"], ["UW Madison", "WI"],
  ["Winona State University", "MN"], ["Rose-Hulman Institute of Technology", "IN"], ["Illinois Tech", "IL"],
  ["NC State University", "NC"], ["Iona University", "NY"], ["University of California, Berkeley", "CA"], ["University of Florida", "FL"],
].map(([school, st]) => ({ school, st, at: placeOf(school) }));

type Chapter = { school: string; st: string; at?: string };

/* the state names, from the list on the page (so there is one source for them) */
const statesTpl = $<HTMLTemplateElement>("[data-st-states]");
const NAMES: Record<string, string> = {};
statesTpl?.content.querySelectorAll("option").forEach((o) => { NAMES[o.value] = o.textContent ?? o.value; });
const input = $<HTMLInputElement>("[data-st-input]");
const CODE_OF: Record<string, string> = {};
Object.entries(NAMES).forEach(([code, name]) => { CODE_OF[name.toUpperCase()] = code; });

function placeOf(school: string): string | undefined {
  return PLACES.find((p) => p.re.test(school))?.at as string | undefined;
}
/** a state as the dashboard writes it ("WI", "MINNESOTA", null) as a two-letter code, if it is one */
function codeOf(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const t = raw.trim().toUpperCase();
  if (t.length === 2 && NAMES[t]) return t;
  return CODE_OF[t];
}

async function chapters(): Promise<Chapter[]> {
  try {
    const ctl = new AbortController();
    const timer = window.setTimeout(() => ctl.abort(), 6000);
    const res = await fetch(STATS, { headers: { Accept: "application/json" }, signal: ctl.signal });
    window.clearTimeout(timer);
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { chapters?: Array<{ university?: string | null; state?: string | null }> };
    const out: Chapter[] = [];
    const seen = new Set<string>();
    for (const c of data.chapters ?? []) {
      const school = (c.university ?? "").trim();
      if (!school || seen.has(school.toLowerCase())) continue;
      const at = placeOf(school);
      const st = (at && AT_STATE[at]) || codeOf(c.state);
      if (!st) continue;   // outside the U.S., or no state given
      seen.add(school.toLowerCase());
      out.push({ school, st, at });
    }
    return out.length ? out : FALLBACK;
  } catch {
    return FALLBACK;
  }
}

/* ─────────────── the map ─────────────── */
const mapBox = $("[data-st-map]");
const mapHost = $("[data-st-map-svg]");
const tip = $("[data-st-tip]");
let groups: Record<string, SVGGElement> = {};
/** every dot's centre and state, so the cursor can pick the nearest dot (the gaps between dots count too) */
let dotsAt: { x: number; y: number; st: string }[] = [];
let reach = 14;

function drawMap(list: Chapter[]): void {
  if (!mapHost) return;
  const g: Grid = matchMedia("(max-width: 600px)").matches ? GRID_NARROW : GRID_WIDE;
  const dy = (g.step * Math.sqrt(3)) / 2;
  const r = (g.step * 0.3).toFixed(1);
  const byState: Record<string, string[]> = {};
  dotsAt = [];
  reach = g.step * 0.9;
  g.rows.forEach((row, ri) => {
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === ".") continue;
      const st = CODES[ABC.indexOf(ch)];
      const x = (g.step / 2 + c * g.step + (ri % 2 ? g.step / 2 : 0)).toFixed(1);
      const y = (g.step / 2 + ri * dy).toFixed(1);
      (byState[st] ??= []).push(`<circle cx="${x}" cy="${y}" r="${r}"/>`);
      dotsAt.push({ x: Number(x), y: Number(y), st });
    }
  });
  const pins = list.map((c) => {
    const xy = (c.at && AT[c.at]) || CENTROID[c.st];
    if (!xy) return "";
    return `<g class="st-pin" transform="translate(${xy[0]} ${xy[1]})"><circle class="st-pin__ring" r="5"/><circle class="st-pin__core" r="4"/></g>`;
  }).join("");
  const has = new Set(list.map((c) => c.st));
  mapHost.innerHTML =
    `<svg viewBox="${VB.x} ${VB.y} ${VB.w} ${VB.h}" aria-hidden="true" focusable="false">` +
    Object.entries(byState).map(([st, dots]) => `<g data-st="${st}"${has.has(st) ? ' class="has-ch"' : ""}>${dots.join("")}</g>`).join("") +
    (REDUCED ? pins.replace(/<circle class="st-pin__ring" r="5"\/>/g, "") : pins) +
    `</svg>`;
  groups = {};
  mapHost.querySelectorAll<SVGGElement>("g[data-st]").forEach((el) => { groups[el.dataset.st!] = el; });
}

/* ─────────────── step 1: the chosen state's own dots, with a pin on campuses across it ───────────────
   The pins are a picture of "one person on each public campus", spread over the state (farthest-point
   picks from its dots), not real campus locations: the caption names no count. A state the map leaves
   out (AK, HI, DC, RI) gets a small round cluster instead. */
function drawShape(st: string): void {
  const host = $("[data-st-shape]");
  if (!host) return;
  let pts = dotsAt.filter((d) => d.st === st).map((d) => [d.x, d.y] as [number, number]);
  const step = pts.length > 1 ? Math.min(...pts.slice(1).map((p) => Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]))) || 14 : 14;
  if (pts.length < 4) {
    pts = [];
    for (let ry = -3; ry <= 3; ry++) for (let rx = -4; rx <= 4; rx++) {
      const x = rx * 14 + (ry % 2 ? 7 : 0), y = ry * 12.1;
      if (Math.hypot(x, y) <= 42) pts.push([x, y]);
    }
  }
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const pad = step * 1.4;
  const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad;
  const w = Math.max(...xs) - Math.min(...xs) + pad * 2, h = Math.max(...ys) - Math.min(...ys) + pad * 2;
  const r = (Math.min(step, 14) * 0.38).toFixed(1);
  // pins: start nearest the middle, then keep taking the dot farthest from every pin so far
  const k = Math.max(3, Math.min(7, Math.round(pts.length / 14)));
  const cx = xs.reduce((a, b) => a + b, 0) / xs.length, cy = ys.reduce((a, b) => a + b, 0) / ys.length;
  const pins: [number, number][] = [pts.reduce((b, p) => (Math.hypot(p[0] - cx, p[1] - cy) < Math.hypot(b[0] - cx, b[1] - cy) ? p : b))];
  while (pins.length < k) pins.push(pts.reduce((b, p) => {
    const dp = Math.min(...pins.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])));
    const db = Math.min(...pins.map((q) => Math.hypot(b[0] - q[0], b[1] - q[1])));
    return dp > db ? p : b;
  }));
  const pr = Math.max(w, h) / 22;
  host.innerHTML =
    `<svg viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" focusable="false">` +
    pts.map((p, i) => `<circle class="st-sc__dot" cx="${p[0]}" cy="${p[1]}" r="${r}" style="--i:${i % 40}"/>`).join("") +
    pins.map((p, i) => `<g class="st-sc__pin" style="--i:${i}" transform="translate(${p[0]} ${p[1]})"><circle class="st-sc__ring" r="${(pr * 1.9).toFixed(1)}"/><circle class="st-sc__core" r="${pr.toFixed(1)}"/><path class="st-sc__who" d="M0 ${(-pr * 0.55).toFixed(1)}m-${(pr * 0.28).toFixed(1)} 0a${(pr * 0.28).toFixed(1)} ${(pr * 0.28).toFixed(1)} 0 1 0 ${(pr * 0.56).toFixed(1)} 0a${(pr * 0.28).toFixed(1)} ${(pr * 0.28).toFixed(1)} 0 1 0 -${(pr * 0.56).toFixed(1)} 0M-${(pr * 0.5).toFixed(1)} ${(pr * 0.6).toFixed(1)}a${(pr * 0.5).toFixed(1)} ${(pr * 0.5).toFixed(1)} 0 0 1 ${pr.toFixed(1)} 0z"/></g>`).join("") +
    `</svg>`;
}

/* ─────────────── step 2: Wisconsin employers from the shared hired-at list (hired.ts), on two belts ─────────────── */
const WI_EMPLOYERS = ["Rockwell Automation", "Direct Supply", "Milwaukee Tool", "Johnson Controls", "SC Johnson", "Generac", "Baird", "Brady", "MGIC", "Associated Bank", "Medical College of Wisconsin", "Milwaukee Bucks", "Xorbix Technologies", "MKE Tech Hub Coalition"];
function mountLogos(): void {
  const host = $("[data-st-logos]");
  if (!host) return;
  const list = WI_EMPLOYERS.map((n) => HIRED.find((l) => l.name === n)).filter((l): l is (typeof HIRED)[number] => !!l);
  const half = Math.ceil(list.length / 2);
  const chip = (l: (typeof HIRED)[number]) => {
    const hgt = Math.round((l.size ?? (l.kind === "tile" ? 36 : 26)) * 0.82);
    const wid = Math.round((l.w / l.h) * hgt);
    return `<span class="st-logo${l.kind === "tile" ? " st-logo--tile" : ""}${l.mono ? " st-logo--mono" : ""}"><img src="${l.file}" alt="" width="${wid}" height="${hgt}" style="height:${hgt}px${l.lift ? `;filter:brightness(${l.lift})` : ""}" loading="lazy" /></span>`;
  };
  host.innerHTML = [list.slice(0, half), list.slice(half)].map((row, i) =>
    `<div class="st-logos__row${i ? " st-logos__row--rev" : ""}"><div class="st-logos__belt">${row.map(chip).join("")}${REDUCED ? "" : row.map(chip).join("")}</div></div>`).join("");
}

/* ─────────────── the panel ─────────────── */
const panel = $("[data-st-panel]");
let all: Chapter[] = FALLBACK;
let current = HOME_STATE;
const countIn = (st: string) => all.filter((c) => c.st === st);

function setText(sel: string, text: string): void {
  document.querySelectorAll<HTMLElement>(sel).forEach((el) => { el.textContent = text; });
}

function pick(st: string, how: "load" | "user" = "user"): void {
  if (!NAMES[st]) st = HOME_STATE;
  current = st;
  const name = NAMES[st];
  const here = countIn(st);
  const n = here.length;
  Object.entries(groups).forEach(([code, el]) => el.classList.toggle("is-on", code === st));
  document.querySelectorAll<HTMLElement>("[data-st-quick]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.stQuick === st)));

  setText("[data-st-name], [data-st-name-2], [data-st-name-3], [data-st-nm]", name);
  drawShape(st);
  if (how === "user" && !REDUCED) { const news = $("[data-st-news]"); if (news) { news.classList.remove("is-reprint"); void news.offsetWidth; news.classList.add("is-reprint"); } }
  setText("[data-st-count]", String(n));
  setText("[data-st-print-url]", `all-ai-network.org/states.html?state=${st}`);
  // the talk links carry the state, so the note starts "I’d like to bring ALL to Ohio."
  document.querySelectorAll<HTMLAnchorElement>('a[href^="./talk.html?topic=region"]').forEach((a) => { a.href = `./talk.html?topic=region&place=${encodeURIComponent(name)}`; });
  setText("[data-st-count-l]", n === 1 ? "ALL chapter today" : "ALL chapters today");
  const chapterWord = n === 1 ? "chapter" : "chapters";
  if (st === HOME_STATE) {
    setText("[data-st-kicker]", "Where ALL started");
    setText("[data-st-desc]", `Students here run ${n} ALL ${chapterWord}, starting with the founding chapter at MSOE in Milwaukee. Its numbers are below.`);
  } else if (n > 0) {
    setText("[data-st-kicker]", "ALL is already here");
    setText("[data-st-desc]", `Students in ${name} already run ${n} ALL ${chapterWord}. One named person on each public campus helps every campus get one.`);
  } else {
    setText("[data-st-kicker]", "Be the first");
    setText("[data-st-desc]", `${name} doesn’t have an ALL chapter yet. The first one can start with one person on one campus, with no AI club needed.`);
  }
  const ul = $("[data-st-list]");
  if (ul) {
    ul.replaceChildren(...here.map((c) => { const li = document.createElement("li"); li.textContent = c.school; return li; }));
  }
  if (how === "user") {
    const url = new URL(location.href);
    url.searchParams.set("state", st);
    history.replaceState(null, "", url);
    if (panel && !REDUCED) { panel.classList.remove("is-swap"); void panel.offsetWidth; panel.classList.add("is-swap"); }
  }
}

/** the state under a pointer: the nearest dot within reach, or none over the sea */
function stateAt(clientX: number, clientY: number): string | undefined {
  const svg = mapHost?.querySelector("svg");
  const m = svg?.getScreenCTM();
  if (!svg || !m) return undefined;
  const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
  let best: string | undefined, bestD = reach * reach;
  for (const d of dotsAt) {
    const dd = (d.x - p.x) ** 2 + (d.y - p.y) ** 2;
    if (dd < bestD) { bestD = dd; best = d.st; }
  }
  return best;
}

function mountMap(): void {
  if (!mapHost || !mapBox) return;
  let hovered: string | undefined;
  const setHover = (st?: string) => {
    if (st === hovered) return;
    if (hovered) groups[hovered]?.classList.remove("is-hover");
    hovered = st;
    if (st) groups[st]?.classList.add("is-hover");
    mapHost.style.cursor = st ? "pointer" : "";
  };
  // the hover label: the state's name and its chapters, following the cursor
  const follow = (e: PointerEvent | MouseEvent) => {
    const st = stateAt(e.clientX, e.clientY);
    setHover(st);
    if (!tip) return;
    if (!st) { tip.hidden = true; return; }
    const n = countIn(st).length;
    tip.innerHTML = `<b></b> · <span></span>`;
    tip.querySelector("b")!.textContent = NAMES[st] ?? st;
    tip.querySelector("span")!.textContent = n ? `${n} ALL ${n === 1 ? "chapter" : "chapters"}` : "no chapter yet";
    const box = mapBox.getBoundingClientRect();
    tip.style.left = `${e.clientX - box.left}px`;
    tip.style.top = `${e.clientY - box.top}px`;
    tip.hidden = false;
  };
  mapHost.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") follow(e); });
  mapHost.addEventListener("click", (e) => {
    const st = stateAt(e.clientX, e.clientY);
    if (st) pick(st);
    if (matchMedia("(hover: hover)").matches) follow(e);
  });
  mapHost.addEventListener("pointerleave", () => { setHover(undefined); if (tip) tip.hidden = true; });
}

/* ─────────────── the buttons ─────────────── */
function mountButtons(): void {
  const copy = $<HTMLButtonElement>("[data-st-copy]");
  const label = $("[data-st-copy-t]");
  const was = label?.textContent ?? "";
  let timer = 0;
  copy?.addEventListener("click", async () => {
    const url = `${PAGE}?state=${current}`;
    try { await navigator.clipboard.writeText(url); } catch { return; }
    copy.classList.add("is-done");
    if (label) label.textContent = `Link to ${NAMES[current]} copied`;
    clearTimeout(timer);
    timer = window.setTimeout(() => { copy.classList.remove("is-done"); if (label) label.textContent = was; }, 2600);
  });
  // the states the map leaves out (too far, or too small to draw)
  document.querySelectorAll<HTMLButtonElement>("[data-st-quick]").forEach((b) => b.addEventListener("click", () => pick(b.dataset.stQuick!)));
}

/* ─────────────── the search box ─────────────── */
function mountSearch(): void {
  const box = $("[data-st-combo]");
  const list = $<HTMLUListElement>("[data-st-options]");
  if (!input || !box || !list) return;
  const all = Object.entries(NAMES);
  let shown: string[] = [];
  let active = -1;
  const isOpen = () => box.classList.contains("is-open");

  const render = (q: string) => {
    const t = q.trim().toLowerCase();
    const match = all.filter(([code, name]) => !t || name.toLowerCase().includes(t) || code.toLowerCase() === t);
    // names that start with what was typed come first
    match.sort((a, b) => Number(!a[1].toLowerCase().startsWith(t)) - Number(!b[1].toLowerCase().startsWith(t)));
    shown = match.map(([code]) => code);
    list.innerHTML = "";
    if (!shown.length) {
      const li = document.createElement("li");
      li.className = "st-combo__none";
      li.textContent = "No state by that name";
      list.append(li);
    }
    shown.forEach((code, i) => {
      const li = document.createElement("li");
      li.id = `st-opt-${code}`;
      li.setAttribute("role", "option");
      li.dataset.code = code;
      li.style.setProperty("--i", String(Math.min(i, 12)));
      const n = countIn(code).length;
      li.innerHTML = `<span></span>${n ? `<b>${n} ${n === 1 ? "chapter" : "chapters"}</b>` : ""}`;
      li.querySelector("span")!.textContent = NAMES[code];
      if (code === current) li.setAttribute("aria-selected", "true");
      list.append(li);
    });
    setActive(t ? 0 : -1);
  };
  const setActive = (i: number) => {
    active = Math.max(-1, Math.min(i, shown.length - 1));
    list.querySelectorAll("li").forEach((li, k) => li.classList.toggle("is-active", k === active));
    const el = active >= 0 ? list.children[active] as HTMLElement : null;
    if (el) { input.setAttribute("aria-activedescendant", el.id); el.scrollIntoView({ block: "nearest" }); }
    else input.removeAttribute("aria-activedescendant");
  };
  const open = () => {
    if (isOpen()) return;
    render("");
    box.classList.add("is-open");
    input.setAttribute("aria-expanded", "true");
  };
  const close = (restore = true) => {
    box.classList.remove("is-open");
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    if (restore) input.value = "";
  };
  const choose = (code?: string) => {
    if (!code) return;
    close(false);
    input.value = "";
    input.blur();
    pick(code);
  };

  input.addEventListener("focus", open);
  input.addEventListener("click", open);
  input.addEventListener("input", () => { if (!isOpen()) { box.classList.add("is-open"); input.setAttribute("aria-expanded", "true"); } render(input.value); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); if (!isOpen()) open(); else setActive(active + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(active - 1); }
    else if (e.key === "Enter") { e.preventDefault(); if (isOpen()) choose(shown[active]); else open(); }
    else if (e.key === "Escape") { if (isOpen()) { e.preventDefault(); close(); } }
    else if (e.key === "Tab" && isOpen()) { close(); }
  });
  // mousedown, not click, so the pick lands before the box loses focus
  list.addEventListener("mousedown", (e) => {
    const li = (e.target as Element).closest<HTMLElement>("li[data-code]");
    if (!li) return;
    e.preventDefault();
    choose(li.dataset.code);
  });
  list.addEventListener("mousemove", (e) => {
    const li = (e.target as Element).closest<HTMLElement>("li[data-code]");
    if (li) setActive(shown.indexOf(li.dataset.code!));
  });
  input.addEventListener("blur", () => close());
  box.querySelector(".st-combo__chev")?.addEventListener("mousedown", (e) => { e.preventDefault(); if (isOpen()) close(); else input.focus(); });
}

/* ─────────────── the line beside the steps ─────────────── */
function mountSteps(): void {
  const steps = $("[data-st-steps]");
  if (!steps) return;
  if (REDUCED) { steps.style.setProperty("--st-fill", "1"); return; }
  let queued = false;
  const update = () => {
    queued = false;
    const r = steps.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight * 0.7 - r.top) / Math.max(1, r.height)));
    steps.style.setProperty("--st-fill", p.toFixed(3));
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask, { passive: true });
  update();
}

/* ─────────────── the numbers: count up, and build their pictures ───────────────
   Each card's picture is drawn by CSS once the card's row scrolls in (.rv-group.in, page.ts). Here: the ten
   people (5 sure hires, 5 likely), the 400 dots (200 of them from the campus with no club) and the count-up. */
const PERSON = `<svg viewBox="0 0 24 32" focusable="false"><circle cx="12" cy="7" r="5.5"/><path d="M2.5 31v-6.5a9.5 9.5 0 0 1 19 0V31z"/></svg>`;
function mountNumbers(): void {
  const people = $("[data-st-people]");
  if (people) {
    people.innerHTML = Array.from({ length: 10 }, () => PERSON).join("");
    people.querySelectorAll<SVGElement>("svg").forEach((svg, i) => { svg.style.setProperty("--i", String(i)); if (i >= 5) svg.classList.add("is-maybe"); });
  }
  // dot grids: one dot per student (or per 100 grads); the first `lit` dots are green
  document.querySelectorAll<HTMLElement>("[data-st-dots]").forEach((dots) => {
    const total = Number(dots.dataset.stDots), lit = Number(dots.dataset.stLit);
    const frag = document.createDocumentFragment();
    for (let i = 0; i < total; i++) {
      const d = document.createElement("span");
      d.style.setProperty("--i", String(total > 150 ? i : i * 4));
      if (i < lit) d.className = "is-g";
      frag.append(d);
    }
    dots.append(frag);
  });

  const nums = document.querySelectorAll<HTMLElement>("[data-st-num]");
  const show = (el: HTMLElement, v: number) => {
    const dec = Number(el.dataset.dec ?? 0);
    el.textContent = v.toFixed(dec) + (el.dataset.suffix ?? "");
  };
  if (REDUCED || !("IntersectionObserver" in window)) return;   // the markup already holds the final numbers
  const cards = new Set<HTMLElement>();
  nums.forEach((n) => { const c = n.closest<HTMLElement>("[data-st-viz]"); if (c) cards.add(c); show(n, 0); });
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      e.target.querySelectorAll<HTMLElement>("[data-st-num]").forEach((n) => {
        const to = Number(n.dataset.stNum);
        const t0 = performance.now() + 150;
        const tick = (now: number) => {
          const p = Math.min(1, Math.max(0, (now - t0) / 1400));
          show(n, to * (1 - Math.pow(1 - p, 3)));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }
  }, { threshold: 0.35 });
  cards.forEach((c) => io.observe(c));
}

/* ─────────────── start ─────────────── */
const asked = codeOf(new URLSearchParams(location.search).get("state")) ?? HOME_STATE;
drawMap(all);
mountMap();
mountSearch();
mountLogos();
mountButtons();
pick(asked, "load");
chapters().then((list) => { all = list; drawMap(all); pick(current, "load"); });
// the phone and wide grids differ; redraw when the page crosses between them
matchMedia("(max-width: 600px)").addEventListener("change", () => { drawMap(all); pick(current, "load"); });
mountNumbers();
mountSteps();
mountLoops();
