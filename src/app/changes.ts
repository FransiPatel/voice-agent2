/**
 * "What changed": diff the ledger before/after an action into a list of created / updated / deleted records,
 * including derived buyer values (balance, status, days late) so the owner sees the consequence.
 */
import { summarize } from '../domain/rules';
import type { AppData, BuyerStatus, ISODate, RecordSource } from '../domain/types';

export type Value =
  | { kind: 'money'; v: number }
  | { kind: 'date'; v: ISODate }
  | { kind: 'text'; v: string }
  | { kind: 'number'; v: number }
  | { kind: 'status'; v: BuyerStatus }
  | { kind: 'none' };

export interface FieldChange { field: string; before: Value; after: Value }

export type Entity = 'Buyer' | 'Bill' | 'Payment' | 'Promise' | 'Reminder' | 'Clock';

export interface ChangeRecord {
  entity: Entity;
  op: 'created' | 'updated' | 'deleted';
  title: string;
  fields: FieldChange[];
  source?: RecordSource;
}

export type ActionKey = 'sale' | 'payment' | 'promise' | 'reminder' | 'import' | 'undo' | 'day' | 'reset' | 'buyerLang' | 'buyerPhone' | 'business';

export interface ChangeEntry {
  id: number;
  action: ActionKey;
  /** how the owner did it */
  via: 'voice' | 'typed' | 'tap' | 'demo' | 'system';
  detail?: string;
  date: ISODate;
  records: ChangeRecord[];
}

const none: Value = { kind: 'none' };
const money = (v: number): Value => ({ kind: 'money', v });
const date = (v: ISODate): Value => ({ kind: 'date', v });
const text = (v: string): Value => ({ kind: 'text', v });
const num = (v: number): Value => ({ kind: 'number', v });
const same = (a: Value, b: Value) => JSON.stringify(a) === JSON.stringify(b);

type Row = { id: string; title: string; source?: RecordSource; fields: Record<string, Value> };

function rows(d: AppData) {
  const bn = (id: string) => d.buyers.find(b => b.id === id)?.name ?? id;
  return {
    Bill: d.bills.map<Row>(b => ({ id: b.id, title: `${b.billNo} · ${bn(b.buyerId)}`, source: b.source,
      fields: { amount: money(b.amount), billDate: date(b.date), creditDays: num(b.creditDays), dueDate: date(b.dueDate) } })),
    Payment: d.payments.map<Row>(p => ({ id: p.id, title: `${bn(p.buyerId)}`, source: p.source,
      fields: { amount: money(p.amount), date: date(p.date), appliedTo: text(p.allocations.map(a => d.bills.find(b => b.id === a.billId)?.billNo ?? a.billId).join(', ') || '—') } })),
    Promise: d.promises.map<Row>(p => ({ id: p.id, title: bn(p.buyerId),
      fields: { promisedDate: date(p.promisedDate), quote: text(p.quote), followUp: date(p.followUpDate) } })),
    Reminder: d.reminders.map<Row>(r => ({ id: r.id, title: bn(r.buyerId),
      fields: { channel: text('WhatsApp'), status: text(r.status === 'cancelled' ? 'Cancelled' : 'Opened in WhatsApp'), language: text(r.lang) } })),
    Buyer: d.buyers.map<Row>(b => {
      const s = summarize(d, b);
      return { id: b.id, title: b.name, source: b.source,
        fields: { balance: money(s.balance), status: { kind: 'status', v: s.status }, daysLate: num(s.daysOverdue), reminderLang: text(b.preferredLang), ...(b.phone ? { phone: text(b.phone) } : {}) } };
    }),
  };
}

export function diffData(before: AppData, after: AppData): ChangeRecord[] {
  const out: ChangeRecord[] = [];
  if (before.today !== after.today) out.push({ entity: 'Clock', op: 'updated', title: 'Demo date', fields: [{ field: 'today', before: date(before.today), after: date(after.today) }] });
  const a = rows(before), b = rows(after);
  // order: records the owner acted on first, derived buyer changes last
  for (const entity of ['Bill', 'Payment', 'Promise', 'Reminder', 'Buyer'] as const) {
    const A = new Map(a[entity].map(r => [r.id, r])), B = new Map(b[entity].map(r => [r.id, r]));
    for (const [id, r] of B) {
      const old = A.get(id);
      if (!old) { out.push({ entity, op: 'created', title: r.title, source: r.source, fields: Object.entries(r.fields).map(([field, v]) => ({ field, before: none, after: v })) }); continue; }
      const fields = Object.keys({ ...old.fields, ...r.fields })
        .map(field => ({ field, before: old.fields[field] ?? none, after: r.fields[field] ?? none }))
        .filter(fc => !same(fc.before, fc.after));
      if (fields.length) out.push({ entity, op: 'updated', title: r.title, source: r.source, fields });
    }
    for (const [id, r] of A) if (!B.has(id)) out.push({ entity, op: 'deleted', title: r.title, source: r.source, fields: [] });
  }
  return out;
}
