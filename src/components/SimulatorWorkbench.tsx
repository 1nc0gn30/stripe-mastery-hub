import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileJson,
  Globe,
  KeyRound,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  WEBHOOK_INSPECTOR_EVENTS,
  type WebhookInspectorEvent,
} from '../data/webhookInspectorEvents';
import { computeMrrRevenueProjection } from '../lib/mrrSimulator';
import { cn } from '../lib/utils';

const CHECKLIST_STORAGE_KEY = 'stripe-mastery-hub:inspector-checklist:v1';

const fmtUsd = (val: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: val >= 1000 ? 0 : 2,
  }).format(val);

const fmtExactUsd = (val: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);

export function SimulatorWorkbench() {
  // Part A: Webhook Payload Inspector state
  const [selectedEventId, setSelectedEventId] = useState<string>(WEBHOOK_INSPECTOR_EVENTS[0].id);
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });
  const [copiedPayload, setCopiedPayload] = useState(false);

  // Part B: Fee & 12-Month MRR Revenue Calculator state
  const [priceUsd, setPriceUsd] = useState<number>(49);
  const [monthlyVolume, setMonthlyVolume] = useState<number>(220);
  const [newMonthlySubs, setNewMonthlySubs] = useState<number>(32);
  const [internationalCardPct, setInternationalCardPct] = useState<number>(25);
  const [includeBilling, setIncludeBilling] = useState<boolean>(true);
  const [includeTax, setIncludeTax] = useState<boolean>(true);
  const [monthlyChurnPct, setMonthlyChurnPct] = useState<number>(3.5);
  const [selectedMonth, setSelectedMonth] = useState<number>(12);

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checkedMap));
    } catch {
      // ignore storage errors
    }
  }, [checkedMap]);

  const activeEvent: WebhookInspectorEvent = useMemo(
    () =>
      WEBHOOK_INSPECTOR_EVENTS.find((e) => e.id === selectedEventId) ??
      WEBHOOK_INSPECTOR_EVENTS[0],
    [selectedEventId]
  );

  const jsonLines = useMemo(
    () => JSON.stringify(activeEvent.payload, null, 2).split('\n'),
    [activeEvent]
  );

  const criticalMatches = useMemo(
    () => activeEvent.criticalFields.map((f) => f.keyMatch),
    [activeEvent]
  );

  const completedChecks = activeEvent.handlerChecklist.filter(
    (_, idx) => checkedMap[`${activeEvent.id}-${idx}`]
  ).length;

  const toggleCheck = (eventId: string, idx: number) => {
    const key = `${eventId}-${idx}`;
    setCheckedMap((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(activeEvent.payload, null, 2));
      setCopiedPayload(true);
      setTimeout(() => setCopiedPayload(false), 1800);
    } catch {
      // ignore
    }
  };

  // Part B projection
  const projection = useMemo(
    () =>
      computeMrrRevenueProjection({
        priceUsd,
        monthlyVolume,
        newMonthlySubs,
        internationalCardPct,
        includeBilling,
        includeTax,
        monthlyChurnPct,
      }),
    [
      priceUsd,
      monthlyVolume,
      newMonthlySubs,
      internationalCardPct,
      includeBilling,
      includeTax,
      monthlyChurnPct,
    ]
  );

  const activeMonthPoint =
    projection.curve12Months.find((p) => p.month === selectedMonth) ??
    projection.curve12Months[projection.curve12Months.length - 1];

  // SVG 12-Month MRR Curve geometry
  const chartW = 560;
  const chartH = 210;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;
  const maxVal = Math.max(
    100,
    ...projection.curve12Months.map((p) => p.grossMrr)
  );

  const xForMonth = (idx: number) =>
    padL + (idx / Math.max(1, projection.curve12Months.length - 1)) * innerW;
  const yForVal = (val: number) => padT + innerH - (val / maxVal) * innerH;

  const grossPath = projection.curve12Months
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xForMonth(idx).toFixed(1)} ${yForVal(p.grossMrr).toFixed(1)}`)
    .join(' ');
  const netPath = projection.curve12Months
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xForMonth(idx).toFixed(1)} ${yForVal(p.netMrr).toFixed(1)}`)
    .join(' ');
  const netAreaPath = `${netPath} L ${xForMonth(11).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${xForMonth(0).toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  return (
    <section id="simulator" className="border-b border-border bg-bg py-14 sm:py-18">
      <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
        {/* PART 1: INTERACTIVE WEBHOOK PAYLOAD INSPECTOR */}
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                WAVE 3 SIMULATOR · 01 / WEBHOOK PAYLOAD INSPECTOR
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                Stripe Webhook Event Inspector &amp; Idempotency Rules
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-muted sm:text-base">
                Browse 6 production Stripe event JSON payloads with highlighted critical fields, exact idempotency key rules, replay risks, and an interactive handler verification checklist.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-3.5 py-2 font-mono text-xs font-semibold text-ink self-start md:self-end">
              <FileJson size={15} className="text-accent" aria-hidden="true" />
              <span>
                {completedChecks}/{activeEvent.handlerChecklist.length} handler checks done
              </span>
            </div>
          </div>

          {/* 6 Event Selector Pills */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {WEBHOOK_INSPECTOR_EVENTS.map((evt) => {
              const active = evt.id === activeEvent.id;
              return (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => setSelectedEventId(evt.id)}
                  className={cn(
                    'flex min-h-[54px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-all',
                    active
                      ? 'border-accent bg-accent text-white shadow-xs'
                      : 'border-border bg-white text-ink hover:border-accent/50'
                  )}
                >
                  <div className="min-w-0">
                    <span className="block truncate font-mono text-xs font-bold">
                      {evt.eventType}
                    </span>
                    <span
                      className={cn(
                        'block font-mono text-[10px] uppercase tracking-wider',
                        active ? 'text-white/95' : 'text-muted'
                      )}
                    >
                      {evt.category}
                    </span>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase',
                      active
                        ? 'bg-indigo-950/45 text-white'
                        : evt.severity === 'critical'
                          ? 'bg-rose-100 text-rose-800'
                          : evt.severity === 'warning'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-emerald-100 text-emerald-800'
                    )}
                  >
                    {evt.severity}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Inspector Split Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Highlighted JSON Viewer */}
            <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-console lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-4 py-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
                  <span className="truncate font-mono text-xs font-bold text-white">
                    {activeEvent.eventType}
                  </span>
                  <span className="hidden rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300 sm:inline">
                    Critical fields highlighted
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 font-mono text-xs text-slate-100 hover:border-accent"
                >
                  {copiedPayload ? (
                    <Check size={12} className="text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy size={12} aria-hidden="true" />
                  )}
                  {copiedPayload ? 'Copied JSON' : 'Copy JSON'}
                </button>
              </div>

              <div className="border-b border-slate-800/80 bg-slate-950/70 px-4 py-2.5 text-xs text-slate-300">
                {activeEvent.summary}
              </div>

              <div className="max-h-[470px] overflow-auto p-3 font-mono text-[11px] leading-relaxed">
                {jsonLines.map((line, i) => {
                  const isCritical = criticalMatches.some((match) => line.includes(match));
                  return (
                    <div
                      key={`${activeEvent.id}-line-${i}`}
                      className={cn(
                        'flex gap-3 rounded px-2 py-0.5',
                        isCritical
                          ? 'bg-amber-500/20 text-amber-100 border-l-2 border-amber-400'
                          : 'text-slate-200'
                      )}
                    >
                      <span className="w-6 shrink-0 select-none text-right text-slate-300" aria-hidden="true">
                        {i + 1}
                      </span>
                      <span className="whitespace-pre">{line}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Critical Fields, Idempotency Rule, Handler Checklist */}
            <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
              {/* Idempotency Key Rule Card */}
              <div className="rounded-2xl border border-accent/30 bg-white p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-accent">
                    <KeyRound size={14} aria-hidden="true" /> Idempotency Key Rule
                  </span>
                  <span className="rounded-md bg-bg px-2 py-0.5 font-mono text-[10px] font-bold text-ink border border-border">
                    {activeEvent.dedupeKey}
                  </span>
                </div>
                <p className="text-xs font-medium leading-relaxed text-ink">
                  {activeEvent.idempotencyKeyRule}
                </p>
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
                  <span>
                    <strong>Replay Risk:</strong> {activeEvent.replayRisk}
                  </span>
                </div>
              </div>

              {/* Highlighted Critical Fields */}
              <div className="rounded-2xl border border-border bg-white p-5 space-y-3">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-muted">
                  Highlighted Critical Fields ({activeEvent.criticalFields.length})
                </p>
                <div className="space-y-2">
                  {activeEvent.criticalFields.map((field) => (
                    <div
                      key={field.path}
                      className="rounded-xl border border-border bg-bg p-3 space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <code className="font-mono text-[11px] font-bold text-accent">
                          {field.path}
                        </code>
                        <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-ink border border-border">
                          {field.valuePreview}
                        </code>
                      </div>
                      <p className="text-xs leading-relaxed text-muted">{field.why}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Handler Checklist */}
              <div className="rounded-2xl border border-border bg-white p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-ink">
                    <ShieldAlert size={14} className="text-accent" aria-hidden="true" />
                    Handler Checklist
                  </span>
                  <span className="font-mono text-[11px] font-bold text-emerald-700">
                    {completedChecks}/{activeEvent.handlerChecklist.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {activeEvent.handlerChecklist.map((step, idx) => {
                    const checked = Boolean(checkedMap[`${activeEvent.id}-${idx}`]);
                    return (
                      <button
                        key={`${activeEvent.id}-chk-${idx}`}
                        type="button"
                        onClick={() => toggleCheck(activeEvent.id, idx)}
                        className={cn(
                          'flex w-full min-h-[42px] items-start gap-2.5 rounded-xl border p-2.5 text-left text-xs transition-colors',
                          checked
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                            : 'border-border bg-bg text-ink hover:border-accent/50'
                        )}
                      >
                        <CheckCircle2
                          size={16}
                          className={cn(
                            'mt-0.5 shrink-0',
                            checked ? 'text-emerald-600' : 'text-slate-400'
                          )}
                          aria-hidden="true"
                        />
                        <span className={checked ? 'line-through opacity-80' : ''}>{step}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* PART 2: FEE & 12-MONTH MRR REVENUE CALCULATOR */}
        <div className="border-t border-border pt-10 space-y-6">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              WAVE 3 SIMULATOR · 02 / FEE &amp; 12-MONTH MRR REVENUE MODELER
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Blended Card Mix, Churn &amp; 12-Month MRR Curve
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted sm:text-base">
              Configure unit price, monthly volume, domestic vs. international card mix, Stripe Billing &amp; Tax add-ons, and monthly churn to inspect exact Stripe fees, net margin %, 12-month MRR curve, and LTV/ARPU.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Controls Column */}
            <div className="rounded-2xl border border-border bg-white p-5 sm:p-6 space-y-5 lg:col-span-5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sim-price" className="block text-xs font-semibold text-ink">
                    Plan Price (USD/mo)
                  </label>
                  <input
                    id="sim-price"
                    type="number"
                    min={1}
                    value={priceUsd}
                    onChange={(e) => setPriceUsd(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1.5 h-11 w-full rounded-lg border border-border bg-bg px-3 font-mono text-sm font-bold text-ink focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="sim-volume" className="block text-xs font-semibold text-ink">
                    Starting Volume (subs/mo)
                  </label>
                  <input
                    id="sim-volume"
                    type="number"
                    min={1}
                    value={monthlyVolume}
                    onChange={(e) => setMonthlyVolume(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1.5 h-11 w-full rounded-lg border border-border bg-bg px-3 font-mono text-sm font-bold text-ink focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="sim-new-subs" className="font-semibold text-ink">
                    New Monthly Subscribers Added
                  </label>
                  <span className="font-mono font-bold text-accent">+{newMonthlySubs}/mo</span>
                </div>
                <input
                  id="sim-new-subs"
                  type="range"
                  min={0}
                  max={250}
                  step={2}
                  value={newMonthlySubs}
                  onChange={(e) => setNewMonthlySubs(Number(e.target.value))}
                  className="mt-2 w-full accent-accent"
                />
              </div>

              {/* Domestic vs International Card Split */}
              <div className="rounded-xl border border-border bg-bg p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="sim-intl" className="inline-flex items-center gap-1.5 font-semibold text-ink">
                    <Globe size={14} className="text-accent" aria-hidden="true" />
                    Domestic vs. International Card Mix
                  </label>
                  <span className="font-mono text-[11px] font-bold text-ink">
                    {projection.domesticCardPct}% US / {projection.internationalCardPct}% Intl
                  </span>
                </div>
                <input
                  id="sim-intl"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={internationalCardPct}
                  onChange={(e) => setInternationalCardPct(Number(e.target.value))}
                  className="w-full accent-accent"
                />
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="bg-emerald-500 transition-all"
                    style={{ width: `${projection.domesticCardPct}%` }}
                  />
                  <div
                    className="bg-accent transition-all"
                    style={{ width: `${projection.internationalCardPct}%` }}
                  />
                </div>
                <p className="font-mono text-[11px] text-muted">
                  Blended Rate: <strong>{projection.blendedPercentRate.toFixed(2)}% + $0.30</strong> ({fmtExactUsd(projection.feePerCharge)}/charge)
                </p>
              </div>

              {/* Billing & Tax Toggles */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-ink">Stripe Add-On Toggles</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={includeBilling}
                    onClick={() => setIncludeBilling((v) => !v)}
                    className={cn(
                      'min-h-[42px] rounded-xl border px-3 text-xs font-semibold transition-colors',
                      includeBilling
                        ? 'border-accent bg-accent text-white'
                        : 'border-border bg-bg text-muted hover:text-ink'
                    )}
                  >
                    Stripe Billing (+0.7%)
                  </button>
                  <button
                    type="button"
                    aria-pressed={includeTax}
                    onClick={() => setIncludeTax((v) => !v)}
                    className={cn(
                      'min-h-[42px] rounded-xl border px-3 text-xs font-semibold transition-colors',
                      includeTax
                        ? 'border-accent bg-accent text-white'
                        : 'border-border bg-bg text-muted hover:text-ink'
                    )}
                  >
                    Stripe Tax (+0.5%)
                  </button>
                </div>
              </div>

              {/* Monthly Churn Slider */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="sim-churn" className="font-semibold text-ink">
                    Monthly Churn Rate
                  </label>
                  <span className="font-mono font-bold text-rose-700">
                    {monthlyChurnPct.toFixed(1)}% / mo ({projection.avgLifetimeMonths} mo avg life)
                  </span>
                </div>
                <input
                  id="sim-churn"
                  type="range"
                  min={0.5}
                  max={20}
                  step={0.5}
                  value={monthlyChurnPct}
                  onChange={(e) => setMonthlyChurnPct(Number(e.target.value))}
                  className="mt-2 w-full accent-accent"
                />
              </div>
            </div>

            {/* Right Results & 12-Month MRR Curve */}
            <div className="flex flex-col gap-5 lg:col-span-7">
              {/* Top 4 KPI Readouts */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-border bg-white p-4">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
                    M1 Stripe Fees
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold text-rose-700 tabular-nums">
                    {fmtUsd(projection.month1StripeFees)}
                  </p>
                  <p className="font-mono text-[11px] text-muted">
                    {projection.effectiveFeePct.toFixed(2)}% eff.
                  </p>
                </div>

                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-800">
                    Net Margin
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold text-emerald-900 tabular-nums">
                    {projection.netMarginPct.toFixed(2)}%
                  </p>
                  <p className="font-mono text-[11px] text-emerald-700">
                    M1 Net {fmtUsd(projection.month1NetMrr)}
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-white p-4">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
                    ARPU (Net / Gross)
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold text-ink tabular-nums">
                    {fmtExactUsd(projection.arpuNet)}
                  </p>
                  <p className="font-mono text-[11px] text-muted">
                    Gross {fmtExactUsd(projection.arpuGross)}
                  </p>
                </div>

                <div className="rounded-2xl border border-accent/30 bg-white p-4">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-accent">
                    Net Customer LTV
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold text-accent tabular-nums">
                    {fmtUsd(projection.ltvNet)}
                  </p>
                  <p className="font-mono text-[11px] text-muted">
                    Gross {fmtUsd(projection.ltvGross)}
                  </p>
                </div>
              </div>

              {/* 12-Month MRR Curve Card */}
              <div className="rounded-2xl border border-border bg-console p-5 text-white space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <TrendingUp size={15} className="text-emerald-400" aria-hidden="true" />
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-slate-200">
                      12-Month MRR Curve (Gross vs. Net After Stripe Fees)
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                      <span className="h-2 w-2 rounded-full bg-indigo-400" /> Gross MRR
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-emerald-300">
                      <span className="h-2 w-2 rounded-full bg-emerald-400" /> Net MRR
                    </span>
                  </div>
                </div>

                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  className="w-full h-auto block"
                  role="img"
                  aria-label={`12-month MRR projection rising from ${fmtUsd(projection.month1NetMrr)} in Month 1 to ${fmtUsd(projection.month12NetMrr)} in Month 12`}
                >
                  {/* Gridlines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                    const y = padT + innerH * (1 - ratio);
                    const val = maxVal * ratio;
                    return (
                      <g key={ratio}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={chartW - padR}
                          y2={y}
                          stroke="rgba(148,163,184,0.18)"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={padL - 8}
                          y={y + 3}
                          textAnchor="end"
                          fill="#94A3B8"
                          fontSize="9"
                          fontFamily="monospace"
                        >
                          {fmtUsd(val)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Net Area Fill */}
                  <path d={netAreaPath} fill="rgba(52, 211, 153, 0.14)" />

                  {/* Gross & Net Lines */}
                  <path
                    d={grossPath}
                    fill="none"
                    stroke="#818CF8"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                  <path d={netPath} fill="none" stroke="#34D399" strokeWidth="2.5" />

                  {/* Clickable Data Points */}
                  {projection.curve12Months.map((pt, idx) => {
                    const cx = xForMonth(idx);
                    const cyNet = yForVal(pt.netMrr);
                    const isPicked = pt.month === activeMonthPoint.month;
                    return (
                      <g
                        key={pt.month}
                        onClick={() => setSelectedMonth(pt.month)}
                        style={{ cursor: 'pointer' }}
                      >
                        <circle
                          cx={cx}
                          cy={cyNet}
                          r={isPicked ? 5.5 : 3.5}
                          fill={isPicked ? '#FBBF24' : '#34D399'}
                          stroke="#0F172A"
                          strokeWidth="1.5"
                        />
                        <text
                          x={cx}
                          y={chartH - 10}
                          textAnchor="middle"
                          fill={isPicked ? '#FBBF24' : '#94A3B8'}
                          fontSize="9.5"
                          fontWeight={isPicked ? '700' : '500'}
                          fontFamily="monospace"
                        >
                          {pt.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Month Inspector Strip */}
                <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-800 bg-slate-900/80 p-3.5 sm:grid-cols-4 font-mono text-xs">
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">
                      Month {activeMonthPoint.month} Active
                    </p>
                    <p className="mt-0.5 font-bold text-white">
                      {activeMonthPoint.activeCustomers.toLocaleString()} subs
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">Gross / Net MRR</p>
                    <p className="mt-0.5 font-bold text-emerald-300">
                      {fmtUsd(activeMonthPoint.netMrr)}{' '}
                      <span className="text-[10px] text-slate-400">
                        / {fmtUsd(activeMonthPoint.grossMrr)}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">12-Mo Total Net</p>
                    <p className="mt-0.5 font-bold text-white">
                      {fmtUsd(projection.annualNetTotal)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">12-Mo Stripe Fees</p>
                    <p className="mt-0.5 font-bold text-rose-300">
                      -{fmtUsd(projection.annualFeeTotal)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
