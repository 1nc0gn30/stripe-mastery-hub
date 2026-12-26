export interface CriticalFieldNote {
  path: string;
  keyMatch: string;
  valuePreview: string;
  why: string;
}

export interface WebhookInspectorEvent {
  id: string;
  eventType:
    | 'checkout.session.completed'
    | 'invoice.paid'
    | 'invoice.payment_failed'
    | 'customer.subscription.updated'
    | 'charge.dispute.created'
    | 'payment_intent.succeeded';
  category: 'Checkout' | 'Billing' | 'Dunning' | 'Subscriptions' | 'Disputes' | 'Payments';
  severity: 'normal' | 'warning' | 'critical';
  summary: string;
  idempotencyKeyRule: string;
  dedupeKey: string;
  replayRisk: string;
  criticalFields: CriticalFieldNote[];
  handlerChecklist: string[];
  payload: Record<string, unknown>;
}

export const WEBHOOK_INSPECTOR_EVENTS: WebhookInspectorEvent[] = [
  {
    id: 'evt-checkout-completed',
    eventType: 'checkout.session.completed',
    category: 'Checkout',
    severity: 'normal',
    summary:
      'Fired when a customer finishes Stripe Checkout. For async methods (SEPA, ACH, Boleto), verify payment_status === "paid" before fulfilling.',
    idempotencyKeyRule: 'Store event.id AND session.id in a UNIQUE ledger table before provisioning entitlements.',
    dedupeKey: 'evt_id OR checkout_session.id',
    replayRisk: 'Duplicate deliveries can grant double credits or duplicate order confirmations if fulfillment is not idempotent.',
    criticalFields: [
      {
        path: 'data.object.payment_status',
        keyMatch: '"payment_status"',
        valuePreview: '"paid"',
        why: 'Confirm "paid" (not "unpaid") before unlocking paid goods; async rails settle later via checkout.session.async_payment_succeeded.',
      },
      {
        path: 'data.object.client_reference_id',
        keyMatch: '"client_reference_id"',
        valuePreview: '"usr_98421"',
        why: 'Maps the Stripe Checkout session deterministically back to your internal user or tenant ID.',
      },
      {
        path: 'data.object.customer',
        keyMatch: '"customer"',
        valuePreview: '"cus_R9x8K2mN1pQ4sT"',
        why: 'Persist on your user record to link future Billing Portal sessions and invoices.',
      },
      {
        path: 'data.object.amount_total',
        keyMatch: '"amount_total"',
        valuePreview: '4900',
        why: 'Final settled amount in smallest currency unit (cents) after discounts and Stripe Tax.',
      },
    ],
    handlerChecklist: [
      'Verify raw-body Stripe-Signature HMAC-SHA256 before JSON.parse()',
      'Insert event.id into processed_webhooks table with ON CONFLICT DO NOTHING',
      'Check payment_status === "paid" before granting immediate fulfillment',
      'Persist customer and subscription IDs against client_reference_id',
      'Return HTTP 200 immediately and enqueue heavy onboarding emails asynchronously',
    ],
    payload: {
      id: 'evt_1Q9xK2LkdIwHu7ix9P4bM1vZ',
      object: 'event',
      api_version: '2025-02-24.acacia',
      created: 1742080000,
      type: 'checkout.session.completed',
      livemode: false,
      data: {
        object: {
          id: 'cs_live_a1B2c3D4e5F6g7H8i9J0',
          object: 'checkout.session',
          amount_subtotal: 4900,
          amount_total: 4900,
          currency: 'usd',
          customer: 'cus_R9x8K2mN1pQ4sT',
          client_reference_id: 'usr_98421',
          mode: 'subscription',
          payment_status: 'paid',
          status: 'complete',
          subscription: 'sub_1Q8mP2LkdIwHu7ixW3y5Z7qR',
          metadata: {
            workspace_id: 'ws_prod_042',
            plan_tier: 'pro_monthly',
          },
        },
      },
    },
  },
  {
    id: 'evt-invoice-paid',
    eventType: 'invoice.paid',
    category: 'Billing',
    severity: 'normal',
    summary:
      'Authoritative signal that a recurring subscription renewal or one-off invoice succeeded and funds are collected.',
    idempotencyKeyRule: 'Key renewal credit grants by invoice.id (never by subscription.id alone) so each billing cycle credits exactly once.',
    dedupeKey: 'invoice.id + billing_reason',
    replayRisk: 'Re-running invoice.paid without invoice.id locking can double-grant monthly usage quotas or emit duplicate receipts.',
    criticalFields: [
      {
        path: 'data.object.billing_reason',
        keyMatch: '"billing_reason"',
        valuePreview: '"subscription_cycle"',
        why: 'Distinguishes initial signup ("subscription_create") from recurring renewals ("subscription_cycle") and proration updates.',
      },
      {
        path: 'data.object.amount_paid',
        keyMatch: '"amount_paid"',
        valuePreview: '4900',
        why: 'Actual collected amount in cents for revenue ledger and receipt generation.',
      },
      {
        path: 'data.object.subscription',
        keyMatch: '"subscription"',
        valuePreview: '"sub_1Q8mP2LkdIwHu7ixW3y5Z7qR"',
        why: 'Links paid cycle directly to the active subscription entitlement window.',
      },
      {
        path: 'data.object.lines.data[0].period',
        keyMatch: '"period"',
        valuePreview: 'start..end',
        why: 'Use line period.end to extend tenant entitlement expiration cleanly without clock drift.',
      },
    ],
    handlerChecklist: [
      'Deduplicate on invoice.id inside a database transaction',
      'Extend workspace entitlement window to lines.data[0].period.end',
      'Reset metered monthly quotas if billing_reason === "subscription_cycle"',
      'Clear any past_due dunning banners for this customer',
    ],
    payload: {
      id: 'evt_1Q9xP5LkdIwHu7ix4M9nK2vB',
      object: 'event',
      api_version: '2025-02-24.acacia',
      created: 1742080400,
      type: 'invoice.paid',
      livemode: false,
      data: {
        object: {
          id: 'in_1Q9xP4LkdIwHu7ixC8d9E1fG',
          object: 'invoice',
          amount_due: 4900,
          amount_paid: 4900,
          billing_reason: 'subscription_cycle',
          currency: 'usd',
          customer: 'cus_R9x8K2mN1pQ4sT',
          subscription: 'sub_1Q8mP2LkdIwHu7ixW3y5Z7qR',
          status: 'paid',
          hosted_invoice_url: 'https://invoice.stripe.com/i/acct_123/live_example',
          lines: {
            data: [
              {
                price: { id: 'price_pro_monthly', unit_amount: 4900 },
                period: { start: 1742080000, end: 1744758400 },
              },
            ],
          },
        },
      },
    },
  },
  {
    id: 'evt-invoice-failed',
    eventType: 'invoice.payment_failed',
    category: 'Dunning',
    severity: 'warning',
    summary:
      'Triggered whenever a renewal charge fails (expired card, insufficient funds, 3DS required). Drives automated dunning and grace periods.',
    idempotencyKeyRule: 'Deduplicate notifications on (invoice.id, attempt_count) so customers are emailed once per failed retry attempt.',
    dedupeKey: 'invoice.id : attempt_count',
    replayRisk: 'Missing attempt_count tracking spams customers or revokes access prematurely on the first soft decline.',
    criticalFields: [
      {
        path: 'data.object.attempt_count',
        keyMatch: '"attempt_count"',
        valuePreview: '2',
        why: 'Escalate tone by attempt_count (attempt 1 = soft reminder, attempt 3+ = urgent grace warning).',
      },
      {
        path: 'data.object.next_payment_attempt',
        keyMatch: '"next_payment_attempt"',
        valuePreview: '1742339600',
        why: 'Unix timestamp of Stripe Smart Retries’ next attempt (null if retries are exhausted).',
      },
      {
        path: 'data.object.hosted_invoice_url',
        keyMatch: '"hosted_invoice_url"',
        valuePreview: '"https://invoice.stripe.com/..."',
        why: 'Direct 1-click payment recovery URL (including 3DS authentication) to embed in dunning emails.',
      },
      {
        path: 'data.object.status',
        keyMatch: '"status"',
        valuePreview: '"open"',
        why: 'Invoice remains "open" while Smart Retries continue; avoid hard cancellation until subscription transitions.',
      },
    ],
    handlerChecklist: [
      'Key dunning email dispatch on (invoice.id, attempt_count)',
      'Send hosted_invoice_url + Billing Portal link so user can swap cards in 1 click',
      'Flag tenant UI with non-blocking grace-period banner rather than immediate lockout',
      'Alert support channel if account ARR exceeds high-touch threshold',
    ],
    payload: {
      id: 'evt_1Q9xL8LkdIwHu7ix7R2cN9kM',
      object: 'event',
      api_version: '2025-02-24.acacia',
      created: 1742080600,
      type: 'invoice.payment_failed',
      livemode: false,
      data: {
        object: {
          id: 'in_1Q9xL7LkdIwHu7ixA4b2C8dE',
          object: 'invoice',
          amount_due: 4900,
          amount_remaining: 4900,
          attempt_count: 2,
          currency: 'usd',
          customer: 'cus_R9x8K2mN1pQ4sT',
          subscription: 'sub_1Q8mP2LkdIwHu7ixW3y5Z7qR',
          status: 'open',
          next_payment_attempt: 1742339600,
          hosted_invoice_url: 'https://invoice.stripe.com/i/acct_123/pay_retry',
        },
      },
    },
  },
  {
    id: 'evt-sub-updated',
    eventType: 'customer.subscription.updated',
    category: 'Subscriptions',
    severity: 'normal',
    summary:
      'Emitted on every plan upgrade, seat quantity change, trial end, status change, or cancel_at_period_end toggle.',
    idempotencyKeyRule: 'Guard against out-of-order delivery by comparing event.created >= stored_sub_updated_at before mutating local state.',
    dedupeKey: 'subscription.id + event.created watermark',
    replayRisk: 'Webhooks are NOT guaranteed to arrive in strict order—applying an older event can accidentally downgrade an upgraded user.',
    criticalFields: [
      {
        path: 'data.object.status',
        keyMatch: '"status"',
        valuePreview: '"active"',
        why: 'Single source of truth for access: grant full access on "active" or "trialing"; restrict on "canceled" or "unpaid".',
      },
      {
        path: 'data.object.cancel_at_period_end',
        keyMatch: '"cancel_at_period_end"',
        valuePreview: 'true',
        why: 'User scheduled cancellation at cycle end—keep access active until current_period_end while showing a reactivate banner.',
      },
      {
        path: 'data.object.items.data[0].quantity',
        keyMatch: '"quantity"',
        valuePreview: '5',
        why: 'Sync seat limits immediately when customers adjust team seats in Stripe Customer Portal.',
      },
      {
        path: 'data.previous_attributes',
        keyMatch: '"previous_attributes"',
        valuePreview: '{ "cancel_at_period_end": false }',
        why: 'Shows exact fields that changed in this event so you only run targeted side effects.',
      },
    ],
    handlerChecklist: [
      'Compare event.created against last_stripe_event_ts to ignore stale out-of-order events',
      'Sync plan price.id, seat quantity, status, and cancel_at_period_end atomically',
      'Inspect data.previous_attributes to trigger churn-save survey only on new cancellations',
      'Avoid hard-deleting customer data when cancel_at_period_end flips to true',
    ],
    payload: {
      id: 'evt_1Q9xM4LkdIwHu7ix3T8vX1nB',
      object: 'event',
      api_version: '2025-02-24.acacia',
      created: 1742080900,
      type: 'customer.subscription.updated',
      livemode: false,
      data: {
        object: {
          id: 'sub_1Q8mP2LkdIwHu7ixW3y5Z7qR',
          object: 'subscription',
          customer: 'cus_R9x8K2mN1pQ4sT',
          status: 'active',
          cancel_at_period_end: true,
          current_period_end: 1744758400,
          items: {
            data: [
              {
                id: 'si_R9x8K2mN1pQ4sT',
                price: { id: 'price_team_seat', unit_amount: 2900, currency: 'usd' },
                quantity: 5,
              },
            ],
          },
        },
        previous_attributes: {
          cancel_at_period_end: false,
        },
      },
    },
  },
  {
    id: 'evt-dispute-created',
    eventType: 'charge.dispute.created',
    category: 'Disputes',
    severity: 'critical',
    summary:
      'High-priority alert: a cardholder filed a chargeback with their issuing bank. Funds + $15 dispute fee are held immediately.',
    idempotencyKeyRule: 'Upsert dispute record keyed by dispute.id and trigger a single Ops/Slack escalation alert.',
    dedupeKey: 'dispute.id',
    replayRisk: 'Missing the evidence_details.due_by deadline causes an automatic dispute loss and raises your dispute ratio.',
    criticalFields: [
      {
        path: 'data.object.reason',
        keyMatch: '"reason"',
        valuePreview: '"fraudulent"',
        why: 'Determines exact evidence package needed (IP/access logs, AVS/CVC match, signed TOS, delivery timestamps).',
      },
      {
        path: 'data.object.evidence_details.due_by',
        keyMatch: '"due_by"',
        valuePreview: '1743290000',
        why: 'Strict card-network deadline (typically 7–21 days) to submit rebuttal evidence or accept the dispute.',
      },
      {
        path: 'data.object.amount',
        keyMatch: '"amount"',
        valuePreview: '14900',
        why: 'Disputed sum immediately deducted from Stripe balance alongside the dispute fee.',
      },
      {
        path: 'data.object.charge',
        keyMatch: '"charge"',
        valuePreview: '"ch_3Q9xK1LkdIwHu7ix1A2b3C"',
        why: 'Cross-reference to original PaymentIntent, customer login telemetry, and order audit trail.',
      },
    ],
    handlerChecklist: [
      'Trigger immediate high-priority Ops / Slack / PagerDuty alert with due_by countdown',
      'Snapshot customer usage logs, IP addresses, and email receipts automatically before expiry',
      'Pause active subscription auto-renewals if reason === "fraudulent" to prevent repeat chargebacks',
      'Track dispute ratio against Visa/Mastercard 0.75% monitoring threshold',
    ],
    payload: {
      id: 'evt_1Q9xQ9LkdIwHu7ix8K3mN2wP',
      object: 'event',
      api_version: '2025-02-24.acacia',
      created: 1742081200,
      type: 'charge.dispute.created',
      livemode: false,
      data: {
        object: {
          id: 'dp_1Q9xQ8LkdIwHu7ix9Z7y6X5w',
          object: 'dispute',
          amount: 14900,
          charge: 'ch_3Q9xK1LkdIwHu7ix1A2b3C',
          currency: 'usd',
          payment_intent: 'pi_3Q9xK1LkdIwHu7ix0P9o8I7u',
          reason: 'fraudulent',
          status: 'needs_response',
          is_charge_refundable: false,
          evidence_details: {
            due_by: 1743290000,
            has_evidence: false,
            submission_count: 0,
          },
        },
      },
    },
  },
  {
    id: 'evt-pi-succeeded',
    eventType: 'payment_intent.succeeded',
    category: 'Payments',
    severity: 'normal',
    summary:
      'Fired when a custom Payment Element, mobile SDK, or API PaymentIntent settles cleanly. Use as your backend fulfillment trigger.',
    idempotencyKeyRule: 'Lock fulfillment rows on payment_intent.id UNIQUE constraint; never trust client-side redirect success alone.',
    dedupeKey: 'payment_intent.id',
    replayRisk: 'Client browser redirects can drop on mobile networks; only this server-side webhook guarantees reliable fulfillment.',
    criticalFields: [
      {
        path: 'data.object.amount_received',
        keyMatch: '"amount_received"',
        valuePreview: '9900',
        why: 'Verify amount_received matches expected order total in DB before releasing digital/physical goods.',
      },
      {
        path: 'data.object.latest_charge',
        keyMatch: '"latest_charge"',
        valuePreview: '"ch_3Q9xR1LkdIwHu7ix2D4f6H"',
        why: 'Reference charge ID for refunds, receipt URLs, and balance transaction fee reconciliation.',
      },
      {
        path: 'data.object.metadata.order_id',
        keyMatch: '"order_id"',
        valuePreview: '"ord_2026_09912"',
        why: 'Immutable server-stamped metadata linking Stripe funds back to your internal order row.',
      },
      {
        path: 'data.object.payment_method_types',
        keyMatch: '"payment_method_types"',
        valuePreview: '["card", "link"]',
        why: 'Audits which payment rails converted so you can optimize checkout fee mix.',
      },
    ],
    handlerChecklist: [
      'Confirm amount_received === order.expected_cents and currency matches',
      'Mark order fulfilled inside an idempotent transaction keyed by payment_intent.id',
      'Store latest_charge for future partial refunds or accounting reconciliation',
      'Never rely solely on the browser return_url query parameter to grant access',
    ],
    payload: {
      id: 'evt_1Q9xR2LkdIwHu7ix6J8k0L2m',
      object: 'event',
      api_version: '2025-02-24.acacia',
      created: 1742081500,
      type: 'payment_intent.succeeded',
      livemode: false,
      data: {
        object: {
          id: 'pi_3Q9xR1LkdIwHu7ix1S3t5U7v',
          object: 'payment_intent',
          amount: 9900,
          amount_received: 9900,
          currency: 'usd',
          customer: 'cus_R9x8K2mN1pQ4sT',
          latest_charge: 'ch_3Q9xR1LkdIwHu7ix2D4f6H',
          payment_method_types: ['card', 'link'],
          status: 'succeeded',
          metadata: {
            order_id: 'ord_2026_09912',
            sku: 'lifetime_pro_kit',
          },
        },
      },
    },
  },
];
