// Contract: what each key and click does to All's Filter, and what the
// search field shows of it. A Filter is { conditions, mode }: the
// conditions in the order they were added, and the mode the keys are in
// ("none", or "menu" while the menu is open).
import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyFilter, filterStep, HERE, keptConditions, menu, picker, pills } from "../mods/recall/lib/filter.js";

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
