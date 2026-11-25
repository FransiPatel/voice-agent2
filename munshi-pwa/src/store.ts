/**
 * App state + the dialogue engine. UI components only read state and call these methods.
 * Every action (voice, typing, example chip, quick-action tap) ends up in the same flows,
 * so money is never changed without an explicit yes.
 */
import { useSyncExternalStore } from 'react';
import type { AppData, ISODate, Lang, SourceKind } from './domain/types';
import { emptyData } from './domain/seed';
import { sampleData } from './domain/seed';
import { addBuyer, addPayment, addPromise, addReminder, addSale, applyImport, balanceOf, brokenCount, buyerById, lateDaysOf, reminderText, settlePromises, top3Late, totals, usualBill, viewOf, waLink } from './domain/rules';
import type { ImportResult } from './import/types';
import { parseUtterance, type Parsed, type Tag } from './nlu/parseUtterance';
import { addDays, fmtDate, spokenDate, todayISO, weekday } from './lib/dates';
import { inr, spokenAmount } from './lib/money';
import { t, type Key } from './i18n';
import { listen, speak, speechInputSupported, stopSpeaking, type Listener } from './voice/speech';

/* ---------------- types ---------------- */
export type Card =
  | { t: 'buyer'; id: string; glow: number }
  | { t: 'top3'; ids: string[] }
  | { t: 'reminder'; buyerId: string; text: string; lang: Lang; sent: boolean };
export interface Msg { id: number; who: 'm' | 'u'; text?: string; tags?: Tag[]; noisy?: boolean; card?: Card }

export type FlowKind = 'sale' | 'payment' | 'promise' | 'remind' | 'evidence';
export type Awaiting = 'ambig' | 'buyer' | 'amount' | 'days' | 'date' | 'confirm' | 'edit' | null;
export interface Flow {
  kind: FlowKind; buyerId: string | null; cands: string[] | null; amount: number | null; days: number | null; date: ISODate | null; quote: string;
  awaiting: Awaiting; fails: number; extraAsked: boolean;
}
export type Sheet = null | 'all' | 'settings' | 'sale' | 'pay' | 'remind';
export interface State {
  ready: boolean; data: AppData; today: ISODate; replyLang: Lang;
  messages: Msg[]; flow: Flow | null;
  listening: boolean; interim: string | null; typing: boolean; examplesOpen: boolean; micBlocked: boolean;
  toast: number | null; evidenceFor: string | null; sheet: Sheet; reimport: boolean; glow: Record<string, number>;
}

const KEY = 'munshi.v1';
const REQ: Record<FlowKind, Array<'buyer' | 'amount' | 'date'>> = { sale: ['buyer', 'amount'], payment: ['buyer', 'amount'], promise: ['buyer', 'date'], remind: ['buyer'], evidence: ['buyer'] };
const hasField = (f: Flow, k: 'buyer' | 'amount' | 'date') => (k === 'buyer' ? !!f.buyerId : k === 'amount' ? f.amount != null : !!f.date);

function load(): AppData | null {
  try { const raw = localStorage.getItem(KEY); if (!raw) return null; const j = JSON.parse(raw); return j && j.v === 1 ? j : null; } catch { return null; }
}
function persist(d: AppData) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private mode / quota: keep working in memory */ } }

/* ---------------- the store ---------------- */
export class Store {
  private s: State;
  private listeners = new Set<() => void>();
  private seq = 0;
  private undoData: AppData | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private listener: Listener | null = null;
  private noise = 0;

  constructor() {
    const today = todayISO();
    this.s = { ready: false, data: emptyData(), today, replyLang: 'gu', messages: [], flow: null, listening: false, interim: null, typing: false, examplesOpen: false, micBlocked: false, toast: null, evidenceFor: null, sheet: null, reimport: false, glow: {} };
  }
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getState = () => this.s;
  private set(p: Partial<State>) { this.s = { ...this.s, ...p }; this.listeners.forEach(l => l()); }
  get data() { return this.s.data; }
  get lang(): Lang { return this.s.data.settings.lang; }
  private get today() { return this.s.today; }
  private tr(key: Key, params?: Record<string, string | number>) { return t(this.s.replyLang, key, params); }

  init() {
    const today = todayISO();
    const saved = load();
    const data = settlePromises(saved ?? emptyData(), today);
    if (data !== saved) persist(data);
    this.set({ ready: true, data, today, replyLang: data.settings.lang });
  }
  /** call when the app comes back to the foreground: the date may have changed (promises can break overnight) */
  refreshDay() {
    const today = todayISO(); if (today === this.s.today) return;
    const data = settlePromises(this.s.data, today); persist(data); this.set({ today, data });
  }
  private setData(data: AppData) { persist(data); this.set({ data }); }

  /* ---------- settings / language ---------- */
  setLang(lang: Lang) { this.setData({ ...this.data, settings: { ...this.data.settings, lang } }); this.set({ replyLang: lang }); }
  updateSettings(patch: Partial<AppData['settings']>) {
    const settings = { ...this.data.settings, ...patch }; this.setData({ ...this.data, settings });
    if (patch.lang) this.set({ replyLang: patch.lang });
    if (patch.voiceOn === false) stopSpeaking();
  }
  openSheet(sheet: Sheet) { this.set({ sheet }); }
  closeSheet() { this.set({ sheet: null }); }
  setTyping(on: boolean) { this.set({ typing: on }); }
  toggleExamples() { this.set({ examplesOpen: !this.s.examplesOpen }); }
  openEvidence(id: string) { this.set({ evidenceFor: id, sheet: null }); }
  closeEvidence() { this.set({ evidenceFor: null }); }

  /* ---------- first launch / import ---------- */
  startReimport() { this.set({ reimport: true, sheet: null }); }
  cancelReimport() { this.set({ reimport: false }); }
  useSample() { this.finishSetup(sampleData(this.today, this.data.settings)); }
  startNotebook() { const d = sampleData(this.today, this.data.settings); d.source = { kind: 'notebook', at: this.today }; this.finishSetup(d); }
  confirmImport(res: Extract<ImportResult, { ok: true }>, kind: SourceKind) {
    this.finishSetup(applyImport(this.data, res, kind, this.today, this.lang));
  }
  private finishSetup(data: AppData) {
    this.undoData = null; this.noise = 0;
    this.set({ messages: [], flow: null, reimport: false, toast: null, evidenceFor: null, sheet: null });
    this.setData(settlePromises(data, this.today));
  }
  resetSample() { this.useSample(); }

  /* ---------- messages ---------- */
  private pushM(text?: string, card?: Card) { this.set({ messages: [...this.s.messages, { id: ++this.seq, who: 'm', text, card }] }); }
  private pushU(text: string, tags: Tag[], noisy: boolean) { this.set({ messages: [...this.s.messages, { id: ++this.seq, who: 'u', text, tags, noisy }] }); }
  private say(text: string, card?: Card) { this.pushM(text, card); void speak(text, this.s.replyLang, this.data.settings.voiceOn); }
  private markGlow(id: string) {
    const until = Date.now() + 1500; this.set({ glow: { ...this.s.glow, [id]: until } });
    setTimeout(() => { const g = { ...this.s.glow }; if (g[id] === until) { delete g[id]; this.set({ glow: g }); } }, 1600);
  }
  private showToast() { clearTimeout(this.toastTimer); const k = ++this.seq; this.set({ toast: k }); this.toastTimer = setTimeout(() => { if (this.s.toast === k) { this.undoData = null; this.set({ toast: null }); } }, 6000); }
  get canUndo() { return !!this.undoData; }
  undo() {
    if (!this.undoData) return; clearTimeout(this.toastTimer);
    const d = this.undoData; this.undoData = null; this.set({ toast: null, flow: null }); this.setData(d); this.pushM(this.tr('undone'));
  }

  /* ---------- voice ---------- */
  micTap() {
    if (this.s.listening) { this.listener?.stop(); return; }
    stopSpeaking();
    if (!speechInputSupported()) { this.set({ typing: true, micBlocked: true }); this.pushM(this.tr('sayMicOff')); return; }
    this.listener = listen(this.lang, {
      onStart: () => this.set({ listening: true, interim: '' }),
      onInterim: txt => this.set({ interim: txt }),
      onFinal: (txt, conf) => { this.set({ interim: null }); void this.send(txt, { via: 'voice', confidence: txt ? conf : 0 }); },
      onProblem: () => { this.set({ typing: true, micBlocked: true, listening: false, interim: null }); this.pushM(this.tr('sayMicOff')); },
      onEnd: () => this.set({ listening: false, interim: null })
    });
  }

  /* ---------- the one entry point for sentences ---------- */
  async send(text: string, o: { via: 'voice' | 'typed' | 'example'; confidence?: number } = { via: 'typed' }) {
    const clean = text.trim();
    const p = parseUtterance({ text: clean, confidence: o.confidence }, { buyers: this.data.buyers, today: this.today, lang: this.lang });
    if (p.lang && p.langSure) this.set({ replyLang: p.lang });
    const noisy = (o.confidence !== undefined && o.confidence < 0.5) || !p.meaningful;
    this.pushU(clean || '…', p.tags, noisy);
    await this.route(p);
  }

  private async route(p: Parsed) {
    const f = this.s.flow;
    if (f) {
      if (f.awaiting === 'confirm') return this.onConfirm(p);
      if (f.awaiting === 'edit') return this.onEdit(p);
      if (f.awaiting) {
        if (await this.fillFromParse(p)) return;
        if (p.intent && p.conf >= 0.5 && p.intent !== 'undo') return this.startFromParse(p);
        return this.failField();
      }
    }
    return this.startFromParse(p);
  }

  private async startFromParse(p: Parsed) {
    if (p.intent === 'undo') { if (this.undoData) return this.undo(); return this.say(this.tr('sayDunno')); }
    if (!p.meaningful || (p.conf < 0.5 && !p.intent)) return this.noFlowNoise(p);
    switch (p.intent) {
      case 'pending': return this.askPending(p);
      case 'sale': case 'payment': case 'promise': case 'remind': case 'evidence': return this.startFlow(p.intent, p);
      default: return p.yes || p.no ? this.say(this.tr('sayDunno')) : this.noFlowNoise(p);
    }
  }
  private noFlowNoise(p: Parsed) {
    this.noise++;
    if (this.noise >= 2) { this.set({ typing: true }); return this.say(this.tr('sayNoise2')); }
    return this.say(this.tr(p.tokens >= 2 ? 'sayDunno' : 'sayNoise'));
  }

  /* ---------- starting flows (from a sentence, a form, or a button) ---------- */
  startFlow(kind: FlowKind, p?: Parsed | null, preset?: { buyerId?: string; amount?: number; days?: number }) {
    this.noise = 0;
    const f: Flow = { kind, buyerId: null, cands: null, amount: null, days: kind === 'sale' ? 30 : null, date: null, quote: '', awaiting: null, fails: 0, extraAsked: false };
    if (p) {
      if (p.buyer.id) f.buyerId = p.buyer.id; else if (p.buyer.cands.length > 1) f.cands = p.buyer.cands;
      if (p.conf >= 0.5) {
        if (p.amount != null && (kind === 'sale' || kind === 'payment')) f.amount = p.amount;
        if (kind === 'sale' && p.days != null) f.days = p.days;
        if (kind === 'promise') { f.date = p.date; f.quote = p.text; }
      }
    }
    if (preset) { if (preset.buyerId) f.buyerId = preset.buyerId; if (preset.amount != null) f.amount = preset.amount; if (preset.days != null) f.days = preset.days; }
    this.set({ flow: f, sheet: null });
    if (p && p.conf < 0.5) { f.fails = 1; this.setAwaiting(f); this.set({ flow: { ...f } }); return this.say(this.tr('sayNoise')); }
    return this.progress();
  }
  private setAwaiting(f: Flow) { f.awaiting = f.cands ? 'ambig' : (REQ[f.kind].find(k => !hasField(f, k)) ?? null); }
  private update(patch: Partial<Flow>) { const f = { ...this.s.flow!, ...patch }; this.set({ flow: f }); return f; }

  private async progress() {
    const f = { ...this.s.flow! }; this.setAwaiting(f); this.set({ flow: f });
    const bn = (id: string) => buyerById(this.data, id)!.name;
    if (f.awaiting === 'ambig') return this.say(f.cands!.length === 2 ? this.tr('qAmbig', { a: bn(f.cands![0]), b: bn(f.cands![1]) }) : this.tr('qBuyer'));
    if (f.awaiting === 'buyer') return this.say(this.tr('qBuyer'));
    if (f.awaiting === 'amount') return this.say(this.tr(f.kind === 'payment' ? 'qAmountPay' : 'qAmountSale'));
    if (f.awaiting === 'date') return this.say(this.tr('qDate'));
    return this.finalize();
  }

  private async finalize() {
    const f = this.s.flow!, b = buyerById(this.data, f.buyerId!)!;
    if (f.kind === 'evidence') {
      const n = brokenCount(this.data, b.id); this.set({ flow: null });
      if (n < 2) return this.say(this.tr('sayEvidenceNo', { name: b.name, n }));
      this.say(this.tr('sayEvidenceOk', { name: b.name })); this.openEvidence(b.id); return;
    }
    if (f.kind === 'remind') {
      this.set({ flow: null });
      if (balanceOf(this.data, b.id) === 0) return this.say(this.tr('sayNoBal', { name: b.name }));
      const r = reminderText(this.data, b.id, this.today);
      return this.say(this.tr('sayRemindIntro', { name: b.name }), { t: 'reminder', buyerId: b.id, text: r.text, lang: r.lang, sent: false });
    }
    this.update({ awaiting: 'confirm', fails: 0 });
    const l = this.s.replyLang;
    const line = f.kind === 'sale' ? this.tr('sayConfSale', { name: b.name, amt: spokenAmount(f.amount!, l), days: f.days! })
      : f.kind === 'payment' ? this.tr('sayConfPay', { name: b.name, amt: spokenAmount(f.amount!, l) })
      : this.tr('sayConfPromise', { name: b.name, date: spokenDate(f.date!, l) });
    return this.say(line);
  }

  /* ---------- answering a question Munshi asked ---------- */
  private async fillFromParse(p: Parsed): Promise<boolean> {
    let f = this.s.flow!; const aw = f.awaiting;
    if (p.buyer.id && f.buyerId && p.buyer.id !== f.buyerId && aw !== 'buyer' && aw !== 'ambig') return false;
    let ok = false; const nf: Partial<Flow> = {};
    if (aw === 'ambig' || aw === 'buyer') {
      if (p.buyer.id && (!f.cands || f.cands.includes(p.buyer.id) || aw === 'buyer')) { nf.buyerId = p.buyer.id; nf.cands = null; ok = true; }
      else if (aw === 'buyer' && p.buyer.cands.length > 1) { nf.cands = p.buyer.cands; ok = true; }
    } else if (p.conf >= 0.5) {
      if (aw === 'amount' && p.amount != null) { nf.amount = p.amount; ok = true; }
      else if (aw === 'date' && p.date) { nf.date = p.date; if (!f.quote) nf.quote = p.text; ok = true; }
      else if (aw === 'date' && p.days != null) { nf.date = addDays(this.today, p.days); ok = true; }
    }
    if (!ok) return false;
    f = this.update({ ...nf, fails: 0 }); this.noise = 0; await this.progress(); return true;
  }
  private async failField() {
    const f = this.update({ fails: this.s.flow!.fails + 1 });
    if (f.fails >= 2) { this.set({ typing: true }); return this.say(this.tr(f.awaiting === 'buyer' || f.awaiting === 'ambig' ? 'qBuyer' : 'sayNoise2')); }
    return this.say(this.tr('sayNoise'));
  }

  /** tap answers (buttons / inputs inside the conversation) */
  async answer(field: 'buyer' | 'amount' | 'days' | 'date', value: string | number) {
    const f = this.s.flow; if (!f) return;
    const label = field === 'buyer' ? buyerById(this.data, String(value))!.name : field === 'amount' ? inr(Number(value)) : field === 'days' ? t(this.lang, 'daysU', { n: value }) : fmtDate(String(value), this.s.replyLang);
    this.pushU(label, [{ role: field === 'buyer' ? 'buyer' : field === 'amount' ? 'amount' : field === 'days' ? 'days' : 'date', text: label }], false);
    const patch: Partial<Flow> = { fails: 0 };
    if (field === 'buyer') { patch.buyerId = String(value); patch.cands = null; } else if (field === 'amount') patch.amount = Number(value);
    else if (field === 'days') patch.days = Number(value); else { patch.date = String(value); if (!f.quote) patch.quote = ''; }
    this.update(patch);
    if (f.awaiting === 'edit') return this.finalize();
    return this.progress();
  }
  /** "+ નવો ખરીદનાર" while Munshi waits for a buyer */
  async answerNewBuyer(name: string, phone?: string) {
    const id = this.createBuyer(name, phone); if (!id) return;
    if (this.s.flow) await this.answer('buyer', id);
  }
  createBuyer(name: string, phone?: string): string | null {
    const n = name.trim(); if (!n) return null;
    const r = addBuyer(this.data, n, phone, this.lang); this.setData(r.data); this.pushM(this.tr('sayAdded', { name: n })); return r.id;
  }

  /* ---------- confirmation ---------- */
  needsExtra(f: Flow): 'big' | 'over' | null {
    if (f.kind === 'sale' && f.amount && f.buyerId) { const u = usualBill(this.data, f.buyerId); if (u > 0 && f.amount / u > 10) return 'big'; }
    if (f.kind === 'payment' && f.amount && f.buyerId && f.amount > balanceOf(this.data, f.buyerId)) return 'over';
    return null;
  }
  bigFactor(f: Flow): number { const u = f.buyerId ? usualBill(this.data, f.buyerId) : 0; return u ? Math.round(f.amount! / u) : 0; }

  private async onConfirm(p: Parsed) {
    const f = this.s.flow!;
    if (p.no) {
      let changed = false; const nf: Partial<Flow> = {};
      if (p.conf >= 0.5) {
        if (p.amount != null && f.kind !== 'promise') { nf.amount = p.amount; changed = true; }
        if (p.days != null && f.kind === 'sale') { nf.days = p.days; changed = true; }
        if (p.date && f.kind === 'promise') { nf.date = p.date; changed = true; }
      }
      if (changed) { this.update({ ...nf, extraAsked: false }); return this.finalize(); }
      this.update({ awaiting: 'edit' }); return this.say(this.tr('sayWhatChange'));
    }
    if (p.yes) return this.confirmYes();
    const nf = this.update({ fails: f.fails + 1 }); void nf; return this.say(this.tr('sayYesNo'));
  }
  async confirmYes() {
    const f = this.s.flow; if (!f || f.awaiting !== 'confirm') return;
    const extra = this.needsExtra(f);
    if (extra && !f.extraAsked) { this.update({ extraAsked: true }); return this.say(this.tr(extra === 'big' ? 'sayBig' : 'sayOver', { x: this.bigFactor(f) })); }
    return this.commit();
  }
  /** tap versions of yes / no */
  async tapYes() { this.pushU(t(this.lang, 'yes'), [], false); return this.confirmYes(); }
  async tapNo() { this.pushU(t(this.lang, 'no'), [], false); if (this.s.flow) { this.update({ awaiting: 'edit' }); return this.say(this.tr('sayWhatChange')); } }
  cancelFlow(say = true) { this.set({ flow: null }); if (say) this.pushM(this.tr('sayCancel')); }
  private async onEdit(p: Parsed) {
    const f = this.s.flow!;
    if (p.no && !p.amount && !p.days && !p.date) return this.cancelFlow();
    const nf: Partial<Flow> = {}; let got = false;
    if (p.conf >= 0.5) {
      if (p.amount != null && f.kind !== 'promise') { nf.amount = p.amount; got = true; }
      if (p.days != null && f.kind === 'sale') { nf.days = p.days; got = true; }
      if (p.date && f.kind === 'promise') { nf.date = p.date; got = true; }
    }
    if (got) { this.update({ ...nf, extraAsked: false }); return this.finalize(); }
    if (p.yes) return this.finalize();
    return this.failField();
  }
  /** "સેવ" inside the edit panel */
  applyEdit(patch: { amount?: number; days?: number; date?: ISODate }) {
    if (!this.s.flow) return;
    const nf: Partial<Flow> = { extraAsked: false };
    if (patch.amount != null) nf.amount = patch.amount; if (patch.days != null) nf.days = patch.days; if (patch.date) nf.date = patch.date;
    this.update(nf); void this.finalize();
  }

  private async commit() {
    const f = this.s.flow!, id = f.buyerId!, b = buyerById(this.data, id)!, l = this.s.replyLang;
    const before = this.data; let next: AppData, line: string;
    if (f.kind === 'sale') { next = addSale(before, id, f.amount!, f.days!, this.today); line = this.tr('savedSale', { name: b.name, bal: spokenAmount(balanceOf(next, id), l) }); }
    else if (f.kind === 'payment') { next = addPayment(before, id, f.amount!, this.today); const bal = balanceOf(next, id); line = bal ? this.tr('savedPay', { name: b.name, bal: spokenAmount(bal, l) }) : this.tr('savedPayClear', { name: b.name }); }
    else { next = addPromise(before, id, f.date!, f.quote, this.today); line = this.tr('savedPromise', { name: b.name, date: spokenDate(f.date!, l) }); }
    this.undoData = before; this.noise = 0;
    this.set({ flow: null }); this.setData(settlePromises(next, this.today));
    this.say(line, { t: 'buyer', id, glow: Date.now() }); this.markGlow(id); this.showToast();
  }

  /* ---------- who owes ---------- */
  askPending(p?: Parsed | null) {
    this.noise = 0;
    const l = this.s.replyLang;
    if (p?.buyer.id) {
      const v = viewOf(this.data, p.buyer.id, this.today);
      if (!v.balance) return this.say(this.tr('sayNoBal', { name: v.buyer.name }));
      return this.say(v.late > 0 ? this.tr('sayOneBal', { name: v.buyer.name, amt: spokenAmount(v.balance, l), days: v.late }) : this.tr('sayOneBalOk', { name: v.buyer.name, amt: spokenAmount(v.balance, l) }), { t: 'buyer', id: v.buyer.id, glow: 0 });
    }
    const top = top3Late(this.data, this.today);
    if (!top.length) return this.say(this.tr('sayPendNone'));
    const spoken = [this.tr('sayPendHead'), ...top.map(v => this.tr('sayPendItem', { name: v.buyer.name, days: v.late, amt: spokenAmount(v.balance, l) }))].join(' ');
    this.pushM(spoken, { t: 'top3', ids: top.map(v => v.buyer.id) }); void speak(spoken, l, this.data.settings.voiceOn);
  }
  /** button version of "કોના બાકી?" (no sentence typed) */
  tapWho() { this.set({ sheet: null }); this.askPending(null); }

  /* ---------- reminders ---------- */
  sendReminder(msgId: number) {
    const m = this.s.messages.find(x => x.id === msgId); if (!m || m.card?.t !== 'reminder') return;
    const c = m.card, b = buyerById(this.data, c.buyerId)!;
    window.open(waLink(b.phone, c.text), '_blank', 'noopener');
    this.undoData = this.data; this.setData(addReminder(this.data, c.buyerId, c.text, c.lang, this.today));
    this.set({ messages: this.s.messages.map(x => (x.id === msgId ? { ...x, card: { ...c, sent: true } } : x)) });
    this.pushM(this.tr('savedRemind', { name: b.name }), { t: 'buyer', id: c.buyerId, glow: Date.now() }); this.markGlow(c.buyerId); this.showToast();
  }
  listenReminder(msgId: number) {
    const m = this.s.messages.find(x => x.id === msgId); if (!m || m.card?.t !== 'reminder') return;
    void speak(m.card.text, m.card.lang, true);
  }
  stopListenReminder() { stopSpeaking(); }

  /* ---------- helpers for the UI ---------- */
  stats() { return totals(this.data, this.today); }
  lateDays(id: string) { return lateDaysOf(this.data, id, this.today); }
}

export const store = new Store();
export function useStore(): State { return useSyncExternalStore(store.subscribe, store.getState); }
export const nextFriday = (today: ISODate): ISODate => addDays(today, ((5 - weekday(today) + 7) % 7) || 7);
