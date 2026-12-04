/** Two-outcome LMSR market maker. Quantities are whole shares (1 share pays 1 pUSDC); b is in pUSDC. */
export type Outcome = 'yes' | 'no';

export const PRICE_FLOOR = 0.01;
export const PRICE_CAP = 0.99;

export const clampPrice = (p: number) => Math.min(PRICE_CAP, Math.max(PRICE_FLOOR, p));

export class Lmsr {
  qYes = 0;
  qNo = 0;

  constructor(readonly b: number) {
    if (!(b > 0)) throw new Error('b must be > 0');
  }

  /** C(q) = b * ln(e^(qYes/b) + e^(qNo/b)), computed stably. */
  cost(qYes = this.qYes, qNo = this.qNo): number {
    const m = Math.max(qYes, qNo);
    return m + this.b * Math.log(Math.exp((qYes - m) / this.b) + Math.exp((qNo - m) / this.b));
  }

  priceYes(qYes = this.qYes, qNo = this.qNo): number {
    return 1 / (1 + Math.exp((qNo - qYes) / this.b));
  }

  price(side: Outcome): number {
    return side === 'yes' ? this.priceYes() : 1 - this.priceYes();
  }

  /** Re-anchor so the YES price equals `p` (clamped to [0.01, 0.99]). */
  anchor(p: number): void {
    const target = clampPrice(p);
    this.qNo = 0;
    this.qYes = this.b * Math.log(target / (1 - target));
  }

  private shifted(side: Outcome, delta: number): [number, number] {
    return side === 'yes' ? [this.qYes + delta, this.qNo] : [this.qYes, this.qNo + delta];
  }

  /** pUSDC cost to buy `shares` of `side` (before spread). */
  buyCost(side: Outcome, shares: number): number {
    return this.cost(...this.shifted(side, shares)) - this.cost();
  }

  /** pUSDC returned for selling `shares` of `side` (before spread). */
  sellProceeds(side: Outcome, shares: number): number {
    return this.cost() - this.cost(...this.shifted(side, -shares));
  }

  /** Largest share count whose buy cost is <= budget (binary search; cost is monotonic). */
  sharesForBudget(side: Outcome, budget: number, costMultiplier = 1): number {
    if (budget <= 0) return 0;
    let hi = 1;
    while (this.buyCost(side, hi) * costMultiplier < budget) hi *= 2;
    let lo = 0;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (this.buyCost(side, mid) * costMultiplier <= budget) lo = mid;
      else hi = mid;
    }
    return lo;
  }

  clone(): Lmsr {
    const c = new Lmsr(this.b);
    c.qYes = this.qYes;
    c.qNo = this.qNo;
    return c;
  }

  apply(side: Outcome, sharesDelta: number): void {
    if (side === 'yes') this.qYes += sharesDelta;
    else this.qNo += sharesDelta;
  }
}
