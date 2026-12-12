/**
 * rooms.ts — the four goal rooms (students, companies, foundations, regions).
 * Reuses page.ts for reveals, counters and fx, then adds what only rooms have:
 *   - the particle net behind the hero,
 *   - the dashed trace that climbs the ladder from rung to rung,
 *   - the "Copy link" button that hands over the room's short address.
 */
import "./page";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

function mountParticles(): void {
  const canvas = document.querySelector<HTMLCanvasElement>(".room-hero canvas");
  if (canvas && !REDUCED) import("./hero-particles").then((m) => m.initHeroParticles(canvas));
}

/** Draws a path from the top of each rung to the next, so the three steps read as one climb. */
function mountTrace(): void {
  document.querySelectorAll<HTMLElement>(".ladder").forEach((ladder) => {
    const svg = ladder.querySelector<SVGSVGElement>(".ladder__trace");
    const rungs = Array.from(ladder.querySelectorAll<HTMLElement>(".rung"));
    if (!svg || rungs.length < 2) return;
    const draw = () => {
      const box = ladder.getBoundingClientRect();
      if (!box.width) return;
      svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
      svg.style.height = `${box.height}px`;
      const pts = rungs.map((r) => {
        const b = r.getBoundingClientRect();
        return { x: b.left - box.left + b.width / 2, y: b.top - box.top - 14 };
      });
      let d = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], mx = (a.x + b.x) / 2;
        d += ` L ${mx} ${a.y} L ${mx} ${b.y} L ${b.x} ${b.y}`;
      }
      svg.innerHTML = `<path d="${d}"/>` + pts.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="5"/>`).join("");
    };
    draw();
    window.addEventListener("resize", draw);
    // images load after first layout and change the rung heights
    ladder.querySelectorAll("img").forEach((img) => img.addEventListener("load", draw, { once: true }));
  });
}

function mountCopy(): void {
  document.querySelectorAll<HTMLButtonElement>("[data-copy-link]").forEach((btn) => {
    const label = btn.querySelector<HTMLElement>("span");
    const idle = label?.textContent ?? "";
    btn.addEventListener("click", async () => {
      const url = btn.dataset.copyLink || location.href;
      try {
        await navigator.clipboard.writeText(url);
        if (label) label.textContent = "Link copied";
      } catch {
        // no clipboard (http, old browser): show the address so it can be copied by hand
        if (label) label.textContent = url.replace(/^https?:\/\//, "");
      }
      btn.classList.add("is-done");
      setTimeout(() => { if (label) label.textContent = idle; btn.classList.remove("is-done"); }, 2400);
    });
  });
}

document.addEventListener("DOMContentLoaded", () => { mountParticles(); mountTrace(); mountCopy(); });
