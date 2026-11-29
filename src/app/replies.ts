/**
 * What DueNote says. Five reply locales so DueNote answers in the mix the owner used:
 * English, Hindi (देवनागरी), Hinglish (Roman), Gujarati (ગુજરાતી), Gujlish (Roman).
 * Each template is rendered twice: once for the screen (₹40,000) and once for speech ("chalis hazaar").
 */
import { formatINR } from '../domain/money';
import type { Business, ISODate, Lang } from '../domain/types';
import { numberToWords, type SpeechLocale } from '../voice/numbers';
import type { Script } from '../voice/types';
import { dayNum, fullDate, monthName, weekdayName } from './i18n';

export type ReplyLocale = SpeechLocale;

export function localeFor(lang: Lang, script: Script): ReplyLocale {
  if (lang === 'en') return 'en';
  return script === 'latin' ? (`${lang}-Latn` as ReplyLocale) : lang;
}
export const langOf = (l: ReplyLocale): Lang => (l.startsWith('hi') ? 'hi' : l.startsWith('gu') ? 'gu' : 'en');

/** Formatting helpers handed to templates; differ between screen and speech. */
export interface Fmt {
  amt(n: number): string;
  num(n: number): string;
  /** "25 December" */
  date(d: ISODate): string;
  /** "Friday 27 Nov" */
  day(d: ISODate): string;
  /** small counts as words ("do baar") */
  count(n: number): string;
}

export function makeFmt(loc: ReplyLocale, mode: 'display' | 'speech'): Fmt {
  const l = langOf(loc), latin = loc === 'en' || loc.endsWith('Latn');
  const ml = latin ? 'en' : l; // Hinglish speakers say month and weekday names in English
  return {
    amt: n => (mode === 'display' ? formatINR(n) : `${numberToWords(n, loc)}${loc === 'en' ? ' rupees' : ''}`),
    num: n => (mode === 'display' ? String(n) : numberToWords(n, loc)),
    date: d => `${dayNum(d)} ${monthName(d, ml)}`,
    day: d => `${weekdayName(d, ml)} ${dayNum(d)} ${ml === 'en' ? monthName(d, 'en').slice(0, 3) : monthName(d, ml)}`,
    count: n => numberToWords(n, loc),
  };
}

export interface ReplyPack {
  hello: string;
  noise: string;
  offerButtons: string;
  askBuyer: string;
  notFound(name: string): string;
  askWhich(names: string[]): string;
  askNewBuyer(name: string): string;
  askAmount: string;
  chooseAmount(f: Fmt, a: number, b: number): string;
  askDays: string;
  askDate: string;
  exceeds(f: Fmt, bal: number): string;
  confirmSale(f: Fmt, buyer: string, amount: number, days: number, due: ISODate): string;
  confirmPayment(f: Fmt, buyer: string, amount: number): string;
  confirmPromise(f: Fmt, date: ISODate): string;
  bigCheck(f: Fmt, amount: number, usual: number): string;
  savedSale(f: Fmt, buyer: string, due: ISODate): string;
  savedPayment(f: Fmt, buyer: string, remaining: number): string;
  savedPromise(f: Fmt, date: ISODate, followUp: ISODate): string;
  cancelled: string;
  pendingNone: string;
  pendingIntro(f: Fmt, n: number): string;
  pendingLate(f: Fmt, buyer: string, amount: number, days: number): string;
  pendingDue(f: Fmt, buyer: string, amount: number, inDays: number): string;
  reminderReady(buyer: string): string;
  nothingDue(buyer: string): string;
  disputeAsk(f: Fmt, buyer: string, n: number): string;
  disputeOpened(buyer: string): string;
  disputeNotReady(buyer: string): string;
  undone(what: string): string;
  undoNone: string;
  exported(f: Fmt, n: number, software: string): string;
  exportNone: string;
  imported(f: Fmt, buyers: number, total: number): string;
  whatsappOpened(buyer: string): string;
  replyHeard(buyer: string, reply: string): string;
  reminderCancelled: string;
  dayAdvanced(f: Fmt, d: ISODate): string;
}

const join = (a: string[], sep: string) => a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} ${sep} ${a[a.length - 1]}`;

const HI_LATN: ReplyPack = {
  hello: 'DueNote chhote suppliers ko samay par paise milne mein madad karta hai. Bolkar ya tap karke udhaar ki bikri aur paise likhiye, buyer ke vaade yaad rakhiye, apne WhatsApp se namra reminder bhejiye, aur vaade tootte rahein to saboot ki file banaiye. Yeh Tally, Vyapar, myBillBook, Khatabook ya Excel ke upar hi kaam karta hai.',
  noise: 'Thoda shor hai, ek baar phir boliye.',
  offerButtons: 'Koi baat nahi — neeche button ya keypad se bata dijiye.',
  askBuyer: 'Kis buyer ke liye?',
  notFound: n => `${n} naam ka buyer nahi mila. Kis buyer ke liye?`,
  askWhich: n => `${join(n, 'ya')}?`,
  askNewBuyer: n => `${n} naya buyer hai. Add karun?`,
  askAmount: 'Kitne rupaye?',
  chooseAmount: (f, a, b) => `${f.amt(a)} ya ${f.amt(b)}?`,
  askDays: 'Kitne din ka credit?',
  askDate: 'Kis din tak denge?',
  exceeds: (f, b) => `Inka sirf ${f.amt(b)} baaki hai. Kitne aaye?`,
  confirmSale: (f, b, a, d, due) => `${b}, ${f.amt(a)}, ${f.num(d)} din, due ${f.date(due)}. Save karun?`,
  confirmPayment: (f, b, a) => `${b}, ${f.amt(a)} aaye. Save karun?`,
  confirmPromise: (f, d) => `Promise: ${f.day(d)}. Confirm karun?`,
  bigCheck: (f, a, u) => `Dhyan dijiye: ${f.amt(a)} inke usual bill ${f.amt(u)} se das guna zyada hai. Pakka save karun?`,
  savedSale: (f, b, due) => `Save ho gaya. ${b} ka payment ${f.date(due)} tak due hai.`,
  savedPayment: (f, b, r) => (r > 0 ? `Save ho gaya. ${b} ka ab ${f.amt(r)} baaki hai.` : `Save ho gaya. ${b} ka poora hisaab clear.`),
  savedPromise: (f, d, fu) => `Promise save ho gaya, ${f.day(d)}. ${f.day(fu)} ko follow-up karunga.`,
  cancelled: 'Theek hai, kuch save nahi kiya.',
  pendingNone: 'Aaj kisi ka paisa baaki nahi hai.',
  pendingIntro: (_f, n) => `${n} buyers ka paisa baaki hai.`,
  pendingLate: (f, b, a, d) => `${b}, ${f.amt(a)}, ${f.num(d)} din late.`,
  pendingDue: (f, b, a, n) => (n <= 0 ? `${b}, ${f.amt(a)}, aaj due.` : `${b}, ${f.amt(a)}, ${f.num(n)} din mein due.`),
  reminderReady: b => `${b} ke liye message taiyaar hai. Dekh kar Approve kijiye.`,
  nothingDue: b => `${b} ka kuch baaki nahi hai.`,
  disputeAsk: (f, b, n) => `${b} ne ${f.count(n)} baar promise toda. Dispute file banaun?`,
  disputeOpened: b => `${b} ki dispute file taiyaar hai.`,
  disputeNotReady: b => `${b} ne abhi do baar promise nahi toda, isliye dispute file nahi bani.`,
  undone: w => `Wapas le liya: ${w}.`,
  undoNone: 'Wapas lene ko kuch nahi hai.',
  exported: (_f, n, s) => `${n} payment ${s} ke liye export ho gaye.`,
  exportNone: 'Abhi maine koi payment record nahi kiya.',
  imported: (f, n, t) => `${n} buyers import ho gaye, ${f.amt(t)} baaki.`,
  whatsappOpened: b => `WhatsApp khul gaya. ${b} ko Send dabaiye.`,
  replyHeard: (b, r) => `${b} ne kaha: “${r}”`,
  reminderCancelled: 'Reminder cancel kar diya.',
  dayAdvanced: (f, d) => `Aaj ${f.day(d)} hai.`,
};

const HI_DEVA: ReplyPack = {
  hello: 'DueNote छोटे सप्लायर्स को समय पर पैसे मिलने में मदद करता है। बोलकर या टैप करके उधार की बिक्री और पैसे दर्ज करें, खरीदार के वादे याद रखें, अपने WhatsApp से नम्र रिमाइंडर भेजें, और वादे टूटते रहें तो सबूत की फ़ाइल बनाएँ। यह Tally, Vyapar, myBillBook, Khatabook या Excel के ऊपर ही काम करता है।',
  noise: 'थोड़ा शोर है, एक बार फिर बोलिए।',
  offerButtons: 'कोई बात नहीं — नीचे बटन या कीपैड से बता दीजिए।',
  askBuyer: 'किस खरीदार के लिए?',
  notFound: n => `${n} नाम का खरीदार नहीं मिला। किस खरीदार के लिए?`,
  askWhich: n => `${join(n, 'या')}?`,
  askNewBuyer: n => `${n} नया खरीदार है। जोड़ दूँ?`,
  askAmount: 'कितने रुपये?',
  chooseAmount: (f, a, b) => `${f.amt(a)} या ${f.amt(b)}?`,
  askDays: 'कितने दिन का क्रेडिट?',
  askDate: 'किस दिन तक देंगे?',
  exceeds: (f, b) => `इनका सिर्फ़ ${f.amt(b)} बाकी है। कितने आए?`,
  confirmSale: (f, b, a, d, due) => `${b}, ${f.amt(a)}, ${f.num(d)} दिन, ड्यू ${f.date(due)}। सेव करूँ?`,
  confirmPayment: (f, b, a) => `${b}, ${f.amt(a)} आए। सेव करूँ?`,
  confirmPromise: (f, d) => `वादा: ${f.day(d)}। पक्का करूँ?`,
  bigCheck: (f, a, u) => `ध्यान दीजिए: ${f.amt(a)} इनके आम बिल ${f.amt(u)} से दस गुना ज़्यादा है। पक्का सेव करूँ?`,
  savedSale: (f, b, due) => `सेव हो गया। ${b} का पेमेंट ${f.date(due)} तक ड्यू है।`,
  savedPayment: (f, b, r) => (r > 0 ? `सेव हो गया। ${b} का अब ${f.amt(r)} बाकी है।` : `सेव हो गया। ${b} का पूरा हिसाब साफ़।`),
  savedPromise: (f, d, fu) => `वादा सेव हो गया, ${f.day(d)}। ${f.day(fu)} को फ़ॉलो-अप करूँगा।`,
  cancelled: 'ठीक है, कुछ सेव नहीं किया।',
  pendingNone: 'आज किसी का पैसा बाकी नहीं है।',
  pendingIntro: (_f, n) => `${n} खरीदारों का पैसा बाकी है।`,
  pendingLate: (f, b, a, d) => `${b}, ${f.amt(a)}, ${f.num(d)} दिन लेट।`,
  pendingDue: (f, b, a, n) => (n <= 0 ? `${b}, ${f.amt(a)}, आज ड्यू।` : `${b}, ${f.amt(a)}, ${f.num(n)} दिन में ड्यू।`),
  reminderReady: b => `${b} के लिए मैसेज तैयार है। देखकर मंज़ूर कीजिए।`,
  nothingDue: b => `${b} का कुछ बाकी नहीं है।`,
  disputeAsk: (f, b, n) => `${b} ने ${f.count(n)} बार वादा तोड़ा। विवाद फ़ाइल बनाऊँ?`,
  disputeOpened: b => `${b} की विवाद फ़ाइल तैयार है।`,
  disputeNotReady: b => `${b} ने अभी दो बार वादा नहीं तोड़ा, इसलिए विवाद फ़ाइल नहीं बनी।`,
  undone: w => `वापस ले लिया: ${w}।`,
  undoNone: 'वापस लेने को कुछ नहीं है।',
  exported: (_f, n, s) => `${n} पेमेंट ${s} के लिए एक्सपोर्ट हो गए।`,
  exportNone: 'अभी मैंने कोई पेमेंट दर्ज नहीं किया।',
  imported: (f, n, t) => `${n} खरीदार इम्पोर्ट हुए, ${f.amt(t)} बाकी।`,
  whatsappOpened: b => `व्हाट्सऐप खुल गया। ${b} को सेंड दबाइए।`,
  replyHeard: (b, r) => `${b} ने कहा: “${r}”`,
  reminderCancelled: 'रिमाइंडर रद्द कर दिया।',
  dayAdvanced: (f, d) => `आज ${f.day(d)} है।`,
};

const GU_LATN: ReplyPack = {
  hello: 'DueNote nana suppliers ne samay par paisa malvama madad kare chhe. Boline ke tap kari ne udhaar vechan ane paisa nondho, kharidar na vayda yaad rakho, potana WhatsApp parthi namra reminder mokalo, ane vayda tutta rahe to purava file banavo. Te Tally, Vyapar, myBillBook, Khatabook ke Excel par j kaam kare chhe.',
  noise: 'Thodo avaaj che, ek vaar fari bolo.',
  offerButtons: 'Vandho nahi — niche button ke keypad thi kaho.',
  askBuyer: 'Kaya buyer mate?',
  notFound: n => `${n} naam no buyer na malyo. Kaya buyer mate?`,
  askWhich: n => `${join(n, 'ke')}?`,
  askNewBuyer: n => `${n} navo buyer che. Umeru?`,
  askAmount: 'Ketla rupiya?',
  chooseAmount: (f, a, b) => `${f.amt(a)} ke ${f.amt(b)}?`,
  askDays: 'Ketla divas nu udhar?',
  askDate: 'Kaya divas sudhi aapshe?',
  exceeds: (f, b) => `Emna fakt ${f.amt(b)} baki che. Ketla aavya?`,
  confirmSale: (f, b, a, d, due) => `${b}, ${f.amt(a)}, ${f.num(d)} divas, due ${f.date(due)}. Save karu?`,
  confirmPayment: (f, b, a) => `${b}, ${f.amt(a)} aavya. Save karu?`,
  confirmPromise: (f, d) => `Vaydo: ${f.day(d)}. Confirm karu?`,
  bigCheck: (f, a, u) => `Dhyan aapo: ${f.amt(a)} emna saamanya bill ${f.amt(u)} karta das gana vadhare che. Pakku save karu?`,
  savedSale: (f, b, due) => `Save thai gayu. ${b} nu payment ${f.date(due)} sudhi due che.`,
  savedPayment: (f, b, r) => (r > 0 ? `Save thai gayu. ${b} na have ${f.amt(r)} baki che.` : `Save thai gayu. ${b} no badho hisaab chukte.`),
  savedPromise: (f, d, fu) => `Vaydo save thai gayo, ${f.day(d)}. ${f.day(fu)} e follow-up karish.`,
  cancelled: 'Barabar, kai save nathi karyu.',
  pendingNone: 'Aaje koinu baki nathi.',
  pendingIntro: (_f, n) => `${n} buyer nu baki che.`,
  pendingLate: (f, b, a, d) => `${b}, ${f.amt(a)}, ${f.num(d)} divas modu.`,
  pendingDue: (f, b, a, n) => (n <= 0 ? `${b}, ${f.amt(a)}, aaje due.` : `${b}, ${f.amt(a)}, ${f.num(n)} divas ma due.`),
  reminderReady: b => `${b} mate message taiyar che. Joi ne Approve karo.`,
  nothingDue: b => `${b} nu kai baki nathi.`,
  disputeAsk: (f, b, n) => `${b} e ${f.count(n)} vaar vaydo todyo. Dispute file banavu?`,
  disputeOpened: b => `${b} ni dispute file taiyar che.`,
  disputeNotReady: b => `${b} e haji be vaar vaydo nathi todyo, etle dispute file nathi bani.`,
  undone: w => `Paachu lidhu: ${w}.`,
  undoNone: 'Paachu levanu kai nathi.',
  exported: (_f, n, s) => `${n} payment ${s} mate export thaya.`,
  exportNone: 'Haji me koi payment nondhyu nathi.',
  imported: (f, n, t) => `${n} buyer import thaya, ${f.amt(t)} baki.`,
  whatsappOpened: b => `WhatsApp khulyu. ${b} ne Send dabavo.`,
  replyHeard: (b, r) => `${b} e kahyu: “${r}”`,
  reminderCancelled: 'Reminder rad karyu.',
  dayAdvanced: (f, d) => `Aaje ${f.day(d)} che.`,
};

const GU_SCRIPT: ReplyPack = {
  hello: 'DueNote નાના સપ્લાયર્સને સમયસર પૈસા મળે તેમાં મદદ કરે છે. બોલીને કે ટેપ કરીને ઉધાર વેચાણ અને પૈસા નોંધો, ખરીદનારના વાયદા યાદ રાખો, તમારા પોતાના WhatsApp પરથી નમ્ર રિમાઇન્ડર મોકલો, અને વાયદા તૂટતા રહે તો પુરાવા ફાઇલ બનાવો. તે Tally, Vyapar, myBillBook, Khatabook કે Excel પર જ કામ કરે છે.',
  noise: 'થોડો અવાજ છે, એક વાર ફરી બોલો.',
  offerButtons: 'વાંધો નહીં — નીચે બટન કે કીપેડથી કહો.',
  askBuyer: 'કયા ખરીદાર માટે?',
  notFound: n => `${n} નામનો ખરીદાર ન મળ્યો. કયા ખરીદાર માટે?`,
  askWhich: n => `${join(n, 'કે')}?`,
  askNewBuyer: n => `${n} નવો ખરીદાર છે. ઉમેરું?`,
  askAmount: 'કેટલા રૂપિયા?',
  chooseAmount: (f, a, b) => `${f.amt(a)} કે ${f.amt(b)}?`,
  askDays: 'કેટલા દિવસનું ઉધાર?',
  askDate: 'કયા દિવસ સુધી આપશે?',
  exceeds: (f, b) => `એમના ફક્ત ${f.amt(b)} બાકી છે. કેટલા આવ્યા?`,
  confirmSale: (f, b, a, d, due) => `${b}, ${f.amt(a)}, ${f.num(d)} દિવસ, ડ્યૂ ${f.date(due)}. સેવ કરું?`,
  confirmPayment: (f, b, a) => `${b}, ${f.amt(a)} આવ્યા. સેવ કરું?`,
  confirmPromise: (f, d) => `વાયદો: ${f.day(d)}. પાક્કું કરું?`,
  bigCheck: (f, a, u) => `ધ્યાન આપો: ${f.amt(a)} એમના સામાન્ય બિલ ${f.amt(u)} કરતાં દસ ગણું વધારે છે. પાક્કું સેવ કરું?`,
  savedSale: (f, b, due) => `સેવ થઈ ગયું. ${b}નું પેમેન્ટ ${f.date(due)} સુધી ડ્યૂ છે.`,
  savedPayment: (f, b, r) => (r > 0 ? `સેવ થઈ ગયું. ${b}ના હવે ${f.amt(r)} બાકી છે.` : `સેવ થઈ ગયું. ${b}નો બધો હિસાબ ચૂકતે.`),
  savedPromise: (f, d, fu) => `વાયદો સેવ થઈ ગયો, ${f.day(d)}. ${f.day(fu)}એ ફોલો-અપ કરીશ.`,
  cancelled: 'બરાબર, કંઈ સેવ નથી કર્યું.',
  pendingNone: 'આજે કોઈનું બાકી નથી.',
  pendingIntro: (_f, n) => `${n} ખરીદારનું બાકી છે.`,
  pendingLate: (f, b, a, d) => `${b}, ${f.amt(a)}, ${f.num(d)} દિવસ મોડું.`,
  pendingDue: (f, b, a, n) => (n <= 0 ? `${b}, ${f.amt(a)}, આજે ડ્યૂ.` : `${b}, ${f.amt(a)}, ${f.num(n)} દિવસમાં ડ્યૂ.`),
  reminderReady: b => `${b} માટે મેસેજ તૈયાર છે. જોઈને મંજૂર કરો.`,
  nothingDue: b => `${b}નું કંઈ બાકી નથી.`,
  disputeAsk: (f, b, n) => `${b}એ ${f.count(n)} વાર વાયદો તોડ્યો. વિવાદ ફાઇલ બનાવું?`,
  disputeOpened: b => `${b}ની વિવાદ ફાઇલ તૈયાર છે.`,
  disputeNotReady: b => `${b}એ હજી બે વાર વાયદો નથી તોડ્યો, એટલે વિવાદ ફાઇલ નથી બની.`,
  undone: w => `પાછું લીધું: ${w}.`,
  undoNone: 'પાછું લેવાનું કંઈ નથી.',
  exported: (_f, n, s) => `${n} પેમેન્ટ ${s} માટે એક્સપોર્ટ થયા.`,
  exportNone: 'હજી મેં કોઈ પેમેન્ટ નોંધ્યું નથી.',
  imported: (f, n, t) => `${n} ખરીદાર ઇમ્પોર્ટ થયા, ${f.amt(t)} બાકી.`,
  whatsappOpened: b => `વૉટ્સએપ ખૂલ્યું. ${b}ને સેન્ડ દબાવો.`,
  replyHeard: (b, r) => `${b}એ કહ્યું: “${r}”`,
  reminderCancelled: 'રિમાઇન્ડર રદ કર્યું.',
  dayAdvanced: (f, d) => `આજે ${f.day(d)} છે.`,
};

const EN: ReplyPack = {
  hello: 'DueNote helps small suppliers get paid on time. Speak or tap to record credit sales and payments, keep track of buyer promises, send polite reminders from your own WhatsApp, and build an evidence file if promises keep breaking. It works on top of Tally, Vyapar, myBillBook, Khatabook or Excel.',
  noise: "It's a bit noisy — please say that once more.",
  offerButtons: 'No problem — use the buttons or keypad below.',
  askBuyer: 'Which buyer is this for?',
  notFound: n => `I don't have a buyer called ${n}. Which buyer is this for?`,
  askWhich: n => `${join(n, 'or')}?`,
  askNewBuyer: n => `${n} is a new buyer. Shall I add them?`,
  askAmount: 'How much?',
  chooseAmount: (f, a, b) => `${f.amt(a)} or ${f.amt(b)}?`,
  askDays: 'How many days of credit?',
  askDate: 'By which day will they pay?',
  exceeds: (f, b) => `Only ${f.amt(b)} is due from them. How much came in?`,
  confirmSale: (f, b, a, d, due) => `${b}, ${f.amt(a)}, ${f.num(d)} days, due ${f.date(due)}. Shall I save it?`,
  confirmPayment: (f, b, a) => `${f.amt(a)} received from ${b}. Shall I save it?`,
  confirmPromise: (f, d) => `Promise: ${f.day(d)}. Confirm?`,
  bigCheck: (f, a, u) => `Please check: ${f.amt(a)} is ten times their usual bill of ${f.amt(u)}. Save it anyway?`,
  savedSale: (f, b, due) => `Saved. ${b} is due to pay by ${f.date(due)}.`,
  savedPayment: (f, b, r) => (r > 0 ? `Saved. ${b} still owes ${f.amt(r)}.` : `Saved. ${b} is fully paid up.`),
  savedPromise: (f, d, fu) => `Promise saved for ${f.day(d)}. I'll follow up on ${f.day(fu)}.`,
  cancelled: 'Okay, nothing was saved.',
  pendingNone: 'Nobody owes you money right now.',
  pendingIntro: (_f, n) => `${n} buyer${n === 1 ? ' owes' : 's owe'} you money.`,
  pendingLate: (f, b, a, d) => `${b}, ${f.amt(a)}, ${f.num(d)} days late.`,
  pendingDue: (f, b, a, n) => (n <= 0 ? `${b}, ${f.amt(a)}, due today.` : `${b}, ${f.amt(a)}, due in ${f.num(n)} days.`),
  reminderReady: b => `The message for ${b} is ready. Check it and approve.`,
  nothingDue: b => `${b} has nothing pending.`,
  disputeAsk: (f, b, n) => `${b} has broken ${f.count(n)} promises. Shall I make a dispute file?`,
  disputeOpened: b => `The dispute file for ${b} is ready.`,
  disputeNotReady: b => `${b} hasn't broken two promises yet, so there is no dispute file.`,
  undone: w => `Undone: ${w}.`,
  undoNone: 'There is nothing to undo.',
  exported: (_f, n, s) => `${n} payment${n === 1 ? '' : 's'} exported for ${s}.`,
  exportNone: 'I have not recorded any payments yet.',
  imported: (f, n, t) => `Imported ${n} buyer${n === 1 ? '' : 's'}, ${f.amt(t)} due.`,
  whatsappOpened: b => `WhatsApp is open. Press Send to ${b}.`,
  replyHeard: (b, r) => `${b} said: “${r}”`,
  reminderCancelled: 'Reminder cancelled.',
  dayAdvanced: (f, d) => `Today is ${f.day(d)}.`,
};

export const REPLY_PACKS: Record<ReplyLocale, ReplyPack> = { en: EN, hi: HI_DEVA, 'hi-Latn': HI_LATN, gu: GU_SCRIPT, 'gu-Latn': GU_LATN };

/** A reply is a function of (pack, formatter) so it can be rendered for screen and for speech. */
export type ReplyFn = (p: ReplyPack, f: Fmt) => string;

export interface RenderedReply { display: string; speech: string; locale: ReplyLocale }

export function renderReply(fns: ReplyFn[], loc: ReplyLocale): RenderedReply {
  const p = REPLY_PACKS[loc];
  const d = makeFmt(loc, 'display'), s = makeFmt(loc, 'speech');
  return { display: fns.map(fn => fn(p, d)).join(' '), speech: fns.map(fn => fn(p, s)).join(' '), locale: loc };
}

/* ---------------- reminder drafts (buyer's preferred language) ---------------- */

export interface DraftInput {
  buyerName: string;
  lang: Lang;
  total: number;
  billNo: string;
  billDate: ISODate;
  dueDate: ISODate;
  today: ISODate;
  business: Business;
  /** the buyer's latest promise that is not yet kept, if any */
  promisedDate?: ISODate;
}

/**
 * Polite reminder in the buyer's language: buyer name, pending amount, oldest bill, the promised date if there is one,
 * the owner's UPI ID if set, and the owner's name and business. No threats.
 */
export function reminderDraft(d: DraftInput): string {
  const amt = formatINR(d.total), bd = fullDate(d.billDate, d.lang), due = fullDate(d.dueDate, d.lang);
  const sign = [d.business.owner.trim(), d.business.name.trim()].filter(Boolean).join(', ');
  const upi = d.business.upiId?.trim();
  const late = d.dueDate < d.today;
  const pd = d.promisedDate ? fullDate(d.promisedDate, d.lang) : null;
  const promiseLate = !!d.promisedDate && d.promisedDate < d.today;
  const lines: string[] = [];
  switch (d.lang) {
    case 'hi':
      lines.push(`नमस्ते ${d.buyerName} जी,`, `आपके ${amt} बकाया हैं — बिल ${d.billNo}, दिनांक ${bd}, ${late ? `जो ${due} को ड्यू था` : `ड्यू ${due}`}।`);
      if (pd) lines.push(`आपने ${pd} तक भुगतान करने को कहा ${promiseLate ? 'था' : 'है'}।`);
      if (upi) lines.push(`UPI से भेज सकते हैं: ${upi}`);
      lines.push('कृपया जल्द भुगतान कर दीजिए। धन्यवाद।');
      break;
    case 'gu':
      lines.push(`નમસ્તે ${d.buyerName},`, `તમારા ${amt} બાકી છે — બિલ ${d.billNo}, તારીખ ${bd}, ${late ? `જે ${due}એ ડ્યૂ હતું` : `ડ્યૂ ${due}`}.`);
      if (pd) lines.push(`તમે ${pd} સુધીમાં ચુકવણી કરવાનું કહ્યું ${promiseLate ? 'હતું' : 'છે'}.`);
      if (upi) lines.push(`UPI થી મોકલી શકો: ${upi}`);
      lines.push('કૃપા કરીને વહેલી તકે ચુકવણી કરશો. આભાર.');
      break;
    default:
      lines.push(`Hello ${d.buyerName},`, `${amt} is pending against bill ${d.billNo} dated ${bd}${late ? `, which was due on ${due}` : `, due on ${due}`}.`);
      if (pd) lines.push(promiseLate ? `You had mentioned you would pay by ${pd}.` : `As discussed, the payment is planned for ${pd}.`);
      if (upi) lines.push(`You can pay by UPI to: ${upi}`);
      lines.push('Kindly arrange the payment at the earliest. Thank you.');
  }
  if (sign) lines.push(`— ${sign}`);
  return lines.join('\n');
}
