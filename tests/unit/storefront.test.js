import { test } from "node:test";
import assert from "node:assert/strict";
import { contrastWithWhite, readableAccent } from "../../src/utils/color.js";
import { isLowStock, isSoldOut, stockOf } from "../../src/utils/stock.js";

test("a readable accent is kept, a pale one is darkened until white text passes", () => {
  assert.equal(readableAccent("#18392f"), "#18392f");
  for (const hex of ["#a8874f", "#fcd34d", "#ffffff"]) assert.ok(contrastWithWhite(readableAccent(hex)) >= 4.5, hex);
  assert.equal(readableAccent("not a colour"), "#18392f");
  assert.equal(readableAccent(undefined), "#18392f");
});

test("untracked stock is available; zero or the sold-out switch is not", () => {
  assert.equal(stockOf({}), null);
  assert.equal(isSoldOut({}), false);
  assert.equal(isSoldOut({ stockQuantity: 0 }), true);
  assert.equal(isSoldOut({ stockQuantity: 4, soldOut: true }), true);
  assert.equal(isLowStock({ stockQuantity: 2 }), true);
  assert.equal(isLowStock({ stockQuantity: 0 }), false);
  assert.equal(isLowStock({}), false);
});
