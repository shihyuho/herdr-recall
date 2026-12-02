// Contract: how a row of chips wraps in the Filter's panel under the
// header, worked out from text widths, since Herdr gives a mod no way to
// measure what it drew. Each chip gets its line and its horizontal middle,
// which is what moving the frame a line up or down needs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chipRows, expandedChips, expandedLeads, flowChips, panelChips, pickerChips } from "../mods/recall/lib/chipflow.js";
import { expanded } from "../mods/recall/lib/filter.js";
import { metricsFor } from "../mods/recall/lib/textwidth.js";

test("chips fill a line left to right, gap between them, and one that does not fit starts the next line at the left", () => {
  assert.deepEqual(flowChips([40, 60, 30, 50], 120, 6), [
    { line: 0, x: 0, width: 40, mid: 20 },
    { line: 0, x: 46, width: 60, mid: 76 },
    { line: 1, x: 0, width: 30, mid: 15 },
    { line: 1, x: 36, width: 50, mid: 61 },
  ]);
});

test("a chip that fills the room exactly fits; one wider than the room sits alone on its line", () => {
  assert.deepEqual(flowChips([50, 64], 120, 6).map((c) => c.line), [0, 0]);
  assert.deepEqual(flowChips([30, 200, 30], 120, 6).map((c) => c.line), [0, 1, 2]);
  assert.deepEqual(flowChips([], 120, 6), []);
});

test("the picker wraps space names where their drawn width says, in the menu's width less its padding and the line's label", () => {
  // "mmmm" in Geist at 12px: 4 × 0.867 × 12 × 1.02 = 42.4, so 43 + 1 = 44px of
  // text, and 8px padding and a 1px border a side make a 62px chip. Three of
  // them and two 6px gaps take 198px. The menu is the list's width less 1px
  // (it starts past the rail's border), 12px padding a side, the 54px label
  // and its 6px gap: 85px in all.
  const names = ["mmmm", "mmmm", "mmmm", "mmmm"];
  const geist = metricsFor(null);
  assert.deepEqual(pickerChips(names, 283, geist).map((c) => c.line), [0, 0, 0, 1]);
  assert.deepEqual(pickerChips(names, 282, geist).map((c) => c.line), [0, 0, 1, 1]);
  assert.deepEqual(pickerChips(names, 283, geist).map((c) => c.mid), [31, 99, 167, 31]);
});

test("the expanded view starts each dimension on a line of its own and wraps within it, numbering the lines down the whole view", () => {
  // The same 62px chips in the same 198px room: three to a line.
  const geist = metricsFor(null);
  const chips = expandedChips([["mmmm", "mmmm"], ["mmmm", "mmmm", "mmmm", "mmmm"], ["mmmm"]], 283, geist);
  assert.deepEqual(chips.map((c) => c.line), [0, 0, 1, 1, 1, 2, 3]);
  assert.deepEqual(chips.map((c) => c.mid), [31, 99, 31, 99, 167, 31, 31]);
  assert.deepEqual(expandedChips([], 283, geist), []);
});

test("the panel's chips are the picker's spaces while picking, the expanded view's conditions while expanded, and none otherwise", () => {
  // Four spaces named "mmmm": the same 62px chips in the same 198px room, three to a line.
  const geist = metricsFor(null);
  const where = { spaces: ["sp-a", "sp-b", "sp-c", "sp-d"].map((id) => ({ id, name: "mmmm" })), here: null };
  const spaces = where.spaces.map(({ id }) => ({ dim: "space", value: id }));
  const agent = { dim: "kind", value: "agent" };
  const lines = (filter) => panelChips(filter, where, 283, geist).map((c) => c.line);
  assert.deepEqual(lines({ conditions: [], mode: "picking", pick: { name: "", at: 0 } }), [0, 0, 0, 1]);
  assert.deepEqual(lines({ conditions: [...spaces, agent], mode: "expanded", framed: agent }), [0, 1, 1, 1, 2], "Kind first, then Space");
  assert.deepEqual(lines({ conditions: [...spaces, agent], mode: "menu" }), []);
  assert.deepEqual(lines({ conditions: [...spaces, agent], mode: "none" }), []);
});

test("the drawers draw the chips in rows by the lines laid out for them, each row knowing which chip it starts with", () => {
  const layout = [{ line: 0 }, { line: 0 }, { line: 1 }, { line: 3 }];
  assert.deepEqual(chipRows(["a", "b", "c", "d"], layout), [
    { first: 0, chips: ["a", "b"] },
    { first: 2, chips: ["c"] },
    { first: 3, chips: ["d"] },
  ], "a line with no chip on it draws no row");
  // Before the navigator has laid them out, every chip is on the top line.
  assert.deepEqual(chipRows(["a", "b"], undefined), [{ first: 0, chips: ["a", "b"] }]);
  assert.deepEqual(chipRows([], layout), []);
});

test("the expanded view's rows are led by their dimension's name on its first row, and by nothing on the rows it wraps onto", () => {
  // As above: four 62px Space chips, three to a line, under Status's and Kind's one each.
  const geist = metricsFor(null);
  const where = { spaces: ["sp-a", "sp-b", "sp-c", "sp-d"].map((id) => ({ id, name: "mmmm" })), here: null };
  const filter = {
    conditions: [{ dim: "status", value: "blocked" }, ...where.spaces.map(({ id }) => ({ dim: "space", value: id })), { dim: "kind", value: "agent" }],
    mode: "expanded",
  };
  const lines = expanded(filter, where);
  const leads = expandedLeads(lines);
  assert.deepEqual(leads, ["Status", "Kind", "Space", "", "", ""]);
  const rows = chipRows(lines.flatMap((line) => line.chips), panelChips(filter, where, 283, geist));
  assert.deepEqual(rows.map((row) => [leads[row.first], row.chips.map((c) => c.value)]), [
    ["Status", ["blocked"]],
    ["Kind", ["agent"]],
    ["Space", ["sp-a", "sp-b", "sp-c"]],
    ["", ["sp-d"]],
  ]);
  assert.deepEqual(expandedLeads([]), []);
});
