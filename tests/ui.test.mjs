// Contract: what the dialog shows of the pointer. A row lights up under it,
// the selected row keeps its own background, and while a column is being
// dragged the rows show neither the light nor the hand, since the pointer
// then only passes over them. And what an unnamed tab's row draws after
// its name: its pane list, dim, lit where a search matched it. And which
// part of the dialog tells the navigator how wide the list was laid out.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORY_IDS, DEFAULT_KEYS } from "../mods/recall/lib/config.js";
import { listView } from "../mods/recall/lib/listview.js";
import { world, town } from "./fixtures.mjs";
import { drawnElements, drawnRows } from "./herdr-runtime.mjs";

const { navigator } = await import("../mods/recall/ui.js");

/** Tabs, nothing typed unless `query` is: world()'s rows, the second selected. `state` is what differs in the navigator. */
function dialog(state = {}, query = "") {
  const view = listView("tabs", world(), query);
  const nav = {
    category: "tabs", categories: CATEGORY_IDS, rows: view.rows, at: 1,
    scroll: {}, input: {}, mode: "type", agentSort: "mru",
    widths: { name: 200, location: 120, folder: 160, branch: 80, status: 60 },
    resizing: null, keys: DEFAULT_KEYS, configError: null, scale: 1, query,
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
