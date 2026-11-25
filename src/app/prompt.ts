/**
 * Turns dialogue state into "what to show under DueNote's reply": a confirm card, buyer buttons,
 * a keypad, day chips… Every voice step has a tap/typing equivalent here.
 */
import { addDays } from '../domain/dates';
import { summarize } from '../domain/rules';
import type { AppData, ISODate } from '../domain/types';
import { BIG_FACTOR, type DialogState } from './conversation';
import { usualBillAmount } from '../domain/rules';

export interface ConfirmCard {
  kind: 'sale' | 'payment' | 'promise';
  buyer: string;
  newBuyer: boolean;
  amount?: number;
  creditDays?: number;
  saleDate?: ISODate;
  dueDate?: ISODate;
  promiseDate?: ISODate;
  followUp?: ISODate;
  quote?: string;
  balanceBefore?: number;
  balanceAfter?: number;
  /** second confirmation for unusually large amounts */
  big?: { usual: number; factor: number };
}

export type Prompt =
  | { kind: 'confirm'; card: ConfirmCard }
  | { kind: 'buyers'; ids: string[]; unknownName?: string }
  | { kind: 'newBuyer'; name: string }
  | { kind: 'amount'; keypad: boolean }
  | { kind: 'choose-amount'; options: number[] }
  | { kind: 'days'; options: number[]; keypad: boolean }
  | { kind: 'dates'; options: ISODate[] }
  | { kind: 'dispute'; buyerId: string; buyer: string }
  | { kind: 'quick' }
  | null;

export function promptFor(st: DialogState, data: AppData): Prompt {
  const f = st.flow;
  if (!f) return st.fallback ? { kind: 'quick' } : null;
  const buyer = f.buyerId ? data.buyers.find(b => b.id === f.buyerId) : undefined;
  const name = buyer?.name ?? f.newBuyerName ?? '';
  const keypad = !!f.tapped || st.fallback;
  switch (f.stage) {
    case 'need_buyer': {
      const ids = f.candidates && f.candidates.length > 1 ? f.candidates
        : data.buyers.map(b => summarize(data, b)).filter(s => f.kind === 'sale' || s.balance > 0).map(s => s.buyer.id);
      return { kind: 'buyers', ids, unknownName: f.kind === 'sale' ? f.newBuyerName : undefined };
    }
    case 'confirm_new_buyer': return { kind: 'newBuyer', name };
    case 'need_amount': return { kind: 'amount', keypad };
    case 'choose_amount': return { kind: 'choose-amount', options: f.amountChoices ?? [] };
    case 'need_days': return { kind: 'days', options: [7, 15, 30, 45, 60], keypad };
    case 'need_date': return { kind: 'dates', options: Array.from({ length: 7 }, (_, i) => addDays(data.today, i + 1)) };
    case 'confirm_dispute': return { kind: 'dispute', buyerId: f.buyerId!, buyer: name };
    case 'confirm': case 'confirm_big': {
      const kind = f.kind === 'sale' || f.kind === 'payment' || f.kind === 'promise' ? f.kind : 'sale';
      const bal = buyer ? summarize(data, buyer).balance : 0;
      const card: ConfirmCard = { kind, buyer: name, newBuyer: !buyer };
      if (kind === 'sale') {
        card.amount = f.amount; card.creditDays = f.creditDays; card.saleDate = f.saleDate ?? data.today;
        card.dueDate = addDays(card.saleDate, f.creditDays ?? 0);
        card.balanceBefore = bal; card.balanceAfter = bal + (f.amount ?? 0);
        if (f.stage === 'confirm_big' && buyer) { const u = usualBillAmount(data, buyer.id) ?? 0; card.big = { usual: Math.round(u), factor: BIG_FACTOR }; }
      } else if (kind === 'payment') {
        card.amount = f.amount; card.balanceBefore = bal; card.balanceAfter = Math.max(0, bal - (f.amount ?? 0));
      } else {
        card.promiseDate = f.promiseDate; card.followUp = f.promiseDate ? addDays(f.promiseDate, 1) : undefined; card.quote = f.quote; card.balanceBefore = bal;
      }
      return { kind: 'confirm', card };
    }
  }
}
