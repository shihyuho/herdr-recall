// Contract: the landing page's demo shows what its copy promises. Each "Try
// it" button on site/index.html names a category and a query, and the
// Filter's also a Filter; these are the rows a visitor sees for them, from
// site/world.js run through the mod's own listView. A change to lib/ or to the demo world that breaks a promise
// the page makes turns one of these red.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { listView } from "../mods/recall/lib/listview.js";
import { createWorld, focusPane, tryFilter } from "../site/world.js";

const titles = (view) => view.rows.map((r) => r.item.title);
const selectedTitle = (view) => view.rows[view.selected]?.item.title;

test("Agents opens on the agent before the one you're in, so Enter goes back", () => {
  const { snap, clueData } = createWorld();
  const view = listView("agents", snap, "", { clueData });
  assert.equal(selectedTitle(view), "Plan the Redis upgrade");
});

test("after going there, Agents opens on where you came from", () => {
  const { snap, clueData } = createWorld();
  const there = focusPane(snap, "p-plan", 5000);
  const view = listView("agents", there, "", { clueData });
  assert.equal(selectedTitle(view), "Fix cart rounding");
});

test("Priority puts the agent that needs you first", () => {
  const { snap, clueData } = createWorld();
  const view = listView("agents", snap, "", { clueData, agentSort: "priority" });
  assert.equal(titles(view)[0], "Add partial refunds");
  assert.equal(view.rows[0].item.status, "blocked");
});

test("red puts the unbroken match above the scattered ones, each in recent order", () => {
  const { snap, clueData } = createWorld();
  const view = listView("agents", snap, "red", { clueData });
  assert.deepEqual(titles(view), [
    "Plan the Redis upgrade",
    "Retry failed webhooks",
    "Document the refunds API",
    "Add partial refunds",
  ]);
  assert.equal(view.total, 5);
});

test("port 5173 finds the pane that started the dev server", () => {
  const { snap, clueData } = createWorld();
  const view = listView("clues", snap, "port 5173", { clueData });
  assert.deepEqual(view.rows.map((r) => [r.item.clue, r.item.where]), [["port", "storefront › dev-server"]]);
});

test("^pay on All keeps only what lives in payments-api", () => {
  const { snap, clueData } = createWorld();
  const view = listView("all", snap, "^pay", { clueData });
  assert.deepEqual(view.rows.map((r) => `${r.item.crumb}${r.item.title}`), [
    "payments-api › webhooks › Retry failed webhooks",
    "payments-api › refunds › Add partial refunds",
    "payments-api › refunds › nvim ledger.go",
    "payments-api › refunds",
    "payments-api",
  ]);
});

// The Filter rule's "Try it" button names its Filter in data-filter; the
// demo applies it on All with nothing typed, as the page says it does.
const page = readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
const filterButton = () => {
  const m = /<button[^>]*\bdata-filter="([^"]*)"[^>]*>/.exec(page);
  assert.ok(m, "site/index.html has no Try it button with data-filter");
  return { spec: m[1], cat: /\bdata-cat="([^"]*)"/.exec(m[0])?.[1], q: /\bdata-q="([^"]*)"/.exec(m[0])?.[1] };
};

test("the Filter's Try it keeps only what needs you, with where you came from pinned first", () => {
  const { snap, clueData } = createWorld();
  const { spec, cat, q } = filterButton();
  assert.equal(cat, "all");
  const view = listView(cat, snap, q ?? "", { clueData, conditions: tryFilter(spec) });
  assert.deepEqual(view.rows.map((r) => [`${r.item.crumb}${r.item.title}`, Boolean(r.pinned), Boolean(r.previous)]), [
    ["infra › terraform › Plan the Redis upgrade", true, true],
    ["payments-api › refunds › Add partial refunds", false, false],
    ["payments-api › refunds", false, false],
    ["payments-api", false, false],
  ]);
  assert.equal(view.rows[view.selected].item.title, "Plan the Redis upgrade");
  assert.equal(view.count, 3);
  assert.equal(view.total, 3);
});

test("a Try it Filter names each condition as dim:value, here by that word", () => {
  assert.deepEqual(tryFilter("status:blocked, kind:agent,space:here"), [
    { dim: "status", value: "blocked" },
    { dim: "kind", value: "agent" },
    { dim: "space", value: "@here" },
  ]);
});
