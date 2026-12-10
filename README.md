# Stripe Mastery Hub

Client-side React and TypeScript Stripe developer workbench generating payment flow architectures, webhook HMAC signatures, and processing fee models.

## What It Does

- **Payment Flow & Architecture Generator**: Models 5 core Stripe patterns (**Hosted Checkout**, **SaaS Subscriptions & Billing Portal**, **Usage-Based Metered Billing**, **Stripe Connect Marketplace Splits**, **Idempotent Webhooks**) in `src/lib/flowEngine.ts` and outputs code for **Node/TypeScript**, **Python (FastAPI)**, **Go**, and **Next.js App Router**, with optional BYOK Gemini routing via `netlify/functions/flow-architect.ts`.
- **Webhook HMAC-SHA256 Simulator & Verifier**: Computes real `t=<timestamp>,v1=<hex_hmac_sha256>` `Stripe-Signature` headers locally via Web Crypto (`crypto.subtle`), verifies headers with constant-time hex comparison and configurable replay tolerance (`300s` default), simulates 1-byte tampering and stale replays, and generates `curl` test commands (`src/lib/webhookCrypto.ts`).
- **Processing Fee & Net Margin Calculator**: Models US Domestic (`2.9% + $0.30`), International (`+1.5%`), International + FX (`+2.5%`), MOTO (`3.4% + $0.30`), ACH (`0.8%`, `$5.00` cap), AMEX, IC+, Billing (`+0.7%`), Tax (`+0.5%`), Invoicing Plus (`+0.4%`), and Connect splits with forward and reverse gross-up modes (`src/lib/feeCalculator.ts`).
- **Go-Live Checklist & Code Guides**: Persists a 12-point idempotency/webhook launch checklist in `localStorage` (`src/components/ReadinessChecklist.tsx`) alongside searchable guides (`src/components/CodeGuides.tsx`, `src/components/SearchModal.tsx`).

## Tech Stack & Structure

- **Frontend**: React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4, `react-markdown`, Motion 12, Lucide React
- **Crypto & Hosting**: Browser Web Crypto API (`crypto.subtle`), Netlify Functions (`netlify/functions/flow-architect.ts`), Express 4, `@google/genai`

| Path | Purpose |
| --- | --- |
| `src/components/FlowArchitect.tsx` | Multi-language payment architecture generator UI |
| `src/components/WebhookSimulator.tsx` | `Stripe-Signature` HMAC-SHA256 signer and verifier UI |
| `src/components/FeeCalculator.tsx` | Processing fee and reverse gross-up calculator UI |
| `src/components/ReadinessChecklist.tsx`, `CodeGuides.tsx` | 12-point launch checklist and searchable guides |
| `src/lib/` | `flowEngine.ts`, `webhookCrypto.ts`, `feeCalculator.ts`, `utils.ts` |
| `netlify/functions/flow-architect.ts` | Serverless `/api/flow-architect` endpoint |
| `tests/stripe-workbench.test.ts` | Unit tests for fee, flow, and webhook crypto engines |

## Quickstart

```bash
git clone https://github.com/1nc0gn30/stripe-mastery-hub.git
cd stripe-mastery-hub
npm install

# Start Vite dev server on port 3000
npm run dev

# Run TypeScript check and test suite
npm run lint
npm test

# Build and preview production bundle
npm run build
npm run preview
```

---

Engineered by Neal Frazier Tech ([@1nc0gn30](https://github.com/1nc0gn30)) • [NullAI Platform](https://nullai.tech)
