// The dialog's look: how large it is drawn against its design, and in
// which font. It follows Herdr's interface text size and font unless
// recall.json asks for its own (`font_size`, `font`).

/** The interface text size the dialog is designed at, in px: a row's name. */
export const DESIGN_TEXT = 13;

/** The range of Herdr's own zoom: past it the dialog stops being usable. */
const MIN_SCALE = 0.5;
const MAX_SCALE = 3;

const usable = (size) => typeof size === "number" && Number.isFinite(size) && size > 0;

/**
 * How many times its design size the dialog is drawn: the size asked for,
 * else Herdr's interface text size, against the design's. A Herdr that
 * reports no size leaves the dialog as designed.
 */
export function textScale(fontSize, interfaceSize) {
  const size = fontSize ?? (usable(interfaceSize) ? interfaceSize : DESIGN_TEXT);
  return Math.max(MIN_SCALE, Math.min(MAX_SCALE, size / DESIGN_TEXT));
}

/**
 * `color` made see-through, `share` of it opaque (0 to 1), as `#rrggbbaa`,
 * so a quieter shade of a theme color sits on any background. A color
 * already see-through keeps that, scaled; one that isn't `#rgb`, `#rrggbb`
 * or `#rrggbbaa` is returned as it is.
 */
export function fade(color, share) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(color ?? "");
  if (!m) return color;
  const hex = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  const alpha = (hex.length === 8 ? parseInt(hex.slice(6), 16) / 255 : 1) * share;
  return `#${hex.slice(0, 6)}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`.toLowerCase();
}

/**
 * The font family to draw in: the one asked for, as this machine spells
 * it (`installed`: its font families), or null for Herdr's interface font
 * when none is asked for or the machine has no such font.
 */
export function pickFont(font, installed) {
  if (!font || !Array.isArray(installed)) return null;
  const wanted = font.toLowerCase();
  return installed.find((name) => typeof name === "string" && name.toLowerCase() === wanted) ?? null;
}
