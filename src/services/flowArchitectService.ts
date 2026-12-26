import {
  FlowBlueprint,
  FlowCategory,
  CodeLanguage,
  generateDeterministicBlueprint,
} from '../lib/flowEngine';

export interface SpecModifiers {
  freeTrial: boolean;
  stripeTax: boolean;
  promoCodes: boolean;
  connectSplit: boolean;
  idempotencyTable: boolean;
  annualDiscount: boolean;
}

export const DEFAULT_SPEC_MODIFIERS: SpecModifiers = {
  freeTrial: false,
  stripeTax: true,
  promoCodes: false,
  connectSplit: false,
  idempotencyTable: true,
  annualDiscount: false,
};

export interface FlowGenerationOutput {
  blueprint: FlowBlueprint;
  recommendedLanguage: CodeLanguage;
  source: 'local-engine';
  customMarkdown: string;
  schemaSql: string;
  modifiersApplied: string[];
}

function buildSchemaSql(category: FlowCategory, modifiers: SpecModifiers): string {
  const blocks: string[] = [];

  if (modifiers.idempotencyTable) {
    blocks.push(`-- 1. Idempotent Stripe Webhook Event Ledger (prevents duplicate fulfillment)
CREATE TABLE IF NOT EXISTS stripe_webhook_events (
  event_id        TEXT PRIMARY KEY,
  event_type      TEXT NOT NULL,
  api_version     TEXT NOT NULL,
  received_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at    TIMESTAMPTZ,
  status          TEXT NOT NULL DEFAULT 'received'
);`);
  }

  blocks.push(`-- 2. Billing Customer Link
CREATE TABLE IF NOT EXISTS billing_customers (
  user_id             UUID PRIMARY KEY,
  stripe_customer_id  TEXT UNIQUE NOT NULL,
  email               TEXT NOT NULL,
  tax_exempt          TEXT NOT NULL DEFAULT 'none',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`);

  if (category === 'subscriptions' || category === 'usage') {
    blocks.push(`-- 3. Subscription Entitlements State Machine
CREATE TABLE IF NOT EXISTS subscriptions (
  stripe_subscription_id TEXT PRIMARY KEY,
  user_id                UUID NOT NULL REFERENCES billing_customers(user_id),
  price_id               TEXT NOT NULL,
  status                 TEXT NOT NULL, -- trialing | active | past_due | canceled
  current_period_end     TIMESTAMPTZ NOT NULL,
  cancel_at_period_end   BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`);
  }

  if (category === 'connect' || modifiers.connectSplit) {
    blocks.push(`-- 4. Stripe Connect Connected Accounts & Splits
CREATE TABLE IF NOT EXISTS connected_sellers (
  seller_id           UUID PRIMARY KEY,
  stripe_account_id   TEXT UNIQUE NOT NULL,
  charges_enabled     BOOLEAN NOT NULL DEFAULT FALSE,
  payouts_enabled     BOOLEAN NOT NULL DEFAULT FALSE,
  platform_fee_bps    INTEGER NOT NULL DEFAULT 1000, -- 10.00%
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`);
  }

  if (category === 'checkout' || category === 'webhooks') {
    blocks.push(`-- 3. One-Time Orders Ledger
CREATE TABLE IF NOT EXISTS orders (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  checkout_session_id TEXT UNIQUE NOT NULL,
  payment_intent_id   TEXT UNIQUE,
  user_id             UUID NOT NULL,
  amount_total_cents  INTEGER NOT NULL,
  currency            TEXT NOT NULL DEFAULT 'usd',
  fulfillment_status  TEXT NOT NULL DEFAULT 'paid',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`);
  }

  return blocks.join('\n\n');
}

function buildTailoredAddendum(
  prompt: string,
  blueprint: FlowBlueprint,
  modifiers: SpecModifiers
): { markdown: string; applied: string[] } {
  const lower = prompt.toLowerCase();
  const applied: string[] = [];
  const bullets: string[] = [];

  if (modifiers.freeTrial || /trial|14-day|7-day/.test(lower)) {
    applied.push('Trial & Dunning Guard');
    bullets.push(
      '- **Free Trial Configuration:** Set `subscription_data.trial_period_days = 14` and `payment_method_collection: "if_required"` (or `"always"` to reduce cardless abuse). Handle `customer.subscription.trial_will_end` 3 days prior.'
    );
  }
  if (modifiers.stripeTax || /\btax\b|vat|gst/.test(lower)) {
    applied.push('Stripe Tax');
    bullets.push(
      '- **Automatic Tax & Billing Address:** Enable `automatic_tax: { enabled: true }` and `customer_update: { address: "auto" }` so VAT/GST/sales tax rates resolve server-side without hardcoded tables.'
    );
  }
  if (modifiers.promoCodes || /coupon|promo|discount/.test(lower)) {
    applied.push('Promotion Codes');
    bullets.push(
      '- **Promotion Codes:** Pass `allow_promotion_codes: true` on Checkout Sessions instead of building custom coupon validation logic.'
    );
  }
  if (modifiers.connectSplit || /connect|marketplace|split|vendor|seller/.test(lower)) {
    applied.push('Connect Destination Split');
    bullets.push(
      '- **Marketplace Fee Split:** Use `transfer_data: { destination: acct_... }` + `application_fee_amount` (integer cents) and listen to `account.updated` before marking a seller live.'
    );
  }
  if (modifiers.idempotencyTable || /idempoten|supabase|postgres|prisma|duplicate/.test(lower)) {
    applied.push('Idempotent Fulfillment');
    bullets.push(
      '- **Idempotency & Replay Safety:** Insert `event.id` into `stripe_webhook_events` inside the same SQL transaction as entitlement updates (`ON CONFLICT DO NOTHING`) and send scoped `Idempotency-Key` headers on every write API call.'
    );
  }
  if (modifiers.annualDiscount || /annual|yearly|mrr|arr/.test(lower)) {
    applied.push('Monthly + Annual Pricing');
    bullets.push(
      '- **Monthly/Annual Price Switching:** Configure separate recurring Price IDs (`price_pro_monthly`, `price_pro_annual`) and allow self-service proration inside Stripe Customer Portal.'
    );
  }

  if (bullets.length === 0) {
    applied.push('Baseline Production Spec');
    bullets.push(
      '- **Core Invariant:** Never trust client-supplied amounts or redirect query parameters; fulfill exclusively from HMAC-verified webhook events.'
    );
  }

  const promptLine = prompt.trim()
    ? `**Prompt Analyzed:** _"${prompt.trim()}"_\n\n`
    : '';

  const markdown = [
    promptLine + `**Selected Architecture:** \`${blueprint.title}\` (${blueprint.requiredEvents.length} required webhook events).`,
    '',
    '### Tailored Implementation Rules',
    ...bullets,
    '',
    '### Fast Local Verification Flow',
    `1. Copy the generated code snippet and \`.env\` variables into your server.`,
    `2. Jump to **Section 02 (Webhook Crypto Lab)** to sign \`${blueprint.requiredEvents[0]}\` with Web Crypto HMAC-SHA256.`,
    `3. Verify your pricing unit economics in **Section 03 (Fee & MRR Calculator)** before switching to \`sk_live_\`.`,
  ].join('\n');

  return { markdown, applied };
}

export async function generateFlowArchitecture(params: {
  prompt: string;
  explicitCategory?: FlowCategory;
  modifiers?: SpecModifiers;
}): Promise<FlowGenerationOutput> {
  const local = generateDeterministicBlueprint(params.prompt, params.explicitCategory);
  const modifiers = params.modifiers ?? DEFAULT_SPEC_MODIFIERS;
  const { markdown, applied } = buildTailoredAddendum(params.prompt, local.blueprint, modifiers);
  const schemaSql = buildSchemaSql(local.blueprint.id, modifiers);

  return {
    ...local,
    source: 'local-engine',
    customMarkdown: markdown,
    schemaSql,
    modifiersApplied: applied,
  };
}
