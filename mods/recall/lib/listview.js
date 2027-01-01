// What the navigator shows for one category: the seam every list rule is
// tested through. No gpui, no Herdr runtime, so `node --test` drives it
// with fixture snapshots. Pure but for options.clueBudget: a call with one
// depends on the time it takes, and carries on from the call before.
//
//   listView(category, snap, query, options) → { rows, pending, count, total, selected, label, fitTo }
//   keepSelected(rows, at, key) → the index of the row the person chose
//
// - category: a category id: "all" (every space, tab, pane and agent),
//   "spaces", "tabs", "panes", "agents" or "clues" (the clue search).
// - snap: a Herdr snapshot as items.js reads it, focus history included
//   ({ spaces, panes, agents, terminals, focused, history, home, worktrees }).
// - query: what the person typed, as typed.
// - options.agentSort: Agents' order, "mru" | "priority" | "grouped".
// - options.cluesAvailable: false when Clues is not one of the person's
//   categories, so All has nowhere to send a query it cannot match
//   (default true).
// - options.clueData: the clues read so far for Clues
//   ({ paneState, content, procs, listeners }, see clues.js).
// - options.clueBudget: how long (ms) Clues may search in this call; when it
//   runs out the view has `pending: true` and the next call carries on.
// - options.conditions: All's Filter's conditions, as [{ dim, value }]
//   (see filter.js). All lists only the rows it leaves, before the query;
//   other categories ignore it. A "here" condition is the space you are in
//   as this list is built (snap.focused.space), so it follows you.
//
// - rows: [{ item, hits, previous }] in display order; `hits[fieldKey]`
//   lists the highlighted code points of that field. `previous` is true on
//   the one row Enter goes back to (the row `selected` names) while nothing
//   is typed, in every category but Clues, and on no row when every row is
//   where you are; the navigator tags it, and tags where you are now
//   (`item.current`). On All under a Filter, with nothing typed, when the
//   Filter leaves out the previous place (the first row of All's untyped,
//   unfiltered order that isn't where you are), that row comes first
//   anyway as { item, hits: {}, pinned: true, previous: true }, selected,
//   and outside `count` and `total` (ADR 0003). Typed, every category but Clues
//   sorts its matches into two tiers (ADR 0002): rows where every term
//   appears unbroken in some field, then the rest, each tier in the order
//   the list has with nothing typed. Clues keeps its own order.
//   When All matches nothing it has one row, kind "to-clues", offering
//   `Search Clues for "<query>"`; opening it is the navigator's job. Under
//   a Filter it has none.
//   All's items carry `crumb`, the
//   path drawn before the name (`space › tab › `, `space › `, or "" for a
//   space); it begins with the `where` field, so `hits.where` lights up
//   inside it.
// - pending: true when Clues ran out of its clueBudget with panes left to
//   search; the rows are those found so far. Never in another category.
// - count: how many rows match (the header's n in n/total); the Clues offer
//   row and the pinned row are not matches, so it is 0 when that is all
//   there is.
// - total: how many rows the category lists with nothing typed (on All,
//   those the Filter leaves), or null when it shows no total (Clues).
// - selected: the index of the row to select when the list opens or the
//   query changes: the first row that isn't where you are now (nor a
//   clue's reason), typed or not, so the pinned row when there is one;
//   0 when there is no such row.
// - label: the clue-type chip to show beside the query, or null.
// - fitTo: the items the columns' widths fit: every item the category
//   lists, whatever is typed or filtered, so the columns hold still.
//   Clues has rows only from its search, so there it is the items found.
//
// The navigator renders this and keeps only its own UI state (moving the
// selection, re-aiming until the person moves, scrolling). Rules about
// which rows a list has, their order while typing, the selection and the
// query syntax belong here, behind this same signature: a new category
// is a new id, and a synthetic row (such as one offering another search)
// is a row with its own item kind and no actions, which the navigator
// opens by that kind.

import { buildItems } from "./items.js";
import { tiered } from "./fuzzy.js";
import { buildClues } from "./clues.js";
import { passes } from "./filter.js";

/**
 * The row to open on, typed or not: the first that isn't where you are now
 * and isn't a clue's reason; row 0 when there is no such row.
 */
function openingRow(rows) {
  const first = rows.findIndex((r) => !r.item.current && r.item.kind !== "hint");
  return first < 0 ? 0 : first;
}

/**
 * Where the row the person moved to is now: rows can come in above it while
 * Clues is still searching, and it goes by its item's `key`, not by its
 * place. When it is gone, the row now at its place, or the last one.
 */
export function keepSelected(rows, at, key) {
  const now = rows.findIndex((r) => r.item.key === key);
  return now >= 0 ? now : Math.max(0, Math.min(at, rows.length - 1));
}

const NO_CLUES = { paneState: new Map(), content: new Map(), procs: null, listeners: null };

export function listView(category, snap, query, options = {}) {
  if (category === "clues") {
    const { rows, label, pending } = buildClues(snap, options.clueData ?? NO_CLUES, query, options.clueBudget);
    return { rows, pending, count: rows.length, total: null, selected: openingRow(rows), label, fitTo: rows.map((r) => r.item) };
  }
  const items = buildItems(category, snap, { agentSort: options.agentSort });
  const conditions = category === "all" ? options.conditions ?? [] : [];
  // "Here" is the space you are in as this list is built, so it follows
  // you. The rows and the pinned row below are checked the same way.
  const here = snap.focused?.space ?? null;
  const meets = (i) => passes(i, conditions, here);
  const kept = items.filter(meets);
  const rows = tiered(kept, query, (i) => i.fields);
  const matched = rows.length;
  // All finds nothing: offer the search that looks deeper (Clues keeps the
  // query). Not under a Filter: Clues would search outside its conditions.
  if (category === "all" && query.trim() && !rows.length && !conditions.length && options.cluesAvailable !== false) {
    rows.push({ item: { kind: "to-clues", key: "to-clues", title: `Search Clues for "${query.trim()}"`, actions: [] }, hits: {} });
  }
  // The previous place, left out by the Filter with nothing typed: listed
  // first anyway, so a blind ⌘E ⏎ still goes back (ADR 0003). Not a match.
  const previousPlace = conditions.length && !query.trim() ? items.find((i) => !i.current) : null;
  if (previousPlace && !meets(previousPlace)) rows.unshift({ item: previousPlace, hits: {}, pinned: true });
  const selected = openingRow(rows);
  // Nothing typed, the row opened on is where Enter goes back to: say so,
  // unless it is only the first row because every row is where you are.
  if (!query.trim() && rows.length && !rows[selected].item.current) rows[selected].previous = true;
  return { rows, pending: false, count: matched, total: kept.length, selected, label: null, fitTo: items };
}
