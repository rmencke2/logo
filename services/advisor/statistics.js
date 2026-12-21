'use strict';

const Z = 1.959963984540054;

function wilson(hits, n) {
  const p = hits / n;
  const d = 1 + (Z * Z) / n;
  const center = (p + (Z * Z) / (2 * n)) / d;
  const half = (Z * Math.sqrt((p * (1 - p)) / n + (Z * Z) / (4 * n * n))) / d;
  return [Math.max(0, center - half), Math.min(1, center + half)];
}

// Newcombe's paired score interval, method 10, with the continuity-corrected phi. Fixed in the protocol before any result.
function pairedInterval({ both, first_only: b, second_only: c, neither: d }) {
  const n = both + b + c + d;
  if (!n) return null;
  const [p1, p2] = [(both + b) / n, (both + c) / n];
  const [l1, u1] = wilson(both + b, n);
  const [l2, u2] = wilson(both + c, n);
  const margin = (both + b) * (c + d) * (both + c) * (b + d);
  let phi = 0;
  if (margin) {
    let cross = both * d - b * c;
    cross = cross > n / 2 ? cross - n / 2 : cross >= 0 ? 0 : cross;
    phi = cross / Math.sqrt(margin);
  }
  const difference = p1 - p2;
  return {
    difference,
    lower: difference - Math.sqrt((p1 - l1) ** 2 - 2 * phi * (p1 - l1) * (u2 - p2) + (u2 - p2) ** 2),
    upper: difference + Math.sqrt((u1 - p1) ** 2 - 2 * phi * (u1 - p1) * (p2 - l2) + (p2 - l2) ** 2),
  };
}

// Exact two-sided McNemar p-value on the cases where only one method passed.
function mcnemar(b, c) {
  const n = b + c;
  if (!n) return 1;
  let term = 0.5 ** n;
  let tail = 0;
  for (let k = 0; k <= Math.min(b, c); k += 1) { tail += term; term *= (n - k) / (k + 1); }
  return Math.min(1, 2 * tail);
}

const percentile = (values, share) => { const sorted = [...values].sort((a, b) => a - b); return sorted.length ? sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)] : null; };

module.exports = { wilson, pairedInterval, mcnemar, percentile };
