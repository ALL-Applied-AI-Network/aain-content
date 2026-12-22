/**
 * tier-turn.ts — the tier cubes turn (Ben, Dec 18: "be extremely clever").
 *
 * Each tier's mark is a cube with one more dimension than the tier below it: Free a square, Member a
 * cube, Network Partner a tesseract, National Partner a 5-cube, Title Partner a 6-cube
 * (public/brand/tier-*.svg, drawn by tier-cube.ts, which is the sponsor portal's src/lib/tierCube.ts,
 * copied here by its scripts/build-tier-marks.cjs; never edit the copy). The band's cards are plain, with
 * nothing to pick, so two things turn a cube:
 *
 *   - the band's first arrival: when it first comes into view, the five cubes turn once each, left to
 *     right, STAGGER_MS apart. Once a page load.
 *   - a mouse or pen moving onto a card turns that card's cube once. It listens for pointermove, never
 *     pointerenter or mouseenter: a card that slides under a still cursor (a layout shift) fires the enter
 *     events, and some browsers a move with no movement, and a turn should answer a hand, not the page
 *     moving (ts/sequence.ts learned the same). A finger scrolling the list turns nothing. The pointer has
 *     to leave the card before it can turn it again.
 *
 * A cube that is already turning is left to finish. A turn swaps the img for an inline copy that turns a
 * quarter turn through the cube's newest dimension and comes to rest on the same picture as the file,
 * which then comes back. Nothing loops. Still under prefers-reduced-motion.
 */
import { CUBE_KEYS, cubeInner, playTurn, type CubeKey } from "./tier-cube";

const SVG = "http://www.w3.org/2000/svg";
/** Between one cube's turn and the next, when the band arrives. */
export const STAGGER_MS = 250;

/** What the turns need from the window (the page's window; a test passes its own). */
export interface TurnHost {
  matchMedia(query: string): { matches: boolean };
  setTimeout(fn: () => void, ms?: number): unknown;
  IntersectionObserver?: new (cb: (entries: Array<{ isIntersecting: boolean; intersectionRatio: number }>) => void, init?: { threshold?: number }) => { observe(el: Element): void; disconnect(): void };
}
type Play = (svg: SVGSVGElement, key: CubeKey, done?: () => void) => unknown;

/** Turns one card's cube once. False if it can't: no cube, or the cube is already turning. */
function turn(doc: Document, card: Element, play: Play): boolean {
  const key = card.getAttribute("data-tier") as CubeKey | null;
  const img = card.querySelector<HTMLImageElement>("img.tp-tier__gem");
  if (!key || !CUBE_KEYS.includes(key) || !img || img.style.display === "none") return false;
  const svg = doc.createElementNS(SVG, "svg");
  const attrs: Array<[string, string]> = [["viewBox", "0 0 120 120"], ["width", "120"], ["height", "120"], ["class", img.getAttribute("class") ?? ""], ["aria-hidden", "true"]];
  for (const [k, v] of attrs) svg.setAttribute(k, v);
  svg.innerHTML = cubeInner(key);
  img.style.display = "none";
  img.after(svg);
  play(svg, key, () => {
    svg.remove();
    img.style.display = "";
  });
  return true;
}

/** The turns, in every tier band on the page ([data-tier-band], its cards .tp-tier[data-tier]). */
export function mountTierTurns(doc: Document = document, win: TurnHost = window, play: Play = playTurn): void {
  if (win.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const band of Array.from(doc.querySelectorAll<HTMLElement>("[data-tier-band]"))) {
    const cards = Array.from(band.querySelectorAll<HTMLElement>(".tp-tier[data-tier]"));
    if (!cards.length) continue;

    // a pointer moving onto a card (the card it last moved on, so moving about inside one turns it once)
    let at: Element | null = null;
    for (const card of cards) {
      card.addEventListener("pointermove", (e: Event) => {
        // a hand on a mouse or pen, really moving: a finger scrolling the list, or the synthetic move some
        // browsers send when the page scrolls under a still cursor (no movement), turns nothing
        const m = e as PointerEvent;
        if (m.pointerType === "touch" || (!m.movementX && !m.movementY)) return;
        if (at === card) return;
        at = card;
        turn(doc, card, play);
      });
      card.addEventListener("pointerleave", () => { if (at === card) at = null; });
    }

    // the band's first arrival: left to right, once
    const IO = win.IntersectionObserver;
    if (!IO) continue;
    let arrived = false;
    const io = new IO((entries) => {
      // half the band on screen: a browser calls this as the first pixel arrives too, so check the share
      if (arrived || !entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.5)) return;
      arrived = true;
      io.disconnect();
      cards.forEach((card, i) => win.setTimeout(() => turn(doc, card, play), i * STAGGER_MS));
    }, { threshold: 0.5 });
    io.observe(band);
  }
}
