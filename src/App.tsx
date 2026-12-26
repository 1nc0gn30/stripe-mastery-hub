import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CheckSquare,
  Code2,
  ShieldCheck,
  Terminal,
  Webhook,
} from 'lucide-react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { cn } from './lib/utils';

const SimulatorWorkbench = lazy(() =>
  import('./components/SimulatorWorkbench').then((m) => ({ default: m.SimulatorWorkbench }))
);
const FlowArchitect = lazy(() =>
  import('./components/FlowArchitect').then((m) => ({ default: m.FlowArchitect }))
);
const WebhookSimulator = lazy(() =>
  import('./components/WebhookSimulator').then((m) => ({ default: m.WebhookSimulator }))
);
const FeeCalculator = lazy(() =>
  import('./components/FeeCalculator').then((m) => ({ default: m.FeeCalculator }))
);
const ReadinessChecklist = lazy(() =>
  import('./components/ReadinessChecklist').then((m) => ({ default: m.ReadinessChecklist }))
);
const CodeGuides = lazy(() =>
  import('./components/CodeGuides').then((m) => ({ default: m.CodeGuides }))
);
const SearchModal = lazy(() =>
  import('./components/SearchModal').then((m) => ({ default: m.SearchModal }))
);

type WorkbenchTab = 'all' | 'simulator' | 'architect' | 'webhook-lab' | 'fee-calc' | 'checklist' | 'guides';

const TAB_ITEMS: Array<{ id: WorkbenchTab; label: string; badge?: string }> = [
  { id: 'all', label: 'All Tools' },
  { id: 'simulator', label: 'Simulator', badge: '6+MRR' },
  { id: 'architect', label: 'Flow Architect' },
  { id: 'webhook-lab', label: 'Webhook Lab' },
  { id: 'fee-calc', label: 'Fee Calculator' },
  { id: 'checklist', label: 'Go-Live Audit', badge: '18' },
  { id: 'guides', label: 'Code Guides' },
];

function resolveInitialTab(): WorkbenchTab {
  try {
    const q = new URLSearchParams(window.location.search).get('tab');
    if (q === 'simulator') return 'simulator';
    if (q === 'audit' || q === 'checklist') return 'checklist';
    if (q === 'architect' || q === 'webhook-lab' || q === 'fee-calc' || q === 'guides') {
      return q;
    }
  } catch {
    // ignore
  }
  return 'all';
}

function DeferredSection({
  eager,
  label,
  children,
}: {
  eager: boolean;
  label: string;
  children: React.ReactNode;
}) {
  const [visible, setVisible] = useState(eager);
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (eager) {
      setVisible(true);
      return;
    }
    if (visible) return;
    const node = hostRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '240px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [eager, visible]);

  if (!visible) {
    return (
      <div
        ref={hostRef}
        className="mx-auto my-8 max-w-7xl px-4 sm:px-6 lg:px-8"
        aria-label={label}
      >
        <div className="min-h-[220px] rounded-2xl border border-border bg-white/70 p-6 text-xs font-mono text-muted">
          Scroll to load {label}…
        </div>
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="mx-auto my-8 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="min-h-[220px] rounded-2xl border border-border bg-white/70 p-6 text-xs font-mono text-muted">
            Loading {label}…
          </div>
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

const WORKBENCH_CARDS = [
  {
    id: 'architect',
    eyebrow: '01 · FLOW ARCHITECT',
    title: 'Multi-Runtime Code Generator',
    description: 'Checkout, Subscriptions, Usage Meters, Connect & Webhooks across Node, Python, Go, and Next.js.',
    icon: Code2,
  },
  {
    id: 'webhook-lab',
    eyebrow: '02 · WEB CRYPTO',
    title: 'HMAC-SHA256 Webhook Lab',
    description: 'Sign & verify real Stripe-Signature headers, test 1-byte tampering, and export local curl commands.',
    icon: Webhook,
  },
  {
    id: 'fee-calc',
    eyebrow: '03 · ECONOMICS',
    title: 'Fee & Net Margin Calculator',
    description: 'Model cards, international FX, ACH $5 caps, Billing/Tax add-ons, and reverse net gross-up.',
    icon: Calculator,
  },
  {
    id: 'checklist',
    eyebrow: '04 · GO-LIVE AUDIT',
    title: '18-Point Launch Readiness Audit',
    description: 'Audit Webhooks, Idempotency, SCA/3DS, Tax, Dunning, Radar Fraud & Key Rotation with .md report export.',
    icon: CheckSquare,
  },
];

export default function App() {
  const [activeGuideId, setActiveGuideId] = useState<string>('checkout');
  const [activeTab, setActiveTab] = useState<WorkbenchTab>(() => resolveInitialTab());
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('tab');
      if (q && q !== 'all') {
        requestAnimationFrame(() => {
          document.getElementById('workbench-tabs')?.scrollIntoView({ behavior: 'auto', block: 'start' });
        });
      }
    } catch {
      // ignore
    }
  }, []);

  const jumpToSection = (sectionId: string) => {
    if (
      sectionId === 'simulator' ||
      sectionId === 'architect' ||
      sectionId === 'webhook-lab' ||
      sectionId === 'fee-calc' ||
      sectionId === 'checklist' ||
      sectionId === 'guides'
    ) {
      setActiveTab(sectionId);
      setTimeout(() => {
        document.getElementById('workbench-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSelectGuide = (guideId: string) => {
    setActiveGuideId(guideId);
    setActiveTab('guides');
    setTimeout(() => {
      document.getElementById('workbench-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  return (
    <div id="top" className="min-h-screen bg-bg text-ink selection:bg-accent/20 selection:text-accent">
      <Header onSearchOpen={() => setIsSearchOpen(true)} onNavigate={jumpToSection} />

      {isSearchOpen && (
        <Suspense fallback={null}>
          <SearchModal
            isOpen={isSearchOpen}
            onClose={() => setIsSearchOpen(false)}
            onSelectGuide={handleSelectGuide}
            onJumpSection={jumpToSection}
          />
        </Suspense>
      )}

      <main>
        {/* Focused Technical Spec Ledger Hero */}
        <section className="relative border-b border-border bg-bg py-14 sm:py-20">
          <div className="data-grid pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <div className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl border border-border bg-white px-3 py-1.5 font-mono text-[11px] font-medium text-muted shadow-2xs sm:rounded-full sm:py-1">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                  <span>100% IN-BROWSER</span>
                </span>
                <span className="hidden text-border sm:inline">•</span>
                <span>WEB CRYPTO HMAC-SHA256</span>
                <span className="hidden text-border sm:inline">•</span>
                <span>ZERO PAYWALLS</span>
              </div>

              <h1 className="mt-5 font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl lg:text-6xl">
                Architect, sign, and price{' '}
                <span className="text-accent">Stripe integrations.</span>
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
                An open-access engineering workbench for Stripe developers: generate multi-runtime payment flows, verify raw-body webhook signatures with Web Crypto, calculate exact settlement margins, and audit go-live readiness.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => jumpToSection('simulator')}
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-accent/90"
                >
                  Open Payload &amp; MRR Simulator
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpToSection('architect')}
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-white px-5 text-sm font-semibold text-ink transition-colors hover:border-accent/50"
                >
                  Open Flow Architect
                </button>
                <button
                  type="button"
                  onClick={() => jumpToSection('webhook-lab')}
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-white px-5 text-sm font-semibold text-ink transition-colors hover:border-accent/50"
                >
                  <ShieldCheck size={15} className="text-accent" aria-hidden="true" />
                  Test Webhook Signature
                </button>
                <button
                  type="button"
                  onClick={() => jumpToSection('fee-calc')}
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-white px-5 text-sm font-semibold text-ink transition-colors hover:border-accent/50"
                >
                  <Terminal size={15} className="text-muted" aria-hidden="true" />
                  Calculate Fees
                </button>
              </div>
            </div>

            {/* 4-Tool Quick Workbench Strip */}
            <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {WORKBENCH_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => jumpToSection(card.id)}
                    className="group flex flex-col items-start rounded-2xl border border-border bg-white p-5 text-left transition-all hover:border-accent/60 hover:shadow-sm"
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                        {card.eyebrow}
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-bg text-accent transition-colors group-hover:bg-accent group-hover:text-white">
                        <Icon size={16} aria-hidden="true" />
                      </span>
                    </div>
                    <h2 className="mt-3 font-display text-base font-bold text-ink">
                      {card.title}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">
                      {card.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Workbench Tab Bar */}
        <div id="workbench-tabs" className="sticky top-16 z-30 scroll-mt-16 border-b border-border bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 py-2.5 sm:px-6 lg:px-8" role="tablist" aria-label="Stripe workbench modules">
            {TAB_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    'inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors',
                    active
                      ? 'border-accent bg-accent text-white shadow-2xs'
                      : 'border-border bg-bg text-muted hover:border-accent/50 hover:text-ink'
                  )}
                >
                  <span>{item.label}</span>
                  {item.badge && (
                    <span
                      className={cn(
                        'rounded px-1.5 py-0.5 font-mono text-[10px] font-bold',
                        active ? 'bg-indigo-950/45 text-white' : 'bg-white text-accent'
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {(activeTab === 'all' || activeTab === 'simulator') && (
          <DeferredSection eager={activeTab === 'simulator'} label="Payload & MRR Simulator">
            <SimulatorWorkbench />
          </DeferredSection>
        )}
        {(activeTab === 'all' || activeTab === 'architect') && (
          <DeferredSection eager={activeTab === 'architect'} label="Flow Architect">
            <FlowArchitect />
          </DeferredSection>
        )}
        {(activeTab === 'all' || activeTab === 'webhook-lab') && (
          <DeferredSection eager={activeTab === 'webhook-lab'} label="Webhook Lab">
            <WebhookSimulator />
          </DeferredSection>
        )}
        {(activeTab === 'all' || activeTab === 'fee-calc') && (
          <DeferredSection eager={activeTab === 'fee-calc'} label="Fee Calculator">
            <FeeCalculator />
          </DeferredSection>
        )}
        {(activeTab === 'all' || activeTab === 'checklist') && (
          <DeferredSection eager={activeTab === 'checklist'} label="Go-Live Audit">
            <ReadinessChecklist />
          </DeferredSection>
        )}
        {(activeTab === 'all' || activeTab === 'guides') && (
          <DeferredSection eager={activeTab === 'guides'} label="Code Guides">
            <CodeGuides activeGuideId={activeGuideId} onSelectGuide={setActiveGuideId} />
          </DeferredSection>
        )}
      </main>

      <Footer />
    </div>
  );
}
