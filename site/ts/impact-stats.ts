/**
 * impact-stats.ts: the two-number impact card (impact-stats.css holds the markup and the look).
 *
 *   import { mountImpactStats } from "./impact-stats";
 *   mountImpactStats();            // once, after DOMContentLoaded
 *
 * What it does for every .ist on the page:
 *  - draws the isometric picture behind each number into its empty <div class="ist__art" data-ist-art="…">:
 *    "handshake" (a handshake extruded off a plate: students hired) or "coins" (two coin stacks, the second
 *    38% taller, under a rising arrow: a higher starting salary). Drawn here, in SVG, so every page that
 *    uses the card gets the same picture from the same markup.
 *  - counts the numbers up the first time the card comes into view: data-ist-count="38" on "+38%" keeps
 *    the text around the number; data-ist-range="5,10" counts both ends of "5–10". The page carries the
 *    real figures, so no-JS, crawlers and reduced motion read them as written.
 *  - builds the pictures in as the card arrives (the handshake gains its depth, the coins stack up), then
 *    the handshake drifts a little over its plate and the arrow's dots creep up, and both lean a touch away
 *    from the pointer. The pictures are faint and small on purpose (impact-stats.css): the numbers carry the
 *    card. All of it stops while the card is off screen; reduced motion gets the finished pictures, still.
 */

const REDUCED = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const C = 0.8660254, S = 0.5; // the isometric axes: cos 30°, sin 30°
const f = (v: number) => (Math.round(v * 10) / 10).toString();
let uid = 0;

/** An isometric slab with a faint grid, centred on (cx, cy); L is the side of the square it projects. */
function plate(cx: number, cy: number, L: number, rgb: string): string {
  const ox = cx, oy = cy - S * L;
  const at = (x: number, y: number): [number, number] => [ox + C * (x - y), oy + S * (x + y)];
  const p = [at(0, 0), at(L, 0), at(L, L), at(0, L)];
  const top = `M${p.map((q) => `${f(q[0])} ${f(q[1])}`).join(" L")}Z`;
  const th = 9;
  const side = `M${f(p[3][0])} ${f(p[3][1])} L${f(p[3][0])} ${f(p[3][1] + th)} L${f(p[2][0])} ${f(p[2][1] + th)} L${f(p[1][0])} ${f(p[1][1] + th)} L${f(p[1][0])} ${f(p[1][1])} L${f(p[2][0])} ${f(p[2][1])}Z`;
  let grid = "";
  const n = 6;
  for (let i = 1; i < n; i++) {
    const t = (L * i) / n;
    const a = at(t, 0), b = at(t, L), c = at(0, t), e = at(L, t);
    grid += `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}M${f(c[0])} ${f(c[1])}L${f(e[0])} ${f(e[1])}`;
  }
  return `<g class="ist-plate"><path d="${side}" fill="rgba(${rgb},.1)" stroke="rgba(${rgb},.38)" stroke-width="1"/>`
    + `<path d="${top}" fill="rgba(${rgb},.07)" stroke="rgba(${rgb},.62)" stroke-width="1.2"/>`
    + `<path d="${grid}" fill="none" stroke="rgba(${rgb},.17)" stroke-width="1"/></g>`;
}

/* The handshake: an open-source line icon (Lucide "handshake", ISC licence) facing the reader and extruded
   back along the isometric axis that runs up and to the right, layer by layer, so it reads as a solid hovering
   over its isometric plate. Facing the reader keeps it a handshake at a glance (stood on an isometric wall,
   the 30-degree shear turned it into a knot of tubing). */
const HAND = [
  "m11 17 2 2a1 1 0 1 0 3-3",
  "m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4",
  "m21 3 1 11h-2",
  "M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3",
  "M3 4h8",
];

function handshake(): string {
  const id = `ist${++uid}`;
  const rgb = "34,211,238";
  const s = 8.2, ox = 128, oy = 88;
  const m = `matrix(${s} 0 0 ${s} ${ox} ${oy})`;
  const paths = HAND.map((d) => `<path d="${d}"/>`).join("");
  const N = 14, step = 1;
  let layers = "";
  for (let k = N; k >= 1; k--) {
    // each layer sits k steps back (up and to the right); .ist-x starts collapsed onto the face and slides back to here
    const dx = C * step * k, dy = -S * step * k;
    const edge = k === N ? ` stroke="rgba(${rgb},.42)"` : "";
    layers += `<g class="ist-x" style="--dx:${f(dx)}px;--dy:${f(dy)}px;--i:${N - k}"><g transform="${m}"${edge}>${paths}</g></g>`;
  }
  return `<svg class="ist-svg" viewBox="0 0 420 360" aria-hidden="true" focusable="false">`
    + `<defs><linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cffafe"/><stop offset=".55" stop-color="#22d3ee"/><stop offset="1" stop-color="#3b82f6"/></linearGradient>`
    + `<filter id="${id}b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter></defs>`
    + plate(220, 276, 150, rgb)
    + `<ellipse class="ist-shade ist-shade--float" cx="220" cy="280" rx="70" ry="27" fill="rgba(0,0,0,.55)" filter="url(#${id}b)"/>`
    + `<g class="ist-float">`
    + `<g class="ist-depth" fill="none" stroke="#0c3b47" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${layers}</g>`
    + `<g class="ist-face" fill="none" stroke-linecap="round" stroke-linejoin="round"><g transform="${m}" stroke="url(#${id}f)" stroke-width="2.4">${paths}</g><g transform="${m}" stroke="rgba(255,255,255,.75)" stroke-width=".45">${paths}</g></g>`
    + `</g></svg>`;
}

/* Two coin stacks side by side on one baseline, 8 coins and 11 (11 / 8 is about 1.38), a $ on each top, and a
   dotted arrow rising from the short stack past the tall one. Same baseline, so the difference is the picture. */
function coins(): string {
  const id = `ist${++uid}`;
  const rgb = "192,132,252";
  const rx = 50, ry = rx * 0.577, t = 9;
  const stacks: [number, number, number][] = [[150, 272, 8], [272, 272, 11]];
  let out = "";
  let delay = 0;
  const tops: [number, number][] = [];
  stacks.forEach(([cx, cy, n], si) => {
    let coinsSvg = "";
    for (let i = 0; i < n; i++) {
      const y = cy - i * t;
      coinsSvg += `<g class="ist-coin" style="--i:${delay++}">`
        + `<path d="M${cx - rx} ${f(y - t)} L${cx - rx} ${f(y)} A${rx} ${f(ry)} 0 0 0 ${cx + rx} ${f(y)} L${cx + rx} ${f(y - t)}Z" fill="url(#${id}s)" stroke="rgba(${rgb},.7)" stroke-width="1.1"/>`
        + `<ellipse cx="${cx}" cy="${f(y - t)}" rx="${rx}" ry="${f(ry)}" fill="#2a1838" stroke="rgba(${rgb},.7)" stroke-width="1.1"/></g>`;
    }
    const ty = cy - n * t;
    tops.push([cx, ty]);
    const face = `<g class="ist-coin ist-coin--top" style="--i:${delay - 1}">`
      + `<ellipse cx="${cx}" cy="${f(ty)}" rx="${rx}" ry="${f(ry)}" fill="#2f1b40" stroke="url(#${id}f)" stroke-width="1.8"/>`
      + `<ellipse cx="${cx}" cy="${f(ty)}" rx="${f(rx * 0.74)}" ry="${f(ry * 0.74)}" fill="none" stroke="rgba(${rgb},.5)" stroke-width="1"/>`
      + `<text transform="matrix(${f(C)} ${S} ${f(-C)} ${S} ${cx} ${f(ty)})" text-anchor="middle" dominant-baseline="central" font-family="Space Grotesk, system-ui, sans-serif" font-weight="700" font-size="36" fill="url(#${id}f)">$</text></g>`;
    out += `<g class="ist-stack" style="--s:${si}"><ellipse class="ist-shade" cx="${cx + 9}" cy="${cy + 4}" rx="${rx + 6}" ry="${f(ry + 4)}" fill="rgba(0,0,0,.5)" filter="url(#${id}b)"/>${coinsSvg}${face}</g>`;
  });
  const [a, b] = tops;
  const x0 = a[0] - 18, y0 = a[1] - 40, x1 = b[0] + 46, y1 = b[1] - 86;
  out += `<g class="ist-trend" style="--i:${delay}"><path class="ist-trend__dots" d="M${x0} ${f(y0)} Q ${f((x0 + x1) / 2 - 10)} ${f(y0 - 4)} ${x1} ${f(y1)}" fill="none" stroke="url(#${id}f)" stroke-width="2.6" stroke-dasharray="1 8" stroke-linecap="round"/>`
    + `<path d="M${x1 - 16} ${f(y1 + 2)} L${x1} ${f(y1)} L${x1 - 5} ${f(y1 + 15)}" fill="none" stroke="#ec4899" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  return `<svg class="ist-svg" viewBox="0 0 420 360" aria-hidden="true" focusable="false">`
    + `<defs><linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f5d0fe"/><stop offset=".5" stop-color="#c084fc"/><stop offset="1" stop-color="#ec4899"/></linearGradient>`
    + `<linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="#170d20"/><stop offset=".35" stop-color="#3a2050"/><stop offset="1" stop-color="#140b1c"/></linearGradient>`
    + `<filter id="${id}b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs>`
    + plate(212, 270, 164, rgb)
    + `<g class="ist-stacks">${out}</g></svg>`;
}

const ART: Record<string, () => string> = { handshake, coins };

/** Count every number in the card up from zero once, as the card comes into view. */
function counter(el: HTMLElement): ((k: number) => void) | null {
  const text = el.textContent || "";
  if (el.dataset.istRange) {
    const [a, b] = el.dataset.istRange.split(",").map(Number);
    const dash = text.match(/[^\d]+/)?.[0] ?? "–";
    return (k) => { el.textContent = `${Math.round(a * k)}${dash}${Math.round(b * k)}`; };
  }
  if (el.dataset.istCount) {
    const to = parseFloat(el.dataset.istCount);
    const m = text.match(/^([^\d]*)(\d[\d,.]*)(.*)$/);
    const pre = m ? m[1] : "", suf = m ? m[3] : "";
    return (k) => { el.textContent = pre + Math.round(to * k).toLocaleString("en-US") + suf; };
  }
  return null;
}

export function mountImpactStats(root: ParentNode = document): void {
  const cards = Array.from(root.querySelectorAll<HTMLElement>(".ist:not([data-ist-on])"));
  cards.forEach((card) => {
    card.dataset.istOn = "";
    card.querySelectorAll<HTMLElement>(".ist__art[data-ist-art]").forEach((slot) => {
      const draw = ART[slot.dataset.istArt || ""];
      if (draw && !slot.firstElementChild) slot.innerHTML = draw();
    });
    if (REDUCED || typeof IntersectionObserver !== "function") { card.classList.add("is-in", "is-still"); return; }

    const runs = Array.from(card.querySelectorAll<HTMLElement>("[data-ist-count], [data-ist-range]"))
      .map((el) => counter(el)).filter((r): r is (k: number) => void => !!r);
    runs.forEach((r) => r(0));
    card.classList.add("is-armed");

    // in: build the pictures and count (once). away: the idle float stops.
    let done = false;
    new IntersectionObserver(([e]) => {
      card.classList.toggle("is-away", !e.isIntersecting);
      if (!e.isIntersecting || done || e.intersectionRatio < 0.35) return;
      done = true;
      card.classList.add("is-in");
      const t0 = performance.now(), dur = 1300;
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / dur), k = 1 - Math.pow(1 - p, 3);
        runs.forEach((r) => r(k));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { threshold: [0, 0.35, 0.6] }).observe(card);

    // depth: the pictures lean a little away from the pointer (mouse and pen only)
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    card.querySelectorAll<HTMLElement>(".ist__cell").forEach((cell) => {
      let raf = 0, px = 0, py = 0;
      const put = () => { raf = 0; cell.style.setProperty("--px", px.toFixed(3)); cell.style.setProperty("--py", py.toFixed(3)); };
      cell.addEventListener("pointermove", (ev) => {
        const r = cell.getBoundingClientRect();
        px = ((ev.clientX - r.left) / r.width) * 2 - 1;
        py = ((ev.clientY - r.top) / r.height) * 2 - 1;
        if (!raf) raf = requestAnimationFrame(put);
      });
      cell.addEventListener("pointerleave", () => { px = 0; py = 0; if (!raf) raf = requestAnimationFrame(put); });
    });
  });
}
