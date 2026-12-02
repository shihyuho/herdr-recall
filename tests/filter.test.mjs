// Contract: what each key and click does to All's Filter, and what the
// search field shows of it. A Filter is { conditions, mode }: the
// conditions in the order they were added, and the mode the keys are in
// ("none", or "menu" while the menu is open).
import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyFilter, filterStep, menu, pills } from "../mods/recall/lib/filter.js";

/** The bound action a key stands for, as the navigator reads recall.json's defaults. */
const ACTION = { "ctrl-f": "filter", "ctrl-u": "clear", backspace: "backspace", escape: "dismiss", tab: "next_category", enter: "select" };

/** Presses keys in turn on All (or `category`), with `query` typed; what is left of the Filter and the query. */
function press(keys, { filter = emptyFilter(), query = "", category = "all" } = {}) {
  let taken;
  for (const key of keys) ({ filter, query, taken } = filterStep(filter, { type: "key", key, action: ACTION[key] ?? null }, { query, category }));
  return { ...filter, query, taken };
}

const applied = (...conditions) => ({ conditions, mode: "none" });
const blocked = { dim: "status", value: "blocked" };
const done = { dim: "status", value: "done" };
const agentKind = { dim: "kind", value: "agent" };

test("⌃F on All opens the menu; on any other category it does nothing", () => {
  assert.equal(press(["ctrl-f"]).mode, "menu");
  for (const category of ["spaces", "tabs", "panes", "agents", "clues"]) {
    const after = press(["ctrl-f"], { category });
    assert.equal(after.mode, "none", category);
    assert.deepEqual(after.conditions, [], category);
  }
});

test("in the menu, each letter applies its option and closes the menu: n f w i for Status, a p t s for Kind", () => {
  const letters = {
    n: { dim: "status", value: "blocked" }, f: { dim: "status", value: "done" },
    w: { dim: "status", value: "working" }, i: { dim: "status", value: "idle" },
    a: { dim: "kind", value: "agent" }, p: { dim: "kind", value: "pane" },
    t: { dim: "kind", value: "tab" }, s: { dim: "kind", value: "space" },
  };
  for (const [letter, condition] of Object.entries(letters)) {
    assert.deepEqual(press(["ctrl-f", letter]), { conditions: [condition], mode: "none", query: "", taken: true }, letter);
  }
});

test("Shift with a letter applies its option and keeps the menu open, so the next letter can follow", () => {
  const after = press(["ctrl-f", "shift-n", "shift-a"]);
  assert.deepEqual(after.conditions, [blocked, agentKind]);
  assert.equal(after.mode, "menu");
  assert.deepEqual(press(["ctrl-f", "shift-n", "f"]), { ...applied(blocked, done), query: "", taken: true });
});

test("in the menu, Esc or any key that is not an option closes it and changes nothing, the query included", () => {
  for (const key of ["escape", "enter", "tab", "ctrl-f", "ctrl-u", "backspace", "j", "h", "/", "up", "ctrl-n", "shift-q", "1"]) {
    const after = press(["ctrl-f", key], { filter: applied(blocked), query: "cart" });
    assert.deepEqual(after, { ...applied(blocked), query: "cart", taken: true }, key);
  }
});

test("while the menu is open it takes every key, so none types into the query or switches category", () => {
  const open = { conditions: [], mode: "menu" };
  for (const key of ["n", "shift-n", "x", "escape", "tab", "h", "l", "j", "k", "enter", "backspace", "ctrl-c"]) {
    assert.equal(press([key], { filter: open }).taken, true, key);
  }
});

test("x in the menu clears every condition and closes it; with nothing applied, x is not an option and only closes it", () => {
  assert.deepEqual(press(["ctrl-f", "x"], { filter: applied(blocked, agentKind) }), { ...applied(), query: "", taken: true });
  assert.deepEqual(press(["ctrl-f", "x"]), { ...applied(), query: "", taken: true });
});

test("⌫ on an empty query removes the pill next to the cursor whole: every condition of the dimension used first last", () => {
  const kindNone = { dim: "kind", value: "pane" };
  assert.deepEqual(press(["backspace"], { filter: applied(blocked, agentKind, done, kindNone) }), { ...applied(blocked, done), query: "", taken: true });
  assert.deepEqual(press(["backspace", "backspace"], { filter: applied(agentKind, blocked) }), { ...applied(), query: "", taken: true });
});

test("⌫ with a query typed, with nothing applied, or on another category is not the Filter's: it deletes as it always does", () => {
  assert.deepEqual(press(["backspace"], { filter: applied(blocked), query: "cart" }), { ...applied(blocked), query: "cart", taken: false });
  assert.deepEqual(press(["backspace"]), { ...applied(), query: "", taken: false });
  assert.deepEqual(press(["backspace"], { filter: applied(blocked), category: "panes" }), { ...applied(blocked), query: "", taken: false });
});

test("⌃U clears the query; pressed again with the query empty, it clears every condition", () => {
  const once = press(["ctrl-u"], { filter: applied(blocked, agentKind), query: "cart" });
  assert.deepEqual(once, { ...applied(blocked, agentKind), query: "", taken: true });
  assert.deepEqual(press(["ctrl-u", "ctrl-u"], { filter: applied(blocked, agentKind), query: "cart" }), { ...applied(), query: "", taken: true });
});

test("⌃U on another category clears the query and leaves All's conditions alone", () => {
  assert.deepEqual(press(["ctrl-u"], { filter: applied(blocked), query: "cart", category: "tabs" }), { ...applied(blocked), query: "", taken: true });
  assert.deepEqual(press(["ctrl-u"], { filter: applied(blocked), category: "tabs" }).conditions, [blocked]);
});

test("Esc is not the Filter's: it clears the query and then closes as always, and the conditions stay", () => {
  assert.deepEqual(press(["escape"], { filter: applied(blocked), query: "cart" }), { ...applied(blocked), query: "cart", taken: false });
  assert.deepEqual(press(["escape"], { filter: applied(blocked) }), { ...applied(blocked), query: "", taken: false });
});

/** A click on what `on` names, as the drawing reports it. */
const click = (filter, on, more = {}) => filterStep(filter, { type: "click", on, ...more }, { query: "cart", category: "all" });

test("a click on an option in the menu does what its letter does: it applies the option, or removes it, and closes the menu", () => {
  const open = (...conditions) => ({ conditions, mode: "menu" });
  assert.deepEqual(click(open(blocked), "option", agentKind), { filter: applied(blocked, agentKind), query: "cart", taken: true });
  assert.deepEqual(click(open(blocked, agentKind), "option", blocked), { filter: applied(agentKind), query: "cart", taken: true });
});

test("a click on the menu's clear-all clears every condition and closes the menu", () => {
  assert.deepEqual(click({ conditions: [blocked, agentKind], mode: "menu" }, "clear"), { filter: applied(), query: "cart", taken: true });
});

test("a click on a pill opens the menu; a click on its × removes its dimension", () => {
  assert.deepEqual(click(applied(blocked, agentKind, done), "pill", { dim: "status" }).filter, { conditions: [blocked, agentKind, done], mode: "menu" });
  assert.deepEqual(click(applied(blocked, agentKind, done), "remove", { dim: "status" }).filter, applied(agentKind));
});

test("one pill per dimension, in the order each dimension was first used; one value reads as the value, several as the dimension and how many", () => {
  const working = { dim: "status", value: "working" };
  assert.deepEqual(pills(applied(agentKind, blocked, done, working), "all"), [
    { dim: "kind", text: "agent", tip: "agent" },
    { dim: "status", text: "Status 3", tip: "needs you, finished, working" },
  ]);
  assert.deepEqual(pills(applied(blocked), "all"), [{ dim: "status", text: "needs you", tip: "needs you" }]);
  assert.deepEqual(pills(applied(), "all"), []);
});

test("no pills show on any category but All", () => {
  for (const category of ["spaces", "tabs", "panes", "agents", "clues"]) assert.deepEqual(pills(applied(blocked, agentKind), category), [], category);
});

test("the menu lists Status and Kind with each option's letter, shows what is applied as pressed, and offers clear-all only when something is", () => {
  const { dims, clear } = menu(applied(done, agentKind));
  assert.deepEqual(dims.map((d) => [d.label, d.options.map((o) => `${o.key} ${o.label}${o.pressed ? " *" : ""}`)]), [
    ["Status", ["n needs you", "f finished *", "w working", "i idle"]],
    ["Kind", ["a agent *", "p pane", "t tab", "s space"]],
  ]);
  assert.equal(clear, true);
  assert.equal(menu(applied()).clear, false);
});

test("a letter for an option already applied removes it", () => {
  assert.deepEqual(press(["ctrl-f", "n"], { filter: applied(blocked, agentKind) }).conditions, [agentKind]);
  assert.deepEqual(press(["ctrl-f", "shift-n", "shift-n"]).conditions, []);
});
