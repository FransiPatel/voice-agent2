/**
 * Feedback animations for actions (voice, typed or tapped): a colour per action, the phone-edge glow,
 * a check that draws itself, and numbers that count to their new value. All respect prefers-reduced-motion.
 */
import { useEffect, useRef, useState } from 'react';
import type { ActionKey, ChangeEntry } from '../app/changes';
import { formatINR } from '../domain/money';
import { useAppState } from './useStore';

/** Same hues as the design tokens: sale = kesar, payment = green, promise = blue… */
export const ACTION_COLOR: Partial<Record<ActionKey, string>> = {
  sale: '#E8590C', payment: '#047857', promise: '#1D4ED8', reminder: '#16A34A', import: '#6D28D9', day: '#D97706',
  undo: '#4E5564', buyerLang: '#4E5564', buyerPhone: '#4E5564',
};
export const colorOf = (a?: ActionKey) => (a && ACTION_COLOR[a]) || '#047857';

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** The newest "what changed" entry, but only ones that happen after this component mounted (no glow on page load). */
export function useNewestAction(): ChangeEntry | null {
  const { changes } = useAppState();
  const first = useRef(changes[0]?.id ?? 0);
  const e = changes[0];
  return e && e.id > first.current && e.action !== 'reset' ? e : null;
}

/** Soft coloured glow around the inside of the phone each time something is saved. */
export function ActionGlow() {
  const e = useNewestAction();
  if (!e || reducedMotion()) return null;
  return <div key={e.id} className="edge-glow" style={{ ['--glow' as string]: `${colorOf(e.action)}55` }} aria-hidden />;
}

/** A check mark that draws itself inside a burst, in the action's colour. */
export function SavedCheck({ color, size = 22 }: { color: string; size?: number }) {
  return (
    <span className="relative inline-grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size, color, background: color }} aria-hidden>
      <span className="burst" />
      <svg viewBox="0 0 24 24" width={size * 0.68} height={size * 0.68} className="relative" fill="none" stroke="#fff" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
        <path className="check-draw" d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}

/** Counts smoothly from the previous value to the new one (ease-out, ~0.7 s). */
export function useAnimatedNumber(value: number, ms = 700): number {
  const [shown, setShown] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    const from = current.current;
    if (from === value) return;
    if (reducedMotion()) { current.current = value; setShown(value); return; }
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms), eased = 1 - Math.pow(1 - k, 3);
      const v = k >= 1 ? value : Math.round(from + (value - from) * eased);
      current.current = v; setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

/** ₹ amount that counts to its new value and lifts briefly when it changes. `data-value` always holds the real amount. */
export function AnimatedINR({ value, className = '', testid }: { value: number; className?: string; testid?: string }) {
  const shown = useAnimatedNumber(value);
  const [bump, setBump] = useState(0);
  const prev = useRef(value);
  useEffect(() => { if (prev.current !== value) { prev.current = value; setBump(b => b + 1); } }, [value]);
  return <span key={bump} className={`${bump ? 'num-bump' : ''} ${className}`} data-testid={testid} data-value={value}>{formatINR(shown)}</span>;
}
