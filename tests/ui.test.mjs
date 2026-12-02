// Contract: what the dialog shows of the pointer. A row lights up under it,
// the selected row keeps its own background, and while a column is being
// dragged the rows show neither the light nor the hand, since the pointer
// then only passes over them. And what an unnamed tab's row draws after
// its name: its pane list, dim, lit where a search matched it. And which
// part of the dialog tells the navigator how wide the list was laid out.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORY_IDS, DEFAULT_KEYS } from "../mods/recall/lib/config.js";
import { emptyFilter, expanded, filterStep, HERE, keptConditions, picker } from "../mods/recall/lib/filter.js";
import { expandedChips, pickerChips } from "../mods/recall/lib/chipflow.js";
import { spaceNames } from "../mods/recall/lib/items.js";
import { listView } from "../mods/recall/lib/listview.js";
import { metricsFor } from "../mods/recall/lib/textwidth.js";
import { alone, town, world } from "./fixtures.mjs";
import { drawnElements, drawnRows } from "./herdr-runtime.mjs";

const { navigator, searchPlaceholder, PILLS_CONTEXT, PICK_CONTEXT, PICK_EMPTY_CONTEXT } = await import("../mods/recall/ui.js");

/** Tabs, nothing typed unless `query` is: world()'s rows, the second selected. `state` is what differs in the navigator. */
function dialog(state = {}, query = "") {
  const view = listView("tabs", world(), query);
  const nav = {
    category: "tabs", categories: CATEGORY_IDS, rows: view.rows, at: 1,
    scroll: {}, input: {}, mode: "type", agentSort: "mru",
    widths: { name: 200, location: 120, folder: 160, branch: 80, status: 60 },
    resizing: null, keys: DEFAULT_KEYS, configError: null, scale: 1, query, filter: emptyFilter(),
    ...state,
  };
  return navigator(nav, { view, loading: false });
}

test("a row lights up under the pointer in the theme's hover color; the selected row keeps the selection color there", () => {
  const rows = drawnRows(dialog());
  assert.deepEqual(rows.map((row) => row.hover.bg), ["hover", undefined, "hover"]);
  assert.deepEqual(rows.map((row) => row.styles.bg), [undefined, "selection", undefined]);
});

// Herdr draws a frame for a pointer that crosses onto an element only when
// the element has an id; without one the light waits for the next frame
// something else asks for, up to half a second later.
test("whatever lights up under the pointer has an id, and each row its own, so the light follows the pointer at once", () => {
  const lit = drawnElements(dialog()).filter((el) => Object.keys(el.hover).length);
  assert.ok(lit.length >= 2, "the dialog draws elements that light up");
  assert.deepEqual(lit.filter((el) => !el.styles.id).map((el) => el.kind), []);
  const ids = drawnRows(dialog()).map((row) => row.styles.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("the pointer is a hand over every row, and while a column is being dragged it is no hand and no row lights up", () => {
  const still = drawnRows(dialog());
  const dragged = drawnRows(dialog({ resizing: { column: "folder", x: 300, width: 160 } }));
  assert.deepEqual(still.map((row) => row.styles.cursor_pointer), [true, true, true]);
  assert.deepEqual(dragged.map((row) => row.styles.cursor_pointer), [undefined, undefined, undefined]);
  assert.deepEqual(dragged.map((row) => row.hover.bg), [undefined, undefined, undefined]);
});

const strings = (record) => record.children.filter((c) => typeof c === "string").join("");
/** The text an element draws, its children's included. */
const textOf = (el) => drawnElements(el).map(strings).join("");

/**
 * What a row draws in its name's box, part by part: { text, size, runs },
 * where runs are the pieces of text it is drawn in: [text, color, semibold].
 */
function nameParts(row) {
  const box = [row, ...row.children.flatMap((c) => drawnElements(c))].find((r) => r.styles.flex_1);
  return box.children.filter(Boolean).map((part) => ({
    text: textOf(part),
    size: drawnElements(part)[0].styles.text_size ?? null,
    runs: drawnElements(part).filter((r) => strings(r)).map((r) => [strings(r), r.styles.text_color, Boolean(r.styles.font_semibold)]),
  }));
}

/** A row's name parts without the `previous` and `current` tags, which have tests of their own. */
const untagged = (row) => nameParts(row).filter(({ text }) => !TAGS.has(text));

test("an unnamed tab's row draws its pane list after its name, at 12px in the dim color; a named tab's row draws its name alone", () => {
  const drawn = drawnRows(dialog()).map((row) => untagged(row).map(({ text, size }) => [text, size]));
  // world(), Tabs: web's unnamed tab 1 (an agent), the named server, api's unnamed tab 1 (nvim).
  assert.deepEqual(drawn.map((parts) => JSON.stringify(parts)).sort(), [
    [["1", null], ["fix login bug", 12]],
    [["1", null], ["nvim main.go", 12]],
    [["server", null]],
  ].map((parts) => JSON.stringify(parts)).sort());
  const web = drawnRows(dialog()).map(untagged).find((parts) => parts[1]?.text === "fix login bug");
  assert.deepEqual(web[1].runs, [["fix login bug", "dim", false]]);
});

test("a search's matched letters in a pane list take the accent color, semibold; the rest stays dim", () => {
  const [row] = drawnRows(dialog({}, "login"));
  assert.deepEqual(nameParts(row)[1].runs, [["fix ", "dim", false], ["login", "accent", true], [" bug", "dim", false]]);
});

/** Any category of any snapshot, drawn with its view's opening selection. */
function shown(category, snap, query = "", options = {}) {
  const view = listView(category, snap, query, options);
  return navigator({
    category, categories: CATEGORY_IDS, rows: view.rows, at: view.selected,
    scroll: {}, input: {}, mode: "type", agentSort: "mru",
    widths: { name: 200, location: 120, folder: 160, branch: 80, status: 60 },
    resizing: null, keys: DEFAULT_KEYS, configError: null, scale: 1, query,
    filter: { ...emptyFilter(), conditions: options.conditions ?? [] },
  }, { view, loading: false });
}

/** Each row's name box as texts, by row key: the name first, then what follows it. */
const nameTexts = (dialog) => Object.fromEntries(drawnRows(dialog)
  .map((row) => [row.styles.id.replace(/^recall-row-/, ""), nameParts(row).map((part) => part.text)]));
const TAGS = new Set(["previous", "current"]);
const tagsOf = (dialog) => Object.fromEntries(Object.entries(nameTexts(dialog))
  .map(([key, texts]) => [key, texts.filter((text) => TAGS.has(text))])
  .filter(([, tags]) => tags.length));

// town(): you are in checkout's agent, and were in refunds' pane before it.
test("All, nothing typed: the row Enter goes back to says previous right after its name; where you are says current, on its tab's and space's rows too", () => {
  const texts = nameTexts(shown("all", town()));
  assert.deepEqual(texts["pane:p-ref"], ["payments-api › refunds › nvim ledger.go", "previous"]);
  assert.deepEqual(texts["agent:t-cart"].slice(0, 2), ["storefront › checkout › fix cart rounding", "current"]);
  assert.deepEqual(texts["tab:tb-checkout"].slice(0, 2), ["storefront › checkout", "current"]);
  assert.deepEqual(texts["space:sp-web"], ["storefront", "current"]);
  assert.deepEqual(tagsOf(shown("all", town())), {
    "pane:p-ref": ["previous"], "agent:t-cart": ["current"], "tab:tb-checkout": ["current"], "space:sp-web": ["current"],
  });
});

test("typed, no row says previous, and where you are still says current", () => {
  assert.deepEqual(tagsOf(shown("all", town(), "store")), {
    "agent:t-cart": ["current"], "tab:tb-checkout": ["current"], "space:sp-web": ["current"],
  });
  assert.deepEqual(tagsOf(shown("panes", town(), "refunds")), {});
});

test("every category tags its rows the same way", () => {
  assert.deepEqual(tagsOf(shown("tabs", town())), { "tab:tb-checkout": ["current"], "tab:tb-refunds": ["previous"] });
  assert.deepEqual(tagsOf(shown("spaces", town())), { "space:sp-web": ["current"], "space:sp-api": ["previous"] });
  assert.deepEqual(tagsOf(shown("agents", town())), { "agent:t-cart": ["current"], "agent:t-hooks": ["previous"] });
});

test("Clues' rows carry neither tag, not even the row for the pane you are in", () => {
  const snap = world();
  snap.focused = { ...snap.focused, tab: "tb1", pane: "p1", terminal: "t1" };
  const clueData = { paneState: new Map([["p1", { cwd: "/w", command: "claude", ssh: null, shellPid: 10 }], ["p3", { cwd: "/a", command: "nvim main.go", ssh: null, shellPid: 30 }]]), content: new Map(), procs: null, listeners: null };
  const view = listView("clues", snap, "", { clueData });
  assert.ok(view.rows.some((r) => r.item.current), "the pane you are in has a clue row");
  assert.deepEqual(tagsOf(shown("clues", snap, "", { clueData })), {});
});

/** The tag a row draws after its name, as a record. */
const tagOf = (dialog, key, text) => drawnRows(dialog).filter((row) => row.styles.id === `recall-row-${key}`)
  .flatMap((row) => row.children.flatMap((c) => drawnElements(c))).find((el) => strings(el) === text);

test("a tag is small and outlined: previous in the accent color, current in the working color", () => {
  const dialog = shown("all", town());
  const previous = tagOf(dialog, "pane:p-ref", "previous");
  const current = tagOf(dialog, "agent:t-cart", "current");
  for (const tag of [previous, current]) {
    assert.ok(tag.styles.border_1, "outlined");
    assert.ok(tag.styles.text_size < 13, "smaller than the name");
    assert.ok(tag.styles.flex_none, "never squeezed");
  }
  assert.equal(previous.styles.text_color, "accent");
  assert.equal(current.styles.text_color, "working");
});

// Herdr tells an element how wide it was laid out only when the element
// asks, after the frame it was drawn in. The columns are fitted to the
// list's own width: the table beside the category rail, not the dialog.
const railIds = (els) => els.map((el) => el.styles.id).filter((id) => /^recall-cat-/.test(id ?? ""));

test("the table beside the category rail reports its width to the navigator, and only a changed width draws the dialog again", () => {
  const reported = [];
  let changed = true;
  const drawn = drawnElements(dialog({ listMeasured: (width) => { reported.push(width); return changed; } }));
  const measuring = drawn.filter((el) => el.styles.on_size_change);
  assert.equal(measuring.length, 1, "one element reports its width");
  const [table] = measuring;
  const inside = table.children.flatMap((child) => drawnElements(child));
  assert.ok(inside.some((el) => el.kind === "v_virtual_list"), "it holds the list");
  assert.ok(railIds(drawn).length > 0, "the dialog draws the rail");
  assert.deepEqual(railIds(inside), [], "it holds none of the rail");
  assert.ok(table.styles.id, "it has the stable id Herdr asks of an element that reports its size");

  let notified = 0;
  const cx = { notify: () => { notified += 1; } };
  table.styles.on_size_change({ width: 1353, height: 649 }, cx);
  changed = false;
  table.styles.on_size_change({ width: 1353, height: 649 }, cx);
  assert.deepEqual(reported, [1353, 1353]);
  assert.equal(notified, 1);
});

// Clicking "Esc" closes Herdr's own dialogs since 0.1.15. Recall's two hints
// look like the picker's and close the dialog the way Ctrl+C does, at once.
const escHints = (state, query) => drawnElements(dialog(state, query)).filter((el) => /^recall-esc-/.test(el.styles.id));
const click = (el) => { let notified = 0; el.styles.on_click({}, { notify: () => notified++ }); return notified; };

test("the Esc hints in the header and the footer each have an id, light up in the hover color with foreground text, and show a hand", () => {
  const hints = escHints();
  assert.deepEqual(hints.map((el) => el.styles.id).sort(), ["recall-esc-footer", "recall-esc-header"]);
  for (const el of hints) {
    assert.equal(el.styles.text_color, "dim");
    assert.deepEqual(el.hover, { bg: "hover", text_color: "foreground" });
    assert.equal(el.styles.cursor_pointer, true);
    assert.ok(el.styles.px && el.styles.py && el.styles.rounded, "a little padding and rounding");
  }
});

test("a click on the header's Esc closes the dialog at once, even with a query typed; the footer's does too while it reads close", () => {
  let closed = 0;
  const state = { dismiss: () => closed++, backOut: () => assert.fail("Escape's clear-first is not involved") };
  escHints(state, "").forEach(click);
  assert.equal(closed, 2);
  closed = 0;
  const [header] = escHints({ ...state, query: "pay" }, "pay");
  click(header);
  assert.equal(closed, 1);
});

test("the footer's Esc chip reading clear is a plain chip: no id, no hover, no hand, no click", () => {
  assert.deepEqual(escHints({ query: "pay" }, "pay").map((el) => el.styles.id), ["recall-esc-header"]);
  const plain = drawnElements(dialog({ query: "pay" }, "pay")).filter((el) => el.styles.on_click && !el.styles.id);
  assert.deepEqual(plain, []);
});

test("no other footer chip takes a click, and while searching only the header's Esc does", () => {
  const footerClicks = (state) => drawnElements(dialog(state)).filter((el) => el.styles.on_click && !el.styles.id);
  assert.deepEqual(footerClicks(), []);
  assert.deepEqual(escHints({ mode: "searching" }).map((el) => el.styles.id), ["recall-esc-header"]);
});

// ── the Filter (#49): pills in the search field, the menu, their clicks ──

const blocked = { dim: "status", value: "blocked" };
const done = { dim: "status", value: "done" };
const agentKind = { dim: "kind", value: "agent" };

/**
 * All under `conditions`, in the menu when `mode` says so. Its navigator
 * steps its Filter as the real one does, so a click's effect can be read
 * back from `nav.filter`.
 */
function filtered({ conditions = [], mode = "none", input = "type", query = "", category = "all", snap = town(), pick, framed, listWidth = 700, ...state } = {}) {
  const spaces = spaceNames(snap);
  const filter = mode === "picking" ? { conditions, mode, pick: pick ?? { name: "", at: 0 } }
    : mode === "expanded" ? { conditions, mode, framed: framed ?? conditions[conditions.length - 1] }
      : { conditions, mode };
  const where = { spaces, here: snap.focused.space };
  // Where the panel's chips sit, as the navigator works it out for a list this wide.
  const chips = mode === "picking" ? pickerChips(picker(filter, spaces).spaces.map((s) => s.name), listWidth, metricsFor(null))
    : mode === "expanded" ? expandedChips(expanded(filter, where).map((l) => l.chips.map((c) => c.label)), listWidth, metricsFor(null))
      : [];
  const nav = {
    category, categories: CATEGORY_IDS, at: 0, scroll: {}, input: {}, mode: input, agentSort: "mru",
    widths: { name: 200, location: 120, folder: 160, branch: 80, status: 60 },
    resizing: null, keys: DEFAULT_KEYS, configError: null, scale: 1, query,
    filter, spaces, here: snap.focused.space, chips,
    filterEvent(event) { this.filter = filterStep(this.filter, event, { query: this.query, category: this.category, spaces }).filter; },
    ...state,
  };
  const view = listView(category, snap, query, { conditions: nav.filter.conditions });
  nav.rows = view.rows;
  return { nav, drawn: drawnElements(navigator(nav, { view, loading: false })) };
}
const byId = (drawn, pattern) => drawn.filter((el) => pattern.test(el.styles.id ?? ""));
/** The text a drawn record shows, its children's included. */
const said = (record) => record.children.map((c) => (typeof c === "string" ? c : textOf(c))).join("");
const pressClick = (el) => {
  const cx = { notified: 0, stopped: 0, notify() { this.notified++; }, stop_propagation() { this.stopped++; } };
  el.styles.on_click({}, cx);
  return cx;
};

test("the search field shows one pill per dimension, each with its own id, its text, and a tooltip listing its values", () => {
  const { drawn } = filtered({ conditions: [agentKind, blocked, done] });
  const shown = byId(drawn, /^recall-pill-[a-z]+$/);
  assert.deepEqual(shown.map((el) => [el.styles.id, said(el).replace("×", ""), el.styles.tooltip]), [
    ["recall-pill-kind", "agent", "agent"],
    ["recall-pill-status", "Status 2", "needs you, finished"],
  ]);
});

test("a click on a pill opens the menu; a click on its × removes its dimension and goes no further", () => {
  const onPill = filtered({ conditions: [agentKind, blocked] });
  const [pill] = byId(onPill.drawn, /^recall-pill-status$/);
  assert.equal(pressClick(pill).notified, 1);
  assert.deepEqual(onPill.nav.filter, { conditions: [agentKind, blocked], mode: "menu" });

  const onRemove = filtered({ conditions: [agentKind, blocked, done] });
  const [remove] = byId(onRemove.drawn, /^recall-pill-status-remove$/);
  assert.equal(remove.styles.cursor_pointer, true);
  assert.deepEqual(remove.hover, { bg: "hover", text_color: "foreground" });
  const cx = pressClick(remove);
  assert.equal(cx.stopped, 1, "the pill under the × does not also open the menu");
  assert.deepEqual(onRemove.nav.filter, { conditions: [agentKind], mode: "none" });
});

const options = (drawn) => byId(drawn, /^recall-option-/);

test("the menu shows only while it is open: Status, Kind and Space, each option with its own id, its letter and its name", () => {
  assert.deepEqual(options(filtered().drawn), []);
  const { drawn } = filtered({ mode: "menu" });
  assert.deepEqual(options(drawn).map((el) => [el.styles.id, said(el)]), [
    ["recall-option-status-blocked", "nneeds you"], ["recall-option-status-done", "ffinished"],
    ["recall-option-status-working", "wworking"], ["recall-option-status-idle", "iidle"],
    ["recall-option-kind-agent", "aagent"], ["recall-option-kind-pane", "ppane"],
    ["recall-option-kind-tab", "ttab"], ["recall-option-kind-space", "sspace"],
    ["recall-option-space-here", "hhere (storefront)"], ["recall-option-space-pick", "/by name…"],
  ]);
  const lines = drawn.filter((el) => ["Status", "Kind", "Space"].includes(strings(el)));
  assert.deepEqual(lines.map(strings), ["Status", "Kind", "Space"]);
});

// ── Space (#50): the menu's Space line, the picker, and their clicks ──

const inSpace = (value) => ({ dim: "space", value });

test("the menu's Space line shows every applied space pressed, by name, after here, each with its own id and no letter", () => {
  const { drawn } = filtered({ mode: "menu", conditions: [inSpace("sp-docs"), inSpace(HERE)] });
  const spaceLine = options(drawn).filter((el) => el.styles.id.startsWith("recall-option-space-"));
  assert.deepEqual(spaceLine.map((el) => [el.styles.id, said(el), el.styles.bg ?? "-"]), [
    ["recall-option-space-here", "hhere (storefront)", "selected"],
    ["recall-option-space-sp-docs", "docs", "selected"],
    ["recall-option-space-pick", "/by name…", "-"],
  ]);
});

test("a click on an applied space in the menu removes it; a click on / starts picking; neither reaches the row under it", () => {
  const remove = filtered({ mode: "menu", conditions: [inSpace("sp-docs"), blocked] });
  assert.equal(pressClick(byId(remove.drawn, /^recall-option-space-sp-docs$/)[0]).stopped, 1);
  assert.deepEqual(remove.nav.filter, { conditions: [blocked], mode: "none" });

  const start = filtered({ mode: "menu", conditions: [blocked] });
  assert.equal(pressClick(byId(start.drawn, /^recall-option-space-pick$/)[0]).stopped, 1);
  assert.equal(start.nav.filter.mode, "picking");
});

test("a Space pill reads `in` and the space's name", () => {
  const { drawn } = filtered({ conditions: [inSpace(HERE)] });
  assert.deepEqual(byId(drawn, /^recall-pill-space$/).map((el) => said(el).replace("×", "")), ["in here (storefront)"]);
});

const picks = (drawn) => byId(drawn, /^recall-pick-/);

test("while picking, the search field asks for a space's name and counts matches over spaces, an `in…` pill after the others", () => {
  assert.equal(searchPlaceholder({ category: "all", filter: { conditions: [blocked], mode: "picking", pick: { name: "", at: 0 } } }), "Space name");
  const { drawn } = filtered({ mode: "picking", conditions: [blocked], pick: { name: "pay", at: 0 }, query: "cart" });
  assert.ok(shownText(drawn).includes("1/4"), "payments-api, of four spaces");
  assert.ok(shownText(drawn).includes("in…"));
  assert.ok(!shownText(drawn).includes("1/1"), "not the query's count");
});

test("the picker lists the spaces in Herdr's order, each with its own id, lighting up under the pointer with a hand", () => {
  assert.deepEqual(picks(filtered({ mode: "menu" }).drawn), [], "only while picking");
  const { drawn } = filtered({ mode: "picking" });
  assert.deepEqual(picks(drawn).map((el) => [el.styles.id, said(el)]), [
    ["recall-pick-sp-web", "storefront"], ["recall-pick-sp-api", "payments-api"],
    ["recall-pick-sp-docs", "docs"], ["recall-pick-sp-infra", "infra"],
  ]);
  for (const el of picks(drawn)) {
    assert.equal(el.styles.cursor_pointer, true, el.styles.id);
    assert.ok(el.hover.bg, el.styles.id);
  }
});

test("in the picker, applied spaces look pressed and the framed one is framed in the accent", () => {
  const { drawn } = filtered({ mode: "picking", conditions: [inSpace("sp-docs")], pick: { name: "", at: 1 } });
  const look = (el) => `${el.styles.bg ?? "-"} ${el.styles.border_color}`;
  assert.deepEqual(picks(drawn).map(look), ["- chrome", "- accent", "selected selected", "- chrome"]);
});

test("the picker draws its spaces in the lines the navigator worked out, so ↑ ↓ move between the lines a person sees", () => {
  // Chips of 74, 97, 47 and 44px (12px Geist, 8px padding and a 1px border a
  // side), 6px apart: at a 283px list the lines hold 198px, so storefront and
  // payments-api fill the first and docs and infra go to the next.
  const perLine = (listWidth) => filtered({ mode: "picking", listWidth }).drawn
    .map((el) => el.children.map((c) => drawnElements(c)[0]).filter((c) => /^recall-pick-/.test(c?.styles.id ?? "")))
    .filter((chips) => chips.length)
    .map((chips) => chips.map(said));
  assert.deepEqual(perLine(700), [["storefront", "payments-api", "docs", "infra"]]);
  assert.deepEqual(perLine(283), [["storefront", "payments-api"], ["docs", "infra"]]);
});

test("a click on a space in the picker applies it and ends picking, and goes no further", () => {
  const { drawn, nav } = filtered({ mode: "picking", conditions: [blocked] });
  assert.equal(pressClick(byId(drawn, /^recall-pick-sp-infra$/)[0]).stopped, 1);
  assert.deepEqual(nav.filter, { conditions: [blocked, inSpace("sp-infra")], mode: "none" });
});

test("with no space by that name, the picker says so", () => {
  const { drawn } = filtered({ mode: "picking", pick: { name: "zzz", at: 0 } });
  assert.deepEqual(picks(drawn), []);
  assert.ok(shownText(drawn).includes("No space by that name"));
});

// While picking, the search field takes ← → and ⌫ before the dialog hears
// them. It sits in a key context of its own, so bindings there hand ← → to
// the picker, and ⌫ too while the name is empty; with letters typed ⌫ deletes.
test("while picking, the search field sits in the key context that hands ← → to the picker, and ⌫ only while the name is empty", () => {
  const contexts = (state) => filtered(state).drawn.map((el) => el.styles.key_context).filter((c) => [PILLS_CONTEXT, PICK_CONTEXT, PICK_EMPTY_CONTEXT].includes(c));
  assert.deepEqual(contexts({ mode: "picking", conditions: [blocked] }), [PICK_EMPTY_CONTEXT]);
  assert.deepEqual(contexts({ mode: "picking", conditions: [blocked], pick: { name: "do", at: 0 } }), [PICK_CONTEXT]);
});

test("while picking, the footer names the picker's keys, and Esc is a plain chip that does not close the dialog", () => {
  const { drawn } = filtered({ mode: "picking" });
  assert.deepEqual(footerChips(drawn).map(([keys, label]) => `${keys} ${label}`), ["type space name", "←→↑↓ move", "⏎ apply, next", "esc done"]);
  assert.deepEqual(byId(drawn, /^recall-esc-footer$/), []);
});

test("in the menu, applied options look pressed and the others do not; x clear all is offered only when something is applied", () => {
  const { drawn } = filtered({ mode: "menu", conditions: [done, agentKind] });
  const look = (el) => `${el.styles.bg ?? "-"} ${el.styles.border_color ?? "-"}`;
  const pressed = options(drawn).filter((el) => look(el) === "selected accent").map((el) => el.styles.id);
  assert.deepEqual(pressed, ["recall-option-status-done", "recall-option-kind-agent"]);
  const [clear] = byId(drawn, /^recall-option-clear$/);
  assert.equal(said(clear), "xclear all");
  assert.deepEqual(byId(filtered({ mode: "menu" }).drawn, /^recall-option-clear$/), []);
});

test("every option in the menu lights up under the pointer, with a hand, and has its own id", () => {
  const { drawn } = filtered({ mode: "menu", conditions: [blocked] });
  const lit = drawn.filter((el) => Object.keys(el.hover).length);
  assert.deepEqual(lit.filter((el) => !el.styles.id).map((el) => el.kind), []);
  const ids = options(drawn).map((el) => el.styles.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const el of options(drawn)) {
    assert.equal(el.styles.cursor_pointer, true, el.styles.id);
    assert.ok(el.hover.bg, el.styles.id);
  }
});

test("a click on an option applies it, or removes it, and closes the menu; a click on clear all clears; neither reaches the row under it", () => {
  const apply = filtered({ mode: "menu", conditions: [blocked] });
  const cx = pressClick(byId(apply.drawn, /^recall-option-kind-agent$/)[0]);
  assert.equal(cx.stopped, 1);
  assert.equal(cx.notified, 1);
  assert.deepEqual(apply.nav.filter, { conditions: [blocked, agentKind], mode: "none" });

  const remove = filtered({ mode: "menu", conditions: [blocked, agentKind] });
  pressClick(byId(remove.drawn, /^recall-option-status-blocked$/)[0]);
  assert.deepEqual(remove.nav.filter, { conditions: [agentKind], mode: "none" });

  const clear = filtered({ mode: "menu", conditions: [blocked, agentKind] });
  assert.equal(pressClick(byId(clear.drawn, /^recall-option-clear$/)[0]).stopped, 1);
  assert.deepEqual(clear.nav.filter, { conditions: [], mode: "none" });
});

const shownText = (drawn) => drawn.map(strings).filter(Boolean);

test("an empty list under a Filter says the conditions emptied it: nothing matches under them, or nothing is under them", () => {
  assert.ok(shownText(filtered({ conditions: [blocked], query: "zzz" }).drawn).includes("Nothing matches under these conditions"));
  // With no previous place to pin (#53), nothing at all is listed.
  assert.ok(shownText(filtered({ snap: alone(), conditions: [blocked] }).drawn).includes("Nothing under these conditions"));
  // With one, it is the only row, and the list is not called empty.
  const pinnedOnly = filtered({ conditions: [{ dim: "status", value: "idle" }, { dim: "kind", value: "tab" }] });
  assert.deepEqual(pinnedOnly.nav.rows.map((r) => r.item.key), ["pane:p-ref"]);
  assert.equal(shownText(pinnedOnly.drawn).some((text) => text.startsWith("Nothing")), false);
  // Without a Filter, All still offers Clues for a query nothing matches.
  assert.ok(shownText(filtered({ query: "zzz" }).drawn).includes('Search Clues for "zzz"'));
});

test("with a Filter applied on All, the search field's placeholder says the search is within it", () => {
  const plain = searchPlaceholder({ category: "all", filter: { conditions: [], mode: "none" } });
  const within = searchPlaceholder({ category: "all", filter: { conditions: [blocked], mode: "none" } });
  assert.equal(plain, "Type to search");
  assert.equal(within, "Type to search these");
  assert.equal(searchPlaceholder({ category: "tabs", filter: { conditions: [blocked], mode: "none" } }), plain);
});

// The navigator draws the field this names from its first frame, so a Filter
// kept from last time must already name "these", before any Filter event.
test("opening on All with conditions kept from last time and nothing typed, the search field says the search is within them", () => {
  const opening = (category, kept, spaceIds) => ({ category, query: "", filter: { ...emptyFilter(), conditions: keptConditions(kept, spaceIds) } });
  const kept = [{ dim: "status", value: "blocked" }, { dim: "space", value: "sp-docs" }];
  assert.equal(searchPlaceholder(opening("all", kept, ["sp-docs", "sp-shop"])), "Type to search these");
  // Kept conditions that no longer apply leave no Filter, and the plain field.
  assert.equal(searchPlaceholder(opening("all", [{ dim: "space", value: "sp-gone" }], ["sp-docs"])), "Type to search");
  // Off All the kept conditions show no pills, so neither does the field say "these".
  assert.equal(searchPlaceholder(opening("tabs", kept, ["sp-docs"])), "Type to search");
});

/** The footer's key chips, as [keys, what they do]. */
function footerChips(drawn) {
  const footer = drawn.find((el) => el.styles.border_t && el.styles.bg === "chrome");
  return footer.children.map((c) => drawnElements(c)[0]).filter((el) => el?.children.length === 2)
    .map((el) => el.children.map(textOf));
}

test("the footer's key chips follow the mode: ⌃F filter on All, ⌫ and ⌃U once something is applied, the menu's own keys while it is open", () => {
  const labels = (state) => footerChips(filtered(state).drawn).map(([keys, label]) => `${keys} ${label}`);
  assert.deepEqual(labels(), ["⏎ open", "↑↓ move", "⇥ category", "⌃F filter", "esc close"]);
  assert.deepEqual(labels({ conditions: [blocked] }), ["⏎ open", "↑↓ move", "⇥ category", "⌃F filter", "← edit", "⌫ remove", "⌃U clear all", "esc close"]);
  assert.deepEqual(labels({ conditions: [blocked], query: "cart" }), ["⏎ open", "↑↓ move", "⇥ category", "⌃F filter", "esc clear"]);
  assert.deepEqual(labels({ conditions: [blocked], mode: "menu" }), ["a–z apply", "⇧a–z apply, stay", "/ space by name", "x clear all", "esc back"]);
  assert.deepEqual(labels({ mode: "menu" }), ["a–z apply", "⇧a–z apply, stay", "/ space by name", "esc back"]);
  assert.deepEqual(labels({ conditions: [blocked], category: "tabs" }), ["⏎ open", "↑↓ move", "⇥ category", "esc close"]);
});

test("the menu's Esc chip is a plain chip: it does not close the dialog", () => {
  const { drawn } = filtered({ mode: "menu" });
  assert.deepEqual(byId(drawn, /^recall-esc-footer$/), []);
});

test("vim-style navigation calls `/` search, now that Filter names something else", () => {
  const navigation = drawnElements(dialog({ mode: "navigation" }));
  assert.ok(shownText(navigation).includes("/ to search"));
  assert.ok(footerChips(navigation).some(([keys, label]) => keys === "/" && label === "search"));
});

// The search field takes ⌫ before the dialog hears it. With pills and an
// empty query, the field sits in a key context of its own, so a binding
// there can hand ⌫ to the Filter; with a query typed, ⌫ deletes as always.
test("with pills and an empty query the search field sits in the key context that hands ⌫ to the Filter, and only then", () => {
  const contexts = (state) => filtered(state).drawn.map((el) => el.styles.key_context).filter((c) => c === PILLS_CONTEXT);
  assert.deepEqual(contexts({ conditions: [blocked] }), [PILLS_CONTEXT]);
  assert.deepEqual(contexts({ conditions: [blocked], query: "cart" }), []);
  assert.deepEqual(contexts({}), []);
  assert.deepEqual(contexts({ conditions: [blocked], category: "tabs" }), []);
});

test("no pills show on a category other than All, whatever All's Filter holds", () => {
  const { drawn } = filtered({ conditions: [agentKind, blocked], category: "tabs" });
  assert.deepEqual(byId(drawn, /^recall-pill-/), []);
});

// ── Expanded (#51): every condition as its own chip, to walk and delete ──

const chipsOf = (drawn) => byId(drawn, /^recall-chip-/);

test("expanded, the panel shows a line per dimension, Status, Kind, Space, each condition a chip with its own id, the framed one in the accent", () => {
  assert.deepEqual(chipsOf(filtered({ conditions: [blocked, agentKind] }).drawn), [], "only while expanded");
  const { drawn } = filtered({ mode: "expanded", conditions: [inSpace("sp-docs"), agentKind, blocked, inSpace(HERE), done], framed: blocked });
  assert.deepEqual(chipsOf(drawn).map((el) => [el.styles.id, said(el), el.styles.border_color]), [
    ["recall-chip-status-blocked", "needs you", "accent"], ["recall-chip-status-done", "finished", "selected"],
    ["recall-chip-kind-agent", "agent", "selected"],
    ["recall-chip-space-sp-docs", "docs", "selected"], ["recall-chip-space-here", "here (storefront)", "selected"],
  ]);
  const labels = drawn.filter((el) => ["Status", "Kind", "Space"].includes(strings(el)));
  assert.deepEqual(labels.map(strings), ["Status", "Kind", "Space"]);
  for (const el of chipsOf(drawn)) {
    assert.equal(el.styles.cursor_pointer, true, el.styles.id);
    assert.ok(el.hover.bg, el.styles.id);
  }
});

test("expanded, the chips are drawn in the lines the navigator worked out, each dimension from a line of its own, so ↑ ↓ move between the lines a person sees", () => {
  const four = [blocked, done, { dim: "status", value: "working" }, { dim: "status", value: "idle" }, agentKind];
  const perLine = (listWidth) => filtered({ mode: "expanded", conditions: four, listWidth }).drawn
    .map((el) => el.children.map((c) => drawnElements(c)[0]).filter((c) => /^recall-chip-/.test(c?.styles.id ?? "")))
    .filter((chips) => chips.length)
    .map((chips) => chips.map(said));
  assert.deepEqual(perLine(700), [["needs you", "finished", "working", "idle"], ["agent"]]);
  // At 283px a line holds 198px: needs you (77px) and finished (64px) take
  // 147px with their gap, so working (65px) starts the next line, with idle (40px).
  assert.deepEqual(perLine(283), [["needs you", "finished"], ["working", "idle"], ["agent"]]);
});

test("expanded, a click on a chip removes its condition and returns to the search field, and goes no further", () => {
  const { drawn, nav } = filtered({ mode: "expanded", conditions: [blocked, agentKind, done] });
  assert.equal(pressClick(byId(drawn, /^recall-chip-status-done$/)[0]).stopped, 1);
  assert.deepEqual(nav.filter, { conditions: [blocked, agentKind], mode: "none" });
});

test("expanded, the search field's pills stay collapsed", () => {
  const pillsOf = (state) => byId(filtered(state).drawn, /^recall-pill-[a-z]+$/).map((el) => said(el).replace("×", ""));
  const conditions = [agentKind, blocked, done, inSpace("sp-docs"), inSpace(HERE)];
  assert.deepEqual(pillsOf({ mode: "expanded", conditions }), ["agent", "Status 2", "Space 2"]);
  assert.deepEqual(pillsOf({ mode: "expanded", conditions }), pillsOf({ conditions }));
});

test("expanded, the footer names the view's keys, and Esc is a plain chip that does not close the dialog", () => {
  const { drawn } = filtered({ mode: "expanded", conditions: [blocked] });
  assert.deepEqual(footerChips(drawn).map(([keys, label]) => `${keys} ${label}`), [
    "←→↑↓ move", "⌫ remove", "⇧⌫ remove line", "⌃F add", "/ space by name", "esc back",
  ]);
  assert.deepEqual(byId(drawn, /^recall-esc-footer$/), []);
});

test("with pills and nothing typed, the footer offers ← to edit them; with a query typed it does not, in the default input", () => {
  const labels = (state) => footerChips(filtered(state).drawn).map(([keys, label]) => `${keys} ${label}`);
  assert.ok(labels({ conditions: [blocked] }).includes("← edit"));
  assert.ok(!labels({ conditions: [blocked], query: "cart" }).includes("← edit"));
  assert.ok(labels({ conditions: [blocked], query: "cart", input: "navigation" }).includes("← edit"), "navigation has no cursor");
  assert.ok(!labels({}).includes("← edit"));
});

// ── the pinned row (#53): the previous place, kept first though the Filter leaves it out ──

// town(): you were in refunds' pane before checkout's agent; it has no
// status, so a working-only Filter leaves it out and it is pinned.
const working = { dim: "status", value: "working" };
const rowOf = (dialog, key) => drawnRows(dialog).find((row) => row.styles.id === `recall-row-${key}`);
/** What a row draws along its bottom edge, out of the layout and holding nothing: a rule. */
const rulesOf = (row) => row.children.filter(Boolean).map((c) => drawnElements(c)[0])
  .filter((el) => el.styles.absolute && el.styles.bottom === 0 && el.styles.h === 1 && !el.children.length);

test("the pinned row's name is drawn dimmer than the rows the Filter leaves: muted where they are in the foreground, and never semibold", () => {
  const under = shown("all", town(), "", { conditions: [working] });
  const plain = shown("all", town(), "");
  const runs = (dialog, key) => untagged(rowOf(dialog, key)).flatMap((part) => part.runs);
  assert.deepEqual(runs(under, "pane:p-ref"), [["payments-api › refunds › ", "dim", false], ["nvim ledger.go", "muted", false]]);
  // The same row unpinned, and a row the Filter leaves, keep the foreground.
  assert.deepEqual(runs(plain, "pane:p-ref"), [["payments-api › refunds › ", "dim", false], ["nvim ledger.go", "foreground", false]]);
  assert.deepEqual(runs(under, "agent:t-plan"), [["infra › plan › ", "dim", false], ["plan redis upgrade", "foreground", false]]);
  // It still says previous, in the accent color.
  assert.equal(tagOf(under, "pane:p-ref", "previous").styles.text_color, "accent");
});

test("a rule runs under the pinned row, inside its height, so the list's rows keep one height; no other row has one", () => {
  const under = shown("all", town(), "", { conditions: [working] });
  const pinned = rowOf(under, "pane:p-ref");
  const [rule] = rulesOf(pinned);
  assert.ok(rule, "the pinned row draws a rule");
  assert.equal(rule.styles.bg, "border");
  assert.ok(rule.styles.left > 0 && rule.styles.right > 0, "inset from the row's ends");
  assert.ok(pinned.styles.relative, "the rule sits on the row, not on the list");
  assert.equal(pinned.styles.h, 30, "the pinned row is as high as any row");
  const list = drawnElements(under).find((el) => el.kind === "v_virtual_list");
  assert.equal(list.args[2], 30, "the list still sizes every row alike");
  const others = drawnRows(under).filter((row) => row.styles.id !== pinned.styles.id);
  assert.ok(others.length > 0);
  assert.deepEqual(others.flatMap(rulesOf), []);
  assert.deepEqual(drawnRows(shown("all", town(), "")).flatMap(rulesOf), [], "no rule without a pinned row");
});
