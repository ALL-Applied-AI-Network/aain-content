/**
 * tier-turn.ts — the picked tier's cube turns once (Ben, Dec 18: "be extremely clever").
 *
 * Each tier's mark is a cube with one more dimension than the tier below it: Free a square, Member a
 * cube, Network Partner a tesseract, National Partner a 5-cube, Title Partner a 6-cube
 * (public/brand/tier-*.svg, drawn by tier-cube.ts, which is the sponsor portal's src/lib/tierCube.ts,
 * copied here by its scripts/build-tier-marks.cjs; never edit the copy). When a tier becomes the pick,
 * by click, arrow key or "See Network Partner", its mark swaps for an inline copy that turns a quarter
 * turn through the cube's newest dimension, once, and comes to rest on the same picture as the file,
 * which then comes back. Still under prefers-reduced-motion.
 */
import { CUBE_KEYS, cubeInner, playTurn, type CubeKey } from "./tier-cube";

const STILL = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const SVG = "http://www.w3.org/2000/svg";

function turn(radio: Element): void {
  const key = radio.getAttribute("data-tier") as CubeKey | null;
  const img = radio.querySelector<HTMLImageElement>("img.tp-tier__gem");
  if (!key || !CUBE_KEYS.includes(key) || !img || img.style.display === "none") return;
  const svg = document.createElementNS(SVG, "svg");
  const attrs: Array<[string, string]> = [["viewBox", "0 0 120 120"], ["width", "120"], ["height", "120"], ["class", img.getAttribute("class") ?? ""], ["aria-hidden", "true"]];
  for (const [k, v] of attrs) svg.setAttribute(k, v);
  svg.innerHTML = cubeInner(key);
  img.style.display = "none";
  img.after(svg);
  playTurn(svg, key, () => {
    svg.remove();
    img.style.display = "";
  });
}

/** Turns a tier's cube when it becomes the pick, in every tier picker on the page (tier-picker.ts sets aria-checked). */
export function mountTierTurns(doc: Document = document): void {
  if (STILL || typeof MutationObserver !== "function") return;
  for (const picker of doc.querySelectorAll("[data-tier-picker]")) {
    new MutationObserver((records) => {
      for (const r of records) {
        const el = r.target as Element;
        if (r.attributeName === "aria-checked" && r.oldValue !== "true" && el.getAttribute("aria-checked") === "true") turn(el);
      }
    }).observe(picker, { subtree: true, attributes: true, attributeFilter: ["aria-checked"], attributeOldValue: true });
  }
}
