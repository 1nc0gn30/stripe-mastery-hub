export interface CodeGuide {
  id: string;
  title: string;
  category: 'Core' | 'Billing' | 'Connect' | 'Reliability' | 'Compliance';
  description: string;
  code: string;
}

export const CODE_GUIDES: CodeGuide[] = [
  {
    id: 'checkout',
    title: 'Checkout Session + Idempotency',
    category: 'Core',
    description: 'Create a server-side Stripe Checkout session with an idempotency key and order metadata.',
    code: `const session = await stripe.checkout.sessions.create(
  {
    mode: 'payment',
    line_items: [{ price: process.env.STRIPE_PRICE_ID!, quantity: 1 }],
    client_reference_id: user.id,
    metadata: { orderId: order.id },
    success_url: \`\${process.env.APP_URL}/success?session_id={CHECKOUT_SESSION_ID}\`,
    cancel_url: \`\${process.env.APP_URL}/cancel\`,
  },
  { idempotencyKey: \`checkout_\${order.id}\` }
);`,
  },
  {
    id: 'elements',
    title: 'Payment Element (Embedded UI)',
    category: 'Core',
    description: 'Mount Stripe Payment Element with automatic wallet and local payment method rendering.',
    code: `const stripe = await loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);
const elements = stripe.elements({ clientSecret, appearance: { theme: 'stripe' } });

const paymentElement = elements.create('payment', { layout: 'tabs' });
paymentElement.mount('#payment-element');

const { error } = await stripe.confirmPayment({
  elements,
  confirmParams: { return_url: \`\${window.location.origin}/order/complete\` },
});`,
  },
  {
    id: 'webhooks',
    title: 'Raw-Body Webhook Verification',
    category: 'Reliability',
    description: 'Verify Stripe-Signature headers on raw request bytes and deduplicate events by event.id.',
    code: `app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'] as string;
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    return res.status(400).send(\`Webhook Error: \${(err as Error).message}\`);
  }

  // Insert event.id with UNIQUE constraint to guard against redeliveries
  const inserted = await db.markEventProcessed(event.id);
  if (!inserted) return res.json({ received: true, duplicate: true });

  if (event.type === 'checkout.session.completed') {
    await fulfillOrder(event.data.object as Stripe.Checkout.Session);
  }
  return res.json({ received: true });
});`,
  },
  {
    id: 'subscriptions',
    title: 'Subscriptions & Billing Portal',
    category: 'Billing',
    description: 'Launch recurring billing and delegate plan changes, card updates, and cancellations to Stripe Portal.',
    code: `const subSession = await stripe.checkout.sessions.create({
  mode: 'subscription',
  customer: org.stripeCustomerId,
  line_items: [{ price: process.env.STRIPE_PRO_PRICE_ID!, quantity: 1 }],
  subscription_data: { trial_period_days: 14, metadata: { orgId: org.id } },
  success_url: \`\${process.env.APP_URL}/billing?upgraded=1\`,
  cancel_url: \`\${process.env.APP_URL}/pricing\`,
});

const portal = await stripe.billingPortal.sessions.create({
  customer: org.stripeCustomerId,
  return_url: \`\${process.env.APP_URL}/settings/billing\`,
});`,
  },
  {
    id: 'usage-meters',
    title: 'Billing Meter Events',
    category: 'Billing',
    description: 'Ingest deduplicated usage metrics for pay-as-you-go API and AI token billing.',
    code: `await stripe.billing.meterEvents.create({
  event_name: 'api_requests',
  identifier: \`usage_\${org.id}_\${bucketTimestamp}\`,
  timestamp: Math.floor(Date.now() / 1000),
  payload: {
    stripe_customer_id: org.stripeCustomerId,
    value: String(requestCount),
  },
});`,
  },
  {
    id: 'connect',
    title: 'Connect Express & Destination Charges',
    category: 'Connect',
    description: 'Onboard marketplace sellers and collect a platform fee automatically per PaymentIntent.',
    code: `const account = await stripe.accounts.create({
  type: 'express',
  capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
});

const intent = await stripe.paymentIntents.create({
  amount: 10000, // $100.00
  currency: 'usd',
  application_fee_amount: 1000, // $10.00 platform fee
  transfer_data: { destination: account.id },
});`,
  },
  {
    id: 'cli-test-clocks',
    title: 'Stripe CLI & Test Clocks',
    category: 'Reliability',
    description: 'Forward live webhook traffic locally and fast-forward subscription renewals in seconds.',
    code: `# Forward signed webhooks to local server
stripe listen --forward-to localhost:3000/api/webhooks/stripe

# Trigger a realistic event payload
stripe trigger checkout.session.completed

# Fast-forward subscription renewals via Test Clocks
const clock = await stripe.testHelpers.testClocks.create({
  frozen_time: Math.floor(Date.now() / 1000),
  name: 'Renewal Verification',
});`,
  },
  {
    id: 'error-handling',
    title: 'Typed Stripe Error Handling',
    category: 'Reliability',
    description: 'Distinguish card declines from retryable network/rate-limit errors.',
    code: `try {
  await stripe.paymentIntents.confirm(intentId, { payment_method: pmId });
} catch (err) {
  if (err instanceof Stripe.errors.StripeCardError) {
    // Decline code safe to surface to customer (e.g., insufficient_funds)
    return { ok: false, declineCode: err.decline_code, message: err.message };
  }
  if (err instanceof Stripe.errors.StripeRateLimitError || err instanceof Stripe.errors.StripeConnectionError) {
    // Safe to retry with the same Idempotency-Key
    return { ok: false, retryable: true };
  }
  throw err;
}`,
  },
  {
    id: 'tax-disputes',
    title: 'Stripe Tax & Dispute Evidence',
    category: 'Compliance',
    description: 'Calculate automatic sales tax/VAT and respond to chargebacks programmatically.',
    code: `// Automatic tax calculation inside Checkout
const session = await stripe.checkout.sessions.create({
  mode: 'payment',
  line_items: [{ price: process.env.STRIPE_PRICE_ID!, quantity: 1 }],
  automatic_tax: { enabled: true },
  customer_update: { address: 'auto' },
  success_url: \`\${process.env.APP_URL}/success\`,
  cancel_url: \`\${process.env.APP_URL}/cancel\`,
});

// Submit dispute evidence
await stripe.disputes.update(disputeId, {
  evidence: {
    customer_email_address: order.email,
    access_activity_log: order.auditLogSummary,
  },
});`,
  },
];

export type ChecklistCategory =
  | 'Webhooks'
  | 'Idempotency'
  | 'SCA / 3DS'
  | 'Tax'
  | 'Dunning'
  | 'Radar Fraud'
  | 'Key Rotation';

export interface ChecklistItem {
  id: string;
  category: ChecklistCategory;
  severity: 'Blocker' | 'Critical' | 'Recommended';
  title: string;
  detail: string;
  verifyHint: string;
}

export const READINESS_CHECKLIST: ChecklistItem[] = [
  // Webhooks (3)
  {
    id: 'wh-raw-body',
    category: 'Webhooks',
    severity: 'Blocker',
    title: 'Verify Stripe-Signature against raw request bytes',
    detail: 'Parse JSON only after constructEvent() passes; body re-serialization breaks HMAC-SHA256 verification.',
    verifyHint: 'Test with 1-byte tampered payload and confirm HTTP 400 rejection.',
  },
  {
    id: 'wh-fast-ack',
    category: 'Webhooks',
    severity: 'Critical',
    title: 'Return HTTP 200 within 5 seconds & queue heavy work',
    detail: 'Enqueue slow email, PDF invoice, or warehouse sync to a background worker after persisting the event.',
    verifyHint: 'Monitor p95 webhook latency in Stripe Workbench (< 1,500ms target).',
  },
  {
    id: 'wh-replay-window',
    category: 'Webhooks',
    severity: 'Critical',
    title: 'Enforce 300-second timestamp replay tolerance',
    detail: 'Reject stale signed headers to prevent replay attacks against fulfillment endpoints.',
    verifyHint: 'Confirm default tolerance=300 is not disabled in constructEvent().',
  },

  // Idempotency (3)
  {
    id: 'idem-keys',
    category: 'Idempotency',
    severity: 'Blocker',
    title: 'Attach deterministic Idempotency-Key to every mutating POST',
    detail: 'Use per-intent keys (e.g., checkout_{orderId}) so network retries never double-charge customers.',
    verifyHint: 'Replay the exact POST twice with same key and verify identical PaymentIntent ID.',
  },
  {
    id: 'idem-event-table',
    category: 'Idempotency',
    severity: 'Blocker',
    title: 'Deduplicate webhooks via UNIQUE(stripe_event_id)',
    detail: 'Store processed event.id rows inside the same DB transaction as order fulfillment to survive retries.',
    verifyHint: 'Run stripe events resend evt_... and verify fulfillment executes exactly once.',
  },
  {
    id: 'idem-out-of-order',
    category: 'Idempotency',
    severity: 'Critical',
    title: 'Reconcile out-of-order subscription & payment events',
    detail: 'Compare event.created timestamps or fetch canonical resource state before overwriting local status.',
    verifyHint: 'Ensure stale updated events cannot downgrade an active subscription state.',
  },

  // SCA / 3DS (2)
  {
    id: 'sca-requires-action',
    category: 'SCA / 3DS',
    severity: 'Blocker',
    title: 'Handle 3D Secure requires_action challenges cleanly',
    detail: 'Use Stripe Checkout, Payment Element, or stripe.handleNextAction() so European EEA/UK cards never fail silently.',
    verifyHint: 'Run a test checkout with pm_card_authenticationRequired and complete the 3DS modal.',
  },
  {
    id: 'sca-off-session-recovery',
    category: 'SCA / 3DS',
    severity: 'Critical',
    title: 'Handle off-session invoice.payment_action_required',
    detail: 'Email customers the hosted_invoice_url when recurring renewals trigger bank-mandated 3DS authentication.',
    verifyHint: 'Trigger invoice.payment_action_required via Stripe CLI and verify recovery link.',
  },

  // Tax (2)
  {
    id: 'tax-automatic-prices',
    category: 'Tax',
    severity: 'Critical',
    title: 'Configure Stripe Tax automatic_tax & Price tax_behavior',
    detail: 'Set explicit tax_behavior (exclusive/inclusive) and valid product tax codes on every active Price.',
    verifyHint: 'Confirm tax line item appears in Checkout Preview for a registered US/EU address.',
  },
  {
    id: 'tax-registrations-address',
    category: 'Tax',
    severity: 'Recommended',
    title: 'Verify tax registrations, nexus alerts & address collection',
    detail: 'Collect billing/shipping address (customer_update.address = auto) and audit active jurisdictional registrations.',
    verifyHint: 'Inspect Dashboard -> Tax -> Registrations & Threshold monitoring.',
  },

  // Dunning / Failed Payments (3)
  {
    id: 'dunning-smart-retries',
    category: 'Dunning',
    severity: 'Critical',
    title: 'Enable Smart Retries & invoice.payment_failed grace flow',
    detail: 'Configure Stripe Billing retry cadence (4 retries over 2–3 weeks) and send automated failed-payment alerts.',
    verifyHint: 'Check Dashboard -> Billing -> Revenue Recovery -> Retries & customer emails.',
  },
  {
    id: 'dunning-billing-portal',
    category: 'Dunning',
    severity: 'Critical',
    title: 'Expose self-serve Stripe Billing Portal for card updates',
    detail: 'Allow past_due customers to update expired cards, download invoices, and manage plans without support tickets.',
    verifyHint: 'Create a live Billing Portal session and verify return_url + allowed actions.',
  },
  {
    id: 'dunning-entitlement-sync',
    category: 'Dunning',
    severity: 'Blocker',
    title: 'Revoke or downgrade access cleanly on unpaid / deleted',
    detail: 'Handle customer.subscription.deleted and status=unpaid transitions deterministically without breaking active grace periods.',
    verifyHint: 'Simulate renewal failure with Stripe Test Clocks and confirm entitlement transition.',
  },

  // Radar Fraud (2)
  {
    id: 'radar-rules-cvc',
    category: 'Radar Fraud',
    severity: 'Critical',
    title: 'Audit Radar rules for CVC/AVS mismatch & high risk_score',
    detail: 'Block failed CVC checks, configure risk-score thresholds (> 75 block / > 65 review), and tune velocity limits.',
    verifyHint: 'Verify pm_card_radarBlock triggers an automated Radar block in test mode.',
  },
  {
    id: 'radar-signals-disputes',
    category: 'Radar Fraud',
    severity: 'Recommended',
    title: 'Load Stripe.js across pages & log dispute evidence trails',
    detail: 'Include Stripe.js site-wide for advanced fraud signal detection and persist IP, timestamp & usage logs for chargebacks.',
    verifyHint: 'Confirm charge.dispute.created alerts route to an on-call inbox or Slack channel.',
  },

  // Key Rotation & Go-Live (3)
  {
    id: 'keys-restricted-rotation',
    category: 'Key Rotation',
    severity: 'Blocker',
    title: 'Scope least-privilege rk_live_ keys & rotation runbook',
    detail: 'Keep sk_live_ / whsec_ strictly server-side, assign scoped Restricted Keys per service, and test zero-downtime key rolling.',
    verifyHint: 'Verify zero secret keys appear in client bundles (grep dist/ for sk_live_ or whsec_).',
  },
  {
    id: 'keys-live-endpoint-version',
    category: 'Key Rotation',
    severity: 'Blocker',
    title: 'Register live webhook URL, live whsec_ & pinned API version',
    detail: 'Live mode requires its own endpoint secret; pin an explicit apiVersion in SDK init to prevent schema drift.',
    verifyHint: 'Confirm live webhook endpoint listens only to required event types and returns 200.',
  },
  {
    id: 'keys-canary-descriptor',
    category: 'Key Rotation',
    severity: 'Blocker',
    title: 'Run $1.00 live canary payment + refund & verify descriptor',
    detail: 'Set a recognizable statement descriptor to curb friendly fraud, then verify a full $1.00 live charge, webhook, DB write, and refund.',
    verifyHint: 'Inspect live Dashboard -> Events & DB audit row before opening public traffic.',
  },
];

export const DEVELOPER_FAQ = [
  {
    q: 'Do any tools in Stripe Mastery Hub send my webhook secrets or payloads to a server?',
    a: 'No. The Flow Architect, HMAC-SHA256 Webhook Simulator, Fee & MRR Calculator, and Readiness Checklist all execute 100% locally in your browser using deterministic TypeScript and the Web Crypto API with zero external API keys or network calls.',
  },
  {
    q: 'Why does Stripe webhook signature verification fail even when my whsec_ secret is right?',
    a: 'The most frequent cause is body parsing middleware modifying the payload before verification. Stripe computes HMAC-SHA256 over "${timestamp}.${rawBodyBytes}". Re-serializing parsed JSON changes whitespace or key order and invalidates the v1 signature.',
  },
  {
    q: 'When should I use ACH Direct Debit instead of cards?',
    a: 'US cards cost 2.9% + $0.30 uncapped ($29.30 on a $1,000 invoice). ACH Direct Debit costs 0.8% capped at $5.00—saving $24.30 on a $1,000 B2B payment. The break-even point is under $15, and savings accelerate sharply above $625.',
  },
  {
    q: 'How should I handle Strong Customer Authentication (3DS / SCA)?',
    a: 'Stripe Checkout and Payment Element manage 3DS challenges automatically. When orchestrating PaymentIntents manually, handle the requires_action status on the client via stripe.handleNextAction().',
  },
];

export const SUPPORTED_STACKS = [
  'Node.js', 'TypeScript', 'Next.js', 'Express', 'Fastify', 'Hono', 'NestJS', 'Bun',
  'Python', 'FastAPI', 'Django', 'Flask', 'Go', 'Gin', 'Fiber', 'Rust', 'Axum',
  'Ruby on Rails', 'PHP / Laravel', 'Java / Spring Boot', 'C# / .NET',
  'React', 'Vue', 'SvelteKit', 'Astro', 'Remix', 'React Native', 'Swift / iOS', 'Kotlin / Android',
  'Supabase', 'Cloudflare Workers', 'Netlify Functions', 'AWS Lambda',
];
