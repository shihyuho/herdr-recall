// Contract: how large the dialog is drawn against its design, and in which
// font: Herdr's interface text size unless recall.json asks for another.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fade, pickFont, textScale } from "../mods/recall/lib/look.js";

test("no size asked for: the dialog follows Herdr's interface text size, as designed at 13px", () => {
  assert.equal(textScale(null, 13), 1);
  assert.equal(textScale(null, 19.5), 1.5);
  assert.equal(textScale(null, 26), 2);
});

test("a size asked for wins over Herdr's", () => {
  assert.equal(textScale(19.5, 13), 1.5);
  assert.equal(textScale(26, 39), 2);
  assert.equal(textScale(13, 26), 1);
});

test("the dialog is never drawn below half or above three times its design, the range of Herdr's zoom", () => {
  assert.equal(textScale(4, 13), 0.5);
  assert.equal(textScale(200, 13), 3);
  assert.equal(textScale(null, 1), 0.5);
  assert.equal(textScale(null, 100), 3);
});

test("when Herdr reports no usable interface text size, the dialog is drawn as designed", () => {
  assert.equal(textScale(null, undefined), 1);
  assert.equal(textScale(null, "26"), 1);
  assert.equal(textScale(null, 0), 1);
  assert.equal(textScale(null, NaN), 1);
});

test("a font this machine has is used, spelled as the machine spells it; one it lacks is not", () => {
  const installed = ["Geist", "JetBrains Mono", "Menlo"];
  assert.equal(pickFont("Menlo", installed), "Menlo");
  assert.equal(pickFont("jetbrains mono", installed), "JetBrains Mono");
  assert.equal(pickFont("Comic Neue", installed), null);
  assert.equal(pickFont(null, installed), null);
  assert.equal(pickFont("Menlo", undefined), null);
});

// The tags are drawn in theme colors made quieter: the same color, partly
// see-through, so it sits on a row's background whatever that is.
test("a faded color is the same color, the given share opaque", () => {
  assert.equal(fade("#e5a50a", 0.5), "#e5a50a80");
  assert.equal(fade("#E5A50A", 1), "#e5a50aff");
  assert.equal(fade("#e5a50a", 0), "#e5a50a00");
});

test("fading a short or already see-through color keeps what it was", () => {
  assert.equal(fade("#fa0", 0.5), "#ffaa0080");
  assert.equal(fade("#ffaa0080", 0.5), "#ffaa0040");
});

test("a color fade can't read is left as it is", () => {
  assert.equal(fade("working", 0.5), "working");
  assert.equal(fade(undefined, 0.5), undefined);
  assert.equal(fade("#ggg", 0.5), "#ggg");
});
