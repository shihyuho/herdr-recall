// How chips wrap in the Filter's panel under the header (the space picker,
// the expanded view). Herdr gives a mod no way to measure what it drew, so the
// wrapping is worked out here from each chip's estimated width
// (textwidth.js) and the panel's known width, and the drawing lays its
// lines out from the same answer: what is drawn and what ↑ ↓ move between
// are one layout. The mod's navigator and the site's demo both lay the
// panel out with panelChips, and draw its rows with chipRows and
// expandedLeads.
//
// Every length is in px as designed, for 13px text; the drawing scales
// them as it scales everything else.

import { textWidth } from "./textwidth.js";
import { expanded, picker } from "./filter.js";

/**
 * The panel under the header: from the rail's 1px border to the dialog's
 * edge, `pad` on each side, and each line led by its dimension's name in a
 * `label`-wide box and a `gap`.
 */
export const PANEL = { border: 1, pad: 12, label: 54, gap: 6 };

/** A chip in the picker: its name at `text` px, `pad` and a `border` on each side, `height` tall, `gap` between chips and between lines. */
export const CHIP = { text: 12, pad: 8, border: 1, height: 22, gap: 6, lineGap: 6 };

/**
 * Lays chips of the given widths out left to right in lines `room` wide,
 * `gap` apart: a chip that does not fit after the others starts the next
 * line, and one wider than the room sits alone on its own. Each chip is
 * { line, x, width, mid }: its line (top line 0), its left edge and width,
 * and its horizontal middle.
 */
export function flowChips(widths, room, gap) {
  const out = [];
  let line = 0;
  let x = 0;
  for (const width of widths) {
    if (x > 0 && x + width > room) {
      line++;
      x = 0;
    }
    out.push({ line, x, width, mid: x + width / 2 });
    x += width + gap;
  }
  return out;
}

/** How wide the picker draws a space's chip. */
export function pickChipWidth(name, metrics) {
  return textWidth(name, CHIP.text, metrics) + 2 * (CHIP.pad + CHIP.border);
}

/** How wide a line of the panel's chips may be, for a list `listWidth` wide: the panel spans the list. */
export function panelRoom(listWidth) {
  return listWidth - PANEL.border - 2 * PANEL.pad - PANEL.label - PANEL.gap;
}

/** Where the picker draws each of these space names, in a list `listWidth` wide. */
export function pickerChips(names, listWidth, metrics) {
  return flowChips(names.map((name) => pickChipWidth(name, metrics)), panelRoom(listWidth), CHIP.gap);
}

/**
 * Where the expanded view draws each condition, in a list `listWidth`
 * wide: `groups` holds each dimension's chip labels, a dimension to a group.
 * Each dimension starts a line of its own and wraps within it; the chips
 * come back in one list, in the groups' order, their lines numbered down
 * the whole view. Its chips are drawn as the picker's are.
 */
export function expandedChips(groups, listWidth, metrics) {
  const out = [];
  for (const labels of groups) {
    const below = out.length ? out[out.length - 1].line + 1 : 0;
    const flowed = flowChips(labels.map((label) => pickChipWidth(label, metrics)), panelRoom(listWidth), CHIP.gap);
    out.push(...flowed.map((chip) => ({ ...chip, line: chip.line + below })));
  }
  return out;
}

/**
 * Where the panel draws each chip of the Filter `filter`, in a list
 * `listWidth` wide: the spaces the picker lists while picking, the
 * conditions the expanded view shows while expanded, none otherwise.
 * `where` is what the Space conditions point at (filter.js).
 */
export function panelChips(filter, where, listWidth, metrics) {
  if (filter.mode === "picking") return pickerChips(picker(filter, where.spaces).spaces.map((s) => s.name), listWidth, metrics);
  if (filter.mode === "expanded") {
    return expandedChips(expanded(filter, where).map((line) => line.chips.map((c) => c.label)), listWidth, metrics);
  }
  return [];
}

/**
 * The chips grouped into the rows they are drawn in, by the lines `layout`
 * (as panelChips returns it) puts them on, top to bottom: each row is
 * { first, chips }, `first` being the index of its first chip. A line with
 * no chip draws no row. Before the panel is laid out, every chip is on the
 * top line.
 */
export function chipRows(chips, layout) {
  const byLine = [];
  chips.forEach((chip, i) => {
    const line = layout?.[i]?.line ?? 0;
    (byLine[line] ??= { first: i, chips: [] }).chips.push(chip);
  });
  return byLine.filter(Boolean);
}

/**
 * What leads the expanded view's row that starts at each chip, for the
 * lines expanded() returns, their chips in one list: a dimension's name at
 * its first chip, which starts its first row, and nothing at the others, so
 * the rows it wraps onto have an empty box.
 */
export function expandedLeads(lines) {
  return lines.flatMap((line) => line.chips.map((_, i) => (i === 0 ? line.label : "")));
}
