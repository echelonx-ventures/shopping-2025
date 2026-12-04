// API values such as prices and average ratings can arrive as numbers or as
// numeric strings (MySQL DECIMAL / AVG()). Calling .toFixed() on a string
// crashes the page, so format through these helpers instead.

export const toNumber = (value) => {
  const n = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(n) ? n : null;
};

// "12.50" for 12.5 / "12.5"; '' for null, undefined or non-numeric input
export const fixed = (value, digits = 2) => {
  const n = toNumber(value);
  return n === null ? '' : n.toFixed(digits);
};

// The price a customer pays: the sale price when set and lower, else the price
export const effectivePrice = (product) => {
  const price = toNumber(product?.price);
  const sale = toNumber(product?.sale_price);
  return sale !== null && sale > 0 && (price === null || sale < price) ? sale : price;
};
