import { useState } from 'react';
import { BellRing, CalendarCheck, CheckCircle2, Clock, Mic, X } from 'lucide-react';
import { Btn, StatusBadge } from './components';

export function DesignSystemPage({ onClose }: { onClose?(): void }) {
  const [activeFilter, setActiveFilter] = useState<'all' | 'late' | 'promise'>('all');
  const [stamped, setStamped] = useState(false);

  return (
    <div className="min-h-full bg-paper px-4 py-5 text-ink" data-testid="design-system-page">
      <div className="mb-6 flex items-center justify-between border-b border-line pb-4">
        <div>
          <span className="text-[12px] font-bold uppercase tracking-wider text-kesar">DueNote 2026 Design System</span>
          <h1 className="text-2xl font-bold">Design Tokens & Component Specs</h1>
          <p className="text-[14px] text-muted">WCAG 2.2 AA/AAA compliant · Post-Card Architecture · Multilingual Indic</p>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close Design System" className="grid size-10 place-items-center rounded-xl bg-chip text-ink ring-1 ring-line">
            <X size={18} />
          </button>
        )}
      </div>

      <div className="space-y-8">
        {/* 1. Colour Tokens */}
        <section className="space-y-3">
          <h2 className="text-[15px] font-bold uppercase tracking-wider text-muted">1. Semantic Color Roles & Surfaces</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl border border-line bg-card p-3">
              <div className="h-10 w-full rounded-lg border border-line bg-paper" />
              <p className="mt-2 text-[14px] font-bold">Surface Base</p>
              <p className="text-[13px] text-muted">#FBFBFA · Warm Alabaster</p>
            </div>
            <div className="rounded-xl border border-line bg-card p-3">
              <div className="h-10 w-full rounded-lg border border-line bg-card" />
              <p className="mt-2 text-[14px] font-bold">Surface Raised</p>
              <p className="text-[13px] text-muted">#FFFFFF · Pure White</p>
            </div>
            <div className="rounded-xl border border-line bg-card p-3">
              <div className="h-10 w-full rounded-lg bg-ink" />
              <p className="mt-2 text-[14px] font-bold">Primary Ink</p>
              <p className="text-[13px] text-muted">#111418 · 14.2:1 Contrast</p>
            </div>
            <div className="rounded-xl border border-line bg-card p-3">
              <div className="h-10 w-full rounded-lg bg-kesar" />
              <p className="mt-2 text-[14px] font-bold text-kesar-ink">Kesar (Voice Accent)</p>
              <p className="text-[13px] text-muted">#E8590C · Tactile Mic</p>
            </div>
            <div className="rounded-xl border border-line bg-card p-3">
              <div className="flex h-10 w-full items-center justify-center rounded-lg bg-red-soft text-red font-bold">
                Late / Overdue
              </div>
              <p className="mt-2 text-[14px] font-bold">Late Crimson</p>
              <p className="text-[13px] text-muted">#BE123C · 6.2:1 Contrast</p>
            </div>
            <div className="rounded-xl border border-line bg-card p-3">
              <div className="flex h-10 w-full items-center justify-center rounded-lg bg-blue-soft text-blue font-bold">
                Promise Active
              </div>
              <p className="mt-2 text-[14px] font-bold">Promise Blue</p>
              <p className="text-[13px] text-muted">#1D4ED8 · 7.1:1 Contrast</p>
            </div>
            <div className="rounded-xl border border-line bg-card p-3">
              <div className="flex h-10 w-full items-center justify-center rounded-lg bg-green-soft text-green font-bold">
                Settled / Cleared
              </div>
              <p className="mt-2 text-[14px] font-bold">Settled Emerald</p>
              <p className="text-[13px] text-muted">#047857 · 5.9:1 Contrast</p>
            </div>
            <div className="rounded-xl border border-line bg-card p-3">
              <div className="h-10 w-full rounded-lg border-b-2 border-line bg-chip" />
              <p className="mt-2 text-[14px] font-bold">Hairline Divider</p>
              <p className="text-[13px] text-muted">#E8E6E1 · 1px Rule</p>
            </div>
          </div>
        </section>

        {/* 2. Typography Scale */}
        <section className="space-y-3">
          <h2 className="text-[15px] font-bold uppercase tracking-wider text-muted">2. Multilingual Typography Scale (Anek + Indic Baseline)</h2>
          <div className="rounded-xl border border-line bg-card p-4 space-y-4">
            <div>
              <p className="text-[13px] text-muted font-mono">Display 1 · 34px Bold Tabular</p>
              <p className="text-[34px] font-bold tabular-nums leading-tight">₹2,45,000 <span className="text-[20px] font-normal text-muted">/ બે લાખ પિસ્તાલીસ હજાર</span></p>
            </div>
            <div className="border-t border-line pt-3">
              <p className="text-[13px] text-muted font-mono">Title 1 · 22px Semibold</p>
              <p className="text-[22px] font-semibold leading-snug">Gupta Traders · ગુપ્તા ટ્રેડર્સ · गुप्ता ट्रेडर्स</p>
            </div>
            <div className="border-t border-line pt-3">
              <p className="text-[13px] text-muted font-mono">Body 1 · 17px Medium</p>
              <p className="text-[17px] font-medium leading-relaxed">3 buyers need attention today · 3 ગ્રાહકોનું પેમેન્ટ આજે બાકી છે</p>
            </div>
            <div className="border-t border-line pt-3">
              <p className="text-[13px] text-muted font-mono">Caption · 14px Semibold (Strict Floor)</p>
              <p className="text-[14px] font-semibold text-muted">TI/2026/0412 · 25 days overdue · ₹40,000 due</p>
            </div>
          </div>
        </section>

        {/* 3. Action Buttons & Badges */}
        <section className="space-y-3">
          <h2 className="text-[15px] font-bold uppercase tracking-wider text-muted">3. Interactive Controls & Dual-Channel Badges</h2>
          <div className="rounded-xl border border-line bg-card p-4 space-y-4">
            <div>
              <p className="mb-2 text-[13px] text-muted font-mono">Button Hierarchy</p>
              <div className="flex flex-wrap items-center gap-2">
                <Btn tone="primary">Primary Dark Ink</Btn>
                <Btn tone="secondary">Secondary Outline</Btn>
                <Btn tone="soft">Soft Tint</Btn>
                <Btn tone="danger">Late Alert</Btn>
                <button type="button" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-kesar px-5 font-semibold text-white shadow-sm hover:opacity-95">
                  <Mic size={18} /> Voice Kesar
                </button>
              </div>
            </div>

            <div className="border-t border-line pt-3">
              <p className="mb-2 text-[13px] text-muted font-mono">Dual-Channel Badges (Color + Icon + Text)</p>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status="overdue" />
                <StatusBadge status="promised" />
                <StatusBadge status="paid" />
                <StatusBadge status="due" />
                <StatusBadge status="dispute-ready" />
              </div>
            </div>

            <div className="border-t border-line pt-3">
              <p className="mb-2 text-[13px] text-muted font-mono">Filter Pills</p>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setActiveFilter('all')}
                  className={`inline-flex min-h-9 items-center rounded-full px-4 text-[14px] font-semibold ${activeFilter === 'all' ? 'bg-ink text-white' : 'bg-chip text-ink ring-1 ring-line'}`}>
                  All (12)
                </button>
                <button type="button" onClick={() => setActiveFilter('late')}
                  className={`inline-flex min-h-9 items-center rounded-full px-4 text-[14px] font-semibold ${activeFilter === 'late' ? 'bg-ink text-white' : 'bg-chip text-ink ring-1 ring-line'}`}>
                  Late (3)
                </button>
                <button type="button" onClick={() => setActiveFilter('promise')}
                  className={`inline-flex min-h-9 items-center rounded-full px-4 text-[14px] font-semibold ${activeFilter === 'promise' ? 'bg-ink text-white' : 'bg-chip text-ink ring-1 ring-line'}`}>
                  Promises (2)
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 4. De-cardified Ledger Rows (The Living Ledger) */}
        <section className="space-y-3">
          <h2 className="text-[15px] font-bold uppercase tracking-wider text-muted">4. Living Ledger Rows (Wise / Midday Pattern)</h2>
          <div className="rounded-xl border border-line bg-card overflow-hidden">
            {/* Row 1: Overdue */}
            <div className="flex items-center justify-between border-b border-line px-4 py-3.5 hover:bg-chip/50">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-red-soft font-bold text-red">G</span>
                <div>
                  <p className="text-[16px] font-bold">Gupta Traders</p>
                  <p className="text-[13.5px] font-medium text-red flex items-center gap-1">
                    <Clock size={13} /> 25 days overdue · TI/2026/0412
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[17px] font-bold tabular-nums text-ink">₹40,000</p>
                <button type="button" className="mt-1 inline-flex items-center gap-1 text-[13.5px] font-semibold text-kesar hover:underline">
                  <BellRing size={13} /> Remind
                </button>
              </div>
            </div>

            {/* Row 2: Promised */}
            <div className="flex items-center justify-between border-b border-line px-4 py-3.5 hover:bg-chip/50">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-blue-soft font-bold text-blue">S</span>
                <div>
                  <p className="text-[16px] font-bold">Shree Packaging</p>
                  <p className="text-[13.5px] font-medium text-blue flex items-center gap-1">
                    <CalendarCheck size={13} /> Promise due today
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[17px] font-bold tabular-nums text-ink">₹42,000</p>
                <button type="button" className="mt-1 inline-flex items-center gap-1 text-[13.5px] font-semibold text-green hover:underline">
                  <CheckCircle2 size={13} /> Mark Paid
                </button>
              </div>
            </div>

            {/* Row 3: Settled with Rubber Stamp */}
            <div className="flex items-center justify-between px-4 py-3.5 hover:bg-chip/50">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-green-soft font-bold text-green">P</span>
                <div>
                  <p className="text-[16px] font-bold">Patel Industries</p>
                  <p className="text-[13.5px] font-medium text-muted">Cleared via UPI</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {stamped ? (
                  <span className="stamp-settled">SEALED · ચુકતે</span>
                ) : (
                  <button type="button" onClick={() => setStamped(true)} className="rounded-lg bg-green-soft px-3 py-1.5 text-[13.5px] font-bold text-green">
                    Tap to Stamp
                  </button>
                )}
                <span className="text-[17px] font-bold tabular-nums text-muted line-through">₹85,000</span>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Ambient Voice Sheet Preview */}
        <section className="space-y-3 pb-8">
          <h2 className="text-[15px] font-bold uppercase tracking-wider text-muted">5. Ambient Voice Sheet Preview (Granola / Claude Pattern)</h2>
          <div className="rounded-2xl border border-line bg-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-kesar-soft px-3 py-1 text-[13px] font-bold text-kesar-ink">
                <Mic size={14} /> Listening in ગુજરાતી
              </span>
              <span className="text-[13px] text-muted">High Confidence</span>
            </div>
            <p className="text-[18px] font-medium leading-relaxed">
              "ગુપ્તાને <mark className="hl-amount">૪૦,૦૦૦</mark> નો માલ આપ્યો <mark className="hl-days">૩૦ દિવસ</mark> ક્રેડિટ પર"
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="rounded-md bg-chip px-2 py-1 text-[13px] font-semibold text-ink">Buyer: Gupta Traders</span>
              <span className="rounded-md bg-kesar-soft px-2 py-1 text-[13px] font-semibold text-kesar-ink">Amount: ₹40,000</span>
              <span className="rounded-md bg-blue-soft px-2 py-1 text-[13px] font-semibold text-blue-ink">Credit: 30 days</span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <Btn tone="primary">Yes, Record</Btn>
              <Btn tone="secondary">Cancel</Btn>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
