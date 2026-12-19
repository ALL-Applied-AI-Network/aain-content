/**
 * tier-picker.ts — the supporter tiers as one picker (Ben, Dec 17: "you could probably use a simplified
 * modal like this cause you should have a $0 tier and show you can edit the lab number with each tier").
 *
 * The home page's band (#partners) and the Supporters page's (#tiers) carry the same markup: the five
 * tiers lowest first, each marked by a cube with one more dimension than the tier before (public/brand/tier-*.svg,
 * the sponsor portal's files: a square, a cube, a tesseract, a 5-cube and a 6-cube in silver, gold, amethyst,
 * emerald and diamond; the accents in home-partners.css match them; tier-turn.ts turns the picked one), then a
 * Labs number under them
 * with the total and one button beside it. Picking a tier puts the number back to that tier's own Labs
 * (Free: none); − and + move it, $10,000 a Lab, never below the tier's own and never past what the tier
 * holds (Free and Member 3, Network Partner 9). The button opens the sponsor portal's Support ALL page
 * with the same pick (?tier= and ?add=), the way the tier cards always have; the portal takes it from
 * there (sign-up, then a request to ALL's team; nothing is charged).
 *
 * The prices are the sponsor portal's (src/lib/sponsorship.ts: TIERS, LAB_PRICE_CENTS, ADD_LAB_MAX);
 * keep the two in step. The page's HTML carries the starting pick (Member with its one Lab), so it reads
 * right before this runs.
 */

export const PORTAL = "https://sponsors.all-ai-network.org/guest/sponsorship";
/** One Lab, in dollars. */
export const LAB_PRICE = 10_000;
/** The most Labs a tier with no limit takes on top of its own, on the page; past that, talk with ALL's team. */
export const ADD_LAB_MAX = 20;
/** The approved line by the number. */
export const COMBINE_LINE = "Add Labs to any tier at $10,000 each, or combine them into one bigger Lab.";

export type TierKey = "free" | "member" | "network" | "national" | "title";
export interface Tier {
  key: TierKey;
  name: string;
  /** dollars a school year, its Labs included; for Title where it starts */
  price: number;
  priceLabel: string;
  from: boolean;
  /** Labs included */
  labs: number;
  /** the most Labs it holds before the Lab count calls for the next tier; null for no limit */
  maxLabs: number | null;
}

export const TIERS: readonly Tier[] = [
  { key: "free", name: "Free", price: 0, priceLabel: "$0", from: false, labs: 0, maxLabs: 3 },
  { key: "member", name: "Member", price: 15_000, priceLabel: "$15,000", from: false, labs: 1, maxLabs: 3 },
  { key: "network", name: "Network Partner", price: 50_000, priceLabel: "$50,000", from: false, labs: 3, maxLabs: 9 },
  { key: "national", name: "National Partner", price: 100_000, priceLabel: "$100,000", from: false, labs: 4, maxLabs: null },
  { key: "title", name: "Title Partner", price: 250_000, priceLabel: "From $250,000", from: true, labs: 10, maxLabs: null },
];
/** The pick the page starts on. */
export const START: TierKey = "member";

export function tierOf(key: string | null | undefined): Tier {
  return TIERS.find((t) => t.key === key) ?? TIERS.find((t) => t.key === START)!;
}
/** The fewest and the most Labs a tier takes. */
export function labsRange(t: Tier): [number, number] {
  return [t.labs, t.maxLabs ?? t.labs + ADD_LAB_MAX];
}
export function clampLabs(t: Tier, n: number): number {
  const [lo, hi] = labsRange(t);
  return Math.min(hi, Math.max(lo, Math.round(Number.isFinite(n) ? n : lo)));
}
export const labsWord = (n: number): string => `${n} Lab${n === 1 ? "" : "s"}`;
export const usd = (n: number): string => `$${Math.round(n).toLocaleString("en-US")}`;

/** The year's total: the tier, its own Labs included, and each Lab added. */
export function total(t: Tier, labs: number): number {
  return t.price + (clampLabs(t, labs) - t.labs) * LAB_PRICE;
}
export function totalWords(t: Tier, labs: number): string {
  return `${t.from ? "From " : ""}${usd(total(t, labs))}`;
}
/** What the total is for. */
export function perWords(t: Tier, labs: number): string {
  const n = clampLabs(t, labs);
  if (t.key === "free") return n ? `${labsWord(n)} at ${usd(LAB_PRICE)} each` : "Your company account";
  return `${labsWord(n)} this school year`;
}
/** The one button's words, as the portal's own button says them. */
export function actionWords(t: Tier, labs: number): string {
  const n = clampLabs(t, labs);
  if (t.key === "free") return n === 0 ? "Start Free" : n === 1 ? "Request a Lab" : `Request ${n} Labs`;
  return `Start ${t.name}`;
}
/** Under the number: what the tier includes and what each Lab more costs. */
export function noteWords(t: Tier): string {
  return t.labs ? `${labsWord(t.labs)} included, then ${usd(LAB_PRICE)} each` : `${usd(LAB_PRICE)} each`;
}
/** The tier a Lab count past this one's limit calls for (4 to 9 Labs is Network Partner, 10 or more National Partner). */
export function nextFor(t: Tier): Tier | null {
  if (t.maxLabs == null) return null;
  const want = t.maxLabs + 1;
  return TIERS.find((x) => x.key !== "free" && (x.maxLabs == null || want <= x.maxLabs)) ?? null;
}
/** At the most Labs a tier holds: only the limit and the way up, never what the next tier includes. */
export function capWords(t: Tier, labs: number): string | null {
  const next = nextFor(t);
  if (!next || clampLabs(t, labs) < (t.maxLabs ?? Infinity)) return null;
  return `${t.name} holds up to ${labsWord(t.maxLabs!)}. For more, pick ${next.name}.`;
}
/** The portal's Support ALL page with the same pick: the tier, the Labs on top of its own, and where to land. */
export function hrefFor(t: Tier, labs: number): string {
  const add = clampLabs(t, labs) - t.labs;
  const q = new URLSearchParams({ tier: t.key });
  if (add > 0) q.set("add", String(add));
  return `${PORTAL}?${q.toString()}#${t.key === "free" && add > 0 ? "run-a-lab" : "partner"}`;
}

/* ─────────────── the page ─────────────── */

type Pick = { tier: Tier; labs: number };

function mountOne(root: HTMLElement): void {
  const radios = Array.from(root.querySelectorAll<HTMLElement>('[role="radio"][data-tier]'));
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel);
  const less = $("[data-tp-less]");
  const more = $("[data-tp-more]");
  const labsOut = $("[data-tp-labs]");
  const note = $("[data-tp-note]");
  const cap = $("[data-tp-cap]");
  const capText = $("[data-tp-cap-text]");
  const up = $<HTMLButtonElement>("[data-tp-up]");
  const totalOut = $("[data-tp-total]");
  const per = $("[data-tp-per]");
  const go = $<HTMLAnchorElement>("[data-tp-go]");
  const action = $("[data-tp-action]");
  if (!radios.length || !less || !more || !labsOut || !go) return;

  const first = tierOf(radios.find((r) => r.getAttribute("aria-checked") === "true")?.getAttribute("data-tier"));
  const pick: Pick = { tier: first, labs: first.labs };

  const render = () => {
    const { tier: t, labs } = pick;
    const [lo, hi] = labsRange(t);
    root.setAttribute("data-tier", t.key);
    for (const r of radios) {
      const on = r.getAttribute("data-tier") === t.key;
      r.setAttribute("aria-checked", on ? "true" : "false");
      r.setAttribute("tabindex", on ? "0" : "-1");
    }
    labsOut.textContent = String(labs);
    // a step that can't go further stays focusable and says why (a greyed control says why)
    const rest = (b: HTMLElement, off: boolean, why: string) => {
      if (off) { b.setAttribute("aria-disabled", "true"); b.title = why; } else { b.removeAttribute("aria-disabled"); b.title = ""; }
    };
    rest(less, labs <= lo, t.labs ? `${t.name} includes ${labsWord(t.labs)}.` : "No Labs yet.");
    rest(more, labs >= hi, capWords(t, labs) ?? `More than ${labsWord(hi)}? Talk with ALL's team.`);
    if (note) note.textContent = noteWords(t);
    const capLine = capWords(t, labs);
    if (cap) cap.hidden = !capLine;
    if (capText) capText.textContent = capLine ?? "";
    if (up) up.textContent = capLine ? `See ${nextFor(t)!.name}` : "";
    if (totalOut) totalOut.textContent = totalWords(t, labs);
    if (per) per.textContent = `${t.name} · ${perWords(t, labs)}`;
    if (action) action.textContent = actionWords(t, labs);
    go.href = hrefFor(t, labs);
  };

  // a tier starts from its own Labs
  const choose = (key: string | null, focus = false) => {
    const t = tierOf(key);
    if (t.key !== pick.tier.key) { pick.tier = t; pick.labs = t.labs; render(); }
    if (focus) radios.find((r) => r.getAttribute("data-tier") === t.key)?.focus();
  };
  for (const r of radios) r.addEventListener("click", () => choose(r.getAttribute("data-tier")));
  root.querySelector('[role="radiogroup"]')?.addEventListener("keydown", (e: Event) => {
    const k = (e as KeyboardEvent).key;
    const at = TIERS.findIndex((t) => t.key === pick.tier.key);
    const last = TIERS.length - 1;
    const to = k === "ArrowRight" || k === "ArrowDown" ? (at >= last ? 0 : at + 1)
      : k === "ArrowLeft" || k === "ArrowUp" ? (at <= 0 ? last : at - 1)
      : k === "Home" ? 0 : k === "End" ? last : -1;
    if (to < 0) return;
    e.preventDefault();
    choose(TIERS[to].key, true);
  });
  const step = (by: number) => {
    const n = clampLabs(pick.tier, pick.labs + by);
    if (n !== pick.labs) { pick.labs = n; render(); }
  };
  less.addEventListener("click", () => step(-1));
  more.addEventListener("click", () => step(1));
  // See <next tier>: the next tier with the Lab the visitor was reaching for
  up?.addEventListener("click", () => {
    const next = nextFor(pick.tier);
    if (!next) return;
    const want = pick.labs + 1;
    pick.tier = next;
    pick.labs = clampLabs(next, want);
    render();
  });
  render();
}

/** Every picker on the page. */
export function mountTierPickers(doc: Document = document): void {
  doc.querySelectorAll<HTMLElement>("[data-tier-picker]").forEach(mountOne);
}
