import type { MarketSpec, Quote } from '@possession/shared';

// TODO(phase 1): fair-value model + LMSR quoting.
const markets: MarketSpec[] = [];
const quotes: Quote[] = [];

console.log(`house-bot ready (markets: ${markets.length}, quotes: ${quotes.length})`);
