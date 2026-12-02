// The Filter: conditions on Status, Kind and Space that limit what All
// lists before the query, and what each key and click does to it. Pure: no
// gpui, no Herdr runtime, so `node --test` drives it.
//
// A condition is { dim, value }: dim "status" with a Herdr status, dim
// "kind" with a row's kind, or dim "space" with a space's id or HERE, the
// space you are in whenever the list is built. A Filter is
// { conditions, mode, pick? }: the conditions in the order they were
// added, and the mode its keys are in: "none", "menu" (the menu is open
// and takes every key) or "picking" (the search field asks for a space's
// name and the picker takes every key that does not type it). Only
// picking carries `pick`, { name, at }: the name typed and the index of
// the framed space among those listed.
//
//   filterStep(filter, event, { query, category, spaces, chips }) → { filter, query, taken }
//     event: { type: "key", key, action }: a keystroke in Herdr's spelling
//            and the recall.json action it is bound to, either may be null
//            (a bound action reaches the navigator without its keystroke);
//            { type: "click", on: "option" | "clear" | "pill" | "remove" |
//            "pick", dim?, value? }, named by what was clicked (a space in
//            the picker is an "option" of dim "space"); or
//            { type: "name", name }: the space's name as typed so far.
//     query: the query after the event (⌃U clears it first). Picking sets
//            it aside untouched, so it is back as it was when picking ends.
//     spaces: [{ id, name }] in Herdr's order (items.js spaceNames).
//     chips: where the picker drew the spaces it lists, [{ line, mid }]
//            (chipflow.js), for ↑ ↓.
//     taken: false when the key is not the Filter's; the navigator then
//            handles it as it would without a Filter, or, while picking,
//            leaves it to the field, which types it.
//   passes(item, conditions, here): whether a row meets them (listview.js).
//   pills(filter, category, where), menu(filter, where),
//   picker(filter, spaces): what the drawing shows; `where` is
//            { spaces, here }, what the Space conditions point at.
//   lineMove(chips, at, down): the chip a line below or above, as drawn.
//   keptConditions(kept, spaceIds): the conditions to apply on open from
//            those kept in shared state, against the spaces that exist.

import { tiered } from "./fuzzy.js";
import { isPrintable } from "./config.js";

/** The menu's options, each with its fixed letter, in the order it lists them. */
export const OPTIONS = [
  { dim: "status", key: "n", value: "blocked", label: "needs you" },
  { dim: "status", key: "f", value: "done", label: "finished" },
  { dim: "status", key: "w", value: "working", label: "working" },
  { dim: "status", key: "i", value: "idle", label: "idle" },
  { dim: "kind", key: "a", value: "agent", label: "agent" },
  { dim: "kind", key: "p", value: "pane", label: "pane" },
  { dim: "kind", key: "t", value: "tab", label: "tab" },
  { dim: "kind", key: "s", value: "space", label: "space" },
];

/**
 * A Space condition's value for the space you are in, whichever it is when
 * the list is built: it is kept as here, not as that space's id, so it
 * follows the person from space to space.
 */
export const HERE = "@here";

/** No conditions, and the keys going where they go without a Filter. */
export function emptyFilter() {
  return { conditions: [], mode: "none" };
}

const isApplied = (conditions, dim, value) => conditions.some((c) => c.dim === dim && c.value === value);

/** A kept Space condition's value that can still apply: here, or a space that exists (any space id while they are not known). */
const isKeptSpace = (value, spaceIds) => value === HERE || (spaceIds ? spaceIds.includes(value) : typeof value === "string" && value !== "");

/**
 * The conditions to apply from those kept in shared state (the Filter is
 * remembered between opens; the mode and the query never are), read
 * against `spaceIds`, the ids of the spaces that exist now, or null while
 * they are not known. A Space condition whose space is gone is dropped,
 * here is kept as here, a value that is not a known status, kind or space
 * is dropped, duplicates read once where they first stood, and the order
 * kept is kept, since it is the pills' order. Anything but a list reads as
 * no Filter.
 */
export function keptConditions(kept, spaceIds) {
  if (!Array.isArray(kept)) return [];
  const known = (c) => c?.dim === "space"
    ? isKeptSpace(c.value, spaceIds)
    : OPTIONS.some((o) => o.dim === c?.dim && o.value === c.value);
  return kept.filter(known).reduce((read, { dim, value }) => (isApplied(read, dim, value) ? read : [...read, { dim, value }]), []);
}

/** The conditions with one applied, or removed when it already was. */
function toggled(conditions, dim, value) {
  return isApplied(conditions, dim, value)
    ? conditions.filter((c) => !(c.dim === dim && c.value === value))
    : [...conditions, { dim, value }];
}

/** The key that clears every condition from the menu, offered only when something is applied. */
export const CLEAR_KEY = "x";
/** The menu's key for here, the space you are in. */
export const HERE_KEY = "h";
/** The menu's key that starts picking spaces by name. */
export const PICK_KEY = "/";

/** The Filter in a mode: picking carries the name typed and which listed space is framed; no other mode carries either. */
function inMode(conditions, mode, pick = { name: "", at: 0 }) {
  return mode === "picking" ? { conditions, mode, pick } : { conditions, mode };
}

/**
 * The menu takes every key: a letter applies its option, Shift with it
 * stays, x clears all, / starts picking spaces; anything else closes it.
 */
function menuKey(filter, key) {
  const shifted = key?.startsWith("shift-");
  const letter = shifted ? key.slice("shift-".length) : key;
  if (letter === CLEAR_KEY) return emptyFilter();
  if (key === PICK_KEY) return inMode(filter.conditions, "picking");
  const option = letter === HERE_KEY ? { dim: "space", value: HERE } : OPTIONS.find((o) => o.key === letter);
  if (!option) return inMode(filter.conditions, "none");
  return inMode(toggled(filter.conditions, option.dim, option.value), shifted ? "menu" : "none");
}

/**
 * The spaces the picker lists for a name: every space in Herdr's order,
 * narrowed by Recall's fuzzy match, the ones where the name appears
 * unbroken first. Each is { space, hits }: hits are the matched letters.
 */
function pickMatches(name, spaces) {
  return tiered(spaces, name, (s) => [{ key: "title", text: s.name }]).map(({ item, hits }) => ({ space: item, hits: hits.title ?? [] }));
}

/**
 * Among chips drawn as `chips` ([{ line, mid }]: the line each sits on, top
 * line 0, and its horizontal middle), the one on the line below chip `at`
 * (above, unless `down`) whose middle is nearest its own; the first of a
 * tie. `at` itself when there is no such line. The picker moves its frame
 * with it, and so can any other set of wrapped chips.
 */
export function lineMove(chips, at, down) {
  const from = chips[at];
  if (!from) return at;
  const line = from.line + (down ? 1 : -1);
  let best = at;
  chips.forEach((c, i) => {
    if (c.line !== line) return;
    if (best === at || Math.abs(c.mid - from.mid) < Math.abs(chips[best].mid - from.mid)) best = i;
  });
  return best;
}

/**
 * Picking takes every key that does not type into the name: ⏎ toggles the
 * framed space and frames the next, ← → (⌃P ⌃N) step the frame, ↑ ↓ move
 * it a line as drawn, Esc or ⌫ on an empty name ends picking; any other
 * key does nothing. Keys that type are the name's (`null` here).
 */
function pickKey(filter, { key, action }, spaces, chips) {
  const { conditions, pick } = filter;
  const found = pickMatches(pick.name, spaces);
  const at = Math.max(0, Math.min(pick.at, found.length - 1));
  const framed = (next) => inMode(conditions, "picking", { ...pick, at: next });
  if (key === "escape" || action === "dismiss") return inMode(conditions, "none");
  if (key === "backspace" || action === "backspace") return pick.name ? null : inMode(conditions, "none");
  if (key && isPrintable(key)) return null;
  if (!found.length) return filter;
  if (key === "enter" || action === "select") {
    return inMode(toggled(conditions, "space", found[at].space.id), "picking", { ...pick, at: Math.min(at + 1, found.length - 1) });
  }
  if (key === "right" || key === "ctrl-n") return framed((at + 1) % found.length);
  if (key === "left" || key === "ctrl-p") return framed((at - 1 + found.length) % found.length);
  if (key === "down" || key === "up") return framed(lineMove(chips, at, key === "down"));
  return filter;
}

/**
 * What the picker shows while picking: the name typed, the spaces it
 * lists ({ id, name, hits, pressed, framed }), and the count as matches
 * over spaces. `spaces` is [{ id, name }] in Herdr's order.
 */
export function picker(filter, spaces) {
  const name = filter.pick?.name ?? "";
  const found = pickMatches(name, spaces);
  const at = Math.min(filter.pick?.at ?? 0, found.length - 1);
  return {
    name,
    spaces: found.map(({ space, hits }, i) => ({
      id: space.id, name: space.name, hits, pressed: isApplied(filter.conditions, "space", space.id), framed: i === at,
    })),
    count: `${found.length}/${spaces.length}`,
  };
}

/** The dimensions in the order each was first used: the pills' order. */
function usedDims(conditions) {
  return [...new Set(conditions.map((c) => c.dim))];
}

/** The conditions without any of one dimension. */
const without = (conditions, dim) => conditions.filter((c) => c.dim !== dim);

/**
 * The Filter after one event, and the query after it.
 */
export function filterStep(filter, event, { query = "", category = "all", spaces = [], chips = [] } = {}) {
  const taken = (next, q = query) => ({ filter: next, query: q, taken: true });
  if (filter.mode === "menu" && event.type === "key") return taken(menuKey(filter, event.key));
  if (filter.mode === "picking" && event.type === "name") return taken(inMode(filter.conditions, "picking", { name: event.name, at: 0 }));
  if (filter.mode === "picking" && event.type === "key") {
    const next = pickKey(filter, event, spaces, chips);
    return next ? taken(next) : { filter, query, taken: false };
  }
  const onAll = category === "all";
  const { conditions } = filter;
  if (event.type === "key") {
    if (event.action === "filter" && onAll) return taken({ ...filter, mode: "menu" });
    // First the query, then every condition.
    if (event.action === "clear" && query) return taken(filter, "");
    if (event.action === "clear" && onAll && conditions.length) return taken(emptyFilter());
    // The pill next to the cursor, whole.
    if (event.action === "backspace" && !query && onAll && conditions.length) {
      return taken({ ...filter, conditions: without(conditions, usedDims(conditions).pop()) });
    }
  }
  if (event.type === "click") {
    if (event.on === "option") return taken({ conditions: toggled(conditions, event.dim, event.value), mode: "none" });
    if (event.on === "clear") return taken(emptyFilter());
    if (event.on === "pick") return taken(inMode(conditions, "picking"));
    if (event.on === "pill") return taken(inMode(conditions, "menu"));
    if (event.on === "remove") return taken(inMode(without(conditions, event.dim), filter.mode, filter.pick));
  }
  return { filter, query, taken: false };
}

const DIM_LABEL = { status: "Status", kind: "Kind", space: "Space" };

/**
 * Where the Space conditions point: `spaces`, [{ id, name }] in Herdr's
 * order by Recall's names for them, and `here`, the id of the space you
 * are in now. Without it a space reads as its id.
 */
const NOWHERE = { spaces: [], here: null };

/** "here", with the name of the space it stands for now. */
function hereLabel({ spaces, here }) {
  const name = spaces.find((s) => s.id === here)?.name;
  return name ? `here (${name})` : "here";
}

/** A condition as the menu and the pills word it. */
function labelOf({ dim, value }, where) {
  if (dim === "space") return value === HERE ? hereLabel(where) : where.spaces.find((s) => s.id === value)?.name ?? value;
  return OPTIONS.find((o) => o.dim === dim && o.value === value)?.label ?? value;
}

/**
 * The pills the search field shows: one per dimension, in the order each
 * was first used, only on All. `text` is the value when there is one (a
 * space reads `in` and its name), else the dimension and how many
 * (`Status 3`); `tip` lists every value.
 */
export function pills(filter, category, where = NOWHERE) {
  if (category !== "all") return [];
  return usedDims(filter.conditions).map((dim) => {
    const labels = filter.conditions.filter((c) => c.dim === dim).map((c) => labelOf(c, where));
    const one = dim === "space" ? `in ${labels[0]}` : labels[0];
    return { dim, text: labels.length > 1 ? `${DIM_LABEL[dim]} ${labels.length}` : one, tip: labels.join(", ") };
  });
}

/**
 * The Space line's options: here with its letter, then every space
 * applied, in Herdr's order (one no longer listed last, by its id), each
 * without a letter: spaces have none of their own, there are too many.
 */
function spaceOptions(conditions, where) {
  const applied = conditions.filter((c) => c.dim === "space" && c.value !== HERE).map((c) => c.value);
  const known = where.spaces.map((s) => s.id).filter((id) => applied.includes(id));
  const gone = applied.filter((id) => !known.includes(id));
  return [
    { dim: "space", key: HERE_KEY, value: HERE, label: hereLabel(where), pressed: isApplied(conditions, "space", HERE) },
    ...[...known, ...gone].map((id) => ({ dim: "space", key: null, value: id, label: labelOf({ dim: "space", value: id }, where), pressed: true })),
  ];
}

/**
 * What the menu lists: a line per dimension, each option with its letter
 * (or none) and whether it is applied; the Space line also offers `pick`,
 * picking spaces by name; `clear` when clear-all is offered.
 */
export function menu(filter, where = NOWHERE) {
  const dims = Object.keys(DIM_LABEL).map((id) => ({
    id,
    label: DIM_LABEL[id],
    options: id === "space"
      ? spaceOptions(filter.conditions, where)
      : OPTIONS.filter((o) => o.dim === id).map((o) => ({ ...o, pressed: isApplied(filter.conditions, o.dim, o.value) })),
    ...(id === "space" ? { pick: { key: PICK_KEY, label: "by name…" } } : {}),
  }));
  return { dims, clear: filter.conditions.length > 0 };
}

/** What a row holds for a dimension. A linked worktree is a space of its own, so a row's space is the one it lives in. */
const VALUE_OF = {
  status: (item) => item.status,
  kind: (item) => item.kind,
  space: (item) => item.spaceId,
};

/**
 * True when a row meets the conditions: any of them within a dimension,
 * every dimension that has one. `here` is the id of the space you are in
 * now, which a "here" condition stands for.
 */
export function passes(item, conditions, here = null) {
  return Object.entries(VALUE_OF).every(([dim, valueOf]) => {
    const values = conditions.filter((c) => c.dim === dim).map((c) => (c.value === HERE ? here : c.value));
    return !values.length || values.includes(valueOf(item));
  });
}
