export interface MrrSimulatorInput {
  priceUsd: number;
  monthlyVolume: number; // starting active monthly subscribers / billing volume
  newMonthlySubs: number; // new monthly subscribers added each month
  internationalCardPct: number; // 0..100 (% international cards; rest domestic)
  includeBilling: boolean; // +0.7% Stripe Billing
  includeTax: boolean; // +0.5% Stripe Tax
  monthlyChurnPct: number; // 0.5..25 (% monthly logo churn)
}

export interface MonthlyMrrPoint {
  month: number;
  label: string;
  activeCustomers: number;
  grossMrr: number;
  stripeFees: number;
  netMrr: number;
  cumulativeNet: number;
}

export interface MrrSimulatorResult {
  domesticCardPct: number;
  internationalCardPct: number;
  blendedPercentRate: number;
  feePerCharge: number;
  effectiveFeePct: number;
  netMarginPct: number;
  month1GrossMrr: number;
  month1StripeFees: number;
  month1NetMrr: number;
  month12GrossMrr: number;
  month12NetMrr: number;
  annualNetTotal: number;
  annualFeeTotal: number;
  arpuGross: number;
  arpuNet: number;
  avgLifetimeMonths: number;
  ltvGross: number;
  ltvNet: number;
  curve12Months: MonthlyMrrPoint[];
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Computes exact blended domestic/international Stripe fees, net margin %,
 * ARPU, LTV, and a 12-month MRR trajectory.
 * - US Domestic Card: 2.9% + $0.30
 * - International Card: 4.4% + $0.30 (+1.5% cross-border)
 * - Stripe Billing add-on: +0.7%
 * - Stripe Tax add-on: +0.5%
 */
export function computeMrrRevenueProjection(input: MrrSimulatorInput): MrrSimulatorResult {
  const price = Math.max(1, Number.isFinite(input.priceUsd) ? input.priceUsd : 49);
  const startVolume = Math.max(1, Math.round(Number.isFinite(input.monthlyVolume) ? input.monthlyVolume : 100));
  const newAdds = Math.max(0, Math.round(Number.isFinite(input.newMonthlySubs) ? input.newMonthlySubs : 0));
  const intlPct = Math.min(100, Math.max(0, Number.isFinite(input.internationalCardPct) ? input.internationalCardPct : 0));
  const domPct = 100 - intlPct;
  const churnPct = Math.min(50, Math.max(0.5, Number.isFinite(input.monthlyChurnPct) ? input.monthlyChurnPct : 3.5));

  const domShare = domPct / 100;
  const intlShare = intlPct / 100;
  const addOnPct = (input.includeBilling ? 0.7 : 0) + (input.includeTax ? 0.5 : 0);

  // Blended percent rate: 2.9% domestic + 4.4% international (+1.5% cross-border) + Billing/Tax add-ons
  const blendedPercentRate = round2(domShare * 2.9 + intlShare * 4.4 + addOnPct);
  const fixedPerCharge = 0.3;
  const feePerCharge = round2(price * (blendedPercentRate / 100) + fixedPerCharge);
  const netPerCharge = Math.max(0, round2(price - feePerCharge));

  const effectiveFeePct = round2((feePerCharge / price) * 100);
  const netMarginPct = round2((netPerCharge / price) * 100);

  const churnRate = churnPct / 100;
  const avgLifetimeMonths = round2(1 / churnRate);
  const arpuGross = round2(price);
  const arpuNet = round2(netPerCharge);
  const ltvGross = round2(arpuGross * avgLifetimeMonths);
  const ltvNet = round2(arpuNet * avgLifetimeMonths);

  const curve12Months: MonthlyMrrPoint[] = [];
  let active = startVolume;
  let cumulativeNet = 0;
  let annualFeeTotal = 0;

  for (let m = 1; m <= 12; m += 1) {
    if (m > 1) {
      const retained = active * (1 - churnRate);
      active = Math.max(0, Math.round(retained + newAdds));
    }
    const grossMrr = round2(active * price);
    const stripeFees = round2(active * feePerCharge);
    const netMrr = Math.max(0, round2(grossMrr - stripeFees));
    cumulativeNet = round2(cumulativeNet + netMrr);
    annualFeeTotal = round2(annualFeeTotal + stripeFees);

    curve12Months.push({
      month: m,
      label: `M${m}`,
      activeCustomers: active,
      grossMrr,
      stripeFees,
      netMrr,
      cumulativeNet,
    });
  }

  const first = curve12Months[0];
  const last = curve12Months[curve12Months.length - 1];

  return {
    domesticCardPct: domPct,
    internationalCardPct: intlPct,
    blendedPercentRate,
    feePerCharge,
    effectiveFeePct,
    netMarginPct,
    month1GrossMrr: first.grossMrr,
    month1StripeFees: first.stripeFees,
    month1NetMrr: first.netMrr,
    month12GrossMrr: last.grossMrr,
    month12NetMrr: last.netMrr,
    annualNetTotal: cumulativeNet,
    annualFeeTotal,
    arpuGross,
    arpuNet,
    avgLifetimeMonths,
    ltvGross,
    ltvNet,
    curve12Months,
  };
}
