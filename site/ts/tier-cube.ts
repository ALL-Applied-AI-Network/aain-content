/*
 * The tier marks (Ben, Dec 18: "the cubes were still the best so far ... be extremely clever").
 *
 * Each tier's mark is a cube with one more dimension than the tier below it:
 *
 *   Free               a square     2 dimensions    4 corners    4 edges
 *   Member             a cube       3 dimensions    8 corners   12 edges
 *   Network Partner    a tesseract  4 dimensions   16 corners   32 edges
 *   National Partner   a 5-cube     5 dimensions   32 corners   80 edges
 *   Title Partner      a 6-cube     6 dimensions   64 corners  192 edges
 *
 * Each is the one below it doubled, with every corner joined to its twin, which is how a network
 * grows. They are drawn in the view that shows each one at its most symmetric (its Petrie
 * projection), so their outlines are the regular 4, 6, 8, 10 and 12-sided shapes the tiers had
 * before. Nearer edges are brighter and a little thicker, and the nearest corners carry a white
 * point, like the nodes of the ALL logo. The colours are the tiers' own: silver, gold, amethyst,
 * emerald and diamond.
 *
 * Picking a tier turns its mark a quarter turn through its newest dimension, once: the square spins
 * flat, the cube rolls, and the tesseract turns inside out, passing through four flat squares on the
 * way. A quarter turn brings any cube back to the same picture, so the mark comes to rest exactly as it
 * started.
 *
 * This file is the one source. scripts/build-tier-marks.cjs writes public/brand/tier-<tier>.svg and
 * tier-<tier>-mark.svg from it, and copies it to the site (site/ts/tier-cube.ts) with the site's
 * marks. No imports and no DOM until a turn is played, so the build runs it in Node.
 */

export type CubeKey = "free" | "member" | "network" | "national" | "title";

interface Cube {
    name: string;
    /** dimensions */
    d: number;
    /** the outline's radius in the 120 box: the marks grow a little with the tier */
    r: number;
    /** edge and corner sizes at the front */
    line: number;
    node: number;
    /** the tier's colour, and the light-to-dark run its lines are drawn in */
    tone: string;
    ink: ReadonlyArray<readonly [string, string]>;
    /** which way is "near": the depth axis's phase, chosen per cube so its front reads cleanly */
    tilt: number;
}

export const CUBES: Readonly<Record<CubeKey, Cube>> = {
    free: { name: "Free", d: 2, r: 45, line: 2.4, node: 3.4, tone: "#c4cad2", ink: [["0", "#f4f6f8"], [".5", "#c4cad2"], ["1", "#7d8590"]], tilt: 0 },
    member: { name: "Member", d: 3, r: 48, line: 2.1, node: 3, tone: "#dcb35c", ink: [["0", "#fbe7b0"], [".5", "#dcb35c"], ["1", "#9c6f22"]], tilt: 0 },
    network: { name: "Network Partner", d: 4, r: 51, line: 1.7, node: 2.5, tone: "#a77ee0", ink: [["0", "#e4d5fc"], [".5", "#a77ee0"], ["1", "#6a3fb5"]], tilt: 0.35 },
    national: { name: "National Partner", d: 5, r: 54, line: 1.25, node: 2, tone: "#3dbb85", ink: [["0", "#c4f5dc"], [".5", "#3dbb85"], ["1", "#167a50"]], tilt: 0.5 },
    // the diamond: white, with the faintest fire (blue, violet, warm) along its run
    title: { name: "Title Partner", d: 6, r: 57, line: 0.95, node: 1.55, tone: "#e4ecf5", ink: [["0", "#e3f6ff"], [".35", "#ffffff"], [".6", "#f6ecff"], [".8", "#fff7e6"], ["1", "#c3d0de"]], tilt: 0.9 },
};

export const CUBE_KEYS: readonly CubeKey[] = ["free", "member", "network", "national", "title"];

/** How long a turn takes. */
export const TURN_MS = 1500;

const f = (x: number): string => {
    const v = Math.round(x * 100) / 100;
    return (Object.is(v, -0) ? 0 : v).toString();
};

interface Shot {
    /** corners: x, y in the box, and nearness 0 (far) to 1 (near) */
    at: Array<[number, number, number]>;
    edges: Array<[number, number]>;
    outline: Array<[number, number]>;
}

/** The cube turned by `theta` through its newest dimension, placed in a box of `size` around its centre. */
function shoot(c: Cube, theta: number, size = 120, r = c.r): Shot {
    const { d } = c;
    const n = 1 << d;
    const ang = (k: number) => Math.PI / 2 + (k * Math.PI) / d;
    const gx: number[] = [], gy: number[] = [], gz: number[] = [];
    for (let k = 0; k < d; k++) {
        gx.push(Math.cos(ang(k)));
        gy.push(-Math.sin(ang(k)));
        // a direction square to the drawing plane: how near each corner is
        gz.push(d < 3 ? 0 : Math.cos((3 * k * Math.PI) / d + c.tilt));
    }
    // the turn: in the plane of the second axis and the newest (the square has only one plane)
    const [pi, pj] = d < 3 ? [0, 1] : [1, d - 1];
    const cs = Math.cos(theta), sn = Math.sin(theta);
    let rmax = 0, zmax = 0;
    const raw: Array<[number, number, number]> = [];
    for (let m = 0; m < n; m++) {
        const v: number[] = [];
        for (let k = 0; k < d; k++) v.push((m >> k) & 1 ? 0.5 : -0.5);
        // the unturned size sets the scale, so a turn never changes the mark's size
        let x0 = 0, y0 = 0, z0 = 0;
        for (let k = 0; k < d; k++) { x0 += v[k] * gx[k]; y0 += v[k] * gy[k]; z0 += v[k] * gz[k]; }
        rmax = Math.max(rmax, Math.hypot(x0, y0));
        zmax = Math.max(zmax, Math.abs(z0));
        const a = v[pi], b = v[pj];
        v[pi] = cs * a - sn * b;
        v[pj] = sn * a + cs * b;
        let x = 0, y = 0, z = 0;
        for (let k = 0; k < d; k++) { x += v[k] * gx[k]; y += v[k] * gy[k]; z += v[k] * gz[k]; }
        raw.push([x, y, z]);
    }
    const s = r / rmax, mid = size / 2;
    const at = raw.map(([x, y, z]): [number, number, number] => [mid + x * s, mid + y * s, zmax < 1e-9 ? 1 : Math.min(1, Math.max(0, (z / zmax + 1) / 2))]);
    const edges: Array<[number, number]> = [];
    for (let m = 0; m < n; m++) for (let k = 0; k < d; k++) { const o = m ^ (1 << k); if (o > m) edges.push([m, o]); }
    return { at, edges, outline: hull(at.map(([x, y]) => [x, y])) };
}

/** The outline: the convex hull of the corners, clockwise from the left. */
function hull(points: Array<[number, number]>): Array<[number, number]> {
    const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo: Array<[number, number]> = [], up: Array<[number, number]> = [];
    for (const q of p) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 1e-6) lo.pop(); lo.push(q); }
    for (const q of p.reverse()) { while (up.length > 1 && cross(up[up.length - 2], up[up.length - 1], q) <= 1e-6) up.pop(); up.push(q); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
}

const id = (key: CubeKey, part: string) => `aain-cube-${key}-${part}`;

/** The gradients a mark's drawing refers to. */
function defs(key: CubeKey): string {
    const c = CUBES[key];
    return `<defs><linearGradient id="${id(key, "ink")}" gradientUnits="userSpaceOnUse" x1="8" y1="8" x2="112" y2="112">${c.ink.map(([o, col]) => `<stop offset="${o}" stop-color="${col}"/>`).join("")}</linearGradient>`
        + `<radialGradient id="${id(key, "body")}" gradientUnits="userSpaceOnUse" cx="50" cy="42" r="62"><stop offset="0" stop-color="${c.tone}" stop-opacity=".2"/><stop offset="1" stop-color="${c.tone}" stop-opacity=".04"/></radialGradient></defs>`;
}

/** The drawing at one moment of a turn: a faint glass body in its outline, the edges far to near, then the corners. */
export function cubeFigure(key: CubeKey, theta = 0): string {
    const c = CUBES[key];
    const { at, edges, outline } = shoot(c, theta);
    const steep = c.d > 4 ? 1.8 : 1.2; // the more corners, the faster the far ones fade
    const near = edges.map(([a, b]) => ({ a, b, z: (at[a][2] + at[b][2]) / 2 })).sort((p, q) => p.z - q.z);
    const line = (a: number, b: number, rest = "") => `<line x1="${f(at[a][0])}" y1="${f(at[a][1])}" x2="${f(at[b][0])}" y2="${f(at[b][1])}"${rest}/>`;
    // a soft light under the nearest edges, but not on the 6-cube, whose middle is busy enough
    const glow = c.d > 2 && c.d < 6 ? near.filter((e) => e.z > 0.8).map((e) => line(e.a, e.b)).join("") : "";
    const lines = near.map((e) => line(e.a, e.b, ` stroke-opacity="${f(0.14 + 0.86 * Math.pow(e.z, steep))}" stroke-width="${f(c.line * (0.7 + 0.45 * e.z))}"`)).join("");
    const corners = at.map(([x, y, z], i) => ({ x, y, z, i })).sort((p, q) => p.z - q.z || p.i - q.i).filter((p) => c.d < 5 || p.z > 0.3);
    const dots = corners.map((p) => `<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(c.node * (0.55 + 0.45 * p.z))}" fill-opacity="${f(0.35 + 0.65 * p.z)}"/>`).join("");
    const points = corners.filter((p) => p.z > (c.d > 5 ? 0.86 : 0.75)).map((p) => `<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(c.node * 0.42 * (0.55 + 0.45 * p.z))}"/>`).join("");
    return `<polygon points="${outline.map(([x, y]) => `${f(x)},${f(y)}`).join(" ")}" fill="url(#${id(key, "body")})"/>`
        + `<g fill="none" stroke-linecap="round">${glow ? `<g stroke="${c.tone}" stroke-opacity=".22" stroke-width="${f(c.line * 3.2)}">${glow}</g>` : ""}<g stroke="url(#${id(key, "ink")})">${lines}</g></g>`
        + `<g fill="url(#${id(key, "ink")})">${dots}</g><g fill="#fff">${points}</g>`;
}

/** What goes inside an <svg viewBox="0 0 120 120">: the gradients, then the drawing in a group a turn redraws. */
export function cubeInner(key: CubeKey, theta = 0): string {
    return `${defs(key)}<g data-cube="${key}">${cubeFigure(key, theta)}</g>`;
}

/** A tier's mark as its own file (public/brand/tier-<tier>.svg). */
export function cubeSvg(key: CubeKey): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="${CUBES[key].name}">\n${cubeInner(key)}\n</svg>\n`;
}

/**
 * The small mark beside a tier's name in a sentence (public/brand/tier-<tier>-mark.svg, 24 x 24, shown
 * at 18px), where a tesseract's 32 edges would blur: the same outline, and one corner with its edges.
 * A corner of a cube has as many edges as the cube has dimensions, so the cube's mark is the familiar
 * hexagon with its Y, the tesseract's has four, and so on up to Title's six, spaced evenly from
 * straight down. The square is flat: its outline alone.
 */
export function cubeMark(key: CubeKey): string {
    const c = CUBES[key];
    const { outline } = shoot(c, 0, 24, 10.2 + (c.r - 45) * 0.06);
    const p = `aain-mark-${key}`;
    // one edge per dimension, evenly round from straight down, each running to the outline
    const reach = (ux: number, uy: number) => {
        let best = 0;
        for (let i = 0; i < outline.length; i++) {
            const [ax, ay] = outline[i], [bx, by] = outline[(i + 1) % outline.length];
            const ex = bx - ax, ey = by - ay, den = ux * ey - uy * ex;
            if (Math.abs(den) < 1e-9) continue;
            const t = ((ax - 12) * ey - (ay - 12) * ex) / den, u = ((ax - 12) * uy - (ay - 12) * ux) / den;
            if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9) best = Math.max(best, t);
        }
        return [12 + ux * best, 12 + uy * best] as const;
    };
    const ends = c.d < 3 ? [] : [...Array(c.d)].map((_, k) => { const a = Math.PI / 2 + (2 * Math.PI * k) / c.d; return reach(Math.cos(a), Math.sin(a)); });
    const width = c.d < 4 ? 1.5 : c.d < 6 ? 1.3 : 1.15;
    return [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" role="img" aria-label="${c.name}">`,
        `<defs><linearGradient id="${p}-ink" gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="22" y2="22">${c.ink.map(([o, col]) => `<stop offset="${o}" stop-color="${col}"/>`).join("")}</linearGradient></defs>`,
        `<g fill="none" stroke="url(#${p}-ink)" stroke-width="${f(width)}" stroke-linecap="round" stroke-linejoin="round">`,
        `<polygon points="${outline.map(([x, y]) => `${f(x)},${f(y)}`).join(" ")}" fill="${c.tone}" fill-opacity=".16"/>`,
        ends.length ? `<path d="${ends.map(([x, y]) => `M12 12L${f(x)} ${f(y)}`).join("")}"/>` : "",
        `</g>`,
        `</svg>`,
    ].filter(Boolean).join("\n") + "\n";
}

/**
 * Plays one turn in an inline <svg viewBox="0 0 120 120"> holding cubeInner(key): a quarter turn through
 * the cube's newest dimension, slow at both ends. Calls `done` when it has come to rest (the same
 * picture it started on). Returns a function that stops it where it is.
 */
export function playTurn(svg: SVGSVGElement, key: CubeKey, done?: () => void): () => void {
    const group = svg.querySelector(`[data-cube="${key}"]`);
    if (!group) { done?.(); return () => {}; }
    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    let raf = 0;
    let start = -1;
    const frame = (now: number) => {
        if (start < 0) start = now;
        const t = Math.min(1, (now - start) / TURN_MS);
        group.innerHTML = cubeFigure(key, t < 1 ? (ease(t) * Math.PI) / 2 : 0);
        if (t < 1) raf = requestAnimationFrame(frame);
        else done?.();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
}
