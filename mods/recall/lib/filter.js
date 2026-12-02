// The Filter: conditions on Status, Kind and Space that limit what All
// lists before the query, and what each key and click does to it. Pure: no
// gpui, no Herdr runtime, so `node --test` drives it.
//
// A condition is { dim, value }: dim "status" with a Herdr status, dim
// "kind" with a row's kind, or dim "space" with a space's id or HERE, the
// space you are in whenever the list is built. A Filter is
// { conditions, mode, pick?, framed? }: the conditions in the order they
// were added, and the mode its keys are in: "none", "menu" (the menu is
// open and takes every key), "picking" (the search field asks for a
// space's name and the picker takes every key that does not type it) or
// "expanded" (every condition shows as its own chip, and the view takes
// every key but one that types). Only picking carries `pick`, { name, at }:
// the name typed and the index of the framed space among those listed.
// Only expanded carries `framed`, the condition { dim, value } framed.
//
//   filterStep(filter, event, { query, category, spaces, chips, navigation }) → { filter, query, taken }
//     event: { type: "key", key, action, text? }: a keystroke in Herdr's
//            spelling and the recall.json action it is bound to, either
//            may be null (a bound action reaches the navigator without its
//            keystroke), and the character it types when Herdr says;
//            { type: "click", on: "option" | "clear" | "pill" | "remove" |
//            "pick" | "chip", dim?, value? }, named by what was clicked (a
//            space in the picker is an "option" of dim "space", a condition
//            in the expanded view a "chip"); or
//            { type: "name", name }: the space's name as typed so far.
//     query: the query after the event (⌃U clears it first; a key that
//            types ends the expanded view and is typed into it). Picking
//            sets it aside untouched, so it is back as it was when picking
//            ends.
//     spaces: [{ id, name }] in Herdr's order (items.js spaceNames).
//     chips: where the panel drew its chips, [{ line, mid }] (chipflow.js):
//            the spaces the picker lists, or the expanded view's conditions
//            in the order ← → walk them, for ↑ ↓.
//     navigation: true in vim-style navigation, where the search field has
//            no cursor and nothing types.
//     taken: false when the key is not the Filter's; the navigator then
//            handles it as it would without a Filter, or, while picking,
//            leaves it to the field, which types it.
//   passes(item, conditions, here): whether a row meets them (listview.js).
//   pills(filter, category, where), menu(filter, where),
//   picker(filter, spaces), expanded(filter, where): what the drawing
//            shows; `where` is { spaces, here }, what the Space conditions
//            point at.
//   placeholder(filter, category), searchCount(filter, {...}),
//   emptyText(filter, category, query), panelHint(filter, category),
//   panelFooter(filter, category, keys), filterFooter(filter, {...}):
//            what the dialog says of the Filter: the search field's
//            placeholder and count, an empty list's text, the line under
//            the panel, and the footer's keys. ui.js draws them in Herdr and
//            the site's demo in HTML, so both say the same.
//   lineMove(chips, at, down): the chip a line below or above, as drawn.
//   keptConditions(kept, spaceIds): the conditions to apply on open from
//            those kept in shared state, against the spaces that exist.

import { tiered } from "./fuzzy.js";
import { isPrintable, keyLabel } from "./config.js";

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

/** The dimensions, in the order the menu and the expanded view list them. */
const DIMS = ["status", "kind", "space"];

/**
 * The conditions in the order the expanded view walks them: grouped by
 * dimension, Status, Kind, Space, each group in the order its conditions
 * were added.
 */
const walkOrder = (conditions) => DIMS.flatMap((dim) => conditions.filter((c) => c.dim === dim));

const sameCondition = (a, b) => a?.dim === b?.dim && a?.value === b?.value;

/** Expanded, the chip at `pos` in walk order framed (the last when past it); with nothing applied, back to the search field. */
function expandedAt(conditions, pos) {
  const order = walkOrder(conditions);
  if (!order.length) return inMode(conditions, "none");
  const { dim, value } = order[Math.max(0, Math.min(pos, order.length - 1))];
  return { conditions, mode: "expanded", framed: { dim, value } };
}

/** What a printable keystroke types, when Herdr does not say: "shift-c" types C, "space" a space. */
function typedText(key) {
  const shifted = key.startsWith("shift-");
  const bare = shifted ? key.slice("shift-".length) : key;
  const char = bare === "space" ? " " : bare;
  return shifted ? char.toUpperCase() : char;
}

/**
 * Expanded, the view takes every key but one that types: ← → step the
 * frame through the chips in walk order (→ past the last returns to the
 * search field), ↑ ↓ move it a line as drawn, ⌫ or Delete removes the
 * framed chip and ⇧⌫ its line, ⌃F goes to the menu and / to picking, Esc
 * and ⏎ return to the search field. A key that types returns there too and
 * is typed into the query; in vim-style navigation, where nothing types,
 * it returns and is the navigation's own key (`null` here). Any other key
 * does nothing.
 */
function expandedKey(filter, { key, action, text }, { query, chips, navigation }) {
  const { conditions } = filter;
  const back = inMode(conditions, "none");
  if (key === PICK_KEY) return { filter: inMode(conditions, "picking"), query };
  if (key && isPrintable(key)) return navigation ? null : { filter: back, query: query + (text ?? typedText(key)) };
  return { filter: expandedMove(filter, { key, action }, chips) ?? back, query };
}

/** A key that moves the frame, removes chips, or leaves for the menu; null for one that returns to the search field. */
function expandedMove(filter, { key, action }, chips) {
  const { conditions } = filter;
  const order = walkOrder(conditions);
  const pos = Math.max(0, order.findIndex((c) => sameCondition(c, filter.framed)));
  if (action === "filter") return inMode(conditions, "menu");
  if (key === "escape" || key === "enter" || action === "dismiss" || action === "select") return null;
  if (key === "left") return expandedAt(conditions, Math.max(0, pos - 1));
  if (key === "right") return pos === order.length - 1 ? inMode(conditions, "none") : expandedAt(conditions, pos + 1);
  if (key === "down" || key === "up") return expandedAt(conditions, lineMove(chips, pos, key === "down"));
  // The framed chip, and the frame stays where it was: on the chip that takes its place.
  if (key === "backspace" || key === "delete" || action === "backspace") {
    return expandedAt(conditions.filter((c) => !sameCondition(c, order[pos])), pos);
  }
  // The framed chip's line, and the frame goes to the line that takes its place.
  if (key === "shift-backspace" || key === "shift-delete") return withoutLine(filter, order[pos].dim);
  return filter;
}

/**
 * Expanded, without a dimension's line: the frame stays on its chip, or,
 * when it was on that line, goes to the line that takes its place.
 */
function withoutLine(filter, dim) {
  const left = without(filter.conditions, dim);
  const order = walkOrder(filter.conditions);
  if (filter.framed.dim !== dim) return expandedAt(left, walkOrder(left).findIndex((c) => sameCondition(c, filter.framed)));
  return expandedAt(left, order.findIndex((c) => c.dim === dim));
}

/**
 * The Filter after one event, and the query after it.
 */
export function filterStep(filter, event, { query = "", category = "all", spaces = [], chips = [], navigation = false } = {}) {
  const taken = (next, q = query) => ({ filter: next, query: q, taken: true });
  if (filter.mode === "menu" && event.type === "key") return taken(menuKey(filter, event.key));
  if (filter.mode === "picking" && event.type === "name") return taken(inMode(filter.conditions, "picking", { name: event.name, at: 0 }));
  if (filter.mode === "picking" && event.type === "key") {
    const next = pickKey(filter, event, spaces, chips);
    return next ? taken(next) : { filter, query, taken: false };
  }
  if (filter.mode === "expanded" && event.type === "key") {
    const next = expandedKey(filter, event, { query, chips, navigation });
    return next ? taken(next.filter, next.query) : { filter: inMode(filter.conditions, "none"), query, taken: false };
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
    // ← from the start of the search field: an empty query, since Herdr's
    // field cannot tell a mod where its cursor is; navigation has none.
    if (event.key === "left" && (navigation || !query) && onAll && conditions.length) {
      return taken(expandedAt(conditions, Infinity));
    }
  }
  if (event.type === "click") {
    if (event.on === "option") return taken({ conditions: toggled(conditions, event.dim, event.value), mode: "none" });
    if (event.on === "clear") return taken(emptyFilter());
    if (event.on === "pick") return taken(inMode(conditions, "picking"));
    if (event.on === "pill") return taken(inMode(conditions, "menu"));
    if (event.on === "remove" && filter.mode === "expanded") return taken(withoutLine(filter, event.dim));
    if (event.on === "remove") return taken(inMode(without(conditions, event.dim), filter.mode, filter.pick));
    if (event.on === "chip") return taken(inMode(conditions.filter((c) => !sameCondition(c, event)), "none"));
  }
  return { filter, query, taken: false };
}

const DIM_LABEL = { status: "Status", kind: "Kind", space: "Space" };

/** No spaces known and no space you are in: what `where` is when not given. */
const NOWHERE = { spaces: [], here: null };

/** "here", with the name of the space it stands for now. */
function hereLabel({ spaces, here }) {
  const name = spaces.find((s) => s.id === here)?.name;
  return name ? `here (${name})` : "here";
}

/**
 * A condition as the menu and the pills word it. `where` is where the
 * Space conditions point: `spaces`, [{ id, name }] in Herdr's order by
 * Recall's names for them, and `here`, the id of the space you are in now.
 * A space not among them reads as its id.
 */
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

/** Every text the empty search field can say: plain, within a Filter, and while picking. */
export const PLACEHOLDERS = { plain: "Type to search", filtered: "Type to search these", picking: "Space name" };

/**
 * What the empty search field says: that the search is within the Filter
 * while one is applied (there are pills), and that it wants a space's name
 * while picking.
 */
export function placeholder(filter, category) {
  if (category === "all" && filter.mode === "picking") return PLACEHOLDERS.picking;
  return pills(filter, category).length ? PLACEHOLDERS.filtered : PLACEHOLDERS.plain;
}

/**
 * The count at the end of the search field: while picking, the spaces the
 * name matches over every space (`spaces`, as for picker); with something
 * typed, the rows that match over those the Filter leaves (`count` and
 * `total`, as listView returns them; no total, no over); else the rows.
 */
export function searchCount(filter, { category, query, spaces = [], count, total }) {
  if (category === "all" && filter.mode === "picking") return picker(filter, spaces).count;
  return query.trim() && total !== null ? `${count}/${total}` : String(count);
}

/**
 * What an empty list says, with `query` typed: under a Filter (there are
 * pills), that its conditions, or the query within them, left nothing.
 */
export function emptyText(filter, category, query) {
  if (pills(filter, category).length) return query ? "Nothing matches under these conditions" : "Nothing under these conditions";
  return query ? "Nothing matches" : "Nothing here yet";
}

/** The line under each of the panel's modes, saying what its keys do. */
const PANEL_HINT = {
  menu: "A letter applies its option · ⇧ and a letter applies it and stays · / picks spaces by name · Esc changes nothing",
  picking: "Type part of a name · ⏎ applies the framed space and frames the next · ← → ↑ ↓ move · Esc goes back to your search",
  expanded: "← → ↑ ↓ move · ⌫ removes the framed one · ⇧⌫ removes its line · ⌃F adds · / picks spaces · → past the last, Esc or typing goes back to your search",
};

/** The line the panel under the header ends with, saying what its keys do; null while it is not open (it is All's). */
export function panelHint(filter, category) {
  return category === "all" ? PANEL_HINT[filter.mode] ?? null : null;
}

/**
 * The footer while the panel is open: only the panel's keys, as
 * [keys, what they do, minor], minor true for one a narrow footer may leave
 * out; the last, the key that leaves, is drawn at the right. A bound key
 * reads as the first keystroke `keys` (recall.json's keybindings) binds
 * its action to. Null while the panel is not open (it is All's).
 */
export function panelFooter(filter, category, keys) {
  if (category !== "all") return null;
  const first = (action) => keyLabel(keys[action]?.[0]);
  if (filter.mode === "menu") {
    const clear = filter.conditions.length ? [[CLEAR_KEY, "clear all", true]] : [];
    return [["a–z", "apply"], ["⇧a–z", "apply, stay", true], [PICK_KEY, "space by name", true], ...clear, [first("dismiss"), "back"]];
  }
  if (filter.mode === "picking") return [["type", "space name"], ["←→↑↓", "move", true], [first("select"), "apply, next"], [first("dismiss"), "done"]];
  if (filter.mode === "expanded") {
    return [
      ["←→↑↓", "move"], [first("backspace"), "remove"], [`⇧${first("backspace")}`, "remove line", true],
      [first("filter"), "add", true], [PICK_KEY, "space by name", true], [first("dismiss"), "back"],
    ];
  }
  return null;
}

/**
 * The Filter's keys among the footer's others while the panel is closed,
 * as panelFooter words them, every one minor: on All, the key that opens
 * the menu; with pills, ← to expand them from the start of the search
 * field (an empty query, or anywhere in vim-style `navigation`, which has
 * no cursor), and with nothing typed the keys that remove one and clear
 * them all. None off All.
 */
export function filterFooter(filter, { category, query, navigation, keys }) {
  if (category !== "all") return [];
  const first = (action) => keyLabel(keys[action]?.[0]);
  const out = [[first("filter"), "filter", true]];
  const applied = pills(filter, category).length > 0;
  if (applied && (!query || navigation)) out.push(["←", "edit", true]);
  if (applied && !query) out.push([first("backspace"), "remove", true], [first("clear"), "clear all", true]);
  return out;
}

/**
 * What the expanded view shows: a line per dimension that has a condition,
 * Status, Kind, Space, each with its conditions as chips in the order they
 * were added ({ dim, value, label, framed }). Read top to bottom and left to
 * right, the chips are in the order ← → walk them.
 */
export function expanded(filter, where = NOWHERE) {
  return DIMS.map((dim) => ({
    dim,
    label: DIM_LABEL[dim],
    chips: filter.conditions.filter((c) => c.dim === dim).map(({ value }) => ({
      dim, value, label: labelOf({ dim, value }, where), framed: sameCondition(filter.framed, { dim, value }),
    })),
  })).filter((line) => line.chips.length);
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
  const dims = DIMS.map((id) => ({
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
  return DIMS.every((dim) => {
    const values = conditions.filter((c) => c.dim === dim).map((c) => (c.value === HERE ? here : c.value));
    return !values.length || values.includes(VALUE_OF[dim](item));
  });
}
