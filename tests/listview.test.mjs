// Contract: what the navigator shows for a category, a snapshot and a query:
// the rows in order with their highlights, the total with nothing typed,
// and the row selected when the list opens.
import { test } from "node:test";
import assert from "node:assert/strict";
import { location } from "../mods/recall/lib/columns.js";
import { listView } from "../mods/recall/lib/listview.js";
import { HERE } from "../mods/recall/lib/filter.js";
import * as mru from "../mods/recall/lib/mru.js";
import { world, town, alone, HOME, program, ZSH, CLAUDE } from "./fixtures.mjs";

const ids = (view) => view.rows.map((r) => r.item.id);

/** A history whose most recent focus is the last one given. */
function visited(...focuses) {
  return focuses.reduce((h, f, i) => mru.record(h, f, i + 1), mru.empty());
}

test("Tabs, nothing typed: most recent first, and the selection skips where you are", () => {
  const snap = world();
  snap.history = visited({ space: "sp1", tab: "tb2", pane: "p2" });
  const view = listView("tabs", snap, "");
  assert.deepEqual(ids(view), ["tb2", "tb1", "tb3"]);
  assert.equal(view.total, 3);
  assert.equal(view.selected, 1);
});

test("Spaces, nothing typed: the selection skips the space you are in", () => {
  const view = listView("spaces", world(), "");
  assert.deepEqual(ids(view), ["sp1", "sp2"]);
  assert.equal(view.total, 2);
  assert.equal(view.selected, 1);
});

test("Panes, typed: only matches, the untyped total, and highlights in each field a term matched", () => {
  const view = listView("panes", world(), "api nvim");
  assert.deepEqual(ids(view), ["p3"]);
  assert.equal(view.total, 3);
  assert.equal(view.selected, 0);
  assert.deepEqual(view.rows[0].hits, { where: [0, 1, 2], title: [0, 1, 2, 3] });
});

test("Panes, typed: when the row you are on matches, the next row is selected", () => {
  const snap = world();
  snap.history = visited({ space: "sp1", tab: "tb2", pane: "p2" });
  const view = listView("panes", snap, "web");
  assert.deepEqual(ids(view), ["p2", "p1"]);
  assert.equal(view.rows[0].item.current, true);
  assert.equal(view.selected, 1);
  assert.deepEqual(view.rows.map((r) => r.hits), [{ where: [0, 1, 2] }, { where: [0, 1, 2] }]);
});

test("Panes, typed: when the row you are on is the only match, it is selected", () => {
  // "me@mac:~/code/web" is the title of p2 alone, the pane you are on.
  const view = listView("panes", world(), "mac");
  assert.deepEqual(ids(view), ["p2"]);
  assert.equal(view.rows[0].item.current, true);
  assert.equal(view.selected, 0);
});

test("Panes, typed with no match: no rows, the total still counts them all", () => {
  const view = listView("panes", world(), "zzz");
  assert.deepEqual(ids(view), []);
  assert.equal(view.total, 3);
  assert.equal(view.selected, 0);
});

test("Agents follow the chosen sort, and the selection skips the focused agent", () => {
  const snap = world();
  const base = snap.agents[0];
  snap.agents = [
    { ...base, address: "a-idle", status: "idle", seq: 9 },
    { ...base, address: "a-work", status: "working", seq: 1 },
    { ...base, address: "a-block-old", status: "blocked", seq: 2 },
    { ...base, address: "a-block-new", status: "blocked", seq: 7, focused: true },
    { ...base, address: "a-done", status: "done", seq: 3 },
  ];
  const priority = listView("agents", snap, "", { agentSort: "priority" });
  assert.deepEqual(ids(priority), ["a-block-new", "a-block-old", "a-done", "a-work", "a-idle"]);
  assert.equal(priority.total, 5);
  assert.equal(priority.selected, 1);
  const grouped = listView("agents", snap, "", { agentSort: "grouped" });
  assert.deepEqual(ids(grouped), ["a-idle", "a-work", "a-block-old", "a-block-new", "a-done"]);
  assert.equal(grouped.selected, 0);
});

// Clues' tests are in clues.test.mjs.

const keys = (view) => view.rows.map((r) => r.item.key);

test("All, nothing typed: one row per destination; agents and panes, then tabs, then spaces; focused first, the rest by status", () => {
  const view = listView("all", town(), "");
  assert.deepEqual(keys(view), [
    // agents and panes: focused, most recent first
    "agent:t-cart", "pane:p-ref", "pane:p-dev",
    // never focused: blocked, done, working, idle, then no status in Herdr's order
    "agent:t-hooks", "agent:t-guide", "agent:t-plan", "agent:t-review", "pane:p-cartsh", "pane:p-readme", "pane:p-tf",
    // tabs with more than one pane
    "tab:tb-checkout", "tab:tb-guides",
    // spaces with more than one tab
    "space:sp-web", "space:sp-api", "space:sp-infra",
  ]);
  assert.equal(view.total, 15);
  assert.equal(view.selected, 1);
  assert.equal(view.label, null);
});

const itemOf = (view, key) => view.rows.find((r) => r.item.key === key)?.item;

test("All: an agent stands for its pane, and a one-pane tab or a one-tab space gets no row of its own", () => {
  const shown = new Set(keys(listView("all", town(), "")));
  // checkout's agent pane is listed once, as its agent
  assert.equal(shown.has("agent:t-cart"), true);
  assert.equal(shown.has("pane:p-cart"), false);
  // dev-server has one pane: that pane's row, no tab row; checkout has three: a tab row
  assert.equal(shown.has("pane:p-dev"), true);
  assert.equal(shown.has("tab:tb-dev"), false);
  assert.equal(shown.has("tab:tb-checkout"), true);
  // docs has one tab: that tab's row, no space row; payments-api has two: a space row
  assert.equal(shown.has("tab:tb-guides"), true);
  assert.equal(shown.has("space:sp-docs"), false);
  assert.equal(shown.has("space:sp-api"), true);
});

test("All with one space lists no space row, even when that space has several tabs", () => {
  const snap = town();
  const storefront = new Set(["tb-checkout", "tb-dev"]);
  snap.spaces = snap.spaces.filter((s) => s.id === "sp-web");
  snap.panes = snap.panes.filter((p) => storefront.has(p.tab));
  snap.agents = snap.agents.filter((a) => storefront.has(a.tab));
  const view = listView("all", snap, "");
  assert.deepEqual(keys(view), ["agent:t-cart", "pane:p-dev", "agent:t-review", "pane:p-cartsh", "tab:tb-checkout"]);
  assert.equal(view.total, 5);
});

test("All leads each name with its path; a bare shell goes by its program, a tab row by the tab icon", () => {
  const view = listView("all", town(), "");
  const drawn = (key) => [itemOf(view, key).crumb, itemOf(view, key).title];
  assert.deepEqual(drawn("pane:p-ref"), ["payments-api › refunds › ", "nvim ledger.go"]);
  assert.deepEqual(drawn("agent:t-hooks"), ["payments-api › webhooks › ", "retry failed calls"]);
  assert.deepEqual(drawn("tab:tb-checkout"), ["storefront › ", "checkout"]);
  assert.deepEqual(drawn("space:sp-infra"), ["", "infra"]);
  // A bare shell is named after its program, on Panes as on All.
  assert.deepEqual(drawn("pane:p-cartsh"), ["storefront › checkout › ", "zsh"]);
  assert.deepEqual(drawn("pane:p-tf"), ["infra › terraform › ", "zsh"]);
  assert.equal(itemOf(listView("panes", town(), ""), "pane:p-cartsh").title, "zsh");
  // A pane with a title of its own keeps it.
  assert.equal(itemOf(view, "pane:p-dev").title, "npm run dev");
  // A tab row carries no program, so it draws the tab icon; Tabs draws its lead pane's.
  assert.equal(itemOf(view, "tab:tb-checkout").program, null);
  assert.equal(itemOf(listView("tabs", town(), ""), "tab:tb-checkout").program.name, "Claude Code");
});

/** town() with checkout left unnamed: Herdr then calls it by its position, 1. */
function unnamedCheckout() {
  const snap = town();
  Object.assign(snap.spaces[0].tabs[0], { name: "1", named: false });
  for (const a of snap.agents) if (a.tab === "tb-checkout") a.tab_name = "1";
  return snap;
}

test("a tab goes by Herdr's name in every Location: its position when unnamed, its own name when named", () => {
  const snap = unnamedCheckout();
  const all = listView("all", snap, "");
  assert.equal(itemOf(all, "agent:t-cart").crumb, "storefront › 1 › ");
  assert.equal(itemOf(all, "pane:p-cartsh").crumb, "storefront › 1 › ");
  assert.equal(itemOf(all, "pane:p-dev").crumb, "storefront › dev-server › ");
  const panes = listView("panes", snap, "");
  assert.equal(location(itemOf(panes, "pane:p-cartsh")), "storefront › 1");
  assert.equal(location(itemOf(panes, "pane:p-ref")), "payments-api › refunds");
  const agents = listView("agents", snap, "");
  assert.equal(location(itemOf(agents, "agent:t-cart")), "storefront › 1");
  assert.equal(location(itemOf(agents, "agent:t-hooks")), "payments-api › webhooks");
});

test("a tab row is titled by its Tab name; an unnamed one lists its panes' names in Herdr's order, a named one none", () => {
  const snap = unnamedCheckout();
  for (const category of ["tabs", "all"]) {
    const view = listView(category, snap, "");
    const checkout = itemOf(view, "tab:tb-checkout");
    assert.equal(checkout.title, "1", category);
    assert.equal(checkout.paneList, "fix cart rounding · review cart totals · zsh", category);
    const guides = itemOf(view, "tab:tb-guides");
    assert.equal(guides.title, "guides", category);
    assert.equal(guides.paneList, null, category);
  }
});

test("Tabs, typed: a pane's name lights its letters in an unnamed tab's pane list; a named tab is still found by its panes", () => {
  const snap = unnamedCheckout();
  const view = listView("tabs", snap, "review");
  assert.deepEqual(keys(view), ["tab:tb-checkout"]);
  // "fix cart rounding · review cart totals · zsh": review at 20 to 25.
  assert.deepEqual(view.rows[0].hits, { panes: [20, 21, 22, 23, 24, 25] });
  assert.deepEqual(keys(listView("tabs", snap, "README")), ["tab:tb-guides"]);
});

// The tab is also searched by what it runs, which holds "zsh" too but is not
// drawn: the letters must light where the row shows them.
test("Tabs, typed: a bare shell's name lights in an unnamed tab's pane list, though the tab runs a program of that name", () => {
  const row = listView("tabs", unnamedCheckout(), "zsh").rows.find((r) => r.item.key === "tab:tb-checkout");
  // "fix cart rounding · review cart totals · zsh": zsh at 41 to 43.
  assert.deepEqual(row.hits, { panes: [41, 42, 43] });
});

test("All, typed: an agent's title finds the agent and its unnamed tab, no longer the shell pane beside it", () => {
  assert.deepEqual(keys(listView("all", unnamedCheckout(), "rounding")), ["agent:t-cart", "tab:tb-checkout"]);
});

test("a pane goes by one name in every category: its program when it has no title, its folder when Herdr doesn't know the program", () => {
  const snap = town();
  const set = (id, patch) => { Object.assign(snap.panes.find((p) => p.pane === id), patch); };
  set("p-tf", { program: null });
  set("p-cartsh", { program: { key: "htop", name: "htop", shell: false, agent: false } });
  const panes = listView("panes", snap, "");
  assert.equal(itemOf(panes, "pane:p-cartsh").title, "htop");
  assert.equal(itemOf(panes, "pane:p-tf").title, "infra");
  assert.equal(itemOf(listView("all", snap, ""), "pane:p-cartsh").title, "htop");
  assert.equal(itemOf(panes, "pane:p-dev").title, "npm run dev");
  assert.equal(itemOf(panes, "pane:p-cart").title, "fix cart rounding");
});

test("Panes, typed: a bare shell is found by its program's name, highlighted in its name", () => {
  const view = listView("panes", town(), "zsh");
  assert.deepEqual(keys(view), ["pane:p-cartsh", "pane:p-tf"]);
  assert.deepEqual(view.rows.map((r) => r.hits), [{ title: [0, 1, 2] }, { title: [0, 1, 2] }]);
});

test("All, typed: a bare shell is found by its program's name, highlighted in its name", () => {
  const view = listView("all", town(), "zsh");
  // checkout's row is found too: its pane list holds the shell's name.
  assert.deepEqual(keys(view), ["pane:p-cartsh", "pane:p-tf", "tab:tb-checkout"]);
  assert.deepEqual(view.rows.slice(0, 2).map((r) => r.hits), [{ title: [0, 1, 2] }, { title: [0, 1, 2] }]);
});

test("All, typed: the list only shrinks, and the total stays the untyped count", () => {
  const untyped = new Set(keys(listView("all", town(), "")));
  for (const query of ["r", "cart", "storefront", "plan"]) {
    const view = listView("all", town(), query);
    assert.equal(keys(view).every((k) => untyped.has(k)), true, query);
    assert.equal(new Set(keys(view)).size, view.rows.length, query);
    assert.equal(view.total, 15, query);
  }
  assert.deepEqual(keys(listView("all", town(), "plan")), ["agent:t-plan"]);
  assert.deepEqual(keys(listView("all", town(), "zzz")), ["to-clues"]);
});

test("All, typed: `refunds` finds the pane in the tab named refunds, lit inside its path", () => {
  const view = listView("all", town(), "refunds");
  assert.deepEqual(keys(view), ["pane:p-ref"]);
  assert.deepEqual(view.rows[0].hits, { where: [15, 16, 17, 18, 19, 20, 21] });
  assert.equal([...view.rows[0].item.crumb].slice(15, 22).join(""), "refunds");
});

// Typing sorts the matches into two tiers (ADR 0002): rows where every term
// appears unbroken in some field, then the rest; each tier keeps the order
// the list had with nothing typed.

test("All, typed: an older row where the term appears unbroken sits above a recent row that matches by scattered letters", () => {
  // `ng` is unbroken in "fix cart rounding" (the agent, and checkout's pane list),
  // and only scattered in refunds' "nvim ledger.go", which was focused more recently
  // than checkout's tab, and in "plan redis upgrade".
  const view = listView("all", town(), "ng");
  assert.deepEqual(keys(view), ["agent:t-cart", "tab:tb-checkout", "pane:p-ref", "agent:t-plan"]);
});

test("All, typed: each tier keeps the untyped order", () => {
  // `ra` is unbroken in "infra" and "terraform", scattered in the rest.
  const view = listView("all", town(), "ra");
  assert.deepEqual(keys(view), [
    "agent:t-plan", "pane:p-tf", "space:sp-infra",
    "agent:t-hooks", "agent:t-guide", "agent:t-review", "pane:p-readme", "tab:tb-checkout", "tab:tb-guides",
  ]);
});

test("All, typed: one more letter never swaps two rows that stay in one tier", () => {
  // Under `fa` and `fai` alike, "retry failed calls" is the one unbroken match;
  // the cart agent and checkout's tab match by scattered letters both times.
  assert.deepEqual(keys(listView("all", town(), "fa")), [
    "agent:t-hooks", "agent:t-cart", "agent:t-plan", "pane:p-tf", "tab:tb-checkout", "space:sp-infra",
  ]);
  assert.deepEqual(keys(listView("all", town(), "fai")), ["agent:t-hooks", "agent:t-cart", "tab:tb-checkout"]);
});

test("All, typed: a term that appears unbroken lights that occurrence, not scattered letters in the name", () => {
  const snap = town();
  snap.panes = snap.panes.map((p) => (p.pane === "p-ref" ? { ...p, title: "Add partial refunds" } : p));
  const view = listView("all", snap, "api");
  const row = view.rows.find((r) => r.item.key === "pane:p-ref");
  assert.equal(row.item.crumb, "payments-api › refunds › ");
  // "payments-api": a-p-i at 9, 10, 11; the name "Add partial refunds" stays unlit.
  assert.deepEqual(row.hits, { where: [9, 10, 11] });
});

test("All, typed: an unbroken run inside a word still beats a closer fuzzy alignment in the name", () => {
  // `api` sits unbroken inside the tab name "rapid"; in "Add pending invoices" it
  // would align on three word starts, which fzf's score prefers.
  const snap = town();
  snap.spaces = snap.spaces.map((s) => (s.id === "sp-api" ? { ...s, name: "payments" } : s));
  snap.spaces.find((s) => s.id === "sp-api").tabs[0].name = "rapid";
  snap.panes = snap.panes.map((p) => (p.pane === "p-ref" ? { ...p, title: "Add pending invoices", cwd: `${HOME}/code/payments` } : p));
  const row = listView("all", snap, "api").rows.find((r) => r.item.key === "pane:p-ref");
  assert.equal(row.item.crumb, "payments › rapid › ");
  assert.deepEqual(row.hits, { where: [12, 13, 14] });
});

test("Spaces, typed: when the name and another field hold the term alike, the name lights", () => {
  // "front" is in the name "storefront" and in its folder "~/code/storefront".
  const view = listView("spaces", town(), "front");
  assert.deepEqual(view.rows.map((r) => [r.item.key, r.hits]), [["space:sp-web", { title: [5, 6, 7, 8, 9] }]]);
});

test("Agents sorted by Priority keep Priority order within each tier", () => {
  // Priority, untyped: retry (blocked), rewrite (done), fix cart (working), plan (working), review (idle).
  // `rt` is unbroken in "start" and "cart", only scattered in "retry failed calls".
  assert.deepEqual(keys(listView("agents", town(), "", { agentSort: "priority" })), [
    "agent:t-hooks", "agent:t-guide", "agent:t-cart", "agent:t-plan", "agent:t-review",
  ]);
  assert.deepEqual(keys(listView("agents", town(), "rt", { agentSort: "priority" })), [
    "agent:t-guide", "agent:t-cart", "agent:t-review", "agent:t-hooks",
  ]);
});

// Recent in Spaces, Tabs, Panes and Agents: the focused rows first, most
// recent first; rows never focused by status (blocked, done, working, idle,
// none), ties in Herdr's order. town()'s history: dev-server, refunds, then
// checkout, so recency differs from Herdr's order.

test("Tabs, nothing typed: focused tabs by recency, then never-focused ones blocked, done, working, none", () => {
  const view = listView("tabs", town(), "");
  assert.deepEqual(ids(view), [
    "tb-checkout", "tb-refunds", "tb-dev", // focused, most recent first
    "tb-hooks", "tb-guides", "tb-plan", "tb-tf", // blocked, done, working, none
  ]);
});

test("Spaces, nothing typed: focused spaces by recency, then never-focused ones by status", () => {
  const snap = town();
  snap.spaces[3].status = "blocked"; // infra now needs you; docs is done
  assert.deepEqual(ids(listView("spaces", snap, "")), ["sp-web", "sp-api", "sp-infra", "sp-docs"]);
});

test("Spaces: a linked worktree still nests under its main checkout, whatever the status order", () => {
  const snap = town();
  snap.spaces[3].status = "blocked";
  snap.worktrees = new Map([["sp-infra", { linked: true, main: "sp-docs", repo: "docs", branch: "feat" }]]);
  const view = listView("spaces", snap, "");
  assert.deepEqual(ids(view), ["sp-web", "sp-api", "sp-docs", "sp-infra"]);
  assert.equal(view.rows[3].item.nested, true);
});

test("Panes, nothing typed: focused panes by recency, then never-focused ones by status, ties in Herdr's order", () => {
  assert.deepEqual(ids(listView("panes", town(), "")), [
    "p-cart", "p-ref", "p-dev", // focused, most recent first
    "p-hooks", "p-guide", "p-plan", "p-review", "p-cartsh", "p-readme", "p-tf", // blocked, done, working, idle, none
  ]);
});

test("Agents, Recent: focused first, then never-focused by status with ties in Herdr's order; Priority and Grouped keep their own", () => {
  const snap = town();
  snap.agents.find((a) => a.address === "t-review").status = "working"; // ties with t-plan; it comes first in Herdr
  assert.deepEqual(ids(listView("agents", snap, "", { agentSort: "mru" })), ["t-cart", "t-hooks", "t-guide", "t-review", "t-plan"]);
  assert.deepEqual(ids(listView("agents", snap, "", { agentSort: "priority" })), ["t-hooks", "t-guide", "t-cart", "t-plan", "t-review"]);
  assert.deepEqual(ids(listView("agents", snap, "", { agentSort: "grouped" })), ["t-cart", "t-review", "t-hooks", "t-guide", "t-plan"]);
});

// A row can be found by anything it shows: its branch, its status word and its space's machine.
function onBranches() {
  const snap = town();
  snap.panes.find((p) => p.pane === "p-cart").branch = "hotfix/zeta";
  snap.panes.find((p) => p.pane === "p-hooks").branch = "hotfix/zeta";
  snap.panes.find((p) => p.pane === "p-dev").branch = "hotfix/zeta";
  return snap;
}

test("Typing a branch name finds the panes and agents on it, in Panes, Agents and All; highlights stay off it", () => {
  const snap = onBranches();
  assert.deepEqual(keys(listView("panes", snap, "zeta")).sort(), ["pane:p-cart", "pane:p-dev", "pane:p-hooks"]);
  assert.deepEqual(keys(listView("agents", snap, "zeta")).sort(), ["agent:t-cart", "agent:t-hooks"]);
  const all = listView("all", snap, "zeta");
  assert.deepEqual(keys(all).sort(), ["agent:t-cart", "agent:t-hooks", "pane:p-dev", "tab:tb-checkout"]);
  for (const r of all.rows) assert.deepEqual(Object.keys(r.hits).filter((k) => ["title", "where", "path", "detail"].includes(k)), []);
  assert.deepEqual(keys(listView("panes", snap, "nomatchbranch")), []);
});

test("Typing a branch name finds a tab whose lead pane is on it", () => {
  const snap = onBranches();
  assert.deepEqual(keys(listView("tabs", snap, "zeta")).sort(), ["tab:tb-checkout", "tab:tb-dev", "tab:tb-hooks"]);
});

test("`needs` finds the blocked agents and `finished` the done ones, as the STATUS column words them", () => {
  const snap = town();
  assert.deepEqual(keys(listView("agents", snap, "needs")), ["agent:t-hooks"]);
  assert.deepEqual(keys(listView("agents", snap, "finished")), ["agent:t-guide"]);
  assert.equal(keys(listView("all", snap, "needs")).includes("agent:t-hooks"), true);
  assert.equal(keys(listView("all", snap, "finished")).includes("agent:t-guide"), true);
  // The raw status names are not what a row shows.
  assert.deepEqual(keys(listView("agents", snap, "blocked")), []);
});

test("A space on another machine is found by the machine's name", () => {
  assert.deepEqual(keys(listView("spaces", town(), "build-box")), ["space:sp-infra"]);
  assert.deepEqual(keys(listView("all", town(), "build-box")), ["space:sp-infra"]);
});

test("Text found only in an agent's last message matches nothing", () => {
  const snap = town();
  snap.terminals = [{ address: "t-cart", report: { msg: "quokka migration finished" } }];
  assert.equal(itemOf(listView("agents", snap, ""), "agent:t-cart").message, "quokka migration finished");
  assert.deepEqual(keys(listView("agents", snap, "quokka")), []);
  assert.deepEqual(keys(listView("all", snap, "quokka")), ["to-clues"]);
});

// Queries follow fzf's extended-search mode (fzf 0.73). A row has several
// fields where fzf has one line, so anchors hold at the start or end of
// any one field, and `!` drops a row when the term appears in any field.

/** town() with the dev-server pane retitled, to give a term a place mid-field. */
function retitled(title) {
  const snap = town();
  snap.panes.find((p) => p.pane === "p-dev").title = title;
  return snap;
}

test("`^pay` keeps rows with a field that starts with pay, lit there; plain `pay` also finds it mid-field", () => {
  const snap = retitled("repay dev");
  const view = listView("all", snap, "^pay");
  // p-ref and t-hooks are located in payments-api; sp-api is named payments-api.
  assert.deepEqual(view.rows.map((r) => [r.item.key, r.hits]), [
    ["pane:p-ref", { where: [0, 1, 2] }],
    ["agent:t-hooks", { where: [0, 1, 2] }],
    ["space:sp-api", { title: [0, 1, 2] }],
  ]);
  assert.equal(view.total, 15);
  assert.equal(keys(listView("all", snap, "pay")).includes("pane:p-dev"), true);
});

test("`refunds$` keeps rows with a field that ends with refunds: the pane located in that tab, the tab itself", () => {
  const snap = retitled("refunds report");
  assert.deepEqual(keys(listView("panes", snap, "refunds")), ["pane:p-ref", "pane:p-dev"]);
  const view = listView("panes", snap, "refunds$");
  // "payments-api › refunds": r at 15 to s at 21.
  assert.deepEqual(view.rows.map((r) => [r.item.key, r.hits]), [["pane:p-ref", { where: [15, 16, 17, 18, 19, 20, 21] }]]);
  assert.deepEqual(keys(listView("tabs", snap, "refunds$")), ["tab:tb-refunds"]);
});

test("`^term$` keeps rows with a field that is exactly the term", () => {
  assert.deepEqual(keys(listView("all", town(), "^zsh$")), ["pane:p-cartsh", "pane:p-tf"]);
  assert.deepEqual(keys(listView("all", town(), "^zs$")), ["to-clues"]);
});

test("`'ng` keeps only rows where ng appears unbroken; plain `ng` also takes scattered letters", () => {
  assert.deepEqual(keys(listView("all", town(), "ng")), ["agent:t-cart", "tab:tb-checkout", "pane:p-ref", "agent:t-plan"]);
  const view = listView("all", town(), "'ng");
  // "fix cart rounding": n-g at 15, 16.
  assert.deepEqual(view.rows.map((r) => [r.item.key, r.hits]), [
    ["agent:t-cart", { title: [15, 16] }],
    ["tab:tb-checkout", { panes: [15, 16] }],
  ]);
});

test("`'api'` matches api only as a whole word: payments-api, not rapid; `'api` takes both", () => {
  const snap = retitled("rapid build");
  assert.deepEqual(keys(listView("all", snap, "'api'")), ["pane:p-ref", "agent:t-hooks", "space:sp-api"]);
  assert.deepEqual(keys(listView("all", snap, "'api")), ["pane:p-ref", "pane:p-dev", "agent:t-hooks", "space:sp-api"]);
  // "payments-api › refunds": a-p-i at 9, 10, 11.
  assert.deepEqual(listView("all", snap, "'api'").rows[0].hits, { where: [9, 10, 11] });
});

test("Operators keep smart case: a lowercase term ignores case, an uppercase letter makes it exact", () => {
  // "nvim README.md" names the pane and is in its tab's pane list.
  assert.deepEqual(keys(listView("all", town(), "'readme")), ["pane:p-readme", "tab:tb-guides"]);
  assert.deepEqual(keys(listView("all", town(), "'README")), ["pane:p-readme", "tab:tb-guides"]);
  assert.deepEqual(keys(listView("all", town(), "'Readme")), ["to-clues"]);
  assert.deepEqual(keys(listView("all", town(), "^Pay")), ["to-clues"]);
});

const ALL_UNTYPED = [
  "agent:t-cart", "pane:p-ref", "pane:p-dev", "agent:t-hooks", "agent:t-guide", "agent:t-plan", "agent:t-review",
  "pane:p-cartsh", "pane:p-readme", "pane:p-tf", "tab:tb-checkout", "tab:tb-guides", "space:sp-web", "space:sp-api", "space:sp-infra",
];
const without = (...gone) => ALL_UNTYPED.filter((k) => !gone.includes(k));

test("`!zsh` drops the shell panes and lights nothing; the negated term matches exactly, so `!zh` drops nothing", () => {
  const view = listView("all", town(), "!zsh");
  // checkout's tab row goes too: its panes include a shell.
  assert.deepEqual(keys(view), without("pane:p-cartsh", "pane:p-tf", "tab:tb-checkout"));
  assert.equal(view.rows.every((r) => Object.keys(r.hits).length === 0), true);
  assert.equal(view.total, 15);
  assert.deepEqual(keys(listView("all", town(), "!zh")), ALL_UNTYPED);
  // `!'zh` negates a fuzzy term, as in fzf: z-s-h holds z..h.
  assert.deepEqual(keys(listView("all", town(), "!'zh")), without("pane:p-cartsh", "pane:p-tf", "tab:tb-checkout"));
});

test("`!^pay` and `!refunds$` drop rows with a field that starts or ends so, and keep rows that hold it elsewhere", () => {
  const repay = retitled("repay dev");
  assert.deepEqual(keys(listView("all", repay, "!^pay")), without("pane:p-ref", "agent:t-hooks", "space:sp-api"));
  const report = retitled("refunds report");
  // p-ref is located in "payments-api › refunds"; p-dev is titled "refunds report".
  assert.equal(keys(listView("panes", report, "!refunds$")).includes("pane:p-dev"), true);
  assert.equal(keys(listView("panes", report, "!refunds$")).includes("pane:p-ref"), false);
  assert.equal(keys(listView("panes", report, "!refunds")).includes("pane:p-dev"), false);
});

test("A negated term drops a row when it appears in any field; only the positive terms light up", () => {
  // "review cart totals" is the review agent's name and sits in checkout's pane list.
  const view = listView("all", town(), "'cart !review");
  assert.deepEqual(view.rows.map((r) => [r.item.key, r.hits]), [["agent:t-cart", { title: [4, 5, 6, 7] }]]);
  assert.deepEqual(keys(listView("all", town(), "'cart")), ["agent:t-cart", "agent:t-review", "tab:tb-checkout"]);
});

test("A negated term leaves the tiers as the other terms set them", () => {
  assert.deepEqual(keys(listView("all", town(), "ng !zsh")), ["agent:t-cart", "pane:p-ref", "agent:t-plan"]);
});

test("`a | b` keeps rows that match either; a bar with nothing after it is ignored", () => {
  assert.deepEqual(keys(listView("all", town(), "refunds webhooks")), ["to-clues"]);
  assert.deepEqual(keys(listView("all", town(), "refunds | webhooks")), ["pane:p-ref", "agent:t-hooks"]);
  assert.deepEqual(keys(listView("all", town(), "refunds |")), ["pane:p-ref"]);
  // OR binds tighter than AND: (refunds or webhooks) and nvim.
  assert.deepEqual(keys(listView("all", town(), "refunds | webhooks 'nvim")), ["pane:p-ref"]);
});

test("An exact term puts its rows in the upper tier; in an OR group, the alternative that matched decides", () => {
  // `ng` is unbroken in "fix cart rounding", scattered in "nvim ledger.go" and "plan redis upgrade";
  // the shell panes match `'zsh` alone, which rises them above the scattered rows.
  const view = listView("all", town(), "'zsh | ng");
  assert.deepEqual(keys(view), ["agent:t-cart", "pane:p-cartsh", "pane:p-tf", "tab:tb-checkout", "pane:p-ref", "agent:t-plan"]);
  assert.deepEqual(view.rows[1].hits, { title: [0, 1, 2] });
  // refunds' pane holds `ledger` unbroken, so it rises although `ng` is scattered in it.
  const either = listView("all", town(), "ng | ledger");
  assert.deepEqual(keys(either), ["agent:t-cart", "pane:p-ref", "tab:tb-checkout", "agent:t-plan"]);
  assert.deepEqual(either.rows[1].hits, { title: [5, 6, 7, 8, 9, 10] });
});

test("`\\ ` is a literal space inside a term", () => {
  assert.deepEqual(keys(listView("all", town(), "'cart r")), ["agent:t-cart", "agent:t-review", "tab:tb-checkout"]);
  const view = listView("all", town(), "'cart\\ r");
  // "fix cart rounding": "cart r" at 4 to 9.
  assert.deepEqual(view.rows.map((r) => [r.item.key, r.hits]), [
    ["agent:t-cart", { title: [4, 5, 6, 7, 8, 9] }],
    ["tab:tb-checkout", { panes: [4, 5, 6, 7, 8, 9] }],
  ]);
});

test("An operator with nothing after it filters nothing yet", () => {
  for (const query of ["!", "'", "^", "!^"]) assert.deepEqual(keys(listView("all", town(), query)), ALL_UNTYPED, query);
});

test("All, a query nothing matches: one row offering Clues for that query, and it is selected", () => {
  const view = listView("all", town(), "zzqx");
  assert.equal(view.rows.length, 1);
  assert.equal(view.rows[0].item.kind, "to-clues");
  assert.equal(view.rows[0].item.title, 'Search Clues for "zzqx"');
  assert.equal(view.selected, 0);
});

test("All, a query that matches: no Clues row beside the matches", () => {
  const view = listView("all", town(), "api");
  assert.ok(view.rows.length > 0);
  assert.ok(view.rows.every((r) => r.item.kind !== "to-clues"));
});

test("All, nothing typed: no Clues row", () => {
  assert.ok(listView("all", town(), "").rows.every((r) => r.item.kind !== "to-clues"));
});

test("All offers no Clues row when Clues is not a category", () => {
  assert.equal(listView("all", town(), "zzqx", { cluesAvailable: false }).rows.length, 0);
});

test("The query is trimmed in the Clues row's title", () => {
  assert.equal(listView("all", town(), "  zzqx ").rows[0].item.title, 'Search Clues for "zzqx"');
});

// The header reads `count/total`: the count is what matched, so the Clues
// offer row (not a match) is not counted.
test("count is the number of matching rows: 0 for a query All turns into the Clues offer", () => {
  const miss = listView("all", town(), "zzqx");
  assert.equal(miss.rows.length, 1);
  assert.equal(miss.count, 0);
  assert.equal(miss.total, listView("all", town(), "").rows.length);
});

test("count equals the rows when they all match, typed or not", () => {
  const typed = listView("all", town(), "api");
  assert.ok(typed.rows.length > 0);
  assert.equal(typed.count, typed.rows.length);
  const open = listView("all", town(), "");
  assert.equal(open.count, open.rows.length);
  assert.equal(listView("all", town(), "zzqx", { cluesAvailable: false }).count, 0);
});

for (const category of ["spaces", "tabs", "panes", "agents"]) {
  test(`${category}, a query nothing matches: no rows, so "Nothing matches"`, () => {
    assert.equal(listView(category, town(), "zzqx").rows.length, 0);
  });
}

test("All, nothing typed: returning to an agent after a shell pane puts it back on top, and Agents' own Recent order is unchanged", () => {
  // t1 agent hooks, t2 shell cartsh, t3 hooks again, t4 shell tf (where you are now).
  const snap = town();
  let h = mru.empty();
  h = mru.record(h, { space: "sp-api", tab: "tb-hooks", pane: "p-hooks", agent: "t-hooks" }, 1000);
  h = mru.record(h, { space: "sp-web", tab: "tb-checkout", pane: "p-cartsh", agent: null }, 2000);
  h = mru.record(h, { space: "sp-api", tab: "tb-hooks", pane: "p-hooks", agent: "t-hooks" }, 3000);
  h = mru.record(h, { space: "sp-infra", tab: "tb-tf", pane: "p-tf", agent: null }, 4000);
  snap.history = h;
  snap.focused = { ...snap.focused, space: "sp-infra", tab: "tb-tf", pane: "p-tf", terminal: "t-tf", agent: null };
  for (const a of snap.agents) a.focused = false;

  const all = listView("all", snap, "");
  assert.deepEqual(keys(all).slice(0, 3), ["pane:p-tf", "agent:t-hooks", "pane:p-cartsh"]);
  assert.equal(all.selected, 1);

  assert.deepEqual(keys(listView("agents", snap, "")).slice(0, 2), ["agent:t-hooks", "agent:t-guide"]);
});

test("Tabs and All, typed: a folder finds the tab that shows it", () => {
  const snap = town();
  assert.deepEqual(keys(listView("tabs", snap, "code/docs")), ["tab:tb-guides"]);
  assert.ok(keys(listView("all", snap, "code/docs")).includes("tab:tb-guides"));
});

test("the columns fit every row the category lists, whatever is typed: a query narrows the rows, not what the widths fit", () => {
  const snap = town();
  const fits = (view) => view.fitTo.map((i) => i.key).sort();
  const untyped = listView("panes", snap, "");
  assert.deepEqual(fits(untyped), keys(untyped).sort());
  const typed = listView("panes", snap, "nvim");
  assert.ok(typed.rows.length < untyped.rows.length, "the query narrows the rows");
  assert.deepEqual(fits(typed), fits(untyped));
  // All, a query nothing matches: still every row, not the row offering Clues.
  assert.deepEqual(fits(listView("all", snap, "zzzz")), fits(listView("all", snap, "")));
});

// Pane name rule (#28): a title counts without the status mark in front of it,
// and not at all when it is only a folder, the program's own name, or a
// shell's user@host prompt.

const SSH = program("ssh", "ssh");

/** town() with the cart agent's title (and the shell pane's title and program) set. */
function titled({ agent, shell, shellProgram } = {}) {
  const snap = town();
  if (agent !== undefined) snap.agents.find((a) => a.address === "t-cart").title = agent;
  const sh = snap.panes.find((p) => p.pane === "p-cartsh");
  if (shell !== undefined) sh.title = shell;
  if (shellProgram !== undefined) sh.program = shellProgram;
  return snap;
}
/** The highlights a row would draw: the fields it shows, not a branch, a raw title or the like. */
const drawn = (hits) => Object.keys(hits).filter((k) => ["title", "where", "panes", "path", "detail"].includes(k));
const agentName = (snap) => itemOf(listView("agents", snap, ""), "agent:t-cart").title;
const shellName = (snap) => itemOf(listView("panes", snap, ""), "pane:p-cartsh").title;

test("a status mark followed by whitespace is dropped, whatever the mark", () => {
  assert.equal(agentName(titled({ agent: "⠐ Fix cart rounding" })), "Fix cart rounding");
  assert.equal(agentName(titled({ agent: "✳ Fix cart rounding" })), "Fix cart rounding");
  assert.equal(agentName(titled({ agent: "🚀 deploy" })), "deploy");
  assert.equal(agentName(titled({ agent: "⠐   spaced out" })), "spaced out");
  assert.equal(agentName(titled({ agent: "✳ Claude Code" })), "Claude Code");
});

test("a title's own punctuation stays: tags, issue numbers, a mark with no space after it", () => {
  assert.equal(agentName(titled({ agent: "[WIP] fix cart" })), "[WIP] fix cart");
  assert.equal(agentName(titled({ agent: "#123 fix" })), "#123 fix");
  assert.equal(agentName(titled({ agent: "⠐Fix" })), "⠐Fix");
});

test("a title that is only a folder, an address, the program's name or a shell's prompt is not used; the next name in line is", () => {
  const cases = [
    ["~/code/payments-api", "Claude Code"],
    ["/srv/app", "Claude Code"],
    ["C:\\Users\\me", "Claude Code"],
    ["⠐ ~/code/payments-api", "Claude Code"],
    ["", "Claude Code"],
    ["⠐ ", "Claude Code"],
    ["t-cart", "Claude Code"],
    ["claude", "Claude Code"],
    ["CLAUDE CODE", "Claude Code"],
    ["✳ claude code", "Claude Code"],
  ];
  for (const [title, name] of cases) assert.equal(agentName(titled({ agent: title })), name, JSON.stringify(title));
  // a Windows-looking name that is not a drive path stays
  assert.equal(agentName(titled({ agent: "C: build" })), "C: build");
});

test("a shell titled with its user@host prompt goes by its program; an ssh pane keeps its title", () => {
  assert.equal(shellName(titled({ shell: "user@host: ~/code/x" })), "zsh");
  assert.equal(shellName(titled({ shell: "Zsh" })), "zsh");
  assert.equal(shellName(titled({ shell: "deploy@db1: ~", shellProgram: SSH })), "deploy@db1: ~");
  // an agent is not a shell: an @ in its title is kept
  assert.equal(agentName(titled({ agent: "mail ann@example.com" })), "mail ann@example.com");
});

test("the order is the agent's title, else the title its program set, else its program, else its folder, else the mod", () => {
  const snap = titled({ agent: "~/code/payments-api" });
  // the agent's title is unusable, so the pane's own title is next
  snap.panes.find((p) => p.pane === "p-cart").title = "⠐ fix cart rounding";
  assert.equal(agentName(snap), "fix cart rounding");
  // Herdr doesn't know the program: the folder, once the title is unusable
  const snap2 = titled({ shell: "~/code/storefront", shellProgram: null });
  assert.equal(shellName(snap2), "storefront");
  // a mod's pane has no terminal: its mod
  const snap3 = town();
  Object.assign(snap3.panes.find((p) => p.pane === "p-cartsh"), { terminal: null, title: "", program: null, mod: "tracker" });
  assert.equal(shellName(snap3), "tracker");
});

test("one pane has one name on Panes, Agents, All, and in an unnamed tab's pane list", () => {
  const snap = unnamedCheckout();
  snap.agents.find((a) => a.address === "t-cart").title = "⠐ Fix cart rounding";
  snap.agents.find((a) => a.address === "t-review").title = "~/code/storefront";
  snap.panes.find((p) => p.pane === "p-cartsh").title = "me@box: ~/code/storefront";
  for (const category of ["agents", "all"]) {
    const view = listView(category, snap, "");
    assert.equal(itemOf(view, "agent:t-cart").title, "Fix cart rounding", category);
    assert.equal(itemOf(view, "agent:t-review").title, "Claude Code", category);
  }
  for (const category of ["panes", "all"]) {
    assert.equal(itemOf(listView(category, snap, ""), "pane:p-cartsh").title, "zsh", category);
  }
  assert.equal(itemOf(listView("panes", snap, ""), "pane:p-cart").title, "Fix cart rounding");
  const tab = itemOf(listView("tabs", snap, ""), "tab:tb-checkout");
  assert.equal(tab.paneList, "Fix cart rounding · Claude Code · zsh");
  assert.deepEqual(tab.panes.map((p) => p.title), ["Fix cart rounding", "Claude Code", "zsh"]);
});

test("the name column is fitted to the cleaned names", () => {
  const view = listView("agents", titled({ agent: "⠐ Fix cart rounding" }), "");
  assert.equal(view.fitTo.some((i) => i.title === "Fix cart rounding"), true);
  assert.equal(view.fitTo.some((i) => i.title.startsWith("⠐")), false);
});

test("a title that is not the name stays searchable and lights nothing", () => {
  const snap = titled({ agent: "~/code/zephyr-api", shell: "user@host: ~", shellProgram: ZSH });
  const agents = listView("agents", snap, "zephyr");
  assert.deepEqual(keys(agents), ["agent:t-cart"]);
  assert.deepEqual(drawn(agents.rows[0].hits), []);
  assert.equal(agents.rows[0].item.title, "Claude Code");
  const panes = listView("panes", snap, "host");
  assert.deepEqual(keys(panes), ["pane:p-cartsh"]);
  assert.deepEqual(drawn(panes.rows[0].hits), []);
  assert.deepEqual(keys(listView("all", snap, "zephyr")).includes("agent:t-cart"), true);
  assert.deepEqual(keys(listView("agents", snap, "nomatchterm")), []);
});

test("a status mark is searchable too, and lights nothing", () => {
  const view = listView("agents", titled({ agent: "⠐ Fix cart rounding" }), "⠐");
  assert.deepEqual(keys(view), ["agent:t-cart"]);
  assert.deepEqual(drawn(view.rows[0].hits), []);
});

test("a term in both the name and the raw title lights the name", () => {
  const view = listView("agents", titled({ agent: "⠐ Fix cart rounding" }), "fix");
  assert.deepEqual(view.rows[0].hits, { title: [0, 1, 2] });
});

test("a hidden title holding the term unbroken puts its row in the unbroken tier", () => {
  const snap = town();
  snap.agents.find((a) => a.address === "t-hooks").title = "zoo e brass"; // z, e, b, r, a: scattered
  snap.agents.find((a) => a.address === "t-review").title = "~/code/zebra-feed"; // shown as "Claude Code"
  const view = listView("agents", snap, "zebra");
  // blocked t-hooks would lead the never-focused rows; the unbroken match goes first
  assert.deepEqual(keys(view), ["agent:t-review", "agent:t-hooks"]);
  // control: with the term unbroken in neither, the order is the untyped one
  snap.agents.find((a) => a.address === "t-review").title = "~/code/zeb-ra-feed";
  assert.deepEqual(keys(listView("agents", snap, "zebra")), ["agent:t-hooks", "agent:t-review"]);
});

test("a shell keeps a title that only has an @ in it; one shaped like a prompt reads as the program", () => {
  assert.equal(shellName(titled({ shell: 'git commit -m "fix a@b"' })), 'git commit -m "fix a@b"');
  assert.equal(shellName(titled({ shell: "user@host: ~/code/x" })), "zsh");
  assert.equal(shellName(titled({ shell: "me@mac:~/code/x" })), "zsh");
  assert.equal(shellName(titled({ shell: "deploy@db1: ~", shellProgram: SSH })), "deploy@db1: ~");
});

test("an agent's pane left titled with a shell prompt reads as the agent's program", () => {
  const snap = titled({ agent: "~/code/storefront" });
  snap.panes.find((p) => p.pane === "p-cart").title = "me@mac: ~/code/storefront";
  assert.equal(agentName(snap), "Claude Code");
  assert.equal(itemOf(listView("panes", snap, ""), "pane:p-cart").title, "Claude Code");
  // an agent's own title shaped like a prompt is not used either
  assert.equal(agentName(titled({ agent: "me@mac: ~/code/storefront" })), "Claude Code");
  // control: an agent's title with an @ that is no prompt stays
  assert.equal(agentName(titled({ agent: "mail ann@example.com" })), "mail ann@example.com");
});

test("an agent whose own program is unknown goes by its pane's program, so Agents and Panes agree", () => {
  const snap = titled({ agent: "~/code/storefront" });
  snap.agents.find((a) => a.address === "t-cart").program = null;
  assert.equal(agentName(snap), "Claude Code");
  assert.equal(itemOf(listView("panes", snap, ""), "pane:p-cart").title, "Claude Code");
  assert.equal(itemOf(listView("all", snap, ""), "agent:t-cart").title, "Claude Code");
});

test("Tabs: a pane's hidden title finds its tab and lights nothing", () => {
  const snap = titled({ agent: "~/code/zephyr-api" });
  const view = listView("tabs", snap, "zephyr");
  assert.deepEqual(keys(view), ["tab:tb-checkout"]);
  assert.deepEqual(drawn(view.rows[0].hits), []);
  assert.deepEqual(keys(listView("tabs", snap, "nomatchterm")), []);
});

test("Tabs: a hidden title holding the term unbroken puts its tab in the unbroken tier", () => {
  const snap = town();
  snap.panes.find((p) => p.pane === "p-ref").title = "zoo e brass"; // refunds: z, e, b, r, a scattered, and shown
  snap.agents.find((a) => a.address === "t-hooks").title = "~/code/zebra-feed"; // webhooks: hidden
  // refunds was focused, webhooks never: the unbroken match still goes first
  assert.deepEqual(keys(listView("tabs", snap, "zebra")), ["tab:tb-hooks", "tab:tb-refunds"]);
  // control: with the term unbroken in neither, recency decides
  snap.agents.find((a) => a.address === "t-hooks").title = "~/code/zeb-ra-feed";
  assert.deepEqual(keys(listView("tabs", snap, "zebra")), ["tab:tb-refunds", "tab:tb-hooks"]);
});

// The Filter (#49): conditions on Status and Kind limit what All lists before
// the query. A condition is { dim, value }: a status or a kind.

const status = (value) => ({ dim: "status", value });
const kind = (value) => ({ dim: "kind", value });
/** The rows the Filter leaves: every row but the pinned previous place (#53), which has tests of its own. */
const left = (view) => view.rows.filter((r) => !r.pinned).map((r) => r.item.key);
const pinnedKeys = (view) => view.rows.filter((r) => r.pinned).map((r) => r.item.key);

test("All under a Status condition keeps the rows with that status of their own, in the untyped order; the total counts them", () => {
  const view = listView("all", town(), "", { conditions: [status("working")] });
  assert.deepEqual(left(view), ["agent:t-cart", "agent:t-plan", "tab:tb-checkout", "space:sp-web", "space:sp-infra"]);
  assert.equal(view.count, 5);
  assert.equal(view.total, 5);
});

test("a row with no status of its own passes no Status condition, whatever its tab or space holds", () => {
  // p-cartsh sits in the working checkout tab, in the working storefront space.
  const all = [status("blocked"), status("done"), status("working"), status("idle")];
  const view = listView("all", town(), "", { conditions: all });
  for (const bare of ["pane:p-ref", "pane:p-dev", "pane:p-cartsh", "pane:p-readme", "pane:p-tf"]) {
    assert.equal(left(view).includes(bare), false, bare);
  }
  assert.equal(view.total, 10);
});

test("All under a Kind condition keeps the rows of that kind", () => {
  assert.deepEqual(left(listView("all", town(), "", { conditions: [kind("tab")] })), ["tab:tb-checkout", "tab:tb-guides"]);
});

test("conditions in one dimension keep a row that meets any of them; conditions in different dimensions must all be met", () => {
  const either = listView("all", town(), "", { conditions: [status("blocked"), status("done")] });
  assert.deepEqual(left(either), ["agent:t-hooks", "agent:t-guide", "tab:tb-guides", "space:sp-api"]);
  const both = listView("all", town(), "", { conditions: [status("blocked"), kind("agent"), status("done")] });
  assert.deepEqual(left(both), ["agent:t-hooks", "agent:t-guide"]);
  assert.equal(both.total, 2);
});

test("typed inside a Filter: the query searches only what the Filter leaves, in the two tiers, and reads n/total against it", () => {
  // `ng` is unbroken in "fix cart rounding" (the agent, and checkout's pane list),
  // scattered in "plan redis upgrade", and scattered in refunds' pane, which has no status.
  const view = listView("all", town(), "ng", { conditions: [status("working")] });
  assert.deepEqual(keys(view), ["agent:t-cart", "tab:tb-checkout", "agent:t-plan"]);
  assert.equal(view.count, 3);
  assert.equal(view.total, 5);
});

test("a Filter and a query that matches nothing: no rows, and no row offering Clues", () => {
  const view = listView("all", town(), "zzz", { conditions: [kind("tab")] });
  assert.deepEqual(keys(view), []);
  assert.equal(view.count, 0);
  assert.equal(view.total, 2);
});

test("a Filter that leaves nothing else: the pinned previous place is the only row, and the count and the total read 0", () => {
  const view = listView("all", town(), "", { conditions: [status("idle"), kind("tab")] });
  assert.deepEqual(keys(view), ["pane:p-ref"]);
  assert.deepEqual(pinnedKeys(view), ["pane:p-ref"]);
  assert.equal(view.selected, 0);
  assert.equal(view.count, 0);
  assert.equal(view.total, 0);
});

test("the columns fit what All lists without the Filter, so applying one does not move them", () => {
  const snap = town();
  const fits = (view) => view.fitTo.map((i) => i.key).sort();
  assert.deepEqual(fits(listView("all", snap, "", { conditions: [kind("space")] })), fits(listView("all", snap, "")));
  assert.deepEqual(fits(listView("all", snap, "plan", { conditions: [status("done")] })), fits(listView("all", snap, "")));
});

test("only All takes a Filter: every other category lists what it lists without one", () => {
  for (const category of ["spaces", "tabs", "panes", "agents"]) {
    const without = listView(category, town(), "");
    const under = listView(category, town(), "", { conditions: [status("blocked"), kind("tab")] });
    assert.deepEqual(keys(under), keys(without), category);
    assert.equal(under.total, without.total, category);
  }
});

// Space (#50): a condition on the space a row lives in, by its id, or
// "here", which stands for the space you are in whenever the list is built.
const space = (value) => ({ dim: "space", value });
const here = space(HERE);

test("All under a Space condition keeps the rows that live in that space, the space's own row included", () => {
  const view = listView("all", town(), "", { conditions: [space("sp-api")] });
  assert.deepEqual(left(view), ["pane:p-ref", "agent:t-hooks", "space:sp-api"]);
  assert.equal(view.total, 3);
});

test("several Space conditions keep the rows in any of those spaces; with another dimension, both must hold", () => {
  const either = listView("all", town(), "", { conditions: [space("sp-api"), space("sp-docs")] });
  assert.deepEqual(left(either), ["pane:p-ref", "agent:t-hooks", "agent:t-guide", "pane:p-readme", "tab:tb-guides", "space:sp-api"]);
  const agentsThere = listView("all", town(), "", { conditions: [space("sp-api"), kind("agent"), space("sp-docs")] });
  assert.deepEqual(left(agentsThere), ["agent:t-hooks", "agent:t-guide"]);
});

test("a linked worktree is its own space: its main checkout's condition leaves it out, and its own keeps only it", () => {
  const snap = town();
  snap.worktrees = new Map([["sp-infra", { linked: true, main: "sp-docs", repo: "docs", branch: "feat" }]]);
  assert.deepEqual(left(listView("all", snap, "", { conditions: [space("sp-docs")] })), ["agent:t-guide", "pane:p-readme", "tab:tb-guides"]);
  assert.deepEqual(left(listView("all", snap, "", { conditions: [space("sp-infra")] })), ["agent:t-plan", "pane:p-tf", "space:sp-infra"]);
});

test("here keeps the rows of the space you are in, and the same condition follows you to another space", () => {
  const snap = town();
  assert.deepEqual(left(listView("all", snap, "", { conditions: [here] })), [
    "agent:t-cart", "pane:p-dev", "agent:t-review", "pane:p-cartsh", "tab:tb-checkout", "space:sp-web",
  ]);
  snap.focused = { space: "sp-infra", tab: "tb-tf", pane: "p-tf", terminal: "t-tf", shown: null, agent: null, cwd: "/srv/infra" };
  assert.deepEqual(left(listView("all", snap, "", { conditions: [here] })), ["agent:t-plan", "pane:p-tf", "space:sp-infra"]);
});

test("here is one more space among the Space conditions, and another dimension still has to hold", () => {
  assert.deepEqual(left(listView("all", town(), "", { conditions: [here, space("sp-api"), status("working")] })), [
    "agent:t-cart", "tab:tb-checkout", "space:sp-web",
  ]);
});

// The pinned row (#53) under Space conditions: the previous place is
// checked against the same conditions, "here" resolved the same way.
test("a Space condition that leaves the previous place out pins it first; here does too", () => {
  // town(): you are in storefront; before it you were in refunds' pane, in payments-api.
  for (const conditions of [[space("sp-web")], [here]]) {
    const view = listView("all", town(), "", { conditions });
    assert.deepEqual(pinnedKeys(view), ["pane:p-ref"], JSON.stringify(conditions));
    assert.equal(view.rows[view.selected].item.key, "pane:p-ref");
  }
});

test("when the previous place is in the space you are in, here leaves it in and nothing is pinned", () => {
  // Back to dev-server's pane just before checkout's agent: both are in storefront.
  const snap = town();
  snap.history = mru.record(snap.history, { space: "sp-web", tab: "tb-dev", pane: "p-dev", agent: null }, 2500);
  snap.history = mru.record(snap.history, { space: "sp-web", tab: "tb-checkout", pane: "p-cart", agent: "t-cart" }, 3500);
  const view = listView("all", snap, "", { conditions: [here] });
  assert.deepEqual(pinnedKeys(view), []);
  assert.equal(view.rows[view.selected].item.key, "pane:p-dev");
  assert.equal(view.rows.filter((r) => r.item.key === "pane:p-dev").length, 1, "listed once");
});

// The `previous` tag: with nothing typed, the row Enter goes back to says
// so, in every category, so a `⌘E` `⏎` pressed without looking can be seen.
const previousKeys = (view) => view.rows.filter((r) => r.previous).map((r) => r.item.key);

// town(): you are in checkout's agent; before it you were in refunds' pane.
const PREVIOUS = {
  all: "pane:p-ref", spaces: "space:sp-api", tabs: "tab:tb-refunds", panes: "pane:p-ref",
  // no other agent was ever focused, so the blocked one leads the rest
  agents: "agent:t-hooks",
};

for (const [category, key] of Object.entries(PREVIOUS)) {
  test(`${category}, nothing typed: exactly one row is previous, the one the list opens on`, () => {
    const view = listView(category, town(), "");
    assert.deepEqual(previousKeys(view), [key]);
    assert.equal(view.rows[view.selected].item.key, key);
  });
}

test("no row is previous once a query is typed, even the one it selects; clearing the query brings the tag back", () => {
  // `refunds` matches refunds' pane, the place you were before
  for (const category of ["all", "tabs", "panes"]) {
    const typed = listView(category, town(), "refunds");
    assert.ok(typed.rows.some((r) => r.item.key === PREVIOUS[category]), category);
    assert.deepEqual(previousKeys(typed), [], category);
    assert.deepEqual(previousKeys(listView(category, town(), "")), [PREVIOUS[category]], category);
  }
  assert.deepEqual(previousKeys(listView("all", town(), "   ")), [PREVIOUS.all], "only spaces is nothing typed");
});

// The `current` tag needs no flag of its own: a row is where you are now.
test("All, typed or not: where you are is the agent, its tab's row and its space's row", () => {
  const current = (view) => view.rows.filter((r) => r.item.current).map((r) => r.item.key);
  assert.deepEqual(current(listView("all", town(), "")), ["agent:t-cart", "tab:tb-checkout", "space:sp-web"]);
  assert.deepEqual(current(listView("all", town(), "store")), ["agent:t-cart", "tab:tb-checkout", "space:sp-web"]);
});

// The pinned row (#53): `⌘E` `⏎` is pressed without looking, so a Filter
// left applied must not send it somewhere else. When the Filter leaves the
// previous place out and nothing is typed, that row comes first anyway.
// The previous place is the first row of All's untyped, unfiltered order
// that is not where you are.

test("a Filter that leaves the previous place out, nothing typed: that row comes first, pinned, previous and selected, outside the count and the total", () => {
  // town(): the previous place is refunds' pane, which has no status of its own.
  const view = listView("all", town(), "", { conditions: [status("working")] });
  assert.deepEqual(keys(view), ["pane:p-ref", "agent:t-cart", "agent:t-plan", "tab:tb-checkout", "space:sp-web", "space:sp-infra"]);
  assert.deepEqual(pinnedKeys(view), ["pane:p-ref"]);
  assert.deepEqual(previousKeys(view), ["pane:p-ref"]);
  assert.equal(view.selected, 0);
  assert.equal(view.count, 5);
  assert.equal(view.total, 5);
});

test("the pinned row is the previous place itself: opening it goes there, as its row does without a Filter", () => {
  const snap = town();
  const pinned = listView("all", snap, "", { conditions: [kind("agent")] }).rows[0];
  const unfiltered = listView("all", snap, "");
  assert.equal(pinned.pinned, true);
  assert.deepEqual(pinned.item, unfiltered.rows[unfiltered.selected].item);
  assert.deepEqual(pinned.item.actions, [["tab.select", { id: "tb-refunds" }], ["pane.focus", { pane: "p-ref" }]]);
});

test("typing removes the pinned row, and clearing the query brings it back", () => {
  // `ng` matches refunds' pane by scattered letters, but under the Filter only working rows count.
  const typed = listView("all", town(), "ng", { conditions: [status("working")] });
  assert.deepEqual(pinnedKeys(typed), []);
  assert.equal(keys(typed).includes("pane:p-ref"), false);
  assert.deepEqual(pinnedKeys(listView("all", town(), "", { conditions: [status("working")] })), ["pane:p-ref"]);
  assert.deepEqual(pinnedKeys(listView("all", town(), "   ", { conditions: [status("working")] })), ["pane:p-ref"], "only spaces is nothing typed");
});

test("when the previous place passes the Filter there is no pinned row, and it opens on that place as an unfiltered open does", () => {
  const snap = town();
  const view = listView("all", snap, "", { conditions: [kind("pane")] });
  const unfiltered = listView("all", snap, "");
  assert.deepEqual(pinnedKeys(view), []);
  // refunds' pane was focused after dev-server's; the others never were.
  assert.deepEqual(keys(view), ["pane:p-ref", "pane:p-dev", "pane:p-cartsh", "pane:p-readme", "pane:p-tf"]);
  assert.equal(view.rows[view.selected].item.key, "pane:p-ref");
  assert.equal(unfiltered.rows[unfiltered.selected].item.key, "pane:p-ref");
  assert.deepEqual(previousKeys(view), ["pane:p-ref"]);
  assert.equal(view.count, 5);
});

test("with no previous place there is no pinned row, even when the Filter leaves out where you are", () => {
  assert.deepEqual(keys(listView("all", alone(), "")), ["pane:p-only"], "All lists only where you are");
  const view = listView("all", alone(), "", { conditions: [status("blocked")] });
  assert.deepEqual(keys(view), []);
  assert.equal(view.count, 0);
});

test("with no Filter no row is pinned, in any category; other categories pin nothing under All's Filter either", () => {
  for (const category of ["all", "spaces", "tabs", "panes", "agents"]) {
    assert.deepEqual(pinnedKeys(listView(category, town(), "")), [], category);
    assert.deepEqual(pinnedKeys(listView(category, town(), "", { conditions: [] })), [], category);
  }
  for (const category of ["spaces", "tabs", "panes", "agents"]) {
    assert.deepEqual(pinnedKeys(listView(category, town(), "", { conditions: [status("idle"), kind("tab")] })), [], category);
  }
});

test("when every row is where you are, the list opens on the first and no row is previous", () => {
  // world() has one agent; you are in it
  const snap = world();
  snap.agents[0].focused = true;
  const view = listView("agents", snap, "");
  assert.deepEqual(keys(view), ["agent:t1"]);
  assert.equal(view.rows[0].item.current, true);
  assert.equal(view.selected, 0);
  assert.deepEqual(previousKeys(view), []);
});
