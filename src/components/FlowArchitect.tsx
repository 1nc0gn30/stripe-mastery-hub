import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  Bookmark,
  Check,
  Copy,
  Database,
  Layers,
  Play,
  Server,
  SlidersHorizontal,
  Terminal,
  Trash2,
  Webhook,
} from 'lucide-react';
import {
  CodeLanguage,
  FLOW_BLUEPRINTS,
  FlowCategory,
  LANGUAGE_LABELS,
} from '../lib/flowEngine';
import {
  DEFAULT_SPEC_MODIFIERS,
  FlowGenerationOutput,
  SpecModifiers,
  generateFlowArchitecture,
} from '../services/flowArchitectService';
import { cn } from '../lib/utils';

const SAVED_SPECS_KEY = 'stripe-mastery-hub:saved-blueprints:v1';

interface SavedBlueprintRecord {
  id: string;
  label: string;
  category: FlowCategory;
  language: CodeLanguage;
  prompt: string;
  modifiers: SpecModifiers;
  savedAt: string;
}

const SCENARIO_PRESETS: Array<{
  id: FlowCategory;
  label: string;
  samplePrompt: string;
}> = [
  {
    id: 'checkout',
    label: 'Hosted Checkout',
    samplePrompt:
      'One-time digital purchase in Next.js with Stripe Tax, idempotent order creation, and webhook fulfillment.',
  },
  {
    id: 'subscriptions',
    label: 'Subscriptions',
    samplePrompt:
      'B2B SaaS with monthly/annual tiers, 14-day free trial, and self-service Customer Portal in Node/TypeScript.',
  },
  {
    id: 'usage',
    label: 'Usage-Based Billing',
    samplePrompt:
      'Pay-as-you-go API metered billing charged per 1,000 requests using Stripe Billing Meters in Python FastAPI.',
  },
  {
    id: 'connect',
    label: 'Connect Marketplace',
    samplePrompt:
      'Multi-vendor marketplace with Express seller onboarding and 10% platform application_fee_amount in Go.',
  },
  {
    id: 'webhooks',
    label: 'Webhooks & Sync',
    samplePrompt:
      'Idempotent raw-body Stripe webhook receiver syncing subscription state to Supabase Postgres.',
  },
];

const MODIFIER_OPTIONS: Array<{ key: keyof SpecModifiers; label: string }> = [
  { key: 'stripeTax', label: 'Stripe Tax' },
  { key: 'idempotencyTable', label: 'SQL Idempotency' },
  { key: 'freeTrial', label: '14-Day Trial' },
  { key: 'promoCodes', label: 'Promo Codes' },
  { key: 'annualDiscount', label: 'Annual Tiers' },
  { key: 'connectSplit', label: 'Connect Split' },
];

const LANGUAGES: CodeLanguage[] = ['node', 'python', 'go', 'nextjs'];

export function FlowArchitect() {
  const [selectedCategory, setSelectedCategory] = useState<FlowCategory>('checkout');
  const [selectedLanguage, setSelectedLanguage] = useState<CodeLanguage>('node');
  const [prompt, setPrompt] = useState('');
  const [modifiers, setModifiers] = useState<SpecModifiers>(DEFAULT_SPEC_MODIFIERS);
  const [codeTab, setCodeTab] = useState<'code' | 'sql'>('code');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [savedSpecs, setSavedSpecs] = useState<SavedBlueprintRecord[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_SPECS_KEY);
      return raw ? (JSON.parse(raw) as SavedBlueprintRecord[]) : [];
    } catch {
      return [];
    }
  });

  const [result, setResult] = useState<FlowGenerationOutput>({
    blueprint: FLOW_BLUEPRINTS.checkout,
    recommendedLanguage: 'node',
    source: 'local-engine',
    customMarkdown: '',
    schemaSql: '',
    modifiersApplied: ['Stripe Tax', 'Idempotent Fulfillment'],
  });

  useEffect(() => {
    let active = true;
    generateFlowArchitecture({
      prompt,
      explicitCategory: prompt.trim() ? undefined : selectedCategory,
      modifiers,
    }).then((out) => {
      if (active) setResult(out);
    });
    return () => {
      active = false;
    };
  }, [selectedCategory, modifiers]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_SPECS_KEY, JSON.stringify(savedSpecs));
    } catch {
      // Ignore storage errors
    }
  }, [savedSpecs]);

  const handleSelectScenario = (category: FlowCategory) => {
    setSelectedCategory(category);
    setPrompt('');
  };

  const toggleModifier = (key: keyof SpecModifiers) => {
    setModifiers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const output = await generateFlowArchitecture({
      prompt,
      explicitCategory: prompt.trim() ? undefined : selectedCategory,
      modifiers,
    });
    setResult(output);
    setSelectedCategory(output.blueprint.id);
    if (prompt.trim()) {
      setSelectedLanguage(output.recommendedLanguage);
    }
  };

  const handleSaveSpec = () => {
    const label = prompt.trim()
      ? prompt.trim().slice(0, 48)
      : `${result.blueprint.title} (${LANGUAGE_LABELS[selectedLanguage]})`;
    const record: SavedBlueprintRecord = {
      id: `${Date.now()}`,
      label,
      category: result.blueprint.id,
      language: selectedLanguage,
      prompt: prompt.trim(),
      modifiers,
      savedAt: new Date().toLocaleDateString(),
    };
    setSavedSpecs((prev) => [record, ...prev].slice(0, 8));
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleLoadSaved = async (rec: SavedBlueprintRecord) => {
    setSelectedCategory(rec.category);
    setSelectedLanguage(rec.language);
    setPrompt(rec.prompt);
    setModifiers(rec.modifiers);
    const out = await generateFlowArchitecture({
      prompt: rec.prompt,
      explicitCategory: rec.prompt ? undefined : rec.category,
      modifiers: rec.modifiers,
    });
    setResult(out);
  };

  const handleDeleteSaved = (id: string) => {
    setSavedSpecs((prev) => prev.filter((item) => item.id !== id));
  };

  const activeCode = result.blueprint.code[selectedLanguage];

  const handleCopyCode = async () => {
    const content = codeTab === 'sql' ? result.schemaSql : activeCode.snippet;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCopyEnv = async () => {
    try {
      await navigator.clipboard.writeText(result.blueprint.envVars.join('\n'));
      setCopiedEnv(true);
      setTimeout(() => setCopiedEnv(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <section id="architect" className="border-b border-border bg-white py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              01 / PAYMENT FLOW ARCHITECT
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Generate production Stripe flows in 4 runtimes
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted sm:text-base">
              Pick an architecture, toggle production invariants, or describe your stack. Runs 100% offline in your browser with zero external API keys.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="inline-flex h-10 items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 font-mono text-xs font-semibold text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              100% Offline Engine
            </span>
          </div>
        </div>

        {/* Scenario Selector Tabs */}
        <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Stripe architecture scenarios">
          {SCENARIO_PRESETS.map((preset) => {
            const active = selectedCategory === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectScenario(preset.id)}
                className={cn(
                  'inline-flex min-h-[44px] items-center rounded-lg border px-4 text-sm font-semibold transition-all',
                  active
                    ? 'border-accent bg-accent text-white shadow-xs'
                    : 'border-border bg-bg text-ink hover:border-accent/40 hover:bg-white'
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Prompt Input & Spec Modifiers Form */}
        <form onSubmit={handleGenerate} className="mb-8 rounded-2xl border border-border bg-bg p-4 sm:p-5">
          <div className="flex flex-col gap-3">
            <label htmlFor="flow-prompt" className="text-xs font-semibold uppercase tracking-wider text-muted">
              Custom Requirement (auto-detects Checkout, Subscriptions, Usage Metering, Connect, Webhooks + Runtime)
            </label>
            <textarea
              id="flow-prompt"
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. 'Next.js SaaS with 14-day free trial, Stripe Tax, and Supabase webhook sync'"
              className="w-full resize-none rounded-xl border border-border bg-white px-4 py-3 text-sm text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none"
            />

            {/* Interactive Architecture Modifiers */}
            <div className="rounded-xl border border-border bg-white p-3">
              <div className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                <SlidersHorizontal size={12} className="text-accent" aria-hidden="true" />
                Architecture Modifiers (updates SQL schema &amp; checklist live)
              </div>
              <div className="flex flex-wrap gap-2">
                {MODIFIER_OPTIONS.map((opt) => {
                  const active = modifiers[opt.key];
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleModifier(opt.key)}
                      className={cn(
                        'min-h-[36px] rounded-lg border px-3 text-xs font-semibold transition-colors',
                        active
                          ? 'border-accent bg-accent/10 text-accent'
                          : 'border-border bg-bg text-muted hover:text-ink'
                      )}
                    >
                      {active ? '✓ ' : '+ '}
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted">Try sample:</span>
                {SCENARIO_PRESETS.slice(0, 3).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPrompt(preset.samplePrompt)}
                    className="min-h-[36px] rounded-md border border-border bg-white px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:border-accent/50 hover:text-ink"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveSpec}
                  className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-border bg-white px-4 text-xs font-semibold text-ink transition-colors hover:border-accent"
                >
                  {savedNotice ? <Check size={14} className="text-emerald-600" /> : <Bookmark size={14} className="text-accent" />}
                  {savedNotice ? 'Saved Locally' : 'Save Spec'}
                </button>
                <button
                  type="submit"
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent/90"
                >
                  <Play size={15} aria-hidden="true" />
                  Build Architecture
                </button>
              </div>
            </div>
          </div>
        </form>

        {/* Saved Specs Drawer Strip */}
        {savedSpecs.length > 0 && (
          <div className="mb-6 rounded-xl border border-border bg-bg p-3.5">
            <p className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
              Saved Offline Blueprints ({savedSpecs.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {savedSpecs.map((spec) => (
                <div
                  key={spec.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => handleLoadSaved(spec)}
                    className="font-medium text-ink hover:text-accent"
                  >
                    {spec.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSaved(spec.id)}
                    aria-label={`Remove saved spec ${spec.label}`}
                    className="p-0.5 text-muted hover:text-rose-600"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Output Workspace Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Blueprint Spec */}
          <div className="flex min-w-0 flex-col gap-5 lg:col-span-5">
            <div className="rounded-2xl border border-border bg-bg p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
                  {result.blueprint.eyebrow}
                </span>
                <span className="rounded-md border border-border bg-white px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-muted">
                  Local Engine
                </span>
              </div>
              <h3 className="mt-2 font-display text-xl font-bold text-ink">
                {result.blueprint.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                {result.blueprint.summary}
              </p>

              <div className="mt-4 border-t border-border pt-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink">
                  <Webhook size={14} className="text-accent" aria-hidden="true" />
                  Required Webhook Events
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {result.blueprint.requiredEvents.map((evt) => (
                    <code
                      key={evt}
                      className="break-all rounded-md border border-border bg-white px-2 py-1 font-mono text-[11px] text-ink"
                    >
                      {evt}
                    </code>
                  ))}
                </div>
              </div>

              <div className="mt-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink">
                    <Server size={14} className="text-accent" aria-hidden="true" />
                    Server Environment Variables
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyEnv}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                  >
                    {copiedEnv ? <Check size={12} /> : <Copy size={12} />}
                    {copiedEnv ? 'Copied' : 'Copy .env'}
                  </button>
                </div>
                <pre className="mt-2 overflow-x-auto rounded-lg bg-console p-3 font-mono text-[11px] leading-relaxed text-slate-200">
                  <code>{result.blueprint.envVars.join('\n')}</code>
                </pre>
              </div>
            </div>

            {/* 3-Layer Implementation Checklist */}
            <div className="rounded-2xl border border-border bg-white p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink">
                <Layers size={14} className="text-accent" aria-hidden="true" />
                Architecture Steps
              </div>
              <div className="mt-4 space-y-4 text-xs leading-relaxed">
                <div>
                  <h4 className="font-mono font-semibold uppercase tracking-wider text-accent">
                    1. Stripe Dashboard
                  </h4>
                  <ul className="mt-1.5 space-y-1.5 text-muted">
                    {result.blueprint.dashboardSteps.map((step, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="font-mono text-ink/60">{i + 1}.</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-mono font-semibold uppercase tracking-wider text-accent">
                    2. Backend &amp; Database
                  </h4>
                  <ul className="mt-1.5 space-y-1.5 text-muted">
                    {result.blueprint.backendSteps.map((step, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="font-mono text-ink/60">{i + 1}.</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-mono font-semibold uppercase tracking-wider text-accent">
                    3. Frontend UX
                  </h4>
                  <ul className="mt-1.5 space-y-1.5 text-muted">
                    {result.blueprint.frontendSteps.map((step, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="font-mono text-ink/60">{i + 1}.</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Multi-Language Production Code & SQL Schema */}
          <div className="flex min-w-0 flex-col gap-5 lg:col-span-7">
            <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-console shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-4 py-3">
                <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Target runtime language">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      role="tab"
                      aria-selected={codeTab === 'code' && selectedLanguage === lang}
                      onClick={() => {
                        setCodeTab('code');
                        setSelectedLanguage(lang);
                      }}
                      className={cn(
                        'min-h-[36px] rounded-md px-3 font-mono text-xs font-medium transition-colors',
                        codeTab === 'code' && selectedLanguage === lang
                          ? 'bg-accent text-white'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      )}
                    >
                      {LANGUAGE_LABELS[lang]}
                    </button>
                  ))}
                  <button
                    type="button"
                    role="tab"
                    aria-selected={codeTab === 'sql'}
                    onClick={() => setCodeTab('sql')}
                    className={cn(
                      'inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 font-mono text-xs font-medium transition-colors',
                      codeTab === 'sql'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    )}
                  >
                    <Database size={12} aria-hidden="true" />
                    Postgres SQL
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 font-mono text-xs font-medium text-slate-100 transition-colors hover:border-accent hover:text-white"
                >
                  {copiedCode ? (
                    <Check size={13} className="text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy size={13} aria-hidden="true" />
                  )}
                  {copiedCode ? 'Copied' : codeTab === 'sql' ? 'Copy SQL' : 'Copy Code'}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-2 font-mono text-[11px] text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Terminal size={12} aria-hidden="true" />
                  {codeTab === 'sql' ? 'migrations/001_stripe_ledger.sql' : activeCode.filename}
                </span>
                <span>Pinned API: 2025-02-24.acacia</span>
              </div>

              <div className="flex-1 overflow-x-auto p-5">
                <pre className="font-mono text-xs leading-relaxed text-slate-100">
                  <code>{codeTab === 'sql' ? result.schemaSql : activeCode.snippet}</code>
                </pre>
              </div>

              <div className="border-t border-slate-800 bg-slate-900/70 px-5 py-3.5">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Production Guardrails
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
                  {result.blueprint.notes.map((note, idx) => (
                    <li key={idx}>• {note}</li>
                  ))}
                </ul>
              </div>
            </div>

            {result.customMarkdown && (
              <div className="rounded-2xl border border-accent/25 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
                    DETERMINISTIC OFFLINE ARCHITECTURE BRIEF
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.modifiersApplied.map((mod) => (
                      <span
                        key={mod}
                        className="rounded-md bg-bg px-2 py-0.5 font-mono text-[10px] font-semibold text-muted"
                      >
                        {mod}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="prose prose-sm mt-3 max-w-none text-xs leading-relaxed text-ink">
                  <ReactMarkdown>{result.customMarkdown}</ReactMarkdown>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
