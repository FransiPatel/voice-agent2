/** Words the language layer knows: number words, dates, intent keywords in Gujarati, Hindi (Devanagari + Hinglish) and English. */
export const isIndic = (s: string) => /[ऀ-ॿ઀-૿]/.test(s);
/** Latin transliteration spellings vary ("chalis"/"chaalees"): collapse them to one key. */
export const nk = (w: string): string => (/^[a-z]+$/.test(w) ? w.replace(/chch/g, 'ch').replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/ii/g, 'i').replace(/oo/g, 'u').replace(/([a-z])\1+/g, '$1') : w);
export const K = (list: string[]) => new Set(list.map(nk));
/** table keys go through the same spelling normaliser as the words we look up */
const NK = <T,>(o: Record<string, T>): Record<string, T> => { const r: Record<string, T> = {}; for (const k of Object.keys(o)) r[nk(k)] = o[k]; return r; };

/** Gujarati case endings glued to words: ગુપ્તાને, 40,000નો, દિવસની … */
const GU_SUFFIX = ['ને', 'નો', 'ની', 'નું', 'ના', 'થી', 'માં', 'એ', 'ે', 'ો', 'ે'];
export function variants(key: string): string[] {
  if (!isIndic(key)) return [key];
  const out = [key];
  for (const s of GU_SUFFIX) if (key.length > s.length + 1 && key.endsWith(s)) { out.push(key.slice(0, -s.length)); break; }
  return out;
}
export const inSet = (set: Set<string>, key: string) => variants(key).some(v => set.has(v));
export const lookup = <T>(m: Record<string, T>, key: string): T | undefined => { for (const v of variants(key)) if (v in m) return m[v]; return undefined; };

const HI1 = ['', 'ek', 'do', 'teen', 'chaar', 'paanch', 'chhah', 'saat', 'aath', 'nau', 'das', 'gyaarah', 'baarah', 'terah', 'chaudah', 'pandrah', 'solah', 'satrah', 'athaarah', 'unnees', 'bees', 'ikkees', 'baaees', 'teyees', 'chaubees', 'pachchees', 'chhabbees', 'sattaaees', 'atthaaees', 'untees', 'tees', 'ikatees', 'battees', 'taintees', 'chauntees', 'paintees', 'chhattees', 'saintees', 'adtees', 'unataalees', 'chaalees', 'iktaalees', 'bayaalees', 'taintaalees', 'chauvaalees', 'paintaalees', 'chhiyaalees', 'saintaalees', 'adtaalees', 'unchaas', 'pachaas', 'ikyaavan', 'baavan', 'tirpan', 'chauvan', 'pachpan', 'chhappan', 'sattaavan', 'atthaavan', 'unsath', 'saath', 'iksath', 'baasath', 'tirsath', 'chausath', 'painsath', 'chhiyaasath', 'sarsath', 'adsath', 'unhattar', 'sattar', 'ikahattar', 'bahattar', 'tihattar', 'chauhattar', 'pachhattar', 'chhihattar', 'sathattar', 'athhattar', 'unaasi', 'assi', 'ikyaasi', 'bayaasi', 'tiraasi', 'chauraasi', 'pachaasi', 'chhiyaasi', 'sataasi', 'athaasi', 'navaasi', 'nabbe', 'ikyaanave', 'baanave', 'tiraanave', 'chauraanave', 'pachaanave', 'chhiyaanave', 'sattaanave', 'atthaanave', 'ninyaanave'];

export const NUMW: Record<string, number> = {};
HI1.forEach((w, i) => { if (w) NUMW[nk(w)] = i; });
Object.assign(NUMW, NK({
  chalis: 40, pachas: 50, tris: 30, vis: 20, pachis: 25,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  // Devanagari
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पाँच': 5, 'पांच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10, 'ग्यारह': 11, 'बारह': 12, 'तेरह': 13, 'चौदह': 14, 'पंद्रह': 15, 'पन्द्रह': 15, 'सोलह': 16, 'सत्रह': 17, 'अठारह': 18, 'उन्नीस': 19,
  'बीस': 20, 'पच्चीस': 25, 'तीस': 30, 'पैंतीस': 35, 'चालीस': 40, 'पैंतालीस': 45, 'पचास': 50, 'साठ': 60, 'पैंसठ': 65, 'सत्तर': 70, 'पचहत्तर': 75, 'अस्सी': 80, 'नब्बे': 90,
  // Gujarati
  'એક': 1, 'બે': 2, 'ત્રણ': 3, 'ચાર': 4, 'પાંચ': 5, 'છ': 6, 'સાત': 7, 'આઠ': 8, 'નવ': 9, 'દસ': 10, 'અગિયાર': 11, 'બાર': 12, 'તેર': 13, 'ચૌદ': 14, 'પંદર': 15, 'સોળ': 16, 'સત્તર': 17, 'અઢાર': 18, 'ઓગણીસ': 19,
  'વીસ': 20, 'પચીસ': 25, 'પચ્ચીસ': 25, 'ત્રીસ': 30, 'પાંત્રીસ': 35, 'ચાલીસ': 40, 'પિસ્તાળીસ': 45, 'પચાસ': 50, 'સાઠ': 60, 'પાંસઠ': 65, 'સિત્તેર': 70, 'પંચોતેર': 75, 'એંસી': 80, 'નેવું': 90
}));
export const FRAC: Record<string, number> = NK({ dedh: 1.5, dhai: 2.5, adhai: 2.5, 'डेढ़': 1.5, 'ढाई': 2.5, 'દોઢ': 1.5, 'અઢી': 2.5 });
export const MULT: Record<string, number> = NK({
  hazar: 1e3, thousand: 1e3, k: 1e3, lakh: 1e5, lac: 1e5, lakhs: 1e5, crore: 1e7, karod: 1e7, sau: 100, hundred: 100,
  'हज़ार': 1e3, 'हजार': 1e3, 'लाख': 1e5, 'सौ': 100, 'करोड़': 1e7, 'करोड': 1e7, 'હજાર': 1e3, 'લાખ': 1e5, 'સો': 100, 'કરોડ': 1e7
});

export const DAYW = K(['din', 'days', 'day', 'divas', 'diwas', 'dhivas', 'divsa', 'दिन', 'दिनों', 'દિવસ', 'દિવસો']);
export const CREDW = K(['credit', 'udhar', 'udhaar', 'उधार', 'उधारी', 'क्रेडिट', 'ઉધાર', 'ઉધારી', 'ક્રેડિટ']);
export const RELD: Record<string, number> = NK({ aaj: 0, today: 0, aj: 0, aje: 0, 'आज': 0, 'આજે': 0, 'આજ': 0, kal: 1, kale: 1, tomorrow: 1, 'कल': 1, 'કાલે': 1, 'કાલ': 1, parso: 2, parson: 2, 'परसों': 2, 'परसो': 2, 'પરમદિવસે': 2, 'પરમદિવસ': 2, paramdivse: 2, narso: 3 });
export const WDMAP: Record<string, number> = {};
[['sunday', 'sun', 'ravivar', 'ravivare', 'रविवार', 'રવિવાર'], ['monday', 'mon', 'somvar', 'somvare', 'सोमवार', 'સોમવાર'], ['tuesday', 'tue', 'tues', 'mangalvar', 'mangalvare', 'मंगलवार', 'મંગળવાર'], ['wednesday', 'wed', 'budhvar', 'budhvare', 'बुधवार', 'બુધવાર'],
  ['thursday', 'thu', 'thurs', 'guruvar', 'guruvare', 'veervar', 'वीरवार', 'गुरुवार', 'ગુરુવાર'], ['friday', 'fri', 'shukravar', 'shukravare', 'शुक्रवार', 'શુક્રવાર'], ['saturday', 'sat', 'shanivar', 'shanivare', 'शनिवार', 'શનિવાર']]
  .forEach((a, i) => a.forEach(w => { WDMAP[nk(w)] = i; }));
export const TARIKH = K(['tarikh', 'tareekh', 'taarikh', 'तारीख', 'તારીખ']);
export const NEXTW = K(['agle', 'agla', 'next', 'aavta', 'avta', 'अगले', 'આવતા', 'આવતી']);
export const WEEKW = K(['hafte', 'hafta', 'week', 'saptah', 'हफ्ते', 'हफ़्ते', 'सप्ताह', 'અઠવાડિયે', 'અઠવાડિયા', 'અઠવાડિયામાં', 'અઠવાડિયું']);

export const KW = {
  pendWho: K(['kiska', 'kiske', 'kisko', 'kiski', 'kisse', 'who', 'whose', 'kon', 'kaun', 'kone', 'konu', 'koni', 'kitna', 'kitne', 'sabse', 'किसका', 'किसके', 'किसकी', 'कौन', 'कितना', 'કોનું', 'કોના', 'કોની', 'કોને', 'કોણ', 'કેટલું', 'list']),
  pendOwe: K(['baaki', 'baki', 'bakaya', 'owes', 'owe', 'owed', 'pending', 'outstanding', 'due', 'बाकी', 'बकाया', 'બાકી', 'paisa', 'paise', 'पैसा', 'पैसे', 'પૈસા']),
  remind: K(['yaad', 'remind', 'reminder', 'dilao', 'dila', 'dilana', 'apavo', 'apav', 'याद', 'યાદ', 'अपावो', 'અપાવો', 'કરાવો', 'nudge']),
  dispute: K(['dispute', 'vivad', 'डिस्प्यूट', 'विवाद', 'ડિસ્પ્યુટ', 'વિવાદ', 'legal', 'evidence', 'proof', 'file', 'sabut', 'सबूत', 'फ़ाइल', 'फाइल', 'પુરાવા', 'પુરાવો', 'ફાઇલ']),
  promiseV: K(['kaha', 'kahe', 'bola', 'bole', 'kahyu', 'kidhu', 'promise', 'promised', 'vaayda', 'vayda', 'vaada', 'dega', 'denge', 'degi', 'dunga', 'karega', 'karenge', 'will', 'pay', 'aapshe', 'aapse', 'aapish', 'daish', 'bhejega', 'said', 'says', 'कहा', 'बोला', 'वादा', 'देगा', 'देंगे', 'देगी', 'दूँगा', 'करेगा', 'વાયદો', 'વાયદા', 'કહ્યું', 'આપશે', 'આપીશ', 'આપશું']),
  pay: K(['diye', 'diya', 'paid', 'payment', 'aaya', 'aaye', 'aavya', 'mile', 'mila', 'received', 'jama', 'bhare', 'bhara', 'transfer', 'upi', 'gave', 'apya', 'aapya', 'bhari', 'दिए', 'दिये', 'दिया', 'आए', 'आया', 'मिले', 'जमा', 'भरे', 'આપ્યા', 'આવ્યા', 'મળ્યા', 'ભર્યા', 'જમા', 'ચૂકવ્યા']),
  sale: K(['maal', 'sold', 'sale', 'bheja', 'becha', 'bechi', 'supply', 'supplied', 'delivered', 'delivery', 'aapyo', 'mokalyo', 'vechyo', 'invoice', 'bill', 'udhaar', 'udhar', 'माल', 'बेचा', 'भेजा', 'બેચા', 'માલ', 'વેચ્યો', 'મોકલ્યો', 'આપ્યો', 'ઉધાર', 'ઉધારી', 'उधार', 'उधारी', 'sell']),
  undo: K(['undo', 'wapas', 'vapas', 'पीछे']),
  yes: K(['haan', 'han', 'ha', 'haa', 'hanji', 'haanji', 'ji', 'yes', 'yeah', 'yep', 'yup', 'sahi', 'theek', 'thik', 'ok', 'okay', 'ho', 'bilkul', 'barabar', 'sachu', 'ठीक', 'हाँ', 'हां', 'हा', 'जी', 'सही', 'हो', 'હા', 'હાં', 'બરાબર', 'સાચું', 'ભલે', 'ખરું', 'હો']),
  no: K(['nahi', 'nahin', 'nai', 'no', 'nope', 'galat', 'cancel', 'mat', 'nako', 'nathi', 'ना', 'नहीं', 'नही', 'ના', 'નહીં', 'નથી', 'નહિ'])
};
export const GU_MARK = K(['che', 'aapyo', 'aapya', 'aavya', 'aavyu', 'mane', 'nathi', 'tame', 'kem', 'koni', 'konu', 'kone', 'aapshe', 'aapish', 'shu', 'ane', 'hatu', 'joiye', 'vayda', 'kyare', 'nakki', 'chokkas', 'mokalo', 'vechyo', 'mokalyo', 'apavo', 'daish', 'avta', 'aavta']);
export const HI_MARK = K(['ko', 'ne', 'ka', 'ki', 'ke', 'hai', 'hain', 'diya', 'diye', 'kiska', 'baaki', 'bhejo', 'dilao', 'haan', 'kaha', 'dega', 'denge', 'aaj', 'kal', 'parso', 'maal', 'paisa', 'nahi', 'banao', 'kar', 'yaad', 'tak']);
export const EN_MARK = K(['who', 'owes', 'sold', 'paid', 'to', 'on', 'days', 'credit', 'remind', 'the', 'he', 'will', 'pay', 'by', 'friday', 'file', 'make', 'me', 'money', 'today', 'said', 'thousand', 'twenty', 'forty']);

/* ---- phonetic skeleton: lets "ગુપ્તા" / "गुप्ता" match a buyer stored as "Gupta" ---- */
const INDIC: Record<string, string> = {
  'ક': 'k', 'ખ': 'k', 'ગ': 'g', 'ઘ': 'g', 'ચ': 'c', 'છ': 'c', 'જ': 'j', 'ઝ': 'j', 'ટ': 't', 'ઠ': 't', 'ડ': 'd', 'ઢ': 'd', 'ણ': 'n', 'ત': 't', 'થ': 't', 'દ': 'd', 'ધ': 'd', 'ન': 'n', 'પ': 'p', 'ફ': 'p', 'બ': 'b', 'ભ': 'b', 'મ': 'm', 'ર': 'r', 'લ': 'l', 'ળ': 'l', 'વ': 'v', 'શ': 's', 'ષ': 's', 'સ': 's', 'ં': 'n',
  'क': 'k', 'ख': 'k', 'ग': 'g', 'घ': 'g', 'च': 'c', 'छ': 'c', 'ज': 'j', 'झ': 'j', 'ट': 't', 'ठ': 't', 'ड': 'd', 'ढ': 'd', 'ण': 'n', 'त': 't', 'थ': 't', 'द': 'd', 'ध': 'd', 'न': 'n', 'प': 'p', 'फ': 'p', 'ब': 'b', 'भ': 'b', 'म': 'm', 'र': 'r', 'ल': 'l', 'ळ': 'l', 'व': 'v', 'श': 's', 'ष': 's', 'स': 's', 'ं': 'n', 'ङ': 'n', 'ञ': 'n'
};
export function skeleton(word: string): string {
  let out = '';
  if (isIndic(word)) { for (const ch of word) out += INDIC[ch] ?? ''; }
  else {
    out = word.toLowerCase().replace(/sh/g, 's').replace(/ch/g, 'C').replace(/kh|ck/g, 'k').replace(/gh/g, 'g').replace(/th/g, 't').replace(/dh/g, 'd').replace(/bh/g, 'b').replace(/ph/g, 'p')
      .replace(/[aeiouyh]/g, '').replace(/[cq]/g, 'k').replace(/C/g, 'c').replace(/w/g, 'v').replace(/z/g, 'j').replace(/x/g, 'ks').replace(/[^a-z]/g, '');
  }
  return out.replace(/(.)\1+/g, '$1');
}
