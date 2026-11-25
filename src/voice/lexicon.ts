/**
 * Vocabulary for Hindi, Gujarati and English, in Latin and native scripts.
 * All entries go through `key()`, so spelling variants and scripts fold together.
 */
import { KeyMap, Lexicon } from './normalize';

/* ---------- numbers 1–99 ---------- */
export const HI_LATN = ('ek,do,teen,char,panch,chhe,saat,aath,nau,das,gyarah,barah,terah,chaudah,pandrah,solah,satrah,atharah,unnis,' +
  'bees,ikkis,baais,teis,chaubis,pachchis,chhabbis,sattais,atthais,untis,tees,ikattis,battis,taintis,chauntis,paintis,chhattis,saintis,adtis,unchalis,' +
  'chalis,iktalis,bayalis,taintalis,chavalis,paintalis,chhiyalis,saintalis,adtalis,unchas,pachas,ikyavan,bavan,tirpan,chauvan,pachpan,chhappan,sattavan,atthavan,unsath,' +
  'saath,iksath,basath,tirsath,chausath,painsath,chhiyasath,sadsath,adsath,unhattar,sattar,ikhattar,bahattar,tihattar,chauhattar,pachhattar,chhihattar,satahattar,athahattar,unyasi,' +
  'assi,ikyasi,bayasi,tirasi,chaurasi,pachasi,chhiyasi,sattasi,atthasi,navasi,nabbe,ikyanve,banve,tiranve,chauranve,pachanve,chhiyanve,sattanve,atthanve,ninyanve').split(',');
export const HI_DEVA = ('एक,दो,तीन,चार,पाँच,छह,सात,आठ,नौ,दस,ग्यारह,बारह,तेरह,चौदह,पंद्रह,सोलह,सत्रह,अठारह,उन्नीस,' +
  'बीस,इक्कीस,बाईस,तेईस,चौबीस,पच्चीस,छब्बीस,सत्ताईस,अट्ठाईस,उनतीस,तीस,इकतीस,बत्तीस,तैंतीस,चौंतीस,पैंतीस,छत्तीस,सैंतीस,अड़तीस,उनतालीस,' +
  'चालीस,इकतालीस,बयालीस,तैंतालीस,चवालीस,पैंतालीस,छियालीस,सैंतालीस,अड़तालीस,उनचास,पचास,इक्यावन,बावन,तिरपन,चौवन,पचपन,छप्पन,सत्तावन,अट्ठावन,उनसठ,' +
  'साठ,इकसठ,बासठ,तिरसठ,चौंसठ,पैंसठ,छियासठ,सड़सठ,अड़सठ,उनहत्तर,सत्तर,इकहत्तर,बहत्तर,तिहत्तर,चौहत्तर,पचहत्तर,छिहत्तर,सतहत्तर,अठहत्तर,उन्यासी,' +
  'अस्सी,इक्यासी,बयासी,तिरासी,चौरासी,पचासी,छियासी,सत्तासी,अट्ठासी,नवासी,नब्बे,इक्यानवे,बानवे,तिरानवे,चौरानवे,पचानवे,छियानवे,सत्तानवे,अट्ठानवे,निन्यानवे').split(',');
export const GU = ('એક,બે,ત્રણ,ચાર,પાંચ,છ,સાત,આઠ,નવ,દસ,અગિયાર,બાર,તેર,ચૌદ,પંદર,સોળ,સત્તર,અઢાર,ઓગણીસ,' +
  'વીસ,એકવીસ,બાવીસ,તેવીસ,ચોવીસ,પચીસ,છવ્વીસ,સત્તાવીસ,અઠ્ઠાવીસ,ઓગણત્રીસ,ત્રીસ,એકત્રીસ,બત્રીસ,તેત્રીસ,ચોંત્રીસ,પાંત્રીસ,છત્રીસ,સાડત્રીસ,આડત્રીસ,ઓગણચાલીસ,' +
  'ચાલીસ,એકતાલીસ,બેતાલીસ,તેતાલીસ,ચુમ્માલીસ,પિસ્તાલીસ,છેતાલીસ,સુડતાલીસ,અડતાલીસ,ઓગણપચાસ,પચાસ,એકાવન,બાવન,ત્રેપન,ચોપન,પંચાવન,છપ્પન,સત્તાવન,અઠ્ઠાવન,ઓગણસાઠ,' +
  'સાઠ,એકસઠ,બાસઠ,ત્રેસઠ,ચોસઠ,પાંસઠ,છાસઠ,સડસઠ,અડસઠ,અગણોતેર,સિત્તેર,એકોતેર,બોતેર,તોતેર,ચુમોતેર,પંચોતેર,છોતેર,સિત્યોતેર,ઇઠ્યોતેર,ઓગણએંસી,' +
  'એંસી,એક્યાસી,બ્યાસી,ત્યાસી,ચોર્યાસી,પંચાસી,છ્યાસી,સત્યાસી,અઠ્યાસી,નેવ્યાસી,નેવું,એકાણું,બાણું,ત્રાણું,ચોરાણું,પંચાણું,છન્નું,સત્તાણું,અઠ્ઠાણું,નવ્વાણું').split(',');
export const EN_UNITS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
export const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

export const NUMBERS = new KeyMap<number>();
HI_LATN.forEach((w, i) => NUMBERS.add([w], i + 1));
HI_DEVA.forEach((w, i) => NUMBERS.add([w], i + 1));
GU.forEach((w, i) => NUMBERS.add([w], i + 1));
for (let i = 1; i < 20; i++) NUMBERS.add([EN_UNITS[i]], i);
for (let t = 2; t < 10; t++) NUMBERS.add([EN_TENS[t]], t * 10);
NUMBERS.add(['chaalis', 'chalees', 'chaalees'], 40).add(['bis', 'vis', 'vees'], 20).add(['tis', 'tris', 'trees'], 30)
  .add(['betalis', 'betaalis', 'betaalees'], 42).add(['paanch'], 5).add(['nav', 'nau'], 9).add(['dus'], 10).add(['be'], 2)
  .add(['pandar', 'pandara'], 15).add(['pachas', 'pachaas'], 50).add(['saath', 'sath'], 60).add(['pachis', 'pachchees'], 25);
// "chhe"/"છ" (six) fold to "ke"/"ka" — the commonest Hindi particles. Six is still understood as 6, "chhah", "six".
NUMBERS.remove(['ka', 'ke', 'ki', 'ko', 'ne', 'na', 'se']);

/** Fractional quantity words: "dedh lakh" = 1.5 lakh. */
export const FRACTIONS = new KeyMap<number>()
  .add(['dedh', 'derh', 'dodh', 'डेढ़', 'डेढ', 'દોઢ'], 1.5)
  .add(['dhai', 'adhai', 'adhi', 'ढाई', 'અઢી'], 2.5);
/** Modifiers applied to the following number: "saade teen" = 3.5, "sava do" = 2.25, "paune do" = 1.75. */
export const MODIFIERS = new KeyMap<number>()
  .add(['saade', 'sade', 'saadhe', 'sadha', 'sada', 'साढ़े', 'साढे', 'સાડા'], 0.5)
  .add(['sava', 'savaa', 'सवा', 'સવા'], 0.25)
  .add(['paune', 'pone', 'pona', 'पौने', 'પોણા'], -0.25);
export const MULTIPLIERS = new KeyMap<number>()
  .add(['sau', 'so', 'hundred', 'सौ', 'સો'], 100)
  .add(['hazaar', 'hazar', 'hajar', 'hajaar', 'thousand', 'k', 'हज़ार', 'हजार', 'હજાર'], 1000)
  .add(['lakh', 'lakhs', 'lac', 'laakh', 'लाख', 'લાખ'], 100000)
  .add(['crore', 'karod', 'karor', 'करोड़', 'કરોડ'], 10000000);

/** English number words that sound alike ("fourteen" / "forty"). */
export const CONFUSABLE: Record<number, number> = { 13: 30, 14: 40, 15: 50, 16: 60, 17: 70, 18: 80, 19: 90, 30: 13, 40: 14, 50: 15, 60: 16, 70: 17, 80: 18, 90: 19 };
export const EN_NUMBER_WORDS = new Lexicon([...EN_UNITS.slice(1), ...EN_TENS.slice(2)]);

/* ---------- intents ---------- */
export const W = {
  sale: new Lexicon(['maal', 'mal', 'saman', 'samaan', 'bech', 'becha', 'bechi', 'beche', 'bika', 'sale', 'sold', 'sell', 'invoice', 'goods', 'supply', 'supplied', 'delivered', 'delivery', 'order',
    'माल', 'सामान', 'बेचा', 'बेची', 'बिक्री', 'सेल', 'માલ', 'વેચ્યો', 'વેચ્યું', 'વેચાણ', 'vechyo', 'vechyu', 'vechan']),
  pay: new Lexicon(['diye', 'paid', 'payment', 'mila', 'mile', 'mili', 'aaye', 'aaya', 'aayi', 'received', 'receive', 'got', 'jama', 'bhugtan', 'chukaya', 'chukaye', 'upi', 'cheque', 'neft',
    'aavya', 'avya', 'aavyu', 'aavi', 'malya', 'malyu', 'chukavya', 'aapya', 'bharya', 'bhari',
    'दिए', 'दिये', 'आए', 'आया', 'आये', 'मिले', 'मिला', 'जमा', 'भुगतान', 'चुकाए', 'चुकाया', 'पेमेंट', 'आव्या',
    'આવ્યા', 'આવ્યું', 'મળ્યા', 'ચૂકવ્યા', 'આપ્યા', 'ભર્યા', 'પેમેન્ટ']),
  payWeak: new Lexicon(['diya', 'di', 'दिया', 'aapyu', 'આપ્યું']),
  future: new Lexicon(['dega', 'dege', 'degi', 'denge', 'dunga', 'dungi', 'karega', 'karenge', 'karegi', 'karunga', 'will', 'shall', 'pay', 'bhejega', 'bhejenge',
    'aapshe', 'aapse', 'aapish', 'aapisu', 'aapi', 'karse', 'karshe', 'kari', 'chukavshe', 'mokalshe', 'daish', 'dais',
    'देगा', 'देगी', 'देंगे', 'दूँगा', 'दूंगा', 'करेगा', 'करेंगे', 'भेजेगा', 'आपशे', 'આપશે', 'આપીશ', 'આપી', 'કરશે', 'ચૂકવશે', 'દઈશ', 'મોકલશે']),
  promiseWord: new Lexicon(['promise', 'promised', 'vaada', 'vada', 'wada', 'vayda', 'vaayda', 'vayado', 'vaydo', 'वादा', 'वायदा', 'વાયદો', 'વાયદા']),
  said: new Lexicon(['kaha', 'kahaa', 'bola', 'boli', 'bole', 'said', 'says', 'told', 'kidhu', 'kahyu', 'kahyun', 'कहा', 'बोला', 'बोले', 'કહ્યું', 'કીધું']),
  remind: new Lexicon(['yaad', 'remind', 'reminder', 'reminders', 'tagada', 'takaza', 'yad', 'याद', 'रिमाइंडर', 'तकादा', 'યાદ', 'રિમાઇન્ડર']),
  overdue: new Lexicon(['baaki', 'baki', 'bakaya', 'baakee', 'overdue', 'pending', 'outstanding', 'late', 'owes', 'owe', 'owed', 'udhari', 'lena', 'levana',
    'बाकी', 'बकाया', 'उधारी', 'બાકી', 'લેવાના']),
  who: new Lexicon(['kiska', 'kiske', 'kiski', 'kaun', 'kisko', 'who', 'whose', 'kon', 'kone', 'konu', 'kona', 'koni', 'kitna', 'kitne', 'ketla', 'ketlu',
    'किसका', 'किसके', 'कौन', 'कितना', 'કોનું', 'કોના', 'કોણ', 'કેટલા']),
  dispute: new Lexicon(['dispute', 'vivad', 'vivaad', 'case', 'legal', 'विवाद', 'વિવાદ']),
  export: new Lexicon(['export', 'download', 'csv']),
  undo: new Lexicon(['undo', 'wapas', 'vapas', 'hatao', 'hata', 'mitao', 'kadhi', 'kadho', 'अनडू', 'वापस', 'हटाओ', 'હટાવો', 'કાઢી']),
  last: new Lexicon(['last', 'pichla', 'pichhla', 'pichli', 'aakhri', 'chhelu', 'chhellu', 'पिछला', 'आख़िरी', 'છેલ્લું', 'છેલ્લી']),
  importW: new Lexicon(['import', 'tally', 'vyapar', 'khatabook']),
};

export const YES = new Lexicon(['haan', 'han', 'ha', 'haa', 'haanji', 'hanji', 'ji', 'jee', 'yes', 'yeah', 'yep', 'ok', 'okay', 'theek', 'thik', 'sahi', 'bilkul', 'confirm', 'save', 'correct', 'right', 'sure',
  'barabar', 'saru', 'chalse',
  'हाँ', 'हां', 'हा', 'जी', 'सही', 'ठीक', 'बिल्कुल', 'हाँजी', 'હા', 'હાં', 'બરાબર', 'સારું', 'હાજી']);
export const NO = new Lexicon(['nahi', 'nahin', 'nai', 'nhi', 'no', 'nope', 'mat', 'galat', 'cancel', 'nako', 'nathi', 'nahi', 'rehne', 'chhodo', 'wrong',
  'नहीं', 'नही', 'मत', 'गलत', 'નહીં', 'નહિ', 'નથી', 'ખોટું', 'રદ']);
/** "na" is "no" in Hindi but "of" in Gujarati ("Shree Packaging na 42,000 aavya"). Only a no in short replies. */
export const NA = new Lexicon(['na', 'ना', 'ના']);

/* ---------- fields ---------- */
export const DAY_W = new Lexicon(['din', 'dino', 'dinon', 'divas', 'divasa', 'day', 'days', 'दिन', 'दिनों', 'દિવસ', 'દિવસની']);
export const WEEK_W = new Lexicon(['hafta', 'hafte', 'haftey', 'week', 'weeks', 'athvadiyu', 'athvadiya', 'athvadiye', 'हफ्ता', 'हफ्ते', 'हफ़्ते', 'અઠવાડિયું', 'અઠવાડિયે', 'અઠવાડિયા']);
export const MONTH_W = new Lexicon(['mahina', 'mahine', 'mahino', 'month', 'months', 'महीना', 'महीने', 'મહિનો', 'મહિના', 'મહિને']);
export const CREDIT_W = new Lexicon(['credit', 'udhar', 'udhaar', 'udhaari', 'उधार', 'क्रेडिट', 'ઉધાર', 'ક્રેડિટ']);
export const CURRENCY_W = new Lexicon(['rs', 'rupaye', 'rupees', 'rupee', 'rupay', 'rupiya', 'rupya', 'rupiyaa', 'inr', 'रुपये', 'रुपए', 'रुपया', 'રૂપિયા']);
export const DATE_W = new Lexicon(['tareekh', 'tarikh', 'tarikhe', 'tareek', 'date', 'तारीख', 'तारीख़', 'તારીખ', 'તારીખે']);
export const ORDINAL_SUFFIX = new Lexicon(['th', 'st', 'nd', 'rd']);
export const IN_W = new Lexicon(['mein', 'me', 'main', 'baad', 'in', 'within', 'after', 'ma', 'pachhi', 'पछी', 'में', 'बाद', 'માં', 'પછી']);
export const BY_W = new Lexicon(['tak', 'by', 'until', 'till', 'sudhi', 'sudhima', 'तक', 'સુધી', 'સુધીમાં']);
export const NEXT_W = new Lexicon(['agle', 'agla', 'agli', 'next', 'aavta', 'aavte', 'aavti', 'aavto', 'avta', 'अगले', 'अगला', 'આવતા', 'આવતે', 'આવતી']);
export const JOIN_W = new Lexicon(['aur', 'and', 'ane', 'और', 'અને']);
export const CASH_W = new Lexicon(['cash', 'nakad', 'nagad', 'rokad', 'नकद', 'રોકડ']);

export const REL_DAYS = new KeyMap<'today' | 'kal' | 'parso' | 'tomorrow' | 'yesterday'>()
  .add(['aaj', 'today', 'aaje', 'aje', 'आज', 'આજે', 'આજ'], 'today')
  .add(['kal', 'kale', 'काल', 'कल', 'કાલે', 'કાલ'], 'kal')
  .add(['parso', 'parson', 'parsho', 'परसों', 'परसो', 'પરમ', 'પરમદિવસે'], 'parso')
  .add(['tomorrow'], 'tomorrow')
  .add(['yesterday'], 'yesterday');

export const WEEKDAYS = new KeyMap<number>()
  .add(['sunday', 'ravivar', 'raviwar', 'itwar', 'itvar', 'रविवार', 'इतवार', 'રવિવાર'], 0)
  .add(['monday', 'somvar', 'somwar', 'सोमवार', 'સોમવાર'], 1)
  .add(['tuesday', 'mangalvar', 'mangalwar', 'मंगलवार', 'મંગળવાર'], 2)
  .add(['wednesday', 'budhvar', 'budhwar', 'बुधवार', 'બુધવાર'], 3)
  .add(['thursday', 'guruvar', 'guruwar', 'veervar', 'virvar', 'गुरुवार', 'वीरवार', 'ગુરુવાર'], 4)
  .add(['friday', 'shukravar', 'shukrawar', 'sukravar', 'शुक्रवार', 'શુક્રવાર'], 5)
  .add(['saturday', 'shanivar', 'shaniwar', 'शनिवार', 'શનિવાર'], 6);

/* ---------- language cues for romanised speech ---------- */
export const HI_CUES = new Lexicon(['ko', 'ka', 'ki', 'ke', 'ne', 'hai', 'hain', 'diya', 'diye', 'kiska', 'baaki', 'aaj', 'kal', 'dilao', 'bhejo', 'kaha', 'dega', 'denge', 'haan', 'nahi',
  'kitna', 'din', 'mujhe', 'mera', 'sahi', 'theek', 'tak', 'se', 'paisa', 'rupaye', 'likho', 'batao', 'karun', 'kar', 'karo', 'mein', 'hazaar', 'wala', 'ji', 'denge', 'karenge', 'agle', 'hafte', 'tareekh', 'mila', 'aaya']);
export const GU_CUES = new Lexicon(['chhe', 'che', 'nathi', 'ketlu', 'ketla', 'aapo', 'aapyo', 'aapyu', 'aapya', 'tame', 'mane', 'shu', 'su', 'kem', 'kone', 'konu', 'nu', 'ni', 'thi', 'sudhi', 'divas',
  'aapshe', 'kidhu', 'kahyu', 'saru', 'aavya', 'aavyu', 'malya', 'mokalo', 'apavo', 'apavjo', 'haa', 'kale', 'aaje', 'tarikhe', 'aavta', 'karu', 'bhai', 'na', 'ne', 'hajar', 'shukravare', 'daish']);
export const EN_CUES = new Lexicon(['the', 'to', 'sold', 'paid', 'pay', 'today', 'who', 'owes', 'owe', 'remind', 'from', 'will', 'he', 'she', 'they', 'said', 'by', 'on', 'days', 'credit', 'worth', 'of',
  'yes', 'no', 'please', 'how', 'much', 'is', 'are', 'what', 'undo', 'last', 'overdue', 'pending', 'send', 'reminder', 'received', 'thousand', 'lakh', 'for', 'goods', 'next', 'week', 'me', 'money']);

/** Words that are never part of a buyer's name. */
export const STOPWORDS = new Lexicon(['ko', 'ka', 'ki', 'ke', 'ne', 'na', 'nu', 'ni', 'no', 'ne', 'to', 'from', 'by', 'on', 'of', 'for', 'the', 'a', 'an', 'se', 'hai', 'hain', 'che', 'chhe', 'tak', 'sudhi',
  'he', 'she', 'they', 'his', 'her', 'mr', 'ms', 'shri', 'sri', 'bhai', 'ben', 'ji', 'sab', 'please', 'plz', 'ek', 'baar', 'phir', 'me', 'mein', 'mujhe', 'mera', 'aaj', 'kal', 'abhi', 'worth', 'is', 'are',
  'ko', 'को', 'का', 'की', 'के', 'ने', 'से', 'है', 'ને', 'નો', 'ના', 'નું', 'ની', 'છે', 'થી']);

/** Common words in company names; matching only these does not identify a buyer. */
export const GENERIC_NAME_WORDS = ['traders', 'trader', 'trading', 'industries', 'industry', 'packaging', 'packers', 'polymers', 'polymer', 'auto', 'parts', 'spares', 'enterprises', 'enterprise',
  'company', 'co', 'and', 'sons', 'brothers', 'bros', 'stores', 'store', 'hardware', 'electricals', 'electrical', 'steel', 'plastics', 'plastic', 'works', 'agency', 'agencies', 'corporation',
  'pvt', 'ltd', 'limited', 'mart', 'center', 'centre', 'india', 'group', 'udyog', 'products', 'textiles', 'chemicals', 'engineering', 'shop'];
export const GENERIC_NAME_PARTS = new Lexicon(GENERIC_NAME_WORDS);

/** Honorifics glued to names: "Guptaji", "Rameshbhai", "Patelsaab". */
export const HONORIFIC_SUFFIXES = ['ji', 'jee', 'bhai', 'ben', 'saab', 'sab', 'sahab', 'seth', 'sheth', 'wala', 'vala', 'walo', 'valo'];
