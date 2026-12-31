/** null means the shop does not track stock for this product. */
export const stockOf = (p) => (p?.stockQuantity === undefined || p.stockQuantity === null ? null : Number(p.stockQuantity));

export const isSoldOut = (p) => {
  const left = stockOf(p);
  return Boolean(p?.soldOut) || (left !== null && left <= 0);
};

export const isLowStock = (p) => !isSoldOut(p) && stockOf(p) !== null && stockOf(p) <= 3;
