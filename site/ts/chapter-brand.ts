/**
 * chapter-brand.ts — a chapter's own logo and brand colour for the Students page's chapter list (ts/aud-students.ts).
 *
 * The dashboard's public feed (network-stats) carries them per chapter from its site settings: logo_url (a full
 * https address or null), theme_primary and theme_accent (hex or null). A chapter without them, and every chapter
 * until the feed carries them, keeps the list's look from before: its initials in the tile and the network's cyan.
 *
 * Every chapter's site settings start with the dashboard's own two colours (SETTINGS_DEFAULTS); a chapter that never
 * picked its own still has them, so they count as no colour at all and the row keeps the cyan.
 *
 * The colour guard: officers pick their colours for their own site, often a dark school navy or maroon that would
 * vanish on this page's dark ground. A grey, black or white (or a near-black slate) can't carry an accent, so it is
 * skipped for the chapter's other colour. A colour that is too dark is lifted (same hue, lighter) until it stands
 * 4.5:1 off the tile's ground, so the ring, the tint and the row's edge stay visible; and whatever sits on a fill of
 * it (the initials, on hover) takes the ink that reads best on it.
 */

export type Brandable = { name: string; logo_url?: string | null; theme_primary?: string | null; theme_accent?: string | null };
export type BrandColour = { hex: string; rgb: string; ink: string };

/** the ground a chapter's tile sits on (aud-students.css .st-ch__mk), the darkest a brand colour must stand off */
export const GROUND = "#16161b";
/** how far a brand colour must stand off the ground (WCAG AA for normal text, so the initials read in it too) */
export const MIN_CONTRAST = 4.5;
/** the logo's box in the list, in CSS pixels (the tile; phones draw it a little smaller) */
export const LOGO_SIZE = 44;
/**
 * the colours a chapter's site settings hold until its officers change them (the dashboard's chapter_hub_configs
 * column defaults, DEFAULT_PRIMARY and DEFAULT_ACCENT in its src/lib/hub-config.ts): the dashboard's, not the chapter's
 */
export const SETTINGS_DEFAULTS = { primary: "#4f8fea", accent: "#a855f7" } as const;
/** below this spread between a colour's strongest and weakest channel (0 to 1) it reads as grey, black or white */
const MIN_CHROMA = 0.12;

type RGB = [number, number, number];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** "#rgb", "#rgba", "#rrggbb" or "#rrggbbaa" → [r, g, b] (any alpha dropped: the accent is always solid); else null */
export function parseHex(v: unknown): RGB | null {
  if (typeof v !== "string") return null;
  const m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(v.trim());
  if (!m) return null;
  const h = m[1].length <= 4 ? m[1].slice(0, 3).split("").map((c) => c + c).join("") : m[1].slice(0, 6);
  const n = Number.parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const hex = (c: RGB) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/** WCAG relative luminance */
function luminance([r, g, b]: RGB): number {
  const lin = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio of two colours, 1 to 21 */
export function contrast(a: RGB, b: RGB): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

function toHsl([r, g, b]: RGB): [number, number, number] {
  const R = r / 255, G = g / 255, B = b / 255;
  const mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn, l = (mx + mn) / 2;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

function fromHsl([h, s, l]: [number, number, number]): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

/**
 * The accent a chapter's row is drawn in, or null for the network's cyan. Its primary colour first, then its
 * accent; a colour that already stands off the ground wins over one that has to be lifted.
 */
export function brandColour(primary?: string | null, accent?: string | null): BrandColour | null {
  const ground = parseHex(GROUND) as RGB;
  const same = (c: RGB | null, d: string) => !!c && hex(c) === d;
  const own = [parseHex(primary), parseHex(accent)].map((c, i) => (same(c, i ? SETTINGS_DEFAULTS.accent : SETTINGS_DEFAULTS.primary) ? null : c));
  // HSL saturation alone calls a near-black slate (#111827) a colour, so the spread between channels is checked too
  const chroma = (c: RGB) => (Math.max(...c) - Math.min(...c)) / 255;
  const usable = own.filter((c): c is RGB => !!c && chroma(c) >= MIN_CHROMA && toHsl(c)[1] >= 0.22);
  const pick = usable.find((c) => contrast(c, ground) >= MIN_CONTRAST) ?? usable[0];
  if (!pick) return null;
  // lifted in whole steps of the colour as it will be written (rounded to #rrggbb), so rounding can't undo the guard
  const round = (c: RGB) => parseHex(hex(c)) as RGB;
  let out = round(pick);
  const [h, s, l0] = toHsl(pick);
  for (let l = l0; contrast(out, ground) < MIN_CONTRAST && l < 0.95; ) {
    l = Math.min(0.95, l + 0.01);
    out = round(fromHsl([h, s, l]));
  }
  const ink = contrast(out, [11, 11, 13]) >= contrast(out, [255, 255, 255]) ? "#0b0b0d" : "#ffffff";
  return { hex: hex(out), rgb: out.join(", "), ink };
}

/** The chapter's logo address, when it is a well-formed https address; anything else draws the initials. */
export function logoOf(c: Brandable): string | null {
  const raw = typeof c.logo_url === "string" ? c.logo_url.trim() : "";
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

/** The row's inline custom properties for its brand colour ("" without one: the CSS keeps the cyan). */
export function brandStyle(c: Brandable): string {
  const b = brandColour(c.theme_primary, c.theme_accent);
  return b ? `--ch:${b.hex};--ch-rgb:${b.rgb};--ch-ink:${b.ink}` : "";
}

/**
 * The chapter's tile: its logo (a fixed box, lazy, named for the chapter) or, without one, its initials. The tile
 * keeps the initials in data-mk, so a logo that fails to load gives way to them (dropLogo).
 */
export function markHtml(c: Brandable, initials: string): string {
  const logo = logoOf(c);
  if (!logo) return `<span class="st-ch__mk" aria-hidden="true">${esc(initials)}</span>`;
  return `<span class="st-ch__mk st-ch__mk--logo" aria-hidden="true" data-mk="${esc(initials)}"><img class="st-ch__logo" src="${esc(logo)}" alt="${esc(c.name)}" width="${LOGO_SIZE}" height="${LOGO_SIZE}" loading="lazy" decoding="async" /></span>`;
}

/** A logo that failed to load (a moved or deleted upload): its tile shows the chapter's initials instead. */
export function dropLogo(img: Element): void {
  const tile = img.parentElement;
  if (!tile || !tile.classList.contains("st-ch__mk--logo")) return;
  tile.classList.remove("st-ch__mk--logo");
  tile.textContent = tile.dataset.mk ?? "";
}
