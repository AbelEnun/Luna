const DAY = 86400000;

const toDate = (value) => (value?.toMillis ? new Date(value.toMillis()) : null);

// Local calendar day, so "today" matches the owner's own clock.
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const orderValue = (r) => (Number(r.productPrice) || 0) * Math.max(1, Number(r.quantity) || 1);

/**
 * Daily sales from completed orders. An order counts on the day it was marked
 * completed (updatedAt), falling back to the day it was placed.
 */
export function getSalesStats(reservations = [], { days = 14, now = new Date() } = {}) {
  const half = Math.floor(days / 2);
  const daily = Array.from({ length: days }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1 - i));
    return { key: dayKey(date), date, total: 0, orders: 0 };
  });
  const byKey = new Map(daily.map((d) => [d.key, d]));

  for (const r of reservations) {
    if (r.status !== "completed") continue;
    const when = toDate(r.updatedAt) || toDate(r.createdAt);
    const bucket = when && byKey.get(dayKey(when));
    if (!bucket) continue;
    bucket.total += orderValue(r);
    bucket.orders += 1;
  }

  const sum = (list, field) => list.reduce((acc, d) => acc + d[field], 0);
  const current = daily.slice(days - half);
  const previous = daily.slice(days - half * 2, days - half);
  const total = sum(current, "total");
  const previousTotal = sum(previous, "total");

  return {
    daily,
    periodDays: half,
    today: daily[days - 1].total,
    total,
    orders: sum(current, "orders"),
    previousTotal,
    // null when there is nothing to compare with
    changePercent: previousTotal > 0 ? Math.round(((total - previousTotal) / previousTotal) * 100) : null,
  };
}

/** Whole days since the oldest order still waiting for the shop's answer. */
export function oldestWaitingDays(reservations = [], now = Date.now()) {
  const times = reservations
    .filter((r) => (r.status || "requested") === "requested")
    .map((r) => r.createdAt?.toMillis?.())
    .filter(Number.isFinite);
  return times.length ? Math.max(0, Math.floor((now - Math.min(...times)) / DAY)) : 0;
}

/** Visible products that are out, or nearly out, of stock. */
export function getStockAlerts(products = [], lowAt = 2) {
  const visible = products.filter((p) => p.published !== false);
  const isOut = (p) => Boolean(p.soldOut) || Number(p.stockQuantity ?? 1) <= 0;
  return {
    out: visible.filter(isOut),
    low: visible.filter((p) => !isOut(p) && p.stockQuantity !== undefined && Number(p.stockQuantity) <= lowAt),
  };
}

/** Round a chart maximum up to a clean number: 1, 2, 2.5 or 5 times a power of ten. */
export function niceMax(value) {
  if (!(value > 0)) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 2.5, 5, 10].find((step) => step * power >= value) * power;
}
