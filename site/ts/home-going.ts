/**
 * home-going.ts — the home page's "Where it's going": a U.S. map that plays by itself once it comes into view.
 * The page goes on to the doors to every other page, then the footer.
 *
 * No scroll pinning: the section is as tall as what it holds. The first time the map is well on screen it plays
 * the five milestones in about eleven seconds, once: 2022, one club of 20 at MSOE in Milwaukee; today, the
 * chapters on the dashboard from UC Berkeley to NC State, landing one by one along arcs drawn from Milwaukee;
 * then the goals for 2027 (34 campuses in 4 states), 2028 (100 in 15) and 2031 (600 across the whole lower 48),
 * each goal's states filling as a field of outlined dots that spreads outward from the founding chapter. The big
 * counter climbs with the map from milestone to milestone, and the rail under the map lights each year as it is
 * reached. The support ask and its button stay beside the map the whole time. Once it has played through, a
 * small Replay button under the map plays it again. Goals are drawn as rings by state, never as schools, and the key under
 * the map says so. The clock rests while the map is off screen or the tab is hidden.
 *
 * The map is a hex grid of dots baked from the U.S. Census state outlines (us-atlas states-10m, Albers,
 * lower 48) with each dot tagged by its state; a finer grid for wide screens and a coarser one for phones,
 * so the dots read the same size on both. Chapter positions use the same projection.
 *
 * Today's chapters come from the dashboard's public network-stats (the schools page uses the same list);
 * a chapter is drawn where its school is known, or at its state's centre when only the state is; chapters
 * outside the lower 48 aren't drawn or counted. Reduced motion: no playing; the map shows the final state
 * (today's chapters and all three goals) and the counter rests on the 2031 goal, as the page's markup has it.
 *
 * The grids, the school places and the map's frame are exported for states.html's pick-your-state map
 * (ts/states.ts), so both maps draw the same dots.
 */

export type Grid = { step: number; rows: string[] };
type Dot = { x: number; y: number; s: number; t: number; on: boolean; el?: SVGCircleElement };
type Pin = { x: number; y: number; key?: string; t: number };

export const CODES = "DE,DC,FL,GA,ID,IL,IN,IA,KS,KY,LA,ME,MD,MA,MI,MN,MS,MO,MT,NE,NV,NH,NJ,NM,NY,NC,ND,OH,OK,OR,PA,RI,SC,SD,TN,TX,UT,VT,VA,WA,WV,WI,WY,AL,AZ,AR,CA,CO,CT".split(",");
export const GRID_WIDE: Grid = { step: 14, rows: [
    "....................................................................",
    "....n.nnn...........................................................",
    ".....nnnnnnnn.......................................................",
    "....nnnnnnnnESSS....................................................",
    ".....nnnnnnnnESSSSSSSS.........................................LL...",
    "....dnnnnnnnESSSSSSSSSSSSSaaaaaaaPPP...........................LL...",
    "....ddnnnnnnEESSSSSSSSSSSSaaaaaaaaPPPPP........................LLL..",
    "....ddddddnnEEESSSSSSSSSSSaaaaaaaPPPPPPP......................LLLL..",
    "....ddddddddEEESSSSSSSSSSSaaaaaaaaPPPPPP......................VLLL..",
    "...dddddddddEEESSSSSSSSSSSaaaaaaaaPPPPPp.OOO.OO............YllLLL...",
    "...ddddddddEEEEESSSSSSSSSSaaaaaaaaPPPPPppppOOO.O..........YYllVL....",
    "..dddddddddEEEESSSqqSSSSSShhhhhhhhPPPPpppppp..OOO........YYYlVV.....",
    "..dddddddddEEEEEEEqqqqqqqqhhhhhhhhPPPPPpppppp.OOO........YYYYlVN....",
    "..uuudddddEEEEEEEqqqqqqqqhhhhhhhhhPPPPPppppp.OOO.O......YYYYYNNNN...",
    "..uuuuuUdddEEEEEEEqqqqqqqqhhhhhhhhPPPPPPpppp..OOOO.....YYYYYYww.....",
    ".uuuuuUUUUUUEEEEEqqqqqqqqhhhhhhhhhHHHHHHpppp..OOOO....YYYeeYYw......",
    "..uuuuuUUUUUUUkkkEqqqqqqqqTTTTTThhHHHHHHHppp..OOOO...eeeeeeeW.......",
    ".uuuuuUUUUUUUkkkkqqqqqqqqTTTTTTTTTHHHHHHHFFF..OOO..bbeeeeeeW........",
    "..uuuuUUUUUUUUkkkkqqqqqqqqTTTTTTTTTHHHHHHHFFFGGGbbbbbeeeeeeeW.......",
    "..uuuuUUUUUUUkkkkkkvvvvvqTTTTTTTTTTHHHHHFFFFFGGGbbbbbeeeeeMWW.......",
    "..uuuuuUUUUUUkkkkkkvvvvvvvvvTTTTTTTHHHHHHFFFFGGGbbbbbooMoMMAW.......",
    "..uuuuuUUUUUUkkkkkkvvvvvvvvTTTTTTTTRRRRRFFFFFGGGbbbboooomm.A........",
    "...uuuuuUUUUUkkkkkkvvvvvvvvvIIIIIIIIRRRRRFFFFGGGGbbboooomm..........",
    "..uuuuuuUUUUkkkkkkkvvvvvvvvIIIIIIIIIRRRRRFFFFGGJJJJooommmmmm........",
    "...uuuuuuUUUUkkkkkkvvvvvvvvvIIIIIIIIIRRRRRFFFGGJJJJJoommmmm.........",
    "...uuuuuuUUUssskkkvvvvvvvvvIIIIIIIIIRRRRRRFFJJJJJJJmmmmmmmZZ........",
    "....uuuuuuUssssssssXXvvvvvvIIIIIIIIIIRRRRRRFJJJJJJJmmmZZZZZZZ.......",
    "...uuuuuuuUsssssssXXXXXXXXccccccccccRRRRRRRJJiiiiiiiZZZZZZZ.........",
    ".....uuuuuusssssssXXXXXXXXjjjjccccccctttttRiiiiiiiiZZZZZZZZZ........",
    "......uuuuusssssssXXXXXXXXjjjcccccccttttttiiiiiiiiZZggZgZZ..........",
    ".......uuuusssssssXXXXXXXXjjjjcccccccttttttiiirrDDDggggggZ..........",
    ".......uuussssssssXXXXXXXjjjjccccccctttttQQQQrrrDDDDggggg...........",
    "..........usssssssXXXXXXXXjjjjjcccccctttttQQQrrrrDDDDgggg...........",
    "...........ssssssXXXXXXXXjjjjjjjjjjjtttttQQQQrrrrDDDDDgg............",
    ".............sssssXXXXXXXXjjjjjjjjjjjjtttQQQQrrrrDDDDDD.............",
    "..............sssXXXXXXXXjjjjjjjjjjjjKKKKQQQQrrrrDDDDD..............",
    "..................X..jjjjjjjjjjjjjjjjjKKKQQQQrrrrrDDDDD.............",
    ".....................jjjjjjjjjjjjjjjjjKKKQQQQrrrrDDDDC..............",
    ".......................jjjjjjjjjjjjjjjKKKKKQQrrCCCCCCCC.............",
    ".......................jjjjjjjjjjjjjjjKKKKK......C..CCC.............",
    ".......................jjj..jjjjjjjjjjKKKKKK.........CCC............",
    "........................j...jjjjjjjj.....KK..........CCC............",
    ".............................jjjjjjj.................CCCC...........",
    ".............................jjjj....................CCCC...........",
    "..............................jjj.....................CCCC..........",
    "..............................jj.......................CC...........",
    "..............................jjj.......................CC..........",
    "................................j...................................",
  ] };
export const GRID_NARROW: Grid = { step: 20, rows: [
    "................................................",
    "...n.nnn........................................",
    "...nnnnnnESS................................L...",
    "...nnnnnESSSSSSSSS..........................L...",
    "...dnnnnnESSSSSSSSSaaaaaPPP.................LL..",
    "..ddddddEESSSSSSSSaaaaaPPPPP...............LLL..",
    "..ddddddEESSSSSSSSaaaaaaPPP..OO.OO........llLL..",
    ".ddddddEEESSSSSSSShhaaaaPPPpppO.O.......YYlV....",
    "..ddddddEEEEEqqqqqhhhhhhPPPpppp.OO......YYYVV...",
    ".uuddddEEEEEqqqqqqhhhhhhPPPpppp.OOO...YYYYNN....",
    ".uuuuUUEEEEEqqqqqqhhhhhhPPPPppp.OOO...YYYYYwf...",
    ".uuuUUUUUkkEqqqqqTTTTThhHHHHppp.OO...eeeeW......",
    ".uuuUUUUUUkkqqqqqqTTTTTTHHHHHFF.OGb.beeeeeW.....",
    ".uuuUUUUUkkkkvvvqTTTTTTTHHHHFFFGGbbbbeeeeW......",
    "..uuuUUUUkkkkkvvvvvTTTTTTHHRFFFFGGbbboMmMM......",
    ".uuuuUUUUkkkkvvvvvvIIIIIIRRRFFFGGbbboommMM......",
    "..uuuuUUUkkkkvvvvvvIIIIIIIRRRFFFGGJJoommmm......",
    "..uuuuUUskkkkvvvvvvIIIIIIRRRRFFGJJJJommmmm......",
    "...uuuuUUssssXXvvvvIIIIIIIRRRRFJJJJJmmZZZZ......",
    "...uuuusssssXXXXXXcccccccRRRRRJiiiiiZZZZZ.......",
    "....uuuusssssXXXXXjjjcccccttttiiiiiZZgZZZ.......",
    "....uuusssssXXXXXXjjcccccttttiQrrDDDgggg........",
    "......uusssssXXXXXjjjjcccctttQQQrrDDDggg........",
    ".......sssssXXXXXXjjjjjjjtttQQQrrrDDDgg.........",
    ".........sssXXXXXXjjjjjjjjKKKQQQrrrDDDD.........",
    "............X.jjjjjjjjjjjjKKKQQrrrDDDD..........",
    "................jjjjjjjjjjjKKQQQCCCDCC..........",
    "................jjjjjjjjjjKKKK.r..C.CC..........",
    ".................j.jjjjjjjjK.KK......CC.........",
    "....................jjjjj............CC.........",
    ".....................jjj..............CC........",
    ".....................jj...............CC........",
    ".....................jj................C........",
  ] };
export const AT: Record<string, [number, number]> = {home: [620.2, 192.7], berkeley: [40.7, 251.4], ncstate: [797.1, 332.5], winona: [559.1, 174.4], rose: [636.9, 271.1], platteville: [579.3, 202.6], madison: [596.2, 193.9], iit: [627.1, 219.2], iona: [855.6, 202.6], uf: [752.1, 478.6]};
export const CENTROID: Record<string, [number, number]> = {AL: [660, 420], AZ: [207, 371], CO: [327, 281], FL: [753, 502], GA: [723, 416], IN: [654, 260], KS: [449, 299], ME: [901, 89], MA: [880, 166], MN: [516, 126], NJ: [845, 222], NC: [786, 340], ND: [423, 99], OK: [463, 365], PA: [791, 218], SD: [423, 166], TX: [427, 456], WY: [304, 188], CT: [869, 183], MO: [551, 302], WV: [753, 275], IL: [604, 261], NM: [307, 382], AR: [554, 379], CA: [84, 279], DE: [837, 251], DC: [812, 259], IA: [531, 219], KY: [676, 311], MD: [816, 255], MI: [658, 160], MS: [607, 425], MT: [284, 95], NH: [876, 134], NY: [818, 165], OH: [711, 244], OR: [104, 128], TN: [662, 350], UT: [225, 260], VA: [788, 295], WA: [125, 55], WI: [585, 160], NE: [428, 231], SC: [765, 381], ID: [198, 140], NV: [142, 243], VT: [857, 130], LA: [566, 465], RI: [887, 177]};

export const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const VB = { x: 14, y: 8, w: 924, h: 580 };
const STATS = "https://dashboard.all-ai-network.org/api/public/network-stats";
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t: number) => 1 - Math.pow(1 - clamp(t), 3);

/* the goals, by state. Which states fill first is illustrative (the key under the map says so):
   the founding chapter's region for 2027, then outward. 2031 is every state in the lower 48, and D.C. */
const PILOT = ["WI", "IL", "MN", "IN"];
const SCALE = ["MI", "OH", "IA", "MO", "NY", "PA", "NJ", "MA", "NC", "CA", "TX"];
const EVERY = [
  "KS", "NE",
  "MD", "CT", "DC", "RI", "DE", "NH", "VT", "ME",
  "VA", "GA", "FL", "TN", "SC", "AL", "KY", "LA", "AR", "MS", "WV",
  "CO", "AZ", "UT", "OK", "NM", "NV",
  "WA", "OR", "ID", "MT", "WY", "ND", "SD", "HI",
];
const STAGE_OF: Record<string, number> = {};
EVERY.forEach((st) => { STAGE_OF[st] = 4; });
SCALE.forEach((st) => { STAGE_OF[st] = 3; });
PILOT.forEach((st) => { STAGE_OF[st] = 2; });

/** Where each chapter's school is, matched on the university name the dashboard returns. */
export const PLACES: { re: RegExp; at: keyof typeof AT }[] = [
  { re: /milwaukee school of engineering|\bmsoe\b/i, at: "home" },
  { re: /california,?\s*berkeley|\buc\s*berkeley\b/i, at: "berkeley" },
  { re: /nc state|north carolina state/i, at: "ncstate" },
  { re: /winona/i, at: "winona" },
  { re: /rose-hulman/i, at: "rose" },
  { re: /platteville/i, at: "platteville" },
  { re: /\b(?:uw|wisconsin)[\s,–-]*madison\b/i, at: "madison" },
  { re: /illinois tech|illinois institute of technology/i, at: "iit" },
  { re: /\biona\b/i, at: "iona" },
  { re: /university of florida/i, at: "uf" },
];
const STATE_NAMES: Record<string, string> = { MINNESOTA: "MN", WISCONSIN: "WI", ILLINOIS: "IL", INDIANA: "IN", CALIFORNIA: "CA", "NORTH CAROLINA": "NC", FLORIDA: "FL", "NEW YORK": "NY" };
type School = { name: string; state?: string };
/** The U.S. chapters on the dashboard when this was written (2026-12-11): drawn only if the live list can't be reached. */
const FALLBACK: School[] = [
  "Milwaukee School of Engineering", "Winona State University", "Rose-Hulman Institute of Technology",
  "University of Wisconsin Platteville", "NC State University", "UW Madison", "Illinois Tech", "Iona University",
  "University of California, Berkeley", "University of Florida",
].map((name) => ({ name }));

async function liveSchools(): Promise<School[]> {
  try {
    const ctl = new AbortController();
    const t = window.setTimeout(() => ctl.abort(), 6000);
    const res = await fetch(STATS, { headers: { Accept: "application/json" }, signal: ctl.signal });
    window.clearTimeout(t);
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { chapters?: Array<{ university?: string | null; name?: string | null; state?: string | null }> };
    const list = (data.chapters ?? []).map((c) => ({ name: `${c.university ?? ""} ${c.name ?? ""}`.trim(), state: c.state ?? undefined })).filter((c) => c.name);
    return list.length ? list : FALLBACK;
  } catch {
    return FALLBACK;
  }
}

/** One pin per campus: its school if the list knows it, else its state's centre, else (outside the lower 48) none. */
function placePins(schools: School[]): Pin[] {
  const seen = new Set<string>();
  const pins: Pin[] = [];
  for (const s of schools) {
    const p = PLACES.find((q) => q.re.test(s.name));
    let id = p ? `@${p.at}` : "";
    let xy: [number, number] | undefined = p ? AT[p.at] : undefined;
    if (!xy && s.state) {
      const raw = s.state.trim().toUpperCase();
      const st = raw.length === 2 ? raw : STATE_NAMES[raw];
      if (st && CENTROID[st]) { xy = CENTROID[st]; id = `${st}:${s.name}`; }
    }
    if (!xy || seen.has(id)) continue;
    seen.add(id);
    pins.push({ x: xy[0], y: xy[1], key: p?.at, t: 0 });
  }
  if (!pins.some((p) => p.key === "home")) pins.unshift({ x: AT.home[0], y: AT.home[1], key: "home", t: 0 });
  // nearest first: the network reaches out from Milwaukee
  const [hx, hy] = AT.home;
  const away = pins.filter((p) => p.key !== "home").sort((a, b) => Math.hypot(a.x - hx, a.y - hy) - Math.hypot(b.x - hx, b.y - hy));
  away.forEach((p, i) => { p.t = away.length > 1 ? i / (away.length - 1) : 0; });
  return [pins.find((p) => p.key === "home")!, ...away];
}

function buildDots(g: Grid): Dot[] {
  const dy = (g.step * Math.sqrt(3)) / 2;
  const out: Dot[] = [];
  g.rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === ".") continue;
      const st = CODES[ABC.indexOf(ch)];
      out.push({ x: g.step / 2 + c * g.step + (r % 2 ? g.step / 2 : 0), y: g.step / 2 + r * dy, s: STAGE_OF[st] ?? -1, t: 0, on: false });
    }
  });
  // within a goal, a dot's turn comes with its distance from the founding chapter
  const [hx, hy] = AT.home;
  [2, 3, 4].forEach((s) => {
    const ds = out.filter((d) => d.s === s);
    const far = Math.max(1, ...ds.map((d) => Math.hypot(d.x - hx, d.y - hy)));
    ds.forEach((d) => { d.t = Math.hypot(d.x - hx, d.y - hy) / far; });
  });
  return out;
}

export function mountGoing(): void {
  const sec = document.querySelector<HTMLElement>("[data-hg]");
  const svg = sec?.querySelector<SVGSVGElement>("[data-hg-map]");
  if (!sec || !svg) return;
  const ticks = Array.from(sec.querySelectorAll<HTMLElement>(".hg__tick"));
  const rail = sec.querySelector<HTMLElement>("[data-hg-rail]");
  const replay = sec.querySelector<HTMLButtonElement>("[data-hg-replay]");
  const elWhen = sec.querySelector<HTMLElement>("[data-hg-when]");
  const elN = sec.querySelector<HTMLElement>("[data-hg-n]");
  const elUnit = sec.querySelector<HTMLElement>("[data-hg-unit]");
  const today = ticks.find((s) => "today" in s.dataset);
  const LAST = ticks.length - 1;
  sec.classList.add(REDUCED ? "is-still" : "is-live");
  svg.setAttribute("viewBox", `${VB.x} ${VB.y} ${VB.w} ${VB.h}`);
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");

  let pins: Pin[] = placePins(FALLBACK);
  let dots: Dot[] = [];
  let grid: Grid | null = null;
  /** the map's clock: 0 is 2022, 1 today, 2 to 4 the goals */
  let q = REDUCED ? LAST : 0;
  let arcs: { el: SVGPathElement; len: number; pin: Pin }[] = [];
  let pinEls: SVGGElement[] = [];
  let lblEls: SVGGElement[] = [];

  const nOf = (i: number) => Number(ticks[i]?.dataset.n) || 0;
  const setToday = () => { if (today) today.dataset.n = String(pins.length); };
  setToday();

  /** user units per CSS pixel, so pins and labels keep their size on every screen */
  const unit = () => VB.w / Math.max(1, svg.getBoundingClientRect().width);

  const render = () => {
    const w = svg.getBoundingClientRect().width;
    grid = w < 560 ? GRID_NARROW : GRID_WIDE;
    const k = unit();
    svg.style.setProperty("--k", k.toFixed(3));
    dots = buildDots(grid);
    const r = grid.step * 0.17;
    const ring = 1.15 * k / 1.6; // a 1.15px outline once the dot has grown 1.6x
    const [hx, hy] = AT.home;
    // --d: how far out from Milwaukee, for the wave of light that crosses the goals at 2031
    const far = Math.max(1, ...dots.filter((d) => d.s > 1).map((d) => Math.hypot(d.x - hx, d.y - hy)));
    const land = dots.map((d) => `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${r.toFixed(2)}"${d.s > 1 ? ` class="g" data-s="${d.s}" style="stroke-width:${ring.toFixed(2)};--d:${(Math.hypot(d.x - hx, d.y - hy) / far * 0.9).toFixed(2)}"` : ""}/>`).join("");
    const arcPath = (b: Pin) => {
      const mx = (hx + b.x) / 2, my = (hy + b.y) / 2, d = Math.hypot(b.x - hx, b.y - hy);
      return `M ${hx} ${hy} Q ${mx.toFixed(1)} ${(my - d * 0.3 - 8).toFixed(1)} ${b.x} ${b.y}`;
    };
    const away = pins.slice(1);
    const grads = away.map((b, i) => `<linearGradient id="hg-a${i}" gradientUnits="userSpaceOnUse" x1="${hx}" y1="${hy}" x2="${b.x}" y2="${b.y}"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#f4f4f6"/></linearGradient>`).join("");
    const pin = (b: Pin, i: number) => {
      const home = b.key === "home";
      return `<g class="hg-pin${home ? " hg-pin--home" : ""}" data-i="${i}"><circle class="hg-pin__halo" cx="${b.x}" cy="${b.y}" r="${((home ? 13 : 9) * k).toFixed(1)}"/><circle class="hg-pin__dot" cx="${b.x}" cy="${b.y}" r="${((home ? 5.5 : 4) * k).toFixed(1)}"/></g>`;
    };
    const label = (key: string, text: string, sub: string, dx: number, dy: number, anchor: "start" | "end", lead = false) => {
      const b = pins.find((q) => q.key === key);
      if (!b) return "";
      const x = b.x + dx * k, y = b.y + dy * k;
      // a leader from the pin to the label, for a label that has to stand off from its neighbours
      const leader = lead ? `<path class="hg-lead" d="M ${(b.x - 4 * k).toFixed(1)} ${(b.y - 5 * k).toFixed(1)} L ${(x + 4 * k).toFixed(1)} ${(y + 21 * k).toFixed(1)}" style="stroke-width:${k.toFixed(2)}"/>` : "";
      return `<g class="hg-lbl" data-for="${pins.indexOf(b)}">${leader}<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}">${text}${sub ? `<tspan class="hg-lbl__sub" x="${x.toFixed(1)}" dy="${(15 * k).toFixed(1)}">${sub}</tspan>` : ""}</text></g>`;
    };
    svg.innerHTML = `<defs>${grads}<filter id="hg-soft" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="${(5 * k).toFixed(1)}"/></filter></defs>`
      + `<g class="hg-land">${land}</g>`
      + `<g class="hg-arcs">${away.map((b, i) => `<path class="hg-arc" d="${arcPath(b)}" stroke="url(#hg-a${i})" style="stroke-width:${(1.4 * k).toFixed(2)}"/>`).join("")}</g>`
      + `<g class="hg-pins">${pins.map(pin).join("")}</g>`
      // NC State's label clears its pin's halo; on a phone it sits under the pin, so it ends inside the page margin
      + `<g class="hg-lbls">${label("home", "Milwaukee", "Founding chapter", -30, -50, "end", true)}${label("berkeley", "UC Berkeley", "", 10, 26, "start")}${grid === GRID_NARROW ? label("ncstate", "NC State", "", -6, 25, "start") : label("ncstate", "NC State", "", 16, 5, "start")}</g>`;
    const circles = svg.querySelectorAll<SVGCircleElement>(".hg-land circle");
    dots.forEach((d, i) => { d.el = circles[i]; d.on = false; });
    pinEls = Array.from(svg.querySelectorAll<SVGGElement>(".hg-pin"));
    lblEls = Array.from(svg.querySelectorAll<SVGGElement>(".hg-lbl"));
    arcs = Array.from(svg.querySelectorAll<SVGPathElement>(".hg-arc")).map((el, i) => {
      const len = el.getTotalLength();
      el.style.strokeDasharray = `${len}`;
      return { el, len, pin: away[i] };
    });
    backLabels();
    paint(true);
  };

  /** A soft dark pool behind each label, so the goal rings filling in under a name never cut through it.
   *  It only shows once goals start filling (CSS: .hg[data-step]); over the grey field the text's own outline is enough. */
  const backLabels = () => {
    const k = unit();
    lblEls.forEach((g) => {
      const text = g.querySelector<SVGTextElement>("text");
      g.querySelector(".hg-lbl__back")?.remove();
      if (!text) return;
      const b = text.getBBox();
      if (!b.width) return;
      const px = 9 * k, py = 5 * k;
      const back = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      back.setAttribute("class", "hg-lbl__back");
      back.setAttribute("x", (b.x - px).toFixed(1));
      back.setAttribute("y", (b.y - py).toFixed(1));
      back.setAttribute("width", (b.width + 2 * px).toFixed(1));
      back.setAttribute("height", (b.height + 2 * py).toFixed(1));
      back.setAttribute("rx", (8 * k).toFixed(1));
      back.setAttribute("filter", "url(#hg-soft)");
      text.before(back);
    });
  };
  // the display face changes the labels' width once it loads
  void document.fonts?.ready.then(() => backLabels());

  /** today's chapters: each arc draws in the stretch before its pin lands */
  const pinAt = (b: Pin) => 0.12 + 0.68 * b.t;

  /* ── the counter: it climbs with the map. While the map moves toward a milestone, the label and the line under
     the number are already that milestone's, and the number runs up to it, so it rests on a real figure at every
     milestone and is never a number in between for long. ── */
  let cur = -1;
  const putCount = (v: number) => {
    if (elN) elN.textContent = Math.round(v).toLocaleString("en-US");
  };
  const setHead = (i: number) => {
    if (i === cur) return;
    cur = i;
    const t = ticks[i];
    sec.dataset.step = String(i);
    if (elWhen) elWhen.textContent = t.dataset.when ?? "";
    if (elUnit) elUnit.textContent = t.dataset.unit ?? "";
  };

  const paint = (force = false) => {
    const k = Math.min(LAST, Math.ceil(q - 1e-3));             // the milestone the map is on or moving toward
    setHead(Math.max(0, k));
    const from = Math.max(0, k - 1), f = k === 0 ? 1 : clamp(q - from);
    putCount(nOf(from) + (nOf(k) - nOf(from)) * (k === 0 ? 1 : f));
    if (rail) rail.style.setProperty("--hf", (q / LAST).toFixed(4));
    ticks.forEach((t, i) => { t.classList.toggle("is-on", q >= i - 0.001); t.classList.toggle("is-cur", i === Math.round(q)); });
    // today's arcs step back once the goals start filling, so the field reads
    svg.style.setProperty("--arc", (0.85 - 0.5 * clamp(q - 1.4)).toFixed(3));
    for (const d of dots) {
      if (d.s < 2) continue;
      const on = q >= d.s - 1 + 0.06 + 0.84 * d.t;
      if (on !== d.on || force) { d.on = on; d.el?.classList.toggle("on", on); }
    }
    arcs.forEach((a) => {
      const at = pinAt(a.pin), drawn = clamp((q - (at - 0.2)) / 0.2);
      a.el.style.strokeDashoffset = `${(a.len * (1 - drawn)).toFixed(1)}`;
    });
    pinEls.forEach((g, i) => g.classList.toggle("is-on", i === 0 || q >= pinAt(pins[i])));
    lblEls.forEach((t) => { const i = Number(t.dataset.for); t.classList.toggle("is-on", i === 0 || q >= pinAt(pins[i])); });
    svg.classList.toggle("is-full", q >= LAST - 0.02);
  };

  render();
  paint(true);

  // the live list replaces the snapshot as soon as it arrives
  void liveSchools().then((schools) => {
    const next = placePins(schools);
    const same = next.length === pins.length && next.every((b, i) => b.x === pins[i].x && b.y === pins[i].y);
    if (same) return;
    pins = next;
    setToday();
    render();
  });

  let lastW = svg.getBoundingClientRect().width;
  const onResize = () => {
    const w = svg.getBoundingClientRect().width;
    if (Math.abs(w - lastW) < 2) return;
    lastW = w;
    render();
  };
  if (typeof ResizeObserver === "function") new ResizeObserver(onResize).observe(svg);
  else window.addEventListener("resize", onResize, { passive: true });
  if (REDUCED) return;

  /* ── the clock: time → q. A hold on each milestone, then a move to the next; the move to today is the
     longest, so the chapters can land one by one. ── */
  const HOLD = [1100, 900, 750, 750, 0];     // ms resting on each milestone (none after the last)
  const MOVE = [0, 2600, 1500, 1500, 2100];  // ms moving into each milestone from the one before
  const plan: { t0: number; t1: number; from: number; to: number }[] = [];
  let tEnd = 0;
  for (let i = 1; i <= LAST; i++) {
    const t0 = tEnd + HOLD[i - 1];
    plan.push({ t0, t1: t0 + MOVE[i], from: i - 1, to: i });
    tEnd = t0 + MOVE[i];
  }
  const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const qAt = (t: number) => {
    let v = 0;
    for (const s of plan) {
      if (t < s.t0) break;
      v = s.from + smooth((t - s.t0) / (s.t1 - s.t0));
    }
    return Math.min(LAST, v);
  };

  let clock = 0, last = 0, raf = 0, seen = false, visible = false, done = false;
  const frame = (now: number) => {
    raf = 0;
    if (!visible || document.hidden || done) { last = 0; return; }
    clock += last ? Math.min(now - last, 100) : 0;
    last = now;
    const nq = qAt(clock);
    if (Math.abs(nq - q) > 1e-4) { q = nq; paint(); }
    if (clock >= tEnd) { done = true; q = LAST; paint(); sec.classList.add("is-done"); if (replay) replay.hidden = false; return; }
    raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf && seen && visible && !done) { last = 0; raf = requestAnimationFrame(frame); } };

  // it starts the first time most of the map is on screen, and rests whenever the map leaves it
  const map = sec.querySelector<HTMLElement>(".hg__map") ?? svg;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); }, { threshold: 0 }).observe(map);
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); seen = true; kick(); } }, { threshold: 0.6 }).observe(map);
  document.addEventListener("visibilitychange", kick);

  // once it has played through, Replay stays under the map (it keeps its place, so focus never drops)
  replay?.addEventListener("click", () => {
    cancelAnimationFrame(raf); raf = 0;
    clock = 0; done = false; q = 0;
    sec.classList.remove("is-done");
    paint(true);
    kick();
  });
}
