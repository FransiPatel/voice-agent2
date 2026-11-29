/**
 * Dialogue engine. Pure: (state, input, world) → (new state, replies, effects).
 * It never touches storage or the screen; the store executes the effects it returns.
 *
 * Safety rules enforced here:
 *  - money is never saved without an explicit yes ("haan") or a Confirm tap
 *  - amounts over 10× the buyer's usual bill need a second confirmation
 *  - similar-sounding amounts must be chosen explicitly
 *  - after two failed tries DueNote stops asking and offers buttons / keypad
 */
import { addDays, diffDays } from '../domain/dates';
import type { ISODate } from '../domain/types';
import type { ParseResult } from '../voice/types';
import { localeFor, type ReplyFn, type ReplyLocale } from './replies';

export type FlowKind = 'sale' | 'payment' | 'promise' | 'reminder' | 'dispute';
export type Stage =
  | 'need_buyer' | 'confirm_new_buyer' | 'need_amount' | 'choose_amount' | 'need_days' | 'need_date'
  | 'confirm' | 'confirm_big' | 'confirm_dispute';

export interface Flow {
  kind: FlowKind;
  stage: Stage;
  buyerId?: string;
  candidates?: string[];
  newBuyerName?: string;
  newBuyerAccepted?: boolean;
  /** optional mobile entered when adding a new buyer (normalised, 91XXXXXXXXXX) */
  newBuyerPhone?: string;
  amount?: number;
  amountChoices?: number[];
  creditDays?: number;
  saleDate?: ISODate;
  promiseDate?: ISODate;
  quote?: string;
  via: 'voice' | 'reply' | 'manual';
  bigConfirmed?: boolean;
  /** started by a tap: show keypad / buttons straight away */
  tapped?: boolean;
}

export interface DialogState {
  flow: Flow | null;
  fails: number;
  /** after two failures: show keypad / buttons instead of asking again */
  fallback: boolean;
  locale: ReplyLocale;
}

export type DialogInput =
  | { type: 'utterance'; parse: ParseResult }
  /** recogniser heard nothing usable (silence / error) */
  | { type: 'silence' }
  | { type: 'confirm' }
  | { type: 'cancel' }
  | { type: 'pickBuyer'; buyerId: string }
  | { type: 'newBuyer'; accept: boolean; phone?: string }
  | { type: 'pickAmount'; amount: number }
  | { type: 'pickDays'; days: number }
  | { type: 'pickDate'; date: ISODate }
  | { type: 'start'; kind: FlowKind; buyerId?: string }
  | { type: 'askPending' }
  /** "Buyer replied": the owner speaks or types what the buyer said; it becomes a promise to confirm */
  | { type: 'buyerReply'; buyerId: string; parse: ParseResult }
  | { type: 'offerDispute'; buyerId: string };

export type Effect =
  | { type: 'saveSale'; buyerId?: string; newBuyerName?: string; newBuyerPhone?: string; amount: number; creditDays: number; saleDate: ISODate }
  | { type: 'savePayment'; buyerId: string; amount: number }
  | { type: 'savePromise'; buyerId: string; promiseDate: ISODate; quote: string; via: Flow['via'] }
  | { type: 'openReminder'; buyerId: string }
  | { type: 'highlight'; buyerIds: string[] }
  | { type: 'undo' }
  | { type: 'openDispute'; buyerId: string }
  | { type: 'export' };

export interface Step {
  state: DialogState;
  replies: ReplyFn[];
  effects: Effect[];
}

/** Read-only view of the ledger the engine needs. */
export interface World {
  today: ISODate;
  buyerName(id: string): string;
  buyerIds(): string[];
  balance(id: string): number;
  usualBill(id: string): number | null;
  /** buyers who owe, most urgent first */
  pending(): { id: string; amount: number; daysOverdue: number; nextDue: ISODate | null }[];
  disputeReady(id: string): boolean;
  brokenPromises(id: string): number;
}

export const LOW_CONFIDENCE = 0.45;
export const BIG_FACTOR = 10;
const CONFIRM_STAGES: Stage[] = ['confirm', 'confirm_big', 'confirm_new_buyer', 'confirm_dispute'];

export function initialDialog(locale: ReplyLocale): DialogState {
  return { flow: null, fails: 0, fallback: false, locale };
}

/** What the parser should expect next, so "tees" can be read as days. */
export function expectFor(st: DialogState): 'amount' | 'days' | 'date' | 'buyer' | 'yesno' | 'choice' | undefined {
  const s = st.flow?.stage;
  if (!s) return undefined;
  if (s === 'need_amount') return 'amount';
  if (s === 'need_days') return 'days';
  if (s === 'need_date') return 'date';
  if (s === 'need_buyer') return 'buyer';
  if (s === 'choose_amount') return 'choice';
  return 'yesno';
}

export function handle(state: DialogState, input: DialogInput, w: World): Step {
  const st: DialogState = { ...state, flow: state.flow ? { ...state.flow } : null };
  const out: Step = { state: st, replies: [], effects: [] };
  const ctx = new Ctx(st, out, w);

  switch (input.type) {
    case 'utterance': {
      const p = input.parse;
      if (!p.languageGuessed) st.locale = localeFor(p.language, p.script);
      if (p.intent === 'undo') { st.flow = null; ctx.reset(); out.effects.push({ type: 'undo' }); return out; }
      if (p.confidence < LOW_CONFIDENCE) return ctx.fail();
      return st.flow ? ctx.continueFlow(p) : ctx.begin(p);
    }
    case 'silence': return ctx.fail();
    case 'confirm': return st.flow && CONFIRM_STAGES.includes(st.flow.stage) ? ctx.proceed() : out;
    case 'cancel': return ctx.cancel();
    case 'pickBuyer': if (st.flow) { st.flow.buyerId = input.buyerId; st.flow.candidates = undefined; st.flow.newBuyerName = undefined; ctx.reset(); return ctx.advance(); } return out;
    case 'newBuyer':
      if (!st.flow) return out;
      if (input.accept) { st.flow.newBuyerAccepted = true; if (input.phone) st.flow.newBuyerPhone = input.phone; ctx.reset(); return ctx.advance(); }
      st.flow.newBuyerName = undefined; st.flow.stage = 'need_buyer'; out.replies.push(p => p.askBuyer); return out;
    case 'pickAmount':
      if (!st.flow) return out;
      st.flow.amount = input.amount; st.flow.amountChoices = undefined; st.flow.bigConfirmed = false; ctx.reset(); return ctx.advance();
    case 'pickDays': if (st.flow) { st.flow.creditDays = input.days; ctx.reset(); return ctx.advance(); } return out;
    case 'pickDate': if (st.flow) { st.flow.promiseDate = input.date; ctx.reset(); return ctx.advance(); } return out;
    case 'start':
      st.flow = { kind: input.kind, stage: 'need_buyer', buyerId: input.buyerId, via: 'manual', tapped: true };
      ctx.reset(); return ctx.advance();
    case 'askPending': st.flow = null; return ctx.pending();
    case 'buyerReply': {
      const p = input.parse;
      st.flow = { kind: 'promise', stage: 'need_date', buyerId: input.buyerId, via: 'reply', quote: p.text, promiseDate: p.fields.promiseDate };
      ctx.reset(); return ctx.advance();
    }
    case 'offerDispute':
      st.flow = { kind: 'dispute', stage: 'confirm_dispute', buyerId: input.buyerId, via: 'manual' };
      out.replies.push((p, f) => p.disputeAsk(f, w.buyerName(input.buyerId), w.brokenPromises(input.buyerId)));
      return out;
  }
}

class Ctx {
  constructor(private st: DialogState, private out: Step, private w: World) {}

  reset() { this.st.fails = 0; this.st.fallback = false; }
  private say(fn: ReplyFn) { this.out.replies.push(fn); }

  fail(): Step {
    this.st.fails++;
    if (this.st.fails >= 2) { this.st.fallback = true; this.say(p => p.offerButtons); }
    else this.say(p => p.noise);
    return this.out;
  }

  cancel(): Step {
    const hadFlow = !!this.st.flow;
    this.st.flow = null; this.reset();
    if (hadFlow) this.say(p => p.cancelled);
    return this.out;
  }

  pending(): Step {
    const list = this.w.pending();
    this.reset();
    if (!list.length) { this.say(p => p.pendingNone); return this.out; }
    const top = list.slice(0, 3);
    this.say((p, f) => p.pendingIntro(f, list.length));
    for (const x of top) {
      const name = this.w.buyerName(x.id);
      if (x.daysOverdue > 0) this.say((p, f) => p.pendingLate(f, name, x.amount, x.daysOverdue));
      else this.say((p, f) => p.pendingDue(f, name, x.amount, x.nextDue ? diffDays(x.nextDue, this.w.today) : 0));
    }
    this.out.effects.push({ type: 'highlight', buyerIds: top.map(x => x.id) });
    return this.out;
  }

  begin(p: ParseResult): Step {
    switch (p.intent) {
      case 'overdue': return this.pending();
      case 'export': this.reset(); this.out.effects.push({ type: 'export' }); return this.out;
      case 'dispute': {
        const id = p.fields.buyer.status === 'one' ? p.fields.buyer.buyerId : this.w.buyerIds().find(b => this.w.disputeReady(b));
        this.reset();
        if (!id) { this.say(r => r.askBuyer); return this.out; }
        if (this.w.disputeReady(id)) { this.out.effects.push({ type: 'openDispute', buyerId: id }); this.say(r => r.disputeOpened(this.w.buyerName(id))); }
        else this.say(r => r.disputeNotReady(this.w.buyerName(id)));
        return this.out;
      }
      case 'sale': case 'payment': case 'promise': case 'reminder':
        this.st.flow = { kind: p.intent, stage: 'need_buyer', via: 'voice' };
        this.reset();
        this.fill(p, false);
        return this.advance();
      default:
        return this.fail();
    }
  }

  /** Copy what the sentence said into the flow. `correction` lets a new value overwrite an old one. */
  fill(p: ParseResult, correction: boolean) {
    const f = this.st.flow!, b = p.fields.buyer;
    if (b.status === 'one' && (correction || !f.buyerId)) {
      if (f.buyerId !== b.buyerId) f.bigConfirmed = false;
      f.buyerId = b.buyerId; f.candidates = undefined; f.newBuyerName = undefined;
    } else if (b.status === 'many' && (correction || !f.buyerId)) {
      const narrowed = f.candidates ? b.buyerIds.filter(id => f.candidates!.includes(id)) : [];
      if (narrowed.length === 1) { f.buyerId = narrowed[0]; f.candidates = undefined; }
      else { f.buyerId = undefined; f.candidates = b.buyerIds; }
    } else if (b.status === 'unknown' && !f.buyerId && (correction || !f.newBuyerName) && (f.stage === 'need_buyer' || !f.candidates)) {
      f.newBuyerName = b.name; f.newBuyerAccepted = false;
    }
    if (!f.buyerId && f.candidates && p.fields.ordinal !== undefined && f.candidates[p.fields.ordinal]) { f.buyerId = f.candidates[p.fields.ordinal]; f.candidates = undefined; }
    if ((f.kind === 'sale' || f.kind === 'payment') && p.fields.amount && (correction || f.amount === undefined)) {
      const a = p.fields.amount;
      if (a.choices && a.choices.length > 1) { f.amountChoices = a.choices; f.amount = undefined; }
      else { if (f.amount !== a.value) f.bigConfirmed = false; f.amount = a.value; f.amountChoices = undefined; }
    }
    if (f.kind === 'sale') {
      if (p.fields.creditDays !== undefined && (correction || f.creditDays === undefined)) f.creditDays = p.fields.creditDays;
      if (p.fields.saleDate && (correction || !f.saleDate)) f.saleDate = p.fields.saleDate;
    }
    if (f.kind === 'promise') {
      if (p.fields.promiseDate && (correction || !f.promiseDate)) f.promiseDate = p.fields.promiseDate;
      if (f.via === 'voice' && p.intent === 'promise') f.quote = p.text;
    }
  }

  private hasCorrection(p: ParseResult): boolean {
    const f = this.st.flow!, b = p.fields.buyer;
    return (b.status === 'one' && b.buyerId !== f.buyerId) || b.status === 'many' ||
      ((f.kind === 'sale' || f.kind === 'payment') && !!p.fields.amount && p.fields.amount.value !== f.amount) ||
      (f.kind === 'sale' && ((p.fields.creditDays !== undefined && p.fields.creditDays !== f.creditDays) || (!!p.fields.saleDate && p.fields.saleDate !== f.saleDate))) ||
      (f.kind === 'promise' && !!p.fields.promiseDate && p.fields.promiseDate !== f.promiseDate);
  }

  continueFlow(p: ParseResult): Step {
    const f = this.st.flow!;
    const confirmish = CONFIRM_STAGES.includes(f.stage);
    // a different request abandons the current one ("chhodo, aaj kiska baaki hai?")
    if (p.intent !== 'none' && p.intent !== f.kind && !(confirmish && (p.yes || p.no)) && !(f.kind === 'dispute' && p.intent === 'dispute')) {
      this.st.flow = null;
      return this.begin(p);
    }
    if (confirmish) {
      const corr = (f.stage === 'confirm' || f.stage === 'confirm_big') && this.hasCorrection(p);
      if (corr) { this.reset(); this.fill(p, true); f.bigConfirmed = false; return this.advance(); }
      if (p.no) {
        if (f.stage === 'confirm_new_buyer') { f.newBuyerName = undefined; f.stage = 'need_buyer'; this.reset(); this.say(r => r.askBuyer); return this.out; }
        return this.cancel();
      }
      if (p.yes) { this.reset(); return this.proceed(); }
      return this.fail();
    }
    if (f.stage === 'choose_amount' && f.amountChoices) {
      const said = p.fields.amount?.value ?? p.fields.bareNumber;
      const pick = said === undefined ? undefined
        : f.amountChoices.find(c => c === said) ?? f.amountChoices.find(c => c === said * 1000) ?? f.amountChoices.find(c => c === said * 100000);
      const ord = p.fields.ordinal !== undefined ? f.amountChoices[p.fields.ordinal] : undefined;
      const v = pick ?? ord;
      if (v !== undefined) { f.amount = v; f.amountChoices = undefined; this.reset(); return this.advance(); }
      if (p.no) return this.cancel();
      return this.fail();
    }
    const before = JSON.stringify(f);
    this.fill(p, false);
    if (f.stage === 'need_amount' && f.amount === undefined && !f.amountChoices && p.fields.bareNumber !== undefined) f.amount = p.fields.bareNumber;
    if (JSON.stringify(f) !== before) { this.reset(); return this.advance(); }
    if (p.no) return this.cancel();
    return this.fail();
  }

  /** Ask for the next missing piece, or for confirmation. */
  advance(): Step {
    const f = this.st.flow!, w = this.w;
    if (!f.buyerId) {
      if (f.candidates && f.candidates.length > 1) {
        f.stage = 'need_buyer';
        const names = f.candidates.map(id => w.buyerName(id));
        this.say(p => p.askWhich(names));
        return this.out;
      }
      if (f.newBuyerName && f.kind === 'sale') {
        if (!f.newBuyerAccepted) { f.stage = 'confirm_new_buyer'; const n = f.newBuyerName; this.say(p => p.askNewBuyer(n)); return this.out; }
      } else {
        f.stage = 'need_buyer';
        const n = f.newBuyerName;
        f.newBuyerName = undefined;
        this.say(p => (n ? p.notFound(n) : p.askBuyer));
        return this.out;
      }
    }
    const id = f.buyerId;
    const name = id ? w.buyerName(id) : f.newBuyerName!;
    const bal = id ? w.balance(id) : 0;

    if (f.kind === 'reminder') {
      this.st.flow = null;
      if (bal <= 0) { this.say(p => p.nothingDue(name)); return this.out; }
      this.out.effects.push({ type: 'openReminder', buyerId: id! });
      this.say(p => p.reminderReady(name));
      return this.out;
    }
    if (f.kind === 'dispute') { f.stage = 'confirm_dispute'; this.say((p, fm) => p.disputeAsk(fm, name, w.brokenPromises(id!))); return this.out; }
    if ((f.kind === 'payment' || f.kind === 'promise') && bal <= 0) { this.st.flow = null; this.say(p => p.nothingDue(name)); return this.out; }

    if (f.kind === 'sale' || f.kind === 'payment') {
      if (f.amountChoices && f.amountChoices.length > 1) {
        f.stage = 'choose_amount';
        const [a, b] = f.amountChoices;
        this.say((p, fm) => p.chooseAmount(fm, a, b));
        return this.out;
      }
      if (f.amount === undefined || f.amount <= 0) { f.stage = 'need_amount'; this.say(p => p.askAmount); return this.out; }
    }
    if (f.kind === 'payment' && f.amount! > bal) {
      f.amount = undefined; f.stage = 'need_amount';
      this.say((p, fm) => p.exceeds(fm, bal));
      return this.out;
    }
    if (f.kind === 'sale' && f.creditDays === undefined) { f.stage = 'need_days'; this.say(p => p.askDays); return this.out; }
    if (f.kind === 'promise' && !f.promiseDate) { f.stage = 'need_date'; this.say(p => p.askDate); return this.out; }

    f.stage = 'confirm';
    if (f.kind === 'sale') {
      const sd = f.saleDate ?? w.today, a = f.amount!, d = f.creditDays!;
      f.saleDate = sd;
      this.say((p, fm) => p.confirmSale(fm, name, a, d, addDays(sd, d)));
    } else if (f.kind === 'payment') {
      const a = f.amount!;
      this.say((p, fm) => p.confirmPayment(fm, name, a));
    } else {
      const d = f.promiseDate!;
      this.say((p, fm) => p.confirmPromise(fm, d));
    }
    return this.out;
  }

  /** Yes / Confirm. */
  proceed(): Step {
    const f = this.st.flow!, w = this.w;
    if (f.stage === 'confirm_new_buyer') { f.newBuyerAccepted = true; return this.advance(); }
    if (f.stage === 'confirm_dispute') {
      this.st.flow = null;
      this.out.effects.push({ type: 'openDispute', buyerId: f.buyerId! });
      const n = w.buyerName(f.buyerId!);
      this.say(p => p.disputeOpened(n));
      return this.out;
    }
    if (f.stage === 'confirm' && f.kind === 'sale' && !f.bigConfirmed && f.buyerId) {
      const usual = w.usualBill(f.buyerId);
      if (usual && f.amount! > BIG_FACTOR * usual) {
        f.stage = 'confirm_big'; f.bigConfirmed = true;
        const a = f.amount!;
        this.say((p, fm) => p.bigCheck(fm, a, Math.round(usual)));
        return this.out;
      }
    }
    return this.commit();
  }

  private commit(): Step {
    const f = this.st.flow!, w = this.w;
    const name = f.buyerId ? w.buyerName(f.buyerId) : f.newBuyerName!;
    this.st.flow = null; this.reset();
    if (f.kind === 'sale') {
      const sd = f.saleDate ?? w.today, due = addDays(sd, f.creditDays!);
      this.out.effects.push({ type: 'saveSale', buyerId: f.buyerId, newBuyerName: f.buyerId ? undefined : f.newBuyerName, newBuyerPhone: f.buyerId ? undefined : f.newBuyerPhone, amount: f.amount!, creditDays: f.creditDays!, saleDate: sd });
      if (f.buyerId) this.out.effects.push({ type: 'highlight', buyerIds: [f.buyerId] });
      this.say((p, fm) => p.savedSale(fm, name, due));
    } else if (f.kind === 'payment') {
      const left = Math.max(0, w.balance(f.buyerId!) - f.amount!);
      this.out.effects.push({ type: 'savePayment', buyerId: f.buyerId!, amount: f.amount! }, { type: 'highlight', buyerIds: [f.buyerId!] });
      this.say((p, fm) => p.savedPayment(fm, name, left));
    } else if (f.kind === 'promise') {
      const d = f.promiseDate!, fu = addDays(d, 1);
      this.out.effects.push({ type: 'savePromise', buyerId: f.buyerId!, promiseDate: d, quote: f.quote ?? '', via: f.via }, { type: 'highlight', buyerIds: [f.buyerId!] });
      this.say((p, fm) => p.savedPromise(fm, d, fu));
    }
    return this.out;
  }
}
