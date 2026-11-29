/**
 * Application store. Owns state, runs the dialogue engine, executes its effects, persists through the
 * Repository and speaks through SpeechOutput. UI components only read state and call these methods.
 */
import { buildDisputeFile } from '../domain/dispute';
import { normaliseIndianMobile } from '../domain/phone';
import { isDisputeReady, pendingByUrgency, summarize, usualBillAmount, brokenPromiseCount, buyerBalance } from '../domain/rules';
import type { AppData, Business, ISODate, Lang } from '../domain/types';
import type { Repository } from '../data/repository';
import { migrate } from '../data/migrate';
import { seedData } from '../data/seed';
import { BOOKS_ADAPTERS } from '../integrations/books/adapters';
import type { BooksAdapterId, ExportFile } from '../integrations/books/types';
import { parseImportFile, type ParsedImport } from '../integrations/books/fileImport';
import { whatsappUrl } from '../integrations/reminders/channels';
import { parse } from '../voice/parser';
import { RECOGNITION_LANG } from '../voice/webSpeech';
import type { Highlight, ParseResult, RecognitionAlternative, Script, SpeechInput, SpeechOutput } from '../voice/types';
import { diffData, type ActionKey, type ChangeEntry } from './changes';
import * as cmd from './commands';
import { expectFor, handle, initialDialog, type DialogInput, type DialogState, type Effect, type World } from './conversation';
import { DEMO_STEPS } from './demo';
import { langOf, localeFor, reminderDraft, renderReply, REPLY_PACKS, type RenderedReply, type ReplyFn, type ReplyLocale } from './replies';
import { greetingReply } from './greeting';
import { strings } from './i18n';

export type Screen = 'home' | 'buyer' | 'import' | 'reminder';
export type Via = 'voice' | 'typed' | 'tap' | 'demo' | 'system';

export interface Transcript {
  text: string;
  highlights: Highlight[];
  language: Lang;
  script: Script;
  confidence: number;
  guessed: boolean;
}

export interface ImportSession {
  step: 'source' | 'preview';
  parsed?: ParsedImport;
  /** rows "Add to current data" would skip because the bill number is already in DueNote */
  duplicates?: number;
  error?: string;
}

/** Reminder being prepared. `opened` = WhatsApp was opened with the message (sending is up to the owner). */
export interface ReminderSession { buyerId: string; lang: Lang; text: string; editing: boolean; approved: boolean; opened?: boolean }

export interface State {
  ready: boolean;
  data: AppData;
  dialog: DialogState;
  reply: RenderedReply | null;
  transcript: Transcript | null;
  interim: string | null;
  listening: boolean;
  speaking: boolean;
  typing: boolean;
  screen: Screen;
  buyerId?: string;
  importSession?: ImportSession;
  reminder?: ReminderSession;
  disputeBuyerId?: string;
  highlight: string[];
  undo: { entryId: number; label: string } | null;
  toast: string | null;
  changes: ChangeEntry[];
  demo: { running: boolean; paused: boolean; step: number; busy: boolean };
  speech: { input: boolean; output: boolean };
}

export interface Deps {
  repo: Repository;
  speechIn: SpeechInput;
  speechOut: SpeechOutput;
  openUrl(url: string): void;
  download(file: ExportFile): void;
  wait(ms: number): Promise<void>;
  /** language a brand-new install starts in (tests leave it unset = English) */
  defaultLang?: Lang;
}

const UNDOABLE: ActionKey[] = ['sale', 'payment', 'promise', 'reminder', 'import', 'day', 'buyerLang', 'buyerPhone'];
const uiLocale = (l: Lang): ReplyLocale => (l === 'en' ? 'en' : l);

export class Store {
  private state: State;
  private listeners = new Set<() => void>();
  private history: { data: AppData; entryId: number }[] = [];
  private entrySeq = 0;
  private timers: Record<string, ReturnType<typeof setTimeout>> = {};
  private demoLooping = false;

  constructor(private deps: Deps) {
    const data = seedData();
    this.state = {
      ready: false, data, dialog: initialDialog('en'), reply: null, transcript: null, interim: null, listening: false, speaking: false, typing: false,
      screen: 'home', highlight: [], undo: null, toast: null, changes: [], demo: { running: false, paused: false, step: 0, busy: false },
      speech: { input: deps.speechIn.supported, output: deps.speechOut.supported },
    };
  }

  /* ---------------- plumbing ---------------- */
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getState = () => this.state;
  private set(patch: Partial<State>) { this.state = { ...this.state, ...patch }; this.listeners.forEach(l => l()); }
  private get data() { return this.state.data; }

  async init() {
    const saved = await this.deps.repo.load();
    const data = saved ? migrate(saved) : seedData(this.deps.defaultLang);
    await this.deps.repo.save(data);
    const dialog = initialDialog(uiLocale(data.settings.uiLang));
    this.set({ ready: true, data, dialog, reply: greetingReply(data, dialog.locale) });
  }

  private world(d: AppData = this.data): World {
    return {
      today: d.today,
      buyerName: id => d.buyers.find(b => b.id === id)?.name ?? '?',
      buyerIds: () => d.buyers.map(b => b.id),
      balance: id => buyerBalance(d, id),
      usualBill: id => usualBillAmount(d, id),
      pending: () => pendingByUrgency(d).map(s => ({ id: s.buyer.id, amount: s.balance, daysOverdue: s.daysOverdue, nextDue: s.nextDue })),
      disputeReady: id => isDisputeReady(d, id, d.today),
      brokenPromises: id => brokenPromiseCount(d, id, d.today),
    };
  }

  /** Apply a data change: snapshot for undo, record "what changed", persist. */
  private commitData(action: ActionKey, via: Via, next: AppData, detail?: string): ChangeEntry {
    const before = this.data;
    const entry: ChangeEntry = { id: ++this.entrySeq, action, via, detail, date: next.today, records: diffData(before, next) };
    if (UNDOABLE.includes(action)) this.history.push({ data: before, entryId: entry.id });
    this.set({
      data: next,
      changes: [entry, ...this.state.changes].slice(0, 60),
      undo: UNDOABLE.includes(action) ? { entryId: entry.id, label: entry.records[0]?.title ?? action } : this.state.undo,
    });
    this.timer('undo', 9000, () => this.set({ undo: null }));
    void this.deps.repo.save(next);
    return entry;
  }

  private timer(name: string, ms: number, fn: () => void) {
    clearTimeout(this.timers[name]);
    this.timers[name] = setTimeout(fn, ms);
  }

  /** failed-voice messages ("It's a bit noisy…") are shown for 6 seconds, then the strip goes back to the greeting */
  private errorTimer: ReturnType<typeof setTimeout> | undefined;
  private watchError(r: RenderedReply) {
    clearTimeout(this.errorTimer);
    const pack = REPLY_PACKS[r.locale];
    if (!(r.display.includes(pack.noise) || r.display.includes(pack.offerButtons))) return;
    this.errorTimer = setTimeout(() => {
      if (this.state.reply !== r) return;
      this.set({ reply: this.state.dialog.flow ? null : greetingReply(this.data, uiLocale(this.data.settings.uiLang)) });
    }, 6000);
  }

  private async speak(r: RenderedReply) {
    this.set({ reply: r });
    this.watchError(r);
    if (this.data.settings.muted || !r.speech) return;
    this.set({ speaking: true });
    try { await this.deps.speechOut.speak(r.speech, langOf(r.locale)); } finally { this.set({ speaking: false }); }
  }

  private async say(fns: ReplyFn[], locale = this.state.dialog.locale) {
    if (!fns.length) return;
    await this.speak(renderReply(fns, locale));
  }

  private highlight(ids: string[]) {
    this.set({ highlight: ids });
    this.timer('hl', 7000, () => this.set({ highlight: [] }));
  }

  showToast(text: string) { this.set({ toast: text }); this.timer('toast', 3500, () => this.set({ toast: null })); }

  /* ---------------- dialogue ---------------- */

  private parseText(text: string, alternatives?: RecognitionAlternative[], confidence?: number): ParseResult {
    return parse({ text, alternatives, confidence }, {
      buyers: this.data.buyers, today: this.data.today, expect: expectFor(this.state.dialog), fallbackLang: langOf(this.state.dialog.locale),
    });
  }

  /** Run one input through the dialogue engine, execute effects, then speak the replies. */
  async dispatch(input: DialogInput, via: Via = 'tap', before: ReplyFn[] = []): Promise<void> {
    const step = handle(this.state.dialog, input, this.world());
    this.set({ dialog: step.state });
    const extra: ReplyFn[] = [];
    for (const e of step.effects) extra.push(...await this.run(e, via));
    await this.say([...before, ...step.replies, ...extra], step.state.locale);
  }

  private async run(e: Effect, via: Via): Promise<ReplyFn[]> {
    const d = this.data;
    switch (e.type) {
      case 'saveSale': {
        const r = cmd.addSale(d, { ...e, newBuyerLang: langOf(this.state.dialog.locale) });
        this.commitData('sale', via, r.data);
        this.highlight([r.buyerId]);
        return [];
      }
      case 'savePayment': this.commitData('payment', via, cmd.addPayment(d, e).data); return [];
      case 'savePromise': this.commitData('promise', via, cmd.addPromise(d, e)); return [];
      case 'highlight': this.highlight(e.buyerIds); return [];
      case 'openReminder': this.openReminder(e.buyerId); return [];
      case 'openDispute': this.set({ disputeBuyerId: e.buyerId }); return [];
      case 'export': return this.exportPaymentsReplies('tally');
      case 'undo': return this.undoReplies();
    }
  }

  /** Spoken or typed sentence → transcript with highlights → dialogue. */
  async utter(text: string, via: Via, alternatives?: RecognitionAlternative[], confidence?: number) {
    const p = this.parseText(text, alternatives, confidence);
    this.set({ transcript: { text: p.text, highlights: p.highlights, language: p.language, script: p.script, confidence: p.confidence, guessed: p.languageGuessed }, interim: null });
    await this.dispatch({ type: 'utterance', parse: p }, via);
  }

  submitText(text: string) { if (text.trim()) void this.utter(text.trim(), 'typed', undefined, 1); }

  /** Guided demo: shows the words appearing as if spoken, then handles them exactly like recognised speech. */
  async demoSay(text: string, opts: { alternatives?: RecognitionAlternative[]; confidence?: number } = {}) {
    this.deps.speechOut.cancel();
    if (!text) { this.set({ interim: '…' }); await this.deps.wait(700); this.set({ interim: null }); await this.dispatch({ type: 'silence' }, 'demo'); return; }
    const words = text.split(/\s+/);
    for (let i = 1; i <= words.length; i++) { this.set({ interim: words.slice(0, i).join(' ') }); await this.deps.wait(70); }
    await this.deps.wait(250);
    await this.utter(text, 'demo', opts.alternatives, opts.confidence ?? 0.92);
  }

  micTap() {
    const { speechIn, speechOut } = this.deps;
    if (this.state.listening) { speechIn.stop(); return; }
    if (!speechIn.supported) { this.showToast(strings(this.data.settings.uiLang).micBlocked); this.set({ typing: true }); return; }
    speechOut.cancel();
    this.set({ listening: true, interim: '', undo: null });
    speechIn.start(RECOGNITION_LANG, {
      onInterim: t => this.set({ interim: t }),
      onResult: r => { this.set({ listening: false }); void this.utter(r.alternatives[0].text, 'voice', r.alternatives, r.alternatives[0].confidence); },
      onError: k => {
        if (k === 'not-allowed' || k === 'unsupported') { this.showToast(strings(this.data.settings.uiLang).micBlocked); this.set({ typing: true }); }
        else if (k === 'no-speech' || k === 'network' || k === 'other') void this.dispatch({ type: 'silence' }, 'voice');
      },
      onEnd: () => this.set({ listening: false, interim: null }),
    });
  }

  /**
   * Speech → text into a field (used by "Buyer replied"), without running it as a command.
   * Returns false when the microphone is not available (the owner types instead).
   */
  dictate(onText: (text: string) => void): boolean {
    const { speechIn, speechOut } = this.deps;
    if (this.state.listening) { speechIn.stop(); return true; }
    if (!speechIn.supported) { this.showToast(strings(this.data.settings.uiLang).micBlocked); return false; }
    speechOut.cancel();
    this.set({ listening: true, interim: '' });
    speechIn.start(RECOGNITION_LANG, {
      onInterim: t => this.set({ interim: t }),
      onResult: r => { this.set({ listening: false, interim: null }); onText(r.alternatives[0].text); },
      onError: k => { if (k === 'not-allowed' || k === 'unsupported') this.showToast(strings(this.data.settings.uiLang).micBlocked); },
      onEnd: () => this.set({ listening: false, interim: null }),
    });
    return true;
  }

  setTyping(on: boolean) { this.set({ typing: on }); }

  confirm() { return this.dispatch({ type: 'confirm' }); }
  cancel() { return this.dispatch({ type: 'cancel' }); }
  pickBuyer(id: string) { return this.dispatch({ type: 'pickBuyer', buyerId: id }); }
  /** `phone` is optional; an invalid number is refused (returns false) so the form can show an error. */
  answerNewBuyer(accept: boolean, phone?: string): Promise<boolean> {
    let normalised: string | undefined;
    if (accept && phone && phone.trim()) {
      const n = normaliseIndianMobile(phone);
      if (!n) return Promise.resolve(false);
      normalised = n;
    }
    return this.dispatch({ type: 'newBuyer', accept, phone: normalised }).then(() => true);
  }
  pickAmount(n: number) { return this.dispatch({ type: 'pickAmount', amount: n }); }
  pickDays(n: number) { return this.dispatch({ type: 'pickDays', days: n }); }
  pickDate(d: ISODate) { return this.dispatch({ type: 'pickDate', date: d }); }
  start(kind: 'sale' | 'payment' | 'promise' | 'reminder', buyerId?: string) {
    if (kind === 'reminder' && buyerId) { this.openReminder(buyerId); return Promise.resolve(); }
    return this.dispatch({ type: 'start', kind, buyerId });
  }
  askPending() { return this.dispatch({ type: 'askPending' }); }

  /**
   * "Buyer replied": what the buyer said ("Friday tak payment kar denge") goes through the promise intent:
   * the date is read from it and the usual confirm sheet asks before anything is saved.
   */
  async buyerReplied(buyerId: string, text: string, via: Via = 'typed') {
    const b = this.data.buyers.find(x => x.id === buyerId);
    const reply = text.trim();
    if (!b || !reply) return;
    this.deps.speechOut.cancel();
    const p = parse({ text: reply }, { buyers: this.data.buyers, today: this.data.today, expect: 'date', fallbackLang: b.preferredLang });
    this.set({ transcript: { text: p.text, highlights: p.highlights, language: p.language, script: p.script, confidence: p.confidence, guessed: p.languageGuessed }, interim: null });
    await this.dispatch({ type: 'buyerReply', buyerId, parse: p }, via, [pk => pk.replyHeard(b.name, reply)]);
  }

  /* ---------------- undo ---------------- */

  private undoReplies(): ReplyFn[] {
    const last = this.history.pop();
    if (!last) return [p => p.undoNone];
    const entry = this.state.changes.find(c => c.id === last.entryId);
    const label = entry?.records[0]?.title ?? '';
    const before = this.data;
    const back: ChangeEntry = { id: ++this.entrySeq, action: 'undo', via: 'tap', detail: entry ? entry.action : undefined, date: last.data.today, records: diffData(before, last.data) };
    this.set({ data: last.data, changes: [back, ...this.state.changes], undo: null, dialog: { ...this.state.dialog, flow: null } });
    void this.deps.repo.save(last.data);
    return [p => p.undone(label)];
  }

  async undo() { this.deps.speechOut.cancel(); await this.say(this.undoReplies()); }

  /* ---------------- screens ---------------- */

  openBuyer(id: string) { this.set({ screen: 'buyer', buyerId: id }); }
  goHome() { this.set({ screen: 'home', buyerId: undefined, importSession: undefined, reminder: undefined }); }
  closeDispute() { this.set({ disputeBuyerId: undefined }); }
  openDispute(id: string) { this.set({ disputeBuyerId: id }); }
  disputeFile(id: string) { return buildDisputeFile(this.data, id); }

  setUiLang(l: Lang) {
    const data = { ...this.data, settings: { ...this.data.settings, uiLang: l } };
    const dialog = { ...this.state.dialog, locale: uiLocale(l) };
    // while nothing has happened yet, the greeting follows the language
    const idle = !this.state.dialog.flow && !this.state.transcript && !this.state.demo.running;
    this.set({ data, dialog, ...(idle ? { reply: greetingReply(data, dialog.locale) } : {}) });
    void this.deps.repo.save(data);
  }
  toggleMute() {
    const data = { ...this.data, settings: { ...this.data.settings, muted: !this.data.settings.muted } };
    if (data.settings.muted) this.deps.speechOut.cancel();
    this.set({ data }); void this.deps.repo.save(data);
  }
  setBuyerLang(id: string, lang: Lang) { this.commitData('buyerLang', 'tap', cmd.setBuyerLang(this.data, id, lang), this.data.buyers.find(b => b.id === id)?.name); }

  /** Saves a buyer's mobile. Blank clears it. Returns false (and changes nothing) if it is not a valid Indian mobile. */
  setBuyerPhone(id: string, raw: string): boolean {
    const b = this.data.buyers.find(x => x.id === id);
    if (!b) return false;
    const blank = !raw.trim();
    const phone = blank ? undefined : normaliseIndianMobile(raw);
    if (!blank && !phone) return false;
    if ((phone ?? undefined) === b.phone) return true;
    this.commitData('buyerPhone', 'tap', cmd.setBuyerPhone(this.data, id, phone ?? undefined), b.name);
    return true;
  }

  /** Owner name, business name and UPI ID from Settings (used in reminders and the evidence file). */
  setBusiness(patch: Partial<Pick<Business, 'owner' | 'name' | 'upiId'>>) {
    const clean = Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, (v ?? '').trim()]));
    const data = cmd.setBusiness(this.data, clean);
    this.set({ data }); void this.deps.repo.save(data);
  }

  /* ---------------- import (CSV / Excel, read in the browser) ---------------- */

  openImport() { this.set({ screen: 'import', importSession: { step: 'source' } }); }

  /** Reads the chosen file and shows the preview. Nothing changes until importCommit(). */
  async importFile(file: { name: string; data: ArrayBuffer | Uint8Array | string }) {
    const out = await parseImportFile(file.data, file.name, this.data.today);
    if (!out.ok) { this.set({ screen: 'import', importSession: { step: 'source', error: out.error } }); return; }
    this.set({ screen: 'import', importSession: { step: 'preview', parsed: out.result, duplicates: cmd.countDuplicates(this.data, out.result) } });
  }

  importError(message: string) { this.set({ screen: 'import', importSession: { step: 'source', error: message } }); }

  async importCommit(mode: cmd.ImportMode, via: Via = 'tap') {
    const s = this.state.importSession;
    if (!s?.parsed) return;
    const out = cmd.applyImport(this.data, s.parsed, mode, this.data.settings.uiLang);
    if (!out.bills) { this.set({ importSession: { ...s, error: 'Every bill in this file is already in DueNote — nothing to add.' } }); return; }
    this.commitData('import', via, out.data, `${s.parsed.fileName} (${mode === 'replace' ? 'replaced data' : 'added'})`);
    this.set({ screen: 'home', buyerId: undefined, importSession: undefined, reminder: undefined, transcript: null, dialog: { ...this.state.dialog, flow: null } });
    this.highlight(out.buyerIds);
    const msg: ReplyFn = (p, f) => p.imported(f, out.buyers, out.total);
    this.showToast(renderReply([msg], uiLocale(this.data.settings.uiLang)).display);
    await this.say([msg], uiLocale(this.data.settings.uiLang));
  }

  /* ---------------- export ---------------- */

  private exportPaymentsReplies(adapterId: BooksAdapterId): ReplyFn[] {
    const rows = cmd.paymentExportRows(this.data);
    if (!rows.length) return [p => p.exportNone];
    const adapter = BOOKS_ADAPTERS[adapterId];
    this.deps.download(adapter.exportPayments(rows, this.data.today));
    return [(p, f) => p.exported(f, rows.length, adapter.label)];
  }
  async exportPayments(adapterId: BooksAdapterId = 'tally') { await this.say(this.exportPaymentsReplies(adapterId)); }

  /* ---------------- reminders (WhatsApp) ---------------- */

  openReminder(buyerId: string) {
    const b = this.data.buyers.find(x => x.id === buyerId)!;
    const facts = cmd.reminderFacts(this.data, buyerId);
    if (!facts.oldest) return;
    const text = reminderDraft({
      buyerName: b.name, lang: b.preferredLang, total: facts.total, billNo: facts.oldest.billNo, billDate: facts.oldest.date, dueDate: facts.oldest.dueDate,
      today: this.data.today, business: this.data.business, promisedDate: facts.promise?.promisedDate,
    });
    this.set({ screen: 'reminder', reminder: { buyerId, lang: b.preferredLang, text, editing: false, approved: false } });
  }
  reminderEdit(on: boolean) { const r = this.state.reminder; if (r) this.set({ reminder: { ...r, editing: on, approved: false } }); }
  reminderText(text: string) { const r = this.state.reminder; if (r) this.set({ reminder: { ...r, text } }); }
  reminderApprove() { const r = this.state.reminder; if (r && r.text.trim()) this.set({ reminder: { ...r, editing: false, approved: true } }); }

  /** Cancel logs the reminder as "Cancelled" so the record shows it was drafted but not sent. */
  async reminderCancel(via: Via = 'tap') {
    const r = this.state.reminder;
    if (r && !r.opened) this.commitData('reminder', via, cmd.addReminder(this.data, { buyerId: r.buyerId, lang: r.lang, channel: 'whatsapp', status: 'cancelled', text: r.text }), this.data.buyers.find(b => b.id === r.buyerId)?.name);
    this.set({ screen: 'home', reminder: undefined });
    await this.say([p => p.reminderCancelled]);
  }

  /** wa.me link for the approved reminder (buyer's number if valid, otherwise WhatsApp asks for the contact). */
  reminderUrl(): string | null {
    const r = this.state.reminder;
    if (!r?.approved) return null;
    return whatsappUrl({ phone: this.data.buyers.find(b => b.id === r.buyerId)?.phone, text: r.text });
  }

  /**
   * The owner tapped "Send on WhatsApp" (the link itself opens WhatsApp). Logged once per reminder as
   * "Opened in WhatsApp" — DueNote cannot see whether the owner then pressed Send, so it never claims delivery.
   */
  async reminderOpened(via: Via = 'tap') {
    const r = this.state.reminder;
    if (!r?.approved || r.opened) return;
    const b = this.data.buyers.find(x => x.id === r.buyerId)!;
    this.commitData('reminder', via, cmd.addReminder(this.data, { buyerId: b.id, lang: r.lang, channel: 'whatsapp', status: 'opened', text: r.text }), b.name);
    this.set({ reminder: { ...r, opened: true } });
    await this.say([p => p.whatsappOpened(b.name)]);
  }

  /** Opens WhatsApp from code (no link tap available), then logs it. */
  async reminderWhatsApp(via: Via = 'tap') {
    const url = this.reminderUrl();
    if (!url) return;
    this.deps.openUrl(url);
    await this.reminderOpened(via);
  }

  /* ---------------- clock ---------------- */

  async advanceDay(via: Via = 'tap') {
    const before = this.data;
    const next = cmd.advanceDay(before);
    this.set({ transcript: null });
    this.commitData('day', via, next);
    const replies: ReplyFn[] = [(p, f) => p.dayAdvanced(f, next.today)];
    const newlyReady = next.buyers.filter(b => !isDisputeReady(before, b.id, before.today) && isDisputeReady(next, b.id, next.today));
    if (newlyReady.length) {
      this.highlight(newlyReady.map(b => b.id));
      const step = handle(this.state.dialog, { type: 'offerDispute', buyerId: newlyReady[0].id }, this.world());
      this.set({ dialog: step.state });
      replies.push(...step.replies);
    }
    await this.say(replies);
  }

  async reset() {
    this.deps.speechOut.cancel(); this.deps.speechIn.abort();
    await this.deps.repo.clear();
    const data = seedData();
    data.settings = { ...this.data.settings };
    data.business = { ...this.data.business };
    await this.deps.repo.save(data);
    this.history = [];
    const dialog = initialDialog(uiLocale(data.settings.uiLang));
    this.set({
      data, dialog, reply: greetingReply(data, dialog.locale), transcript: null, interim: null, screen: 'home', buyerId: undefined, importSession: undefined,
      reminder: undefined, disputeBuyerId: undefined, highlight: [], undo: null,
      changes: [{ id: ++this.entrySeq, action: 'reset', via: 'tap', date: data.today, records: [] }],
    });
  }

  /* ---------------- guided demo ---------------- */

  async playDemo() {
    const d = this.state.demo;
    if (d.busy) { this.set({ demo: { ...d, paused: false } }); return; }
    if (!d.running || d.step >= DEMO_STEPS.length) { await this.reset(); this.set({ demo: { running: true, paused: false, step: 0, busy: false } }); }
    else this.set({ demo: { ...this.state.demo, running: true, paused: false } });
    void this.demoLoop();
  }
  pauseDemo() { this.set({ demo: { ...this.state.demo, paused: true } }); }
  stopDemo() { this.set({ demo: { running: false, paused: false, step: 0, busy: false } }); }
  async nextDemo() {
    const d = this.state.demo;
    if (d.busy) return;
    if (!d.running) { await this.reset(); this.set({ demo: { running: true, paused: true, step: 0, busy: false } }); }
    else this.set({ demo: { ...d, paused: true } });
    await this.demoRunOne();
  }
  private async demoRunOne() {
    const d = this.state.demo;
    if (d.step >= DEMO_STEPS.length) { this.set({ demo: { ...d, running: false } }); return; }
    const current = DEMO_STEPS[d.step];
    this.set({ demo: { ...d, busy: true } });
    try { await current.run(this, this.deps.wait); } catch (e) { console.error(e); }
    const nd = this.state.demo;
    const step = nd.step + 1;
    // some steps wait for the presenter (e.g. to tap "Send on WhatsApp" themselves)
    const paused = step >= DEMO_STEPS.length || !!current.waitForPresenter || nd.paused;
    this.set({ demo: { ...nd, busy: false, step, running: step < DEMO_STEPS.length ? nd.running : true, paused } });
  }
  private async demoLoop() {
    if (this.demoLooping) return;
    this.demoLooping = true;
    try {
      while (this.state.demo.running && !this.state.demo.paused && this.state.demo.step < DEMO_STEPS.length) {
        await this.demoRunOne();
        if (this.state.demo.paused || !this.state.demo.running || this.state.demo.step >= DEMO_STEPS.length) break;
        await this.deps.wait(1800);
      }
    } finally { this.demoLooping = false; }
  }

  /* ---------------- selectors ---------------- */
  summaries() { return this.data.buyers.map(b => summarize(this.data, b)); }
  localeOf(lang: Lang, script: Script) { return localeFor(lang, script); }
}
