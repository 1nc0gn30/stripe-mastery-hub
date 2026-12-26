import test from 'node:test';
import assert from 'node:assert/strict';
import { WEBHOOK_INSPECTOR_EVENTS } from '../src/data/webhookInspectorEvents';
import { computeMrrRevenueProjection } from '../src/lib/mrrSimulator';

test('Webhook Event Inspector includes all 6 required real Stripe events with critical fields and checklists', () => {
  const expected = [
    'checkout.session.completed',
    'invoice.paid',
    'invoice.payment_failed',
    'customer.subscription.updated',
    'charge.dispute.created',
    'payment_intent.succeeded',
  ];
  assert.equal(WEBHOOK_INSPECTOR_EVENTS.length, 6);
  const actual = WEBHOOK_INSPECTOR_EVENTS.map((e) => e.eventType);
  assert.deepEqual(actual, expected);

  for (const evt of WEBHOOK_INSPECTOR_EVENTS) {
    assert.ok(evt.criticalFields.length >= 3, `${evt.eventType} missing criticalFields`);
    assert.ok(evt.idempotencyKeyRule.length > 15);
    assert.ok(evt.handlerChecklist.length >= 4);
    const json = JSON.stringify(evt.payload);
    assert.ok(json.includes(evt.eventType));
  }
});

test('computeMrrRevenueProjection computes blended domestic/intl Stripe fees, net margin, LTV/ARPU, and 12-month curve', () => {
  const res = computeMrrRevenueProjection({
    priceUsd: 100,
    monthlyVolume: 100,
    newMonthlySubs: 20,
    internationalCardPct: 50,
    includeBilling: true,
    includeTax: true,
    monthlyChurnPct: 5,
  });

  // 50% domestic (2.9%) + 50% intl (4.4%) = 3.65% + Billing 0.7% + Tax 0.5% = 4.85%
  assert.equal(res.blendedPercentRate, 4.85);
  assert.equal(res.feePerCharge, 5.15); // $100 * 4.85% + $0.30
  assert.equal(res.netMarginPct, 94.85);
  assert.equal(res.arpuGross, 100);
  assert.equal(res.arpuNet, 94.85);
  assert.equal(res.avgLifetimeMonths, 20);
  assert.equal(res.ltvNet, 1897);
  assert.equal(res.curve12Months.length, 12);
  assert.ok(res.curve12Months[11].netMrr > res.curve12Months[0].netMrr);
});
