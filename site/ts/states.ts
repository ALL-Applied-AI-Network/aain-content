/**
 * states.ts — states.html, the page for leaders in a state.
 *
 *   map     the U.S. drawn from the home map's dot grid (home-going.ts), one group of dots per state. Hovering
 *           a state names it and its chapter count; a click picks it. States with an ALL chapter are tinted, and
 *           each chapter is a pulsing pin where its school is (or at its state's centre).
 *   list    the <select> beside it picks the same way, and is the way in for keyboards and screen readers.
 *   panel   speaks to the chosen state: its ALL chapters today (the dashboard's live list, with a fallback),
 *           one line on where it stands, "Talk about <state>" and "Copy a link for this state".
 *   link    ?state=OH opens the page on Ohio, and picking a state updates the address, so a link can be sent
 *           for one state. Wisconsin, where ALL started, is the default.
 *   numbers the Wisconsin numbers count up as they scroll in, beside small pictures of themselves.
 *   steps   the line beside the three steps fills as they scroll past (--st-fill on [data-st-steps]).
 *   print   "Print a brief" prints the page as a two-page brief for the chosen state (states.css @media print).
 *
 * Reveals come from page.ts. Reduced motion: no pulsing pins, the line is drawn in full, loops stay posters.
 */
import "./page";
import { mountLoops } from "./film-loop";
import { GRID_WIDE, GRID_NARROW, CODES, ABC, AT, CENTROID, PLACES, VB, type Grid } from "./home-going";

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
const select = $<HTMLSelectElement>("[data-st-select]");
const NAMES: Record<string, string> = {};
select?.querySelectorAll("option").forEach((o) => { NAMES[o.value] = o.textContent ?? o.value; });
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

function drawMap(list: Chapter[]): void {
  if (!mapHost) return;
  const g: Grid = matchMedia("(max-width: 600px)").matches ? GRID_NARROW : GRID_WIDE;
  const dy = (g.step * Math.sqrt(3)) / 2;
  const r = (g.step * 0.3).toFixed(1);
  const byState: Record<string, string[]> = {};
  g.rows.forEach((row, ri) => {
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === ".") continue;
      const st = CODES[ABC.indexOf(ch)];
      const x = (g.step / 2 + c * g.step + (ri % 2 ? g.step / 2 : 0)).toFixed(1);
      const y = (g.step / 2 + ri * dy).toFixed(1);
      (byState[st] ??= []).push(`<circle cx="${x}" cy="${y}" r="${r}"/>`);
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
  if (select && select.value !== st) select.value = st;
  Object.entries(groups).forEach(([code, el]) => el.classList.toggle("is-on", code === st));

  setText("[data-st-name], [data-st-name-2], [data-st-name-3]", name);
  setText("[data-st-count]", String(n));
  setText("[data-st-print-url]", `all-ai-network.org/states.html?state=${st}`);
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

function mountMap(): void {
  if (!mapHost || !mapBox) return;
  mapHost.addEventListener("click", (e) => {
    const g = (e.target as Element).closest<SVGGElement>("g[data-st]");
    if (g?.dataset.st) pick(g.dataset.st);
  });
  // the hover label: the state's name and its chapters
  mapHost.addEventListener("pointermove", (e) => {
    if (!tip || e.pointerType !== "mouse") return;
    const g = (e.target as Element).closest<SVGGElement>("g[data-st]");
    if (!g?.dataset.st) { tip.hidden = true; return; }
    const n = countIn(g.dataset.st).length;
    tip.innerHTML = `<b></b> · <span></span>`;
    tip.querySelector("b")!.textContent = NAMES[g.dataset.st] ?? g.dataset.st;
    tip.querySelector("span")!.textContent = n ? `${n} ALL ${n === 1 ? "chapter" : "chapters"}` : "no chapter yet";
    const box = mapBox.getBoundingClientRect();
    tip.style.left = `${e.clientX - box.left}px`;
    tip.style.top = `${e.clientY - box.top}px`;
    tip.hidden = false;
  });
  mapHost.addEventListener("pointerleave", () => { if (tip) tip.hidden = true; });
}

/* ─────────────── the buttons ─────────────── */
function mountButtons(): void {
  select?.addEventListener("change", () => pick(select.value));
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
  $("[data-st-print]")?.addEventListener("click", () => window.print());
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
  const dots = $("[data-st-dots]");
  if (dots) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 400; i++) {
      const d = document.createElement("span");
      d.style.setProperty("--i", String(i));
      if (i < 200) d.className = "is-g";
      frag.append(d);
    }
    dots.append(frag);
  }
  document.querySelectorAll<HTMLElement>(".st-rank li").forEach((li, i) => li.style.setProperty("--i", String(i)));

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
mountButtons();
pick(asked, "load");
chapters().then((list) => { all = list; drawMap(all); pick(current, "load"); });
// the phone and wide grids differ; redraw when the page crosses between them
matchMedia("(max-width: 600px)").addEventListener("change", () => { drawMap(all); pick(current, "load"); });
mountNumbers();
mountSteps();
mountLoops();
