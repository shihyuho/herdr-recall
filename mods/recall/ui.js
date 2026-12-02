// The navigator's look ("Columns" layout): a header with the category
// title and the search box, then an icon rail of the categories beside a
// table of the rows: name, location, folder, branch and status. On All the
// name is led by its path (`space › tab › `) and there is no location
// column. A name is followed by a `previous` tag on the row Enter goes
// back to and a `current` tag where you are. A pinned row (the previous
// place, kept first though All's Filter leaves it out) has a quieter name
// and a rule under it. Each column is as wide as
// what the category lists needs
// (nav.widths, from lib/columns.js). Dragging the edge left of a head sets
// that column's width (a double-click on it lets it fit again). A
// one-line footer under them names the keys. On All, the Filter shows as
// pills in the search field, and its menu, its space picker, or its
// expanded view of every condition, over the top of the list.
//
// navigator(nav, ctx) draws the dialog from the navigator's state and
// changes nothing but through nav's own methods:
//   reads  nav.{category, categories, rows, at, scroll, input, mode, query,
//               agentSort, widths, resizing, keys, configError, scale,
//               filter (All's Filter, see lib/filter.js),
//               spaces, here (the spaces by name in Herdr's order, and the
//               id of the one you are in), chips (where the picker's
//               spaces, or the expanded view's conditions, sit: see
//               lib/chipflow.js)}
//   calls  nav.{switchTo, focusForMode, open, filterEvent,
//               startResize, resizeTo, endResize, listMeasured}
//   ctx  = { view, loading }  (view: what lib/listview.js's listView returned)
//
// Every length here is written as designed, for 13px text, and scaled by
// nav.scale (lib/look.js) through `u`, so text, rows, icons, columns and
// spacing grow together. The atoms that take a `size` (badge, glyph, icon)
// are handed one already scaled. Hairlines stay 1px.

import { div, svg, image } from "gpui-kit";
import { v_flex, h_flex, Input, v_virtual_list } from "gpui-base";
import { theme, shared } from "herdr";
import { segments } from "./lib/fuzzy.js";
import {
  CELL_TEXT, HEAD_TEXT, LAYOUT, NAME_GAP, NESTED_INDENT, STATUS_TEXT, headLabel, location, shownColumns,
} from "./lib/columns.js";
import { STATUS_WORD } from "./lib/items.js";
import { CLEAR_KEY, HERE, expanded, menu, picker, pills } from "./lib/filter.js";
import { CHIP, PANEL } from "./lib/chipflow.js";
import { fade } from "./lib/look.js";

// Each category's rail label, header title and rail icon (icons/<icon>.svg).
const CATEGORY = {
  all: { label: "All", title: "Find Anywhere", icon: "all" },
  spaces: { label: "Spaces", title: "Recent Spaces", icon: "spaces" },
  tabs: { label: "Tabs", title: "Recent Tabs", icon: "tabs" },
  panes: { label: "Panes", title: "Recent Panes", icon: "panes" },
  agents: { label: "Agents", title: "Agents", icon: "agents" },
  clues: { label: "Clues", title: "Find by Clue", icon: "search" },
};
const SORT_LABEL = { mru: "Recent", priority: "Priority", grouped: "Grouped" };
const CLUE_COLOR = { ssh: "ansi6", cmd: "ansi3", file: "ansi5", term: "ansi4", port: "ansi6", pid: "ansi5" };
const CHIP_COLOR = { ".": "accent", port: "ansi6", pid: "ansi5" };
const KIND_ICON = { space: "spaces", tab: "tabs", pane: "panes", agent: "agents", clue: "panes", hint: "search", "to-clues": "search" };
const PREFIXES = "cmd ssh file term port pid";
const SPINNER = "mods/workspace-chrome/spinner.svg";
const ROW = 30;

// ── atoms ─────────────────────────────────────────────────────────────────

// Space colors as Herdr's own mods keep them (shared "space.colors"), so a
// space's badge here matches its badge in the sidebar and in Go to.
const MARK = { ansi6: "#22a99a", ansi3: "#e3814f", ansi4: "#5b8def", ansi5: "#8b7cf6", ansi2: "#3fae6a", ansi1: "#d9649a" };
const PROJECT_COLORS = ["ansi6", "ansi3", "ansi4", "ansi5", "ansi2", "ansi1"];
function spaceColor(t, id, name) {
  if (name === "~") return t.dim;
  const c = (shared("space.colors") ?? {})[id] ?? PROJECT_COLORS[0];
  return c.startsWith("#") ? c : (MARK[c] ?? t[c]);
}

/** The space's first letter on its color; an empty box keeps the column when there's no space. */
function badge(t, item, size) {
  if (!item.spaceId) return div().size(size).flex_none();
  const letter = [...(item.spaceName ?? "?")][0]?.toUpperCase() ?? "?";
  return h_flex().size(size).flex_none().rounded(Math.round(size * 0.28)).bg(spaceColor(t, item.spaceId, item.spaceName))
    .items_center().justify_center().text_size(size * 0.58).font_bold().text_color("#ffffff").child(letter);
}

function glyph(t, status, size) {
  if (status === "working") return svg(SPINNER).size(size).flex_none().text_color(t.working).spin(900);
  const g = status === "blocked" || status === "done" ? "●" : status === "idle" ? "○" : "";
  return div().w(size).flex_none().text_size(size * 0.9).text_color(t[status] ?? t.dim).child(g);
}

function statusWord(t, u, status) {
  const word = STATUS_WORD[status];
  return word ? div().flex_none().text_size(u(STATUS_TEXT)).text_color(t[status]).child(word) : null;
}

function icon(t, item, size) {
  const p = item.program;
  if (p?.icon) return p.tint ? svg(p.icon).size(size).flex_none().text_color(t.muted) : image(p.icon).size(size).flex_none();
  return svg(`mods/recall/icons/${KIND_ICON[item.kind] ?? "panes"}.svg`).size(size).flex_none().text_color(t.dim);
}

/** Text with the matched characters (`idx`) drawn in `hitColor`. */
function highlighted(s, idx, color, hitColor) {
  if (!idx?.length) return div().flex_none().text_color(color).child(s ?? "");
  return h_flex().flex_none().children(segments(s, idx).map((seg) =>
    div().text_color(seg.hit ? hitColor : color).when(seg.hit, (d) => d.font_semibold()).child(seg.text)));
}

/** A buffer match is drawn as its excerpt; highlight the whole excerpt. */
function titleHits(item, hits) {
  if (!item.excerpt) return hits.title;
  return Array.from({ length: item.excerpt[1] - item.excerpt[0] }, (_, i) => item.excerpt[0] + i);
}

const KEY_GLYPH = { enter: "⏎", escape: "esc", tab: "⇥", up: "↑", down: "↓", left: "←", right: "→", backspace: "⌫", space: "␣" };
const MOD_GLYPH = { ctrl: "⌃", alt: "⌥", shift: "⇧", cmd: "⌘" };
/** "shift-tab" → "⇧⇥". */
export function keyLabel(keystroke) {
  if (!keystroke) return "";
  const parts = keystroke.split("-");
  const key = parts.pop();
  return parts.map((m) => MOD_GLYPH[m] ?? m).join("") + (KEY_GLYPH[key] ?? (key.length === 1 ? key.toUpperCase() : key));
}

// ── header ────────────────────────────────────────────────────────────────

/**
 * The key context the search field sits in while it shows pills and the
 * query is empty: ⌫ and ← bound under it (`RecallPills > Input`) reach the
 * Filter, where the field would otherwise take them and delete nothing or
 * move its cursor nowhere. ← then expands the pills.
 */
export const PILLS_CONTEXT = "RecallPills";
/**
 * The key contexts the search field sits in while it asks for a space's
 * name: bindings under `RecallPicking > Input` hand ← → to the picker, where
 * the field would move its cursor; under `RecallPickingEmpty > Input`, used
 * while the name is empty, ⌫ too, which then ends picking.
 */
export const PICK_CONTEXT = "RecallPicking";
export const PICK_EMPTY_CONTEXT = "RecallPickingEmpty";

/** Every text the empty search field can say. */
export const SEARCH_PLACEHOLDERS = ["Type to search", "Type to search these", "Space name"];

/** The picker shows only on All, while the Filter is picking spaces. */
const picking = (nav) => nav.category === "all" && nav.filter.mode === "picking";

/** Where the Filter's Space conditions point: the spaces by name in Herdr's order, and the one you are in. */
const whereOf = (nav) => ({ spaces: nav.spaces ?? [], here: nav.here ?? null });

/**
 * What the empty search field says: that the search is within the Filter
 * while one is applied, and that it wants a space's name while picking.
 * Herdr sets an input's placeholder only when the input is made, so the
 * navigator keeps one input per text and draws the one this names.
 */
export function searchPlaceholder(nav) {
  if (picking(nav)) return SEARCH_PLACEHOLDERS[2];
  return SEARCH_PLACEHOLDERS[pills(nav.filter, nav.category).length ? 1 : 0];
}

function typeChip(t, u, label) {
  return div().px(u(6)).h(u(18)).flex_none().flex().items_center().rounded(u(4)).text_size(u(11)).font_semibold()
    .bg(t[CHIP_COLOR[label] ?? CLUE_COLOR[label] ?? "accent"] ?? t.accent).text_color(t.background)
    .child(label === "." ? "content" : label);
}

function sortToggle(t, u, nav) {
  return h_flex().flex_none().gap(u(2)).p(u(2)).rounded(u(7)).bg(t.raised).children(["mru", "priority", "grouped"].map((s) =>
    div().id(`recall-sort-${s}`).px(u(8)).h(u(20)).flex().items_center().rounded(u(5)).text_size(u(11.5)).cursor_pointer()
      .when(nav.agentSort === s, (el) => el.bg(t.selected).text_color(t.foreground))
      .when(nav.agentSort !== s, (el) => el.text_color(t.dim).hover((x) => x.text_color(t.foreground)))
      .on_click((_e, cx) => { nav.switchTo(nav.category, s); cx.notify(); })
      .child(SORT_LABEL[s])));
}

/**
 * The Esc hint as Herdr's picker draws it: padding, rounding, dim text, and
 * under the pointer the hover background with foreground text and a hand.
 * A click closes the dialog the way Ctrl+C does, with or without a query.
 */
function escHint(t, u, nav, id, content) {
  return h_flex().id(id).flex_none().gap(u(5)).items_center().px(u(6)).py(u(2)).rounded(u(5)).text_size(u(11))
    .text_color(t.dim).cursor_pointer()
    .hover((s) => s.bg(t.hover).text_color(t.foreground))
    .on_click((_e, cx) => { nav.dismiss(); cx.notify(); })
    .children(content);
}

/** A click handler that hands the navigator's Filter one click, named by what was clicked. */
const filterClick = (nav, event, stop = false) => (_e, cx) => {
  if (stop) cx.stop_propagation();
  nav.filterEvent({ type: "click", ...event });
  cx.notify();
};

/**
 * One dimension of All's Filter in the search field: its value, or the
 * dimension and how many, with every value in its tooltip. A click on it
 * opens the menu; its × removes the dimension, and keeps the click from
 * reaching the pill under it.
 */
function pill(t, u, nav, { dim, text, tip }) {
  return h_flex().id(`recall-pill-${dim}`).flex_none().h(u(20)).pl(u(7)).pr(u(3)).gap(u(4)).items_center().rounded(u(6))
    .text_size(u(11.5)).bg(t.selected).text_color(t.foreground).cursor_pointer()
    .tooltip(tip)
    .on_click(filterClick(nav, { on: "pill", dim }))
    .child(div().child(text))
    .child(h_flex().id(`recall-pill-${dim}-remove`).size(u(14)).justify_center().items_center().rounded(u(4)).text_size(u(12))
      .text_color(t.dim).cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click(filterClick(nav, { on: "remove", dim }, true))
      .child("×"));
}

/** The key context the search field sits in, so bindings there can take keys the field would take first; or null. */
function fieldContext(nav, shown) {
  if (picking(nav)) return nav.filter.pick.name ? PICK_CONTEXT : PICK_EMPTY_CONTEXT;
  return shown.length > 0 && !nav.query ? PILLS_CONTEXT : null;
}

function header(t, u, nav, view) {
  const label = view.label;
  // While picking, the field holds a space's name, and the count is the spaces it matches.
  const count = picking(nav) ? picker(nav.filter, whereOf(nav).spaces).count
    : nav.query.trim() && view.total !== null ? `${view.count}/${view.total}` : String(view.count);
  const shown = pills(nav.filter, nav.category, whereOf(nav));
  const context = fieldContext(nav, shown);
  const search = h_flex().flex_1().h(u(30)).px(u(10)).gap(u(8)).items_center().rounded(u(8)).border_1()
    .border_color(nav.mode === "navigation" && !picking(nav) ? t.border : t.accent).bg(t.background)
    // The search field takes ⌫ (and ← → while picking) first; in this context a binding hands them to the Filter.
    .when(Boolean(context), (el) => el.key_context(context))
    .children([
      svg("mods/recall/icons/search.svg").size(u(14)).text_color(t.dim),
      ...shown.map((p) => pill(t, u, nav, p)),
      // The space being picked, still to come.
      picking(nav) ? div().flex_none().h(u(20)).px(u(7)).flex().items_center().rounded(u(6)).text_size(u(11.5)).italic()
        .bg(t.selected).text_color(t.dim).child("in…") : null,
      label ? typeChip(t, u, label) : null,
      Input.new(nav.input).flex_1().h_full().text_size(u(12.8)).text_color(nav.mode === "navigation" ? t.muted : t.foreground),
      nav.mode === "navigation" && !nav.query ? div().flex_none().text_size(u(11)).text_color(t.dim).child("/ to search") : null,
      div().flex_none().text_size(u(11)).text_color(t.dim).child(count),
    ].filter(Boolean));
  return h_flex().h(u(48)).flex_none().px(u(12)).gap(u(12)).items_center().border_b(1).border_color(t.border)
    .children([
      div().w(u(150)).flex_none().text_size(u(14)).font_semibold().truncate().child(CATEGORY[nav.category].title),
      search,
      nav.category === "agents" ? sortToggle(t, u, nav) : null,
      escHint(t, u, nav, "recall-esc-header", ["Esc"]),
    ].filter(Boolean));
}

// ── rail and table ─────────────────────────────────────────────────────────

function rail(t, u, nav) {
  const entry = (c) => {
    const on = c === nav.category;
    return v_flex().id(`recall-cat-${c}`).w(u(48)).h(u(46)).gap(u(2)).items_center().justify_center().rounded(u(8)).cursor_pointer()
      .when(on, (el) => el.bg(t.selected))
      .when(!on, (el) => el.hover((s) => s.bg(t.hover)))
      .on_click((_e, cx) => { nav.switchTo(c); nav.focusForMode(); cx.notify(); })
      .child(svg(`mods/recall/icons/${CATEGORY[c].icon}.svg`).size(u(16)).text_color(on ? t.accent : t.muted))
      .child(div().text_size(u(9.5)).text_color(on ? t.foreground : t.dim).child(CATEGORY[c].label));
  };
  return v_flex().w(u(LAYOUT.rail)).h_full().flex_none().py(u(6)).gap(u(2)).items_center().border_r(1).border_color(t.border)
    .children(nav.categories.map(entry));
}

/** The grip on a column's left edge, over the gap before it. */
function edge(t, u, nav, column) {
  const on = nav.resizing?.column === column;
  return h_flex().id(`recall-edge-${column}`).absolute().top(0).bottom(0).left(u(-8)).w(u(8)).justify_center().cursor_col_resize()
    .hover((x) => x.bg(t.hover))
    .on_mouse_down("left", (e, cx) => { nav.startResize(column, e); cx.stop_propagation(); cx.notify(); })
    .child(div().w(1).h_full().bg(on ? t.accent : t.border));
}

/**
 * A sized column's box, at the width nav.widths gives it, the same in the
 * head and in every row. Those widths already leave the name its room; the
 * name takes what they leave, and never less than nav.widths.name. On a
 * dialog too narrow even for that, location, folder and branch narrow in
 * proportion; status holds a word or two that must stay whole, so it
 * keeps its width.
 *
 * The head and a row hold the same cells: the status glyph, the icon, the
 * name, the shown columns and the badge. lib/columns.js counts on that to
 * know how much of a row the name and the columns have.
 */
const sized = (el, u, nav, key) => (key === "status"
  ? el.w(u(nav.widths.status)).flex_none()
  : el.w(u(nav.widths[key])).flex_shrink(1).min_w(0));

function columnHead(t, u, nav) {
  const label = (key, text) => h_flex().id(`recall-col-${key}`).size_full().min_w(0).items_center()
    .when(key === "status", (el) => el.justify_end())
    .text_color(t.dim)
    .child(div().truncate().child(text));
  const head = (key) => sized(h_flex(), u, nav, key).h_full().relative()
    .child(label(key, headLabel(key, nav.category))).child(edge(t, u, nav, key));
  return h_flex().h(u(26)).flex_none().mx(u(LAYOUT.margin)).px(u(LAYOUT.pad)).gap(u(LAYOUT.gap)).items_center()
    .text_size(u(HEAD_TEXT)).font_semibold().border_b(1).border_color(t.border)
    .child(div().w(u(LAYOUT.glyph)).flex_none())
    .child(div().w(u(LAYOUT.icon)).flex_none())
    .child(h_flex().flex_1().min_w(u(nav.widths.name)).h_full().child(label("name", "NAME")))
    .children(shownColumns(nav.category).map(head))
    .child(div().w(u(LAYOUT.badge)).flex_none());
}

/**
 * A small outlined word after a row's name: `previous` in the accent color
 * for the row Enter goes back to, `current` in a faint shade of the working
 * color for where you are, quiet since it is on every row you are in. It is
 * no part of the room the name column asks for.
 */
const TAG_LOOK = {
  previous: (t) => ({ text: t.accent, border: fade(t.accent, 0.55), bg: null }),
  current: (t) => ({ text: fade(t.working, 0.75), border: fade(t.working, 0.3), bg: fade(t.working, 0.06) }),
};
function tag(t, u, word) {
  const look = TAG_LOOK[word](t);
  return div().flex_none().px(u(6)).h(u(16)).flex().items_center().rounded(u(5)).border_1().border_color(look.border)
    .when(Boolean(look.bg), (el) => el.bg(look.bg))
    .text_size(u(10.5)).text_color(look.text).child(word);
}

/**
 * The rule under the pinned row: a hairline along its bottom edge, inset
 * from its ends. It is drawn over the row, out of the layout, so the row
 * keeps the height the virtual list sizes every row at.
 */
function pinRule(t, u) {
  return div().absolute().bottom(0).left(u(LAYOUT.pad)).right(u(LAYOUT.pad)).h(1).bg(t.border);
}

function row(t, u, nav, { item, hits, previous, pinned }, on) {
  const isClueRow = item.kind === "clue" || item.kind === "hint";
  const cell = (key, text, color) => sized(div(), u, nav, key).truncate().text_size(u(CELL_TEXT)).text_color(color).child(text || "");
  const cells = {
    location: () => cell("location", location(item), t.muted),
    // A folder too long for its column loses its start: what tells two paths apart is at their end.
    folder: () => cell("folder", item.path, t.dim).text_ellipsis_start(),
    branch: () => cell("branch", item.branch, t.dim),
    status: () => sized(h_flex(), u, nav, "status").justify_end().child(statusWord(t, u, item.status) ?? div()),
  };
  // The id is what makes the light follow the pointer: Herdr draws a frame
  // for a hover only on an element it keeps state for, and without one the
  // light waits for the next frame something else asks for.
  // The pinned row is the previous place, listed though the Filter leaves
  // it out (listView pins it): its name is quieter, and a rule sets it
  // apart from the rows the Filter leaves.
  const nameColor = item.kind === "hint" ? t.dim : pinned ? t.muted : t.foreground;
  return h_flex().id(`recall-row-${item.key}`).h(u(ROW)).mx(u(LAYOUT.margin)).px(u(LAYOUT.pad)).gap(u(LAYOUT.gap)).items_center().rounded(u(6))
    .when(Boolean(pinned), (el) => el.relative())
    .when(on, (el) => el.bg(t.selection))
    // The row under the pointer lights up, except during a column resize,
    // when the pointer only passes over it. A style, not a handler, so the
    // list's renderer may declare it.
    .when(!nav.resizing, (el) => el.cursor_pointer())
    .when(!on && !nav.resizing, (el) => el.hover((s) => s.bg(t.hover)))
    .child(glyph(t, item.status, u(LAYOUT.glyph)))
    .child(isClueRow
      ? div().w(u(LAYOUT.icon)).flex_none().text_size(u(11)).font_semibold().text_color(item.kind === "hint" ? t.dim : t[CLUE_COLOR[item.clue]] ?? t.dim).child(item.clue)
      : h_flex().w(u(LAYOUT.icon)).flex_none().child(icon(t, item, u(14))))
    .child(h_flex().flex_1().min_w(u(nav.widths.name)).gap(u(NAME_GAP)).items_center().overflow_hidden()
      .when(Boolean(item.nested), (el) => el.pl(u(NESTED_INDENT)))
      .child(h_flex().flex_none().items_center()
        // All's path, dimmed, right before the name; it starts with the
        // `where` field, so that field's hits light up inside it.
        .when(Boolean(item.crumb), (el) => el.child(highlighted(item.crumb, hits.where, t.dim, t.accent)))
        .child(highlighted(item.title, titleHits(item, hits), nameColor, t.accent)
          .when(Boolean(item.current), (d) => d.font_semibold())))
      // Where you are, and where Enter goes back to (listView flags it);
      // Clues' rows are clues, not places, and carry neither.
      .when(!isClueRow && Boolean(item.current), (el) => el.child(tag(t, u, "current")))
      .when(Boolean(previous), (el) => el.child(tag(t, u, "previous")))
      .when(item.kind === "hint", (el) => el.child(div().flex_none().text_color(t.blocked).child(`(${item.reason})`)))
      // An unnamed tab's panes, in what room is left; it is the `panes`
      // field, so that field's hits light up inside it.
      .when(Boolean(item.paneList), (el) => el.child(h_flex().min_w(0).overflow_hidden().text_size(u(12))
        .child(highlighted(item.paneList, hits.panes, t.dim, t.accent))))
      .when(Boolean(item.message), (el) => el.child(div().min_w(0).truncate().text_size(u(12)).text_color(t.dim).child(item.message))))
    .children(shownColumns(nav.category).map((key) => cells[key]()))
    .child(badge(t, item, u(LAYOUT.badge)))
    .when(Boolean(pinned), (el) => el.child(pinRule(t, u)));
}

function list(t, u, nav, loading) {
  const rows = nav.rows;
  if (!rows.length) {
    const under = pills(nav.filter, nav.category).length > 0;
    const msg = loading ? "Reading panes…"
      : under ? (nav.query ? "Nothing matches under these conditions" : "Nothing under these conditions")
        : nav.query ? "Nothing matches" : "Nothing here yet";
    return v_flex().size_full().items_center().justify_center().text_color(t.dim).child(msg);
  }
  // A virtual list, not uniform_list: only it takes the scroll handle that
  // keeps the selected row in view (uniform_list ignores track_scroll).
  return v_virtual_list("recall-rows", rows.length, u(ROW), (i) => rows[i].item.key, (range) => {
    const out = [];
    for (let i = range.start; i < range.end; i++) out.push(row(t, u, nav, rows[i], i === nav.at));
    return out;
  })
    .track_scroll(nav.scroll)
    .on_item_click((key, cx) => {
      const r = rows.find((x) => x.item.key === key);
      if (!r) return;
      nav.open(r.item);
      if (!nav.done) { nav.focusForMode(); cx.notify(); }
    })
    .size_full();
}

// ── the Filter's menu ───────────────────────────────────────────────────────

/** The menu shows only on All, while the Filter is in it. */
const menuOpen = (nav) => nav.category === "all" && nav.filter.mode === "menu";

/** A letter in the menu, filled with the accent while its option is applied. */
function letterCap(t, u, key, on) {
  return h_flex().min_w(u(16)).h(u(16)).px(u(3)).flex_none().items_center().justify_center().rounded(u(4))
    .text_size(u(11)).font_semibold().bg(on ? t.accent : t.raised).text_color(on ? t.background : t.foreground)
    .child(key);
}

/**
 * One option, with its own id since it lights up under the pointer. An
 * applied one looks pressed. A click does what its letter does, and stays
 * with the menu instead of reaching the row drawn under it.
 */
function menuOption(t, u, nav, { id, key, label, pressed, event }) {
  return h_flex().id(id).flex_none().h(u(22)).pl(u(key ? 4 : 8)).pr(u(8)).gap(u(6)).items_center().rounded(u(6)).border_1()
    .text_size(u(12)).cursor_pointer()
    .when(pressed, (el) => el.bg(t.selected).border_color(t.accent).text_color(t.foreground))
    .when(!pressed, (el) => el.border_color(t.chrome).text_color(t.muted))
    .hover((s) => s.bg(t.hover).text_color(t.foreground))
    .on_click(filterClick(nav, event, true))
    // A space has no letter of its own.
    .when(Boolean(key), (el) => el.child(letterCap(t, u, key, pressed)))
    .child(div().child(label));
}

/** A line of the panel under the header: its dimension's name, then its chips, wrapping in what is left. */
function panelLine(t, u, label, items) {
  return h_flex().gap(u(PANEL.gap)).py(u(3)).items_start()
    .child(h_flex().w(u(PANEL.label)).h(u(CHIP.height)).flex_none().items_center().text_size(u(10.5)).font_semibold().text_color(t.dim).child(label))
    .child(h_flex().flex_1().min_w(0).flex_wrap().gap(u(6)).items_center().children(items));
}

/**
 * The panel under the header, over the top of the list, that the menu and
 * the picker are drawn in: from the rail's edge to the dialog's, with a
 * line saying what the keys do under the rest.
 */
function panel(t, u, lines, hint) {
  return v_flex().absolute().top(u(48)).left(u(LAYOUT.rail) + PANEL.border).right(0)
    .px(u(PANEL.pad)).pt(u(8)).pb(u(10)).bg(t.chrome).border_b(1).border_color(t.border).shadow_lg()
    // A press on the panel's own background goes no further, either.
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .children(lines)
    .child(div().mt(u(6)).text_size(u(11)).text_color(t.dim).child(hint));
}

/** An option's element id: its dimension and value, here by that word. */
const optionId = ({ dim, value }) => `recall-option-${dim}-${value === HERE ? "here" : value}`;

/**
 * All's Filter menu: a line per dimension with its options (Space also
 * offers picking by name), then clear-all when something is applied. It
 * takes every key while open (the navigator forwards them).
 */
function filterMenu(t, u, nav) {
  const { dims, clear } = menu(nav.filter, whereOf(nav));
  const lines = dims.map((d) => panelLine(t, u, d.label, [
    ...d.options.map((o) => menuOption(t, u, nav, {
      id: optionId(o), key: o.key, label: o.label, pressed: o.pressed, event: { on: "option", dim: o.dim, value: o.value },
    })),
    d.pick ? menuOption(t, u, nav, { id: `recall-option-${d.id}-pick`, key: d.pick.key, label: d.pick.label, pressed: false, event: { on: "pick" } }) : null,
  ].filter(Boolean)));
  if (clear) lines.push(panelLine(t, u, "", [menuOption(t, u, nav, { id: "recall-option-clear", key: CLEAR_KEY, label: "clear all", pressed: false, event: { on: "clear" } })]));
  return panel(t, u, lines, "A letter applies its option · ⇧ and a letter applies it and stays · / picks spaces by name · Esc changes nothing");
}

// ── the space picker ────────────────────────────────────────────────────────

/**
 * One space in the picker, with its own id since it lights up under the
 * pointer: pressed when applied, framed in the accent when ⏎ would take
 * it, the letters the name matched lit. A click does to it what ⏎ does
 * and ends picking, and stays with the picker.
 */
function pickChip(t, u, nav, s) {
  return h_flex().id(`recall-pick-${s.id}`).flex_none().h(u(CHIP.height)).px(u(CHIP.pad)).items_center().rounded(u(6)).border_1()
    .text_size(u(CHIP.text)).cursor_pointer()
    .when(s.pressed, (el) => el.bg(t.selected).text_color(t.foreground))
    .when(!s.pressed, (el) => el.text_color(t.muted))
    .border_color(s.framed ? t.accent : s.pressed ? t.selected : t.chrome)
    .hover((x) => x.bg(t.hover).text_color(t.foreground))
    .on_click(filterClick(nav, { on: "option", dim: "space", value: s.id }, true))
    .child(highlighted(s.name, s.hits, s.pressed ? t.foreground : t.muted, t.accent));
}

/**
 * The spaces the name matches, drawn in the lines the navigator worked out
 * for them (nav.chips, from lib/chipflow.js), not wrapped by Herdr: so
 * the lines ↑ ↓ move between are the lines a person sees.
 */
function spacePicker(t, u, nav) {
  const { spaces } = picker(nav.filter, whereOf(nav).spaces);
  const none = [div().h(u(CHIP.height)).flex().items_center().text_size(u(12)).text_color(t.dim).child("No space by that name")];
  const lines = spaces.length
    ? chipLines(t, u, nav, spaces.map((s) => pickChip(t, u, nav, s)), (i) => (i === 0 ? "Space" : ""))
    : chipLines(t, u, { chips: [] }, none, () => "Space");
  const body = v_flex().py(u(3)).gap(u(CHIP.lineGap)).children(lines);
  return panel(t, u, [body], "Type part of a name · ⏎ applies the framed space and frames the next · ← → ↑ ↓ move · Esc goes back to your search");
}

/**
 * The panel's chips by the lines the navigator worked out for them
 * (nav.chips, from lib/chipflow.js), not wrapped by Herdr: so the lines
 * ↑ ↓ move between are the lines a person sees. Each line is led by
 * `labelOf(line, i)`, the i-th chip being the first on it.
 */
function chipLines(t, u, nav, chips, labelOf) {
  const byLine = [];
  chips.forEach((chip, i) => {
    const line = nav.chips?.[i]?.line ?? 0;
    (byLine[line] ??= { first: i, chips: [] }).chips.push(chip);
  });
  return byLine.filter(Boolean).map(({ first, chips: drawn }) => h_flex().gap(u(PANEL.gap)).items_center()
    .child(div().w(u(PANEL.label)).flex_none().text_size(u(10.5)).font_semibold().text_color(t.dim).child(labelOf(first)))
    .child(h_flex().flex_1().min_w(0).gap(u(CHIP.gap)).items_center().overflow_hidden().children(drawn)));
}

// ── the expanded view ───────────────────────────────────────────────────────

/** The expanded view shows only on All, while the Filter is in it. */
const expandedOpen = (nav) => nav.category === "all" && nav.filter.mode === "expanded";

/** A chip's element id: its dimension and value, here by that word. */
const chipId = ({ dim, value }) => `recall-chip-${dim}-${value === HERE ? "here" : value}`;

/**
 * One applied condition, with its own id since it lights up under the
 * pointer: pressed, as everything applied is, and framed in the accent
 * when ⌫ would take it. A click removes it and stays with the view.
 */
function conditionChip(t, u, nav, c) {
  return h_flex().id(chipId(c)).flex_none().h(u(CHIP.height)).px(u(CHIP.pad)).items_center().rounded(u(6)).border_1()
    .text_size(u(CHIP.text)).cursor_pointer()
    .bg(t.selected).text_color(t.foreground)
    .border_color(c.framed ? t.accent : t.selected)
    .hover((x) => x.bg(t.hover))
    .on_click(filterClick(nav, { on: "chip", dim: c.dim, value: c.value }, true))
    .child(div().child(c.label));
}

/**
 * Every applied condition as its own chip, a line per dimension (Status,
 * Kind, Space), each dimension's name leading its first line. It takes
 * every key but one that types (the navigator forwards them).
 */
function expandedView(t, u, nav) {
  const lines = expanded(nav.filter, whereOf(nav));
  const chips = lines.flatMap((line) => line.chips.map((c) => ({ ...c, lineLabel: line.label })));
  const body = v_flex().py(u(3)).gap(u(CHIP.lineGap)).children(chipLines(t, u, nav, chips.map((c) => conditionChip(t, u, nav, c)),
    (i) => (i === 0 || chips[i - 1].dim !== chips[i].dim ? chips[i].lineLabel : "")));
  return panel(t, u, [body], "← → ↑ ↓ move · ⌫ removes the framed one · ⇧⌫ removes its line · ⌃F adds · / picks spaces · → past the last, Esc or typing goes back to your search");
}

// ── footer ────────────────────────────────────────────────────────────────

/** The keys worth knowing in this mode: [keys, what they do], the last one drawn at the right. */
function hints(nav) {
  const first = (a) => keyLabel(nav.keys[a]?.[0]);
  if (menuOpen(nav)) {
    const clear = menu(nav.filter).clear ? [[CLEAR_KEY, "clear all"]] : [];
    return [["a–z", "apply"], ["⇧a–z", "apply, stay"], ["/", "space by name"], ...clear, [first("dismiss"), "back"]];
  }
  if (picking(nav)) return [["type", "space name"], ["←→↑↓", "move"], [first("select"), "apply, next"], [first("dismiss"), "done"]];
  if (expandedOpen(nav)) {
    return [["←→↑↓", "move"], [first("backspace"), "remove"], [`⇧${first("backspace")}`, "remove line"], [first("filter"), "add"], ["/", "space by name"], [first("dismiss"), "back"]];
  }
  const move = `${first("move_up")}${first("move_down")}`;
  const close = [first("dismiss"), nav.query ? "clear" : "close"];
  let out;
  if (nav.mode === "navigation") out = [[first("select"), "open"], [move, "move"], ["/", "search"], [first("next_category"), "category"], close];
  else if (nav.mode === "searching") out = [[first("select"), "open"], [move, "move"], [first("dismiss"), "done"], [first("force_quit"), "close"]];
  else out = [[first("select"), "open"], [move, "move"], [first("next_category"), "category"], close];
  const extra = nav.category === "agents" ? [["⌃S", "sort"]] : nav.category === "clues" ? [[".", "buffers"], [PREFIXES, "prefixes"]] : [];
  if (nav.category === "all") {
    extra.push([first("filter"), "filter"]);
    const applied = pills(nav.filter, nav.category).length > 0;
    // ← expands from the start of the search field: an empty query, or anywhere in navigation, which has no cursor.
    if (applied && (!nav.query || nav.mode === "navigation")) extra.push(["←", "edit"]);
    if (applied && !nav.query) extra.push([first("backspace"), "remove"], [first("clear"), "clear all"]);
  }
  return [...out.slice(0, -1), ...extra, out[out.length - 1]];
}

function footer(t, u, nav) {
  const keyCap = (keys) => div().px(u(5)).rounded(u(4)).bg(t.raised).text_color(t.muted).child(keys);
  const chip = ([keys, label]) => h_flex().flex_none().gap(u(5)).items_center()
    .child(keyCap(keys))
    .child(div().text_color(t.dim).child(label));
  const escChip = ([keys, label]) => escHint(t, u, nav, "recall-esc-footer", [
    keyCap(keys),
    div().child(label),
  ]);
  const all = hints(nav);
  const tail = all.pop();
  // The tail is the Esc hint, and takes a click only while it reads "close":
  // with a query typed it reads "clear", in the menu "back", and while
  // searching it is Ctrl+C's.
  const tailChip = nav.mode !== "searching" && !menuOpen(nav) && !picking(nav) && !expandedOpen(nav) && tail[1] === "close" ? escChip(tail) : chip(tail);
  return h_flex().h(u(28)).flex_none().px(u(14)).gap(u(14)).items_center().border_t(1).border_color(t.border).bg(t.chrome)
    .text_size(u(11)).overflow_hidden()
    .children([
      nav.configError ? div().flex_none().max_w(u(320)).truncate().text_color(t.blocked).child(nav.configError) : null,
      ...all.map(chip),
      div().flex_1(),
      tailChip,
    ].filter(Boolean));
}

// ── the dialog ────────────────────────────────────────────────────────────

export function navigator(nav, { view, loading }) {
  const t = theme();
  const u = (px) => px * nav.scale;
  return v_flex().id("recall-table").size_full().relative()
    // A resize follows the pointer anywhere over the dialog, and ends on release or on leaving it.
    .when(Boolean(nav.resizing), (el) => el.cursor_col_resize())
    .on_mouse_move((e, cx) => { if (nav.resizeTo(e.position.x)) cx.notify(); })
    .on_mouse_up("left", (_e, cx) => { if (nav.endResize()) cx.notify(); })
    .on_hover((hovered, cx) => { if (!hovered && nav.endResize()) cx.notify(); })
    .child(header(t, u, nav, view))
    .child(h_flex().flex_1().min_h(0).items_start()
      .child(rail(t, u, nav))
      // The list's width, as Herdr laid it out: the columns are fitted to it.
      .child(v_flex().id("recall-list").flex_1().min_w(0).h_full().py(u(4))
        .on_size_change((size, cx) => { if (nav.listMeasured(size.width)) cx.notify(); })
        .child(columnHead(t, u, nav))
        .child(div().flex_1().min_h(0).pt(u(2)).child(list(t, u, nav, loading)))))
    .child(footer(t, u, nav))
    // Last, so it is drawn over the list.
    .when(menuOpen(nav), (el) => el.child(filterMenu(t, u, nav)))
    .when(picking(nav), (el) => el.child(spacePicker(t, u, nav)))
    .when(expandedOpen(nav), (el) => el.child(expandedView(t, u, nav)));
}
