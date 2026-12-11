/**
 * about-page.ts — the About page's live counts and its closing doors.
 *
 * The member and chapter counts in Key facts and in "Where our numbers come from" read the dashboard's public
 * network stats, the same feed Find a Chapter uses. The HTML carries the counts from when this was written
 * (2026-12-11: 13 chapters, 939 members), so a reader who can't reach the feed still sees real numbers.
 * The doors at the foot of the page are silent loops that play only while on screen (film-loop.ts).
 */
import { mountLoops } from "./film-loop";

const FEED = "https://dashboard.all-ai-network.org/api/public/network-stats";

async function mountLiveCounts(): Promise<void> {
  const slots = Array.from(document.querySelectorAll<HTMLElement>("[data-live]"));
  if (!slots.length) return;
  try {
    const ctl = new AbortController();
    const t = window.setTimeout(() => ctl.abort(), 5000);
    const res = await fetch(FEED, { headers: { Accept: "application/json" }, signal: ctl.signal });
    window.clearTimeout(t);
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { stats?: { chapters_active?: number; members_total?: number } };
    const live: Record<string, number | undefined> = { chapters: data.stats?.chapters_active, members: data.stats?.members_total };
    for (const el of slots) {
      const n = live[el.dataset.live ?? ""];
      if (typeof n === "number" && n > 0) el.textContent = n.toLocaleString("en-US");
    }
  } catch {
    // keep the counts already in the page
  }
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

document.addEventListener("DOMContentLoaded", () => {
  mountLoops();
  void mountLiveCounts();
  settleHash();
});
