/**
 * states.ts — states.html, the page for governors, state leaders and university systems.
 *
 *   hero    real Lab footage on a silent loop (film-loop.ts)
 *   steps   the line beside the three steps fills as they scroll past (--st-fill on [data-st-steps])
 *   close   "Copy this page's link" puts the page's address on the clipboard, so a reader can pass it on
 *
 * Reveals and counters come from page.ts. Reduced motion: the line is drawn in full and the loops stay posters.
 */
import "./page";
import { mountLoops } from "./film-loop";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

function mountSteps(): void {
  const steps = document.querySelector<HTMLElement>("[data-st-steps]");
  if (!steps) return;
  if (REDUCED) { steps.style.setProperty("--st-fill", "1"); return; }
  let queued = false;
  const update = () => {
    queued = false;
    const r = steps.getBoundingClientRect();
    const line = innerHeight * 0.7;
    const p = Math.min(1, Math.max(0, (line - r.top) / Math.max(1, r.height)));
    steps.style.setProperty("--st-fill", p.toFixed(3));
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask, { passive: true });
  update();
}

function mountCopy(): void {
  document.querySelectorAll<HTMLButtonElement>("[data-st-copy]").forEach((b) => {
    const label = b.querySelector<HTMLElement>("[data-st-copy-t]");
    const was = label?.textContent ?? "";
    b.addEventListener("click", async () => {
      const url = b.dataset.url || location.href;
      try { await navigator.clipboard.writeText(url); } catch { return; }
      b.classList.add("is-done");
      if (label) label.textContent = "Link copied. Thank you for sharing!";
      window.setTimeout(() => { b.classList.remove("is-done"); if (label) label.textContent = was; }, 2600);
    });
  });
}

mountSteps();
mountCopy();
mountLoops();
