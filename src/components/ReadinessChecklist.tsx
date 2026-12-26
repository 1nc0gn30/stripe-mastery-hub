import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CheckSquare,
  Copy,
  Download,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Square,
} from 'lucide-react';
import {
  READINESS_CHECKLIST,
  type ChecklistCategory,
} from '../data/guides';
import { cn } from '../lib/utils';

const STORAGE_KEY = 'stripe-mastery-hub:checklist:v2';
const META_STORAGE_KEY = 'stripe-mastery-hub:audit-meta:v1';

const CATEGORIES: Array<'All' | ChecklistCategory> = [
  'All',
  'Webhooks',
  'Idempotency',
  'SCA / 3DS',
  'Tax',
  'Dunning',
  'Radar Fraud',
  'Key Rotation',
];

const DOMAIN_CATEGORIES: ChecklistCategory[] = [
  'Webhooks',
  'Idempotency',
  'SCA / 3DS',
  'Tax',
  'Dunning',
  'Radar Fraud',
  'Key Rotation',
];

function createIdempotencyKey(scope: string): string {
  const randomPart =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 18);
  const cleanScope = scope.toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'charge';
  return `idem_${cleanScope}_${randomPart}`;
}

export function buildLaunchAuditMarkdown(params: {
  serviceName: string;
  checkedIds: string[];
  idemKey: string;
}): string {
  const checkedSet = new Set(params.checkedIds);
  const total = READINESS_CHECKLIST.length;
  const completed = READINESS_CHECKLIST.filter((item) => checkedSet.has(item.id)).length;
  const pct = Math.round((completed / total) * 100);
  const openBlockers = READINESS_CHECKLIST.filter(
    (item) => item.severity === 'Blocker' && !checkedSet.has(item.id)
  );
  const status =
    openBlockers.length > 0
      ? `BLOCKED (${openBlockers.length} launch blocker${openBlockers.length === 1 ? '' : 's'} remaining)`
      : completed === total
        ? 'APPROVED — 100% GO-LIVE READY'
        : 'CONDITIONAL — All blockers cleared; verify remaining checks';

  const lines: string[] = [
    `# Stripe Go-Live Production Readiness Audit — ${params.serviceName.trim() || 'Payments Service'}`,
    '',
    `- **Generated:** ${new Date().toISOString().slice(0, 10)}`,
    `- **Readiness Score:** ${completed} / ${total} (${pct}%)`,
    `- **Launch Gate Status:** ${status}`,
    `- **Sample Scoped Idempotency-Key:** \`${params.idemKey}\``,
    '',
    '## Domain Readiness Summary',
    '',
    '| Domain | Completed | Score |',
    '| --- | --- | --- |',
  ];

  for (const cat of DOMAIN_CATEGORIES) {
    const items = READINESS_CHECKLIST.filter((i) => i.category === cat);
    const done = items.filter((i) => checkedSet.has(i.id)).length;
    const catPct = Math.round((done / Math.max(1, items.length)) * 100);
    lines.push(`| ${cat} | ${done} / ${items.length} | ${catPct}% |`);
  }

  lines.push('', '## Detailed Launch Invariants (18 Checks)', '');

  for (const cat of DOMAIN_CATEGORIES) {
    const items = READINESS_CHECKLIST.filter((i) => i.category === cat);
    lines.push(`### ${cat}`);
    for (const item of items) {
      const box = checkedSet.has(item.id) ? 'x' : ' ';
      lines.push(`- [${box}] **[${item.severity}] ${item.title}**`);
      lines.push(`  - Requirement: ${item.detail}`);
      lines.push(`  - Verification: ${item.verifyHint}`);
    }
    lines.push('');
  }

  lines.push('---', '_Exported locally offline via Stripe Mastery Hub — zero keys or secrets transmitted._');
  return lines.join('\n');
}

export function ReadinessChecklist() {
  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved) as string[];
      const validIds = new Set(READINESS_CHECKLIST.map((i) => i.id));
      return Array.isArray(parsed) ? parsed.filter((id) => validIds.has(id)) : [];
    } catch {
      return [];
    }
  });

  const [serviceName, setServiceName] = useState<string>(() => {
    try {
      return localStorage.getItem(META_STORAGE_KEY) || 'SaaS Billing Production Launch';
    } catch {
      return 'SaaS Billing Production Launch';
    }
  });

  const [activeCategory, setActiveCategory] = useState<'All' | ChecklistCategory>('All');
  const [idemScope, setIdemScope] = useState('checkout_ord_481');
  const [idemKey, setIdemKey] = useState(() => createIdempotencyKey('checkout_ord_481'));
  const [copiedIdem, setCopiedIdem] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [checkedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(META_STORAGE_KEY, serviceName);
    } catch {
      // ignore
    }
  }, [serviceName]);

  const toggleItem = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const filtered =
    activeCategory === 'All'
      ? READINESS_CHECKLIST
      : READINESS_CHECKLIST.filter((item) => item.category === activeCategory);

  const totalCount = READINESS_CHECKLIST.length;
  const completedCount = checkedIds.length;
  const progressPct = Math.round((completedCount / totalCount) * 100);

  const openBlockersCount = useMemo(
    () =>
      READINESS_CHECKLIST.filter(
        (item) => item.severity === 'Blocker' && !checkedIds.includes(item.id)
      ).length,
    [checkedIds]
  );

  const domainBreakdown = useMemo(
    () =>
      DOMAIN_CATEGORIES.map((cat) => {
        const items = READINESS_CHECKLIST.filter((i) => i.category === cat);
        const done = items.filter((i) => checkedIds.includes(i.id)).length;
        return {
          category: cat,
          done,
          total: items.length,
          pct: Math.round((done / Math.max(1, items.length)) * 100),
        };
      }),
    [checkedIds]
  );

  const launchReportMarkdown = useMemo(
    () => buildLaunchAuditMarkdown({ serviceName, checkedIds, idemKey }),
    [serviceName, checkedIds, idemKey]
  );

  const handleRegenerateIdem = () => {
    setIdemKey(createIdempotencyKey(idemScope));
  };

  const handleCopyIdem = async () => {
    try {
      await navigator.clipboard.writeText(idemKey);
      setCopiedIdem(true);
      setTimeout(() => setCopiedIdem(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(launchReportMarkdown);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadReport = () => {
    const slug = (serviceName || 'stripe-go-live-audit')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    const blob = new Blob([launchReportMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'stripe'}-go-live-report.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section id="checklist" className="border-b border-border bg-bg py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header & Live Readiness Score */}
        <div className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="space-y-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              04 / GO-LIVE PRODUCTION READINESS AUDIT
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              18-Point Stripe Production Launch Audit
            </h2>
            <p className="max-w-2xl text-sm text-muted sm:text-base">
              Audit Webhooks, Idempotency, SCA/3DS, Tax, Dunning, Radar Fraud, and Key Rotation in{' '}
              <code className="font-mono text-xs text-ink">localStorage</code> before flipping from{' '}
              <code className="font-mono text-xs text-ink">sk_test_</code> to{' '}
              <code className="font-mono text-xs text-ink">sk_live_</code>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-xl border border-border bg-white px-4 py-2.5">
              <div className="flex items-center justify-between gap-4">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                  Readiness Score
                </span>
                <span className="font-mono text-sm font-bold text-ink tabular-nums">
                  {completedCount}/{totalCount} ({progressPct}%)
                </span>
              </div>
              <div className="mt-1.5 h-2 w-44 overflow-hidden rounded-full bg-bg">
                <div
                  className={cn(
                    'h-full transition-all',
                    progressPct === 100
                      ? 'bg-emerald-500'
                      : openBlockersCount === 0
                        ? 'bg-accent'
                        : 'bg-amber-500'
                  )}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleCopyReport()}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 text-xs font-semibold text-ink hover:border-accent"
            >
              {copiedReport ? (
                <Check size={14} className="text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
              {copiedReport ? 'Copied Report' : 'Copy MD'}
            </button>

            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-white shadow-xs hover:bg-accent/90"
            >
              <Download size={14} aria-hidden="true" />
              Export Report .md
            </button>

            {completedCount > 0 && (
              <button
                type="button"
                onClick={() => setCheckedIds([])}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border bg-white px-3 text-xs font-semibold text-muted hover:text-ink"
              >
                <RotateCcw size={14} aria-hidden="true" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Gate Status Banner + Service Label + 7-Domain Mini Readiness Bars */}
        <div className="mb-6 rounded-2xl border border-border bg-white p-4 sm:p-5 space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              {openBlockersCount === 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-xs font-bold text-emerald-800">
                  <CheckCircle2 size={14} aria-hidden="true" />
                  {progressPct === 100
                    ? '100% READY FOR LIVE TRAFFIC'
                    : 'ALL BLOCKERS CLEARED'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-mono text-xs font-bold text-amber-900">
                  <AlertTriangle size={14} aria-hidden="true" />
                  {openBlockersCount} LAUNCH BLOCKER{openBlockersCount === 1 ? '' : 'S'} OPEN
                </span>
              )}

              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted">
                <ShieldCheck size={14} className="text-accent" aria-hidden="true" />
                7 Domains · Persisted Offline
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="audit-service-name" className="font-mono text-[11px] font-semibold text-muted">
                Release Label:
              </label>
              <input
                id="audit-service-name"
                type="text"
                value={serviceName}
                onChange={(e) => setServiceName(e.target.value)}
                className="h-9 w-56 max-w-full rounded-lg border border-border bg-bg px-3 text-xs font-medium text-ink focus:border-accent focus:outline-none"
                placeholder="Release / Service Name"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {domainBreakdown.map((d) => (
              <button
                key={d.category}
                type="button"
                onClick={() => setActiveCategory(d.category)}
                className={cn(
                  'rounded-xl border p-2.5 text-left transition-colors',
                  activeCategory === d.category
                    ? 'border-accent bg-accent/5'
                    : 'border-border bg-bg/60 hover:border-accent/40'
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate font-mono text-[10px] font-bold uppercase text-ink">
                    {d.category}
                  </span>
                  <span className="font-mono text-[10px] font-bold tabular-nums text-accent">
                    {d.done}/{d.total}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white">
                  <div
                    className={cn(
                      'h-full transition-all',
                      d.pct === 100 ? 'bg-emerald-500' : 'bg-accent'
                    )}
                    style={{ width: `${d.pct}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Live Idempotency Key Generator Bar */}
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-accent">
              <KeyRound size={14} aria-hidden="true" />
              Idempotency-Key Builder
            </span>
            <label htmlFor="idem-scope" className="sr-only">
              Idempotency key scope
            </label>
            <input
              id="idem-scope"
              type="text"
              value={idemScope}
              onChange={(e) => {
                setIdemScope(e.target.value);
                setIdemKey(createIdempotencyKey(e.target.value));
              }}
              className="h-9 w-44 rounded-lg border border-border bg-bg px-2.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
            />
            <code className="max-w-full overflow-x-auto rounded-lg border border-border bg-bg px-3 py-1.5 font-mono text-xs text-ink">
              {idemKey}
            </code>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRegenerateIdem}
              className="inline-flex h-10 items-center rounded-lg border border-border bg-bg px-3 text-xs font-semibold text-ink hover:border-accent"
            >
              Regenerate
            </button>
            <button
              type="button"
              onClick={() => void handleCopyIdem()}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-xs font-semibold text-white hover:bg-ink/90"
            >
              {copiedIdem ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
              {copiedIdem ? 'Copied' : 'Copy Key'}
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="mb-5 flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => {
            const count =
              cat === 'All'
                ? READINESS_CHECKLIST.length
                : READINESS_CHECKLIST.filter((i) => i.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={cn(
                  'min-h-[40px] rounded-lg border px-3.5 text-xs font-semibold transition-colors',
                  activeCategory === cat
                    ? 'border-accent bg-accent text-white'
                    : 'border-border bg-white text-muted hover:text-ink'
                )}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        {/* 18-Invariant Checklist Grid */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((item) => {
            const done = checkedIds.includes(item.id);
            const severityStyle =
              item.severity === 'Blocker'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : item.severity === 'Critical'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200';
            return (
              <button
                key={item.id}
                type="button"
                role="checkbox"
                aria-checked={done}
                onClick={() => toggleItem(item.id)}
                className={cn(
                  'flex items-start gap-3.5 rounded-xl border p-4 text-left transition-all',
                  done
                    ? 'border-emerald-300 bg-emerald-50/70'
                    : 'border-border bg-white hover:border-accent/40'
                )}
              >
                <span className="mt-0.5 shrink-0 text-accent">
                  {done ? (
                    <CheckSquare size={18} className="text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Square size={18} className="text-muted" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        'rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase',
                        done ? 'border-emerald-200 bg-emerald-100 text-emerald-800' : severityStyle
                      )}
                    >
                      {done ? 'Verified' : item.severity}
                    </span>
                    <span className="rounded bg-bg px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-muted">
                      {item.category}
                    </span>
                  </div>
                  <p
                    className={cn(
                      'text-sm font-semibold leading-snug',
                      done ? 'text-emerald-950 line-through' : 'text-ink'
                    )}
                  >
                    {item.title}
                  </p>
                  <p className="text-xs leading-relaxed text-muted">{item.detail}</p>
                  <p className="font-mono text-[11px] leading-snug text-accent/90">
                    Verify: {item.verifyHint}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
