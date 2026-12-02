// Contract: what each key and click does to All's Filter, and what the
// search field shows of it. A Filter is { conditions, mode }: the
// conditions in the order they were added, and the mode the keys are in
// ("none", "menu" while the menu is open, "picking" while picking spaces,
// or "expanded" while every condition shows as its own chip).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  emptyFilter, emptyText, expanded, filterFooter, filterStep, HERE, keptConditions, menu, panelFooter, panelHint, picker, pills, placeholder, PLACEHOLDERS, searchCount,
} from "../mods/recall/lib/filter.js";
import { normalizeKeys } from "../mods/recall/lib/config.js";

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
  for (const key of ["escape", "enter", "tab", "ctrl-f", "ctrl-u", "backspace", "j", "l", "?", "up", "ctrl-n", "shift-q", "1"]) {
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

test("the menu lists Status, Kind and Space with each option's letter, shows what is applied as pressed, and offers clear-all only when something is", () => {
  const { dims, clear } = menu(applied(done, agentKind));
  assert.deepEqual(dims.map((d) => [d.label, d.options.map((o) => `${o.key} ${o.label}${o.pressed ? " *" : ""}`)]), [
    ["Status", ["n needs you", "f finished *", "w working", "i idle"]],
    ["Kind", ["a agent *", "p pane", "t tab", "s space"]],
    ["Space", ["h here"]],
  ]);
  assert.equal(clear, true);
  assert.equal(menu(applied()).clear, false);
});

test("a letter for an option already applied removes it", () => {
  assert.deepEqual(press(["ctrl-f", "n"], { filter: applied(blocked, agentKind) }).conditions, [agentKind]);
  assert.deepEqual(press(["ctrl-f", "shift-n", "shift-n"]).conditions, []);
});

// ── Space (#50): here, and spaces picked by typing part of their name ──

/** Spaces as Herdr lists them, by Recall's names for them. */
const SPACES = [
  { id: "sp-web", name: "storefront" }, { id: "sp-data", name: "data-pipeline" },
  { id: "sp-api", name: "payments-api" }, { id: "sp-docs", name: "docs" }, { id: "sp-auth", name: "auth" },
];
const inSpace = (value) => ({ dim: "space", value });
const here = inSpace(HERE);

/** Presses keys in turn with the spaces known, as `press` does; `chips` is where the picker drew its spaces. */
function pick(keys, { filter = emptyFilter(), query = "", chips = [] } = {}) {
  let taken;
  for (const key of keys) {
    const event = typeof key === "string" ? { type: "key", key, action: ACTION[key] ?? null } : key;
    ({ filter, query, taken } = filterStep(filter, event, { query, category: "all", spaces: SPACES, chips }));
  }
  return { filter, query, taken };
}
/** The name typed into the picker, as its field reports it. */
const typed = (name) => ({ type: "name", name });
/** The picker as the person sees it: each listed space's name, `*` when applied, `[ ]` around the framed one. */
function seen(filter) {
  return picker(filter, SPACES).spaces.map((s) => `${s.framed ? "[" : ""}${s.name}${s.pressed ? " *" : ""}${s.framed ? "]" : ""}`);
}
const framedAt = (filter) => seen(filter).findIndex((s) => s.startsWith("["));

test("h in the menu applies here, the space you are in, and closes the menu; ⇧H keeps it open", () => {
  assert.deepEqual(pick(["ctrl-f", "h"]).filter, applied(here));
  assert.deepEqual(pick(["ctrl-f", "shift-h"]).filter, { conditions: [here], mode: "menu" });
  assert.deepEqual(pick(["ctrl-f", "h"], { filter: applied(here, blocked) }).filter, applied(blocked));
});

test("/ in the menu starts picking: the query is set aside, every space is listed in Herdr's order, the first framed", () => {
  const { filter, query, taken } = pick(["ctrl-f", "/"], { filter: applied(inSpace("sp-docs")), query: "cart" });
  assert.equal(taken, true);
  assert.equal(filter.mode, "picking");
  assert.equal(query, "cart", "the query is set aside, not lost");
  assert.deepEqual(seen(filter), ["[storefront]", "data-pipeline", "payments-api", "docs *", "auth"]);
  assert.equal(picker(filter, SPACES).count, "5/5");
});

test("typing narrows the spaces with Recall's fuzzy match, unbroken matches first, and the count reads matches over spaces", () => {
  // `api` is unbroken in payments-api and scattered in data-pipeline, which Herdr lists first.
  const { filter } = pick(["ctrl-f", "/", typed("api")]);
  assert.deepEqual(seen(filter), ["[payments-api]", "data-pipeline"]);
  assert.equal(picker(filter, SPACES).count, "2/5");
  const none = pick(["ctrl-f", "/", typed("zzz")]).filter;
  assert.deepEqual(seen(none), []);
  assert.equal(picker(none, SPACES).count, "0/5");
});

test("typing a new name frames the first match again", () => {
  assert.equal(framedAt(pick(["ctrl-f", "/", "right", "right", typed("a")]).filter), 0);
});

test("⏎ applies the framed space and frames the next, so ⏎ again applies its neighbor; at the last the frame stays", () => {
  const twice = pick(["ctrl-f", "/", "enter", "enter"]);
  assert.deepEqual(twice.filter.conditions, [inSpace("sp-web"), inSpace("sp-data")]);
  assert.deepEqual(seen(twice.filter), ["storefront *", "data-pipeline *", "[payments-api]", "docs", "auth"]);
  const atLast = pick(["ctrl-f", "/", "left", "enter"]);
  assert.deepEqual(seen(atLast.filter), ["storefront", "data-pipeline", "payments-api", "docs", "[auth *]"]);
  const again = pick(["enter"], { filter: atLast.filter });
  assert.deepEqual(seen(again.filter), ["storefront", "data-pipeline", "payments-api", "docs", "[auth]"], "⏎ on an applied space removes it");
});

test("⏎ with no space listed does nothing", () => {
  const { filter, taken } = pick(["ctrl-f", "/", typed("zzz"), "enter"]);
  assert.equal(taken, true);
  assert.deepEqual(filter.conditions, []);
  assert.equal(filter.mode, "picking");
});

test("→ and ← move the frame one space at a time, around from the last to the first", () => {
  const frame = (keys) => framedAt(pick(["ctrl-f", "/", ...keys]).filter);
  assert.equal(frame(["right", "right"]), 2);
  assert.equal(frame(["right", "left"]), 0);
  assert.equal(frame(["left"]), 4);
  assert.equal(frame(["left", "right"]), 0);
});

// Where the picker drew each listed space: its line and its horizontal middle.
//   line 0:  storefront (60)  data-pipeline (170)  payments-api (290)
//   line 1:  docs (30)        auth (90)
const DRAWN = [{ line: 0, mid: 60 }, { line: 0, mid: 170 }, { line: 0, mid: 290 }, { line: 1, mid: 30 }, { line: 1, mid: 90 }];

test("↓ and ↑ move the frame to the line below or above as drawn, to the space nearest horizontally", () => {
  const frame = (keys) => framedAt(pick(["ctrl-f", "/", ...keys], { chips: DRAWN }).filter);
  assert.equal(frame(["down"]), 3, "storefront to docs");
  assert.equal(frame(["right", "right", "down"]), 4, "payments-api to auth, the nearest below");
  assert.equal(frame(["left", "up"]), 0, "auth (90) to storefront (60), nearer than data-pipeline (170)");
});

test("↓ on the last line and ↑ on the first do nothing", () => {
  const frame = (keys) => framedAt(pick(["ctrl-f", "/", ...keys], { chips: DRAWN }).filter);
  assert.equal(frame(["right", "up"]), 1);
  assert.equal(frame(["down", "down"]), 3);
});

test("Esc ends picking and puts the query back as it was; the spaces applied stay", () => {
  const { filter, query } = pick(["ctrl-f", "/", "enter", typed("doc"), "escape"], { query: "cart" });
  assert.deepEqual(filter, applied(inSpace("sp-web")));
  assert.equal(query, "cart");
});

test("⌫ on an empty name ends picking too; with letters typed it is the name's, and deletes one", () => {
  assert.deepEqual(pick(["ctrl-f", "/", "backspace"], { query: "cart" }), { filter: applied(), query: "cart", taken: true });
  const typing = pick(["ctrl-f", "/", typed("do"), "backspace"]);
  assert.equal(typing.taken, false);
  assert.equal(typing.filter.mode, "picking");
});

test("while picking, the keys that type the name are the name's; every other key is the Filter's and changes nothing", () => {
  const started = pick(["ctrl-f", "/", typed("a")]).filter;
  for (const key of ["a", "shift-a", "j", "h", "/", "space", "1"]) {
    assert.equal(pick([key], { filter: started }).taken, false, key);
  }
  for (const key of ["tab", "shift-tab", "ctrl-f", "ctrl-u", "ctrl-s", "ctrl-c", "pageup"]) {
    assert.deepEqual(pick([key], { filter: started, query: "cart" }), { filter: started, query: "cart", taken: true }, key);
  }
});

test("a click on a listed space does to it what ⏎ does, and ends picking with the query back", () => {
  const started = pick(["ctrl-f", "/"]).filter;
  assert.deepEqual(click(started, "option", inSpace("sp-docs")), { filter: applied(inSpace("sp-docs")), query: "cart", taken: true });
});

test("a click on the menu's / starts picking, as the key does; a click on a pill while picking opens the menu instead", () => {
  const { filter } = click({ conditions: [blocked], mode: "menu" }, "pick");
  assert.deepEqual(filter, { conditions: [blocked], mode: "picking", pick: { name: "", at: 0 } });
  assert.deepEqual(click(filter, "pill", { dim: "status" }).filter, { conditions: [blocked], mode: "menu" });
});

test("one space reads `in` and its name; here reads as here with the space's name; several read Space and how many", () => {
  const where = { spaces: SPACES, here: "sp-web" };
  assert.deepEqual(pills(applied(inSpace("sp-api")), "all", where), [{ dim: "space", text: "in payments-api", tip: "payments-api" }]);
  assert.deepEqual(pills(applied(here), "all", where), [{ dim: "space", text: "in here (storefront)", tip: "here (storefront)" }]);
  assert.deepEqual(pills(applied(here, blocked, inSpace("sp-docs")), "all", where), [
    { dim: "space", text: "Space 2", tip: "here (storefront), docs" },
    { dim: "status", text: "needs you", tip: "needs you" },
  ]);
});

test("the menu's Space line offers h for here, shows every applied space as pressed in Herdr's order, and offers /", () => {
  const where = { spaces: SPACES, here: "sp-web" };
  const offered = (filter) => {
    const { label, options, pick: byName } = menu(filter, where).dims.find((d) => d.id === "space");
    return [label, options.map((o) => `${o.key ?? "-"} ${o.label}${o.pressed ? " *" : ""}`), `${byName.key} ${byName.label}`];
  };
  assert.deepEqual(offered(applied()), ["Space", ["h here (storefront)"], "/ by name…"]);
  assert.deepEqual(offered(applied(inSpace("sp-docs"), here, inSpace("sp-web"))), [
    "Space", ["h here (storefront) *", "- storefront *", "- docs *"], "/ by name…",
  ]);
});

test("a click on an applied space in the menu removes it and closes the menu", () => {
  assert.deepEqual(click({ conditions: [inSpace("sp-docs"), blocked], mode: "menu" }, "option", inSpace("sp-docs")).filter, applied(blocked));
});

// ── Expanded (#51): every condition as its own chip, to walk and delete ──

const working = { dim: "status", value: "working" };
const paneKind = { dim: "kind", value: "pane" };
const docs = inSpace("sp-docs");
const where = { spaces: SPACES, here: "sp-web" };

/**
 * Presses keys in turn as `pick` does, in the default input unless
 * `navigation` (vim-style navigation mode, where the field has no cursor).
 */
function walk(keys, { filter = emptyFilter(), query = "", chips = [], navigation = false } = {}) {
  let taken;
  for (const key of keys) {
    const event = typeof key === "string" ? { type: "key", key, action: ACTION[key] ?? null } : key;
    ({ filter, query, taken } = filterStep(filter, event, { query, category: "all", spaces: SPACES, chips, navigation }));
  }
  return { filter, query, taken };
}
/** The expanded view as the person sees it: a line per dimension, `[ ]` around the framed chip. */
function lines(filter) {
  return expanded(filter, where).map((l) => `${l.label}: ${l.chips.map((c) => (c.framed ? `[${c.label}]` : c.label)).join(" ")}`);
}

test("← on an empty query expands every condition as its own chip, a line per dimension in the order Status, Kind, Space, the last chip framed", () => {
  const { filter, taken } = walk(["left"], { filter: applied(docs, agentKind, blocked, here, done) });
  assert.equal(taken, true);
  assert.equal(filter.mode, "expanded");
  assert.deepEqual(lines(filter), ["Status: needs you finished", "Kind: agent", "Space: docs [here (storefront)]"]);
});

test("← with a query typed is the field's, which moves its cursor; with nothing applied or on another category it is not the Filter's either", () => {
  assert.deepEqual(walk(["left"], { filter: applied(blocked), query: "cart" }), { filter: applied(blocked), query: "cart", taken: false });
  assert.deepEqual(walk(["left"]), { filter: applied(), query: "", taken: false });
  const other = filterStep(applied(blocked), { type: "key", key: "left", action: null }, { category: "tabs" });
  assert.deepEqual(other, { filter: applied(blocked), query: "", taken: false });
});

test("in vim-style navigation there is no cursor: ← expands whenever a Filter is applied, a query typed or not", () => {
  const { filter, query, taken } = walk(["left"], { filter: applied(blocked, agentKind), query: "cart", navigation: true });
  assert.equal(taken, true);
  assert.equal(query, "cart");
  assert.deepEqual(lines(filter), ["Status: needs you", "Kind: [agent]"]);
  assert.equal(walk(["left"], { navigation: true }).taken, false, "nothing applied");
});

/** Three conditions, shown Status: needs you finished / Kind: agent. */
const three = applied(agentKind, blocked, done);

test("expanded, ← and → move the frame one chip at a time across the lines, and ← on the first chip stays", () => {
  const framed = (keys) => lines(walk(["left", ...keys], { filter: three }).filter);
  assert.deepEqual(framed([]), ["Status: needs you finished", "Kind: [agent]"]);
  assert.deepEqual(framed(["left"]), ["Status: needs you [finished]", "Kind: agent"]);
  assert.deepEqual(framed(["left", "left"]), ["Status: [needs you] finished", "Kind: agent"]);
  assert.deepEqual(framed(["left", "left", "left"]), ["Status: [needs you] finished", "Kind: agent"]);
  assert.deepEqual(framed(["left", "left", "right"]), ["Status: needs you [finished]", "Kind: agent"]);
});

test("expanded, → past the last chip returns to the search field, the conditions and the query as they were", () => {
  assert.deepEqual(walk(["left", "right"], { filter: three }), { filter: three, query: "", taken: true });
  assert.deepEqual(walk(["left", "left", "right", "right"], { filter: three }), { filter: three, query: "", taken: true });
});

test("expanded, ↓ and ↑ move the frame to the line below or above as drawn, to the chip nearest horizontally; nothing past the first or last line", () => {
  // Drawn in walk order: needs you (40) finished (120) on line 0, working (40)
  // wrapped to line 1, agent (40) pane (110) on line 2.
  const filter = applied(blocked, done, working, agentKind, paneKind);
  const chips = [{ line: 0, mid: 40 }, { line: 0, mid: 120 }, { line: 1, mid: 40 }, { line: 2, mid: 40 }, { line: 2, mid: 110 }];
  const framed = (keys) => expanded(walk(["left", ...keys], { filter, chips }).filter, where)
    .flatMap((l) => l.chips).findIndex((c) => c.framed);
  assert.equal(framed([]), 4, "pane, the last chip");
  assert.equal(framed(["up"]), 2, "pane to working, the only chip on the line above");
  assert.equal(framed(["up", "up"]), 0, "working (40) to needs you (40), nearer than finished (120)");
  assert.equal(framed(["up", "up", "up"]), 0, "nothing above the first line");
  assert.equal(framed(["down"]), 4, "nothing below the last line");
  assert.equal(framed(["left", "left", "left", "down"]), 2, "finished to working, a line down within Status");
});

test("expanded, ⌫ or Delete removes the framed chip and keeps the frame in place: on the chip that took its place, or the one before when it was last", () => {
  for (const key of ["backspace", "delete"]) {
    const middle = walk(["left", "left", key], { filter: three });
    assert.deepEqual(middle.filter.conditions, [agentKind, blocked], key);
    assert.deepEqual(lines(middle.filter), ["Status: needs you", "Kind: [agent]"], key);
    const last = walk(["left", key], { filter: three });
    assert.deepEqual(lines(last.filter), ["Status: needs you [finished]"], key);
  }
});

test("expanded, removing the last condition returns to the search field", () => {
  assert.deepEqual(walk(["left", "backspace"], { filter: applied(blocked) }), { filter: applied(), query: "", taken: true });
  assert.deepEqual(walk(["left", "backspace", "backspace", "backspace"], { filter: three }), { filter: applied(), query: "", taken: true });
});

test("expanded, ⇧⌫ removes every condition on the framed chip's line, and the frame moves to the line that took its place", () => {
  const status = walk(["left", "left", "left", "shift-backspace"], { filter: applied(agentKind, blocked, docs, done) });
  assert.deepEqual(status.filter.conditions, [agentKind, docs]);
  assert.deepEqual(lines(status.filter), ["Kind: [agent]", "Space: docs"]);
  const last = walk(["left", "shift-delete"], { filter: applied(agentKind, blocked, docs, done) });
  assert.deepEqual(lines(last.filter), ["Status: needs you finished", "Kind: [agent]"]);
  assert.deepEqual(walk(["left", "shift-backspace"], { filter: applied(blocked, done) }), { filter: applied(), query: "", taken: true });
});

test("expanded, ⌃F goes straight to the menu and / to picking spaces, so reviewing and adding are one flow", () => {
  assert.deepEqual(walk(["left", "ctrl-f"], { filter: three }).filter, { ...three, mode: "menu" });
  const picking = walk(["left", "/"], { filter: three }).filter;
  assert.deepEqual(picking, { ...three, mode: "picking", pick: { name: "", at: 0 } });
  // In navigation, / starts picking too, not searching.
  assert.equal(walk(["left", "/"], { filter: three, navigation: true }).filter.mode, "picking");
});

test("expanded, Esc or ⏎ returns to the search field and changes nothing", () => {
  for (const key of ["escape", "enter"]) {
    assert.deepEqual(walk(["left", "left", key], { filter: three }), { filter: three, query: "", taken: true }, key);
  }
});

test("expanded, a key that types returns to the search field and is typed into the query", () => {
  assert.deepEqual(walk(["left", { type: "key", key: "c", action: null, text: "c" }], { filter: three }), { filter: three, query: "c", taken: true });
  assert.deepEqual(walk(["left", { type: "key", key: "shift-c", action: null, text: "C" }], { filter: three }), { filter: three, query: "C", taken: true });
  // Without the character from Herdr, the keystroke says it.
  assert.deepEqual(walk(["left", "space"], { filter: three }), { filter: three, query: " ", taken: true });
  assert.deepEqual(walk(["left", "shift-c"], { filter: three }), { filter: three, query: "C", taken: true });
});

test("expanded in vim-style navigation, a key that types returns to the list and is then the navigation's own (j moves, h switches category)", () => {
  for (const key of ["j", "h", "x"]) {
    assert.deepEqual(walk(["left", key], { filter: three, query: "cart", navigation: true }), { filter: three, query: "cart", taken: false }, key);
  }
});

test("expanded, a click on a chip removes that condition and returns to the search field", () => {
  const open = walk(["left"], { filter: three }).filter;
  assert.deepEqual(click(open, "chip", done), { filter: applied(agentKind, blocked), query: "cart", taken: true });
});

test("expanded, the pills stay collapsed: a click on one opens the menu, and its × removes the dimension and leaves the view expanded", () => {
  const open = walk(["left", "left"], { filter: three }).filter;
  assert.deepEqual(pills(open, "all"), [{ dim: "kind", text: "agent", tip: "agent" }, { dim: "status", text: "Status 2", tip: "needs you, finished" }]);
  assert.deepEqual(click(open, "pill", { dim: "kind" }).filter, { ...three, mode: "menu" });
  const removed = click(open, "remove", { dim: "status" }).filter;
  assert.deepEqual(lines(removed), ["Kind: [agent]"]);
  assert.deepEqual(click(removed, "remove", { dim: "kind" }).filter, applied());
});

test("expanded, every other key is the view's and does nothing: no category switch, no clearing, no closing", () => {
  const open = walk(["left", "left"], { filter: three }).filter;
  for (const key of ["tab", "shift-tab", "ctrl-u", "ctrl-c", "ctrl-n", "ctrl-s", "pageup", "home"]) {
    assert.deepEqual(walk([key], { filter: open }), { filter: open, query: "", taken: true }, key);
  }
});

// Remembering: the conditions kept in shared state, read back against the spaces that exist.

test("kept conditions read back in the order they were kept, here kept as here", () => {
  const kept = [inSpace(HERE), blocked, agentKind, inSpace("sp-docs"), done];
  assert.deepEqual(keptConditions(kept, ["sp-docs", "sp-shop"]), kept);
});

test("a kept space that no longer exists is dropped; here stays, whatever spaces exist", () => {
  const kept = [inSpace("sp-gone"), blocked, inSpace(HERE), inSpace("sp-docs")];
  assert.deepEqual(keptConditions(kept, ["sp-docs"]), [blocked, inSpace(HERE), inSpace("sp-docs")]);
});

test("a kept value that is not a known status, kind or space is dropped, and the rest still apply", () => {
  const kept = [
    { dim: "status", value: "asleep" }, blocked, { dim: "kind", value: "window" }, { dim: "colour", value: "red" },
    { dim: "status", value: "agent" }, { dim: "kind", value: "blocked" }, { dim: "space", value: 7 },
    null, "blocked", 3, { dim: "kind" }, agentKind,
  ];
  assert.deepEqual(keptConditions(kept, ["sp-docs"]), [blocked, agentKind]);
});

test("while the spaces are not known yet, no kept space is dropped for it; a value that is no space id still is", () => {
  const kept = [inSpace("sp-docs"), blocked, inSpace(HERE), inSpace(""), inSpace(7)];
  assert.deepEqual(keptConditions(kept, null), [inSpace("sp-docs"), blocked, inSpace(HERE)]);
});

test("a condition kept twice reads once, where it first stood", () => {
  const kept = [blocked, inSpace(HERE), agentKind, blocked, inSpace("sp-docs"), inSpace(HERE), inSpace("sp-docs")];
  assert.deepEqual(keptConditions(kept, ["sp-docs"]), [blocked, inSpace(HERE), agentKind, inSpace("sp-docs")]);
});

test("a kept value that is not a list reads as no Filter", () => {
  for (const kept of [undefined, null, "blocked", 3, blocked, { conditions: [blocked] }]) {
    assert.deepEqual(keptConditions(kept, ["sp-docs"]), [], JSON.stringify(kept));
  }
});

// ── What the dialog says of the Filter: the mod's drawing and the site's demo both read it here ──

const picking = (...conditions) => ({ conditions, mode: "picking", pick: { name: "", at: 0 } });

test("the empty search field says the search is within the Filter while one is applied on All, and asks for a space's name while picking", () => {
  assert.equal(placeholder(applied(), "all"), "Type to search");
  assert.equal(placeholder(applied(blocked), "all"), "Type to search these");
  assert.equal(placeholder(picking(blocked), "all"), "Space name");
  assert.equal(placeholder(applied(blocked), "tabs"), "Type to search", "no pills off All");
  assert.deepEqual(PLACEHOLDERS, { plain: "Type to search", filtered: "Type to search these", picking: "Space name" });
});

test("the search field counts matches over the rows the Filter leaves once something is typed, and while picking matches over spaces", () => {
  const view = { count: 3, total: 7 };
  assert.equal(searchCount(applied(blocked), { category: "all", query: "", ...view }), "3");
  assert.equal(searchCount(applied(blocked), { category: "all", query: "pay", ...view }), "3/7");
  assert.equal(searchCount(applied(blocked), { category: "all", query: "  ", ...view }), "3", "only spaces typed");
  assert.equal(searchCount(applied(), { category: "clues", query: "pay", count: 2, total: null }), "2", "no total");
  const named = { conditions: [], mode: "picking", pick: { name: "o", at: 0 } };
  assert.equal(searchCount(named, { category: "all", query: "pay", spaces: SPACES, ...view }), "2/5", "storefront and docs; the query's count waits");
});

test("an empty list says the conditions emptied it while a Filter is applied on All, and what was typed did when something was", () => {
  assert.equal(emptyText(applied(blocked), "all", ""), "Nothing under these conditions");
  assert.equal(emptyText(applied(blocked), "all", "zzz"), "Nothing matches under these conditions");
  assert.equal(emptyText(applied(), "all", ""), "Nothing here yet");
  assert.equal(emptyText(applied(), "all", "zzz"), "Nothing matches");
  assert.equal(emptyText(applied(blocked), "tabs", "zzz"), "Nothing matches", "no Filter off All");
});

test("the panel under the header ends with a line saying what its keys do: the menu's, the picker's or the expanded view's", () => {
  assert.equal(panelHint({ conditions: [], mode: "menu" }, "all"),
    "A letter applies its option · ⇧ and a letter applies it and stays · / picks spaces by name · Esc changes nothing");
  assert.equal(panelHint(picking(), "all"),
    "Type part of a name · ⏎ applies the framed space and frames the next · ← → ↑ ↓ move · Esc goes back to your search");
  assert.equal(panelHint({ conditions: [blocked], mode: "expanded", framed: blocked }, "all"),
    "← → ↑ ↓ move · ⌫ removes the framed one · ⇧⌫ removes its line · ⌃F adds · / picks spaces · → past the last, Esc or typing goes back to your search");
  assert.equal(panelHint(applied(blocked), "all"), null, "no panel");
  assert.equal(panelHint({ conditions: [], mode: "menu" }, "tabs"), null, "the panel is All's");
});

/** Footer chips as the person reads them; `~` marks one a narrow footer may leave out. */
const read = (chips) => chips.map(([keys, label, minor]) => `${minor ? "~" : ""}${keys} ${label}`);

test("while the panel is open the footer names only its keys, by the keys they are bound to, Esc last", () => {
  const keys = normalizeKeys(undefined);
  assert.deepEqual(read(panelFooter({ conditions: [blocked], mode: "menu" }, "all", keys)),
    ["a–z apply", "~⇧a–z apply, stay", "~/ space by name", "~x clear all", "esc back"]);
  assert.deepEqual(read(panelFooter({ conditions: [], mode: "menu" }, "all", keys)),
    ["a–z apply", "~⇧a–z apply, stay", "~/ space by name", "esc back"], "clear all only when something is applied");
  assert.deepEqual(read(panelFooter(picking(), "all", keys)), ["type space name", "~←→↑↓ move", "⏎ apply, next", "esc done"]);
  assert.deepEqual(read(panelFooter({ conditions: [blocked], mode: "expanded", framed: blocked }, "all", keys)),
    ["←→↑↓ move", "⌫ remove", "~⇧⌫ remove line", "~⌃F add", "~/ space by name", "esc back"]);
  const rebound = normalizeKeys({ dismiss: ["ctrl-g"], select: ["ctrl-j"], backspace: ["ctrl-h"], filter: ["alt-f"] });
  assert.deepEqual(read(panelFooter({ conditions: [blocked], mode: "expanded", framed: blocked }, "all", rebound)),
    ["←→↑↓ move", "⌃H remove", "~⇧⌃H remove line", "~⌥F add", "~/ space by name", "⌃G back"]);
  assert.deepEqual(read(panelFooter(picking(), "all", rebound)), ["type space name", "~←→↑↓ move", "⌃J apply, next", "⌃G done"]);
  assert.equal(panelFooter(applied(blocked), "all", keys), null, "no panel");
  assert.equal(panelFooter({ conditions: [], mode: "menu" }, "tabs", keys), null, "the panel is All's");
});

test("on All the footer offers ⌃F, and with pills and nothing typed ← to edit them, ⌫ to remove one and ⌃U to clear them", () => {
  const keys = normalizeKeys(undefined);
  const footer = (filter, more = {}) => read(filterFooter(filter, { category: "all", query: "", navigation: false, keys, ...more }));
  assert.deepEqual(footer(applied()), ["~⌃F filter"]);
  assert.deepEqual(footer(applied(blocked)), ["~⌃F filter", "~← edit", "~⌫ remove", "~⌃U clear all"]);
  assert.deepEqual(footer(applied(blocked), { query: "cart" }), ["~⌃F filter"]);
  assert.deepEqual(footer(applied(blocked), { query: "cart", navigation: true }), ["~⌃F filter", "~← edit"], "navigation has no cursor");
  assert.deepEqual(footer(applied(blocked), { keys: normalizeKeys({ filter: ["alt-f"], clear: ["ctrl-k"] }) }),
    ["~⌥F filter", "~← edit", "~⌫ remove", "~⌃K clear all"]);
  assert.deepEqual(footer(applied(blocked), { category: "tabs" }), [], "the Filter is All's");
});
