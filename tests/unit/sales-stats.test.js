import { test } from "node:test";
import assert from "node:assert/strict";
import { getSalesStats, getStockAlerts, niceMax, oldestWaitingDays } from "../../src/utils/salesStats.js";

const now = new Date(2027, 0, 15, 12);
const ago = (days) => ({ toMillis: () => new Date(2027, 0, 15 - days, 9).getTime() });

test("only completed orders count, on the day they were completed", () => {
  const s = getSalesStats(
    [
      { status: "completed", productPrice: 100, quantity: 2, createdAt: ago(9), updatedAt: ago(0) },
      { status: "completed", productPrice: 50, createdAt: ago(3) },
      { status: "completed", productPrice: 100, updatedAt: ago(8) },
      { status: "confirmed", productPrice: 999, updatedAt: ago(0) },
      { status: "cancelled", productPrice: 999, updatedAt: ago(0) },
      { status: "completed", productPrice: 999, updatedAt: ago(40) },
    ],
    { now }
  );
  assert.equal(s.daily.length, 14);
  assert.equal(s.today, 200);
  assert.equal(s.total, 250);
  assert.equal(s.orders, 2);
  assert.equal(s.previousTotal, 100);
  assert.equal(s.changePercent, 150);
});

test("no percentage is shown when there is nothing to compare with", () => {
  assert.equal(getSalesStats([], { now }).changePercent, null);
});

test("stock alerts separate out from low and ignore hidden products", () => {
  const { out, low } = getStockAlerts([
    { id: "a", stockQuantity: 0 },
    { id: "b", stockQuantity: 5, soldOut: true },
    { id: "c", stockQuantity: 2 },
    { id: "d", stockQuantity: 9 },
    { id: "e", stockQuantity: 0, published: false },
    { id: "f" },
  ]);
  assert.deepEqual(out.map((p) => p.id), ["a", "b"]);
  assert.deepEqual(low.map((p) => p.id), ["c"]);
});

test("waiting time and chart maximum", () => {
  assert.equal(oldestWaitingDays([{ status: "requested", createdAt: ago(3) }, { status: "confirmed", createdAt: ago(9) }], now.getTime()), 3);
  assert.equal(oldestWaitingDays([]), 0);
  assert.equal(niceMax(0), 1);
  assert.equal(niceMax(4200), 5000);
  assert.equal(niceMax(23), 25);
});
