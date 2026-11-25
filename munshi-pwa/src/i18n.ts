import type { Lang } from './domain/types';

/**
 * All words the app shows or speaks: [Gujarati, Hindi, English]. `{name}` style placeholders are filled by t().
 * Gujarati is the default language.
 */
const D = {
  /* ---- brand / generic ---- */
  brand: ['મુનશી', 'मुंशी', 'Munshi'],
  tagline: ['બોલો, મુનશી લખશે', 'बोलिए, मुंशी लिखेगा', 'Speak, Munshi writes it down'],
  intro: [
    'મુનશી તમારા હાલના હિસાબ (Tally, Vyapar, myBillBook, Khatabook કે Excel) પર કામ કરે છે. બોલીને કે ટેપ કરીને ઉધાર અને પૈસા લખો, ખરીદનારના વાયદા યાદ રાખો, તમારા પોતાના WhatsApp પરથી નમ્ર રિમાઇન્ડર મોકલો, અને વાયદા તૂટતા રહે તો પુરાવા ફાઇલ બનાવો.',
    'मुंशी आपके मौजूदा हिसाब (Tally, Vyapar, myBillBook, Khatabook या Excel) पर काम करता है। बोलकर या टैप करके उधार और पैसे लिखें, खरीदार के वादे याद रखें, अपने WhatsApp से नम्र रिमाइंडर भेजें, और वादे टूटते रहें तो सबूत की फ़ाइल बनाएँ।',
    'Munshi works on top of your existing books (Tally, Vyapar, myBillBook, Khatabook or Excel). Speak or tap to record credit sales and payments, remember buyer promises, send polite reminders from your own WhatsApp, and build an evidence file if promises keep breaking.'
  ],
  close: ['બંધ કરો', 'बंद करें', 'Close'],
  back: ['પાછા', 'वापस', 'Back'],
  ok: ['બરાબર', 'ठीक है', 'OK'],
  cancel: ['રદ કરો', 'रद्द करें', 'Cancel'],
  save: ['સેવ કરો', 'सेव करें', 'Save'],
  next: ['આગળ', 'आगे', 'Next'],
  yes: ['હા, બરાબર', 'हाँ, सही', 'Yes, correct'],
  no: ['ના, બદલો', 'नहीं, बदलें', 'No, change'],
  settings: ['સેટિંગ્સ', 'सेटिंग्स', 'Settings'],

  /* ---- first launch ---- */
  onbTitle: ['તમારો હિસાબ અત્યારે ક્યાં રાખો છો?', 'आपका हिसाब अभी कहाँ रखते हैं?', 'Where do you keep your accounts today?'],
  onbSub: ['મુનશી ત્યાંથી જ તમારી ઉધાર વાંચી લેશે. કંઈ ફરીથી લખવું નહીં પડે.', 'मुंशी वहीं से आपका उधार पढ़ लेगा। कुछ दोबारा लिखना नहीं पड़ेगा।', 'Munshi reads your credit from there. Nothing to type again.'],
  descTally: ['કમ્પ્યુટર હિસાબ', 'कंप्यूटर हिसाब', 'Computer accounts'],
  descBilling: ['બિલિંગ એપ', 'बिलिंग ऐप', 'Billing app'],
  descKhata: ['ઉધાર ખાતાવહી એપ', 'उधार खाता ऐप', 'Credit ledger app'],
  descExcel: ['ફાઇલ અપલોડ કરો', 'फ़ाइल अपलोड करें', 'Upload a file'],
  descNotebook: ['બોલીને ઉમેરો', 'बोलकर जोड़ें', 'Add by speaking'],
  nameExcel: ['Excel / CSV', 'Excel / CSV', 'Excel / CSV'],
  nameNotebook: ['કાગળની નોટબુક', 'कागज़ की नोटबुक', 'Paper notebook'],
  trySample: ['નમૂના ડેટા સાથે અજમાવો', 'नमूना डेटा के साथ आज़माएँ', 'Try with sample data'],
  privacy: ['તમારી ફાઇલ આ ફોનમાં જ વંચાય છે, ક્યાંય અપલોડ થતી નથી.', 'आपकी फ़ाइल इसी फ़ोन में पढ़ी जाती है, कहीं अपलोड नहीं होती।', 'Your file is read on this phone and is not uploaded anywhere.'],
  howTitle: ['કેવી રીતે એક્સપોર્ટ કરશો', 'एक्सपोर्ट कैसे करें', 'How to export'],
  howTally: ['TallyPrimeમાં Outstandings → Receivables ખોલો, પછી Alt+E દબાવીને Excelમાં એક્સપોર્ટ કરો.', 'TallyPrime में Outstandings → Receivables खोलें, फिर Alt+E दबाकर Excel में एक्सपोर्ट करें।', 'In TallyPrime open Outstandings → Receivables, then press Alt+E to export to Excel.'],
  howOther: ['પાર્ટી બેલેન્સ કે આઉટસ્ટેન્ડિંગ રિપોર્ટ ખોલો અને Excel કે CSV તરીકે ડાઉનલોડ કરો.', 'पार्टी बैलेंस या आउटस्टैंडिंग रिपोर्ट खोलें और Excel या CSV के रूप में डाउनलोड करें।', 'Open the party balance or outstanding report and download it as Excel or CSV.'],
  chooseFile: ['ફાઇલ પસંદ કરો (.xlsx, .csv)', 'फ़ाइल चुनें (.xlsx, .csv)', 'Choose file (.xlsx, .csv)'],
  reading: ['ફાઇલ વાંચી રહ્યો છું…', 'फ़ाइल पढ़ रहा हूँ…', 'Reading your file…'],
  foundN: ['{n} ખરીદનાર મળ્યા, કુલ બાકી {total}', '{n} खरीदार मिले, कुल बाकी {total}', 'Found {n} buyers, total due {total}'],
  startBtn: ['શરૂ કરો', 'शुरू करें', 'Start'],
  importFail: [
    'આ ફાઇલમાં ખરીદનારનું નામ અને બાકી રકમના કૉલમ મળ્યા નહીં. વાંધો નહીં. બીજી ફાઇલ અજમાવો, અથવા નમૂના ડેટાથી શરૂ કરો.',
    'इस फ़ाइल में खरीदार का नाम और बाकी रकम के कॉलम नहीं मिले। कोई बात नहीं। दूसरी फ़ाइल आज़माएँ, या नमूना डेटा से शुरू करें।',
    "I couldn't find the buyer name and pending amount columns in this file. No problem: try another file, or start with sample data."
  ],
  importUnreadable: ['આ ફાઇલ વાંચી શકાઈ નહીં. કૃપા કરીને .xlsx કે .csv ફાઇલ પસંદ કરો.', 'यह फ़ाइल पढ़ी नहीं जा सकी। कृपया .xlsx या .csv फ़ाइल चुनें।', "I couldn't read this file. Please choose an .xlsx or .csv file."],
  tryAnother: ['બીજી ફાઇલ અજમાવો', 'दूसरी फ़ाइल आज़माएँ', 'Try another file'],
  notebookNote: [
    'વાંધો નહીં. બોલીને શરૂ કરો, જેમ કે “ગુપ્તા ટ્રેડર્સને 40,000નો માલ આપ્યો, 30 દિવસની ઉધાર”.',
    'कोई बात नहीं। बोलकर शुरू करें, जैसे “गुप्ता ट्रेडर्स को 40,000 का माल दिया, 30 दिन की उधारी”।',
    'No problem. Start by speaking, e.g. “Sold 40,000 to Gupta Traders, 30 days credit”.'
  ],
  notebookGo: ['નમૂના સાથે શરૂ કરો', 'नमूने के साथ शुरू करें', 'Start (sample data visible)'],

  /* ---- home ---- */
  heroLabel: ['તમારે લેવાના છે', 'आपको लेने हैं', 'You are owed'],
  srcImported: ['{app}માંથી ઇમ્પોર્ટ, {date}', '{app} से इंपोर्ट, {date}', 'Imported from {app}, {date}'],
  srcSample: ['નમૂના ડેટા', 'नमूना डेटा', 'Sample data'],
  srcNotebook: ['નોટબુક · બોલીને', 'नोटबुक · बोलकर', 'Notebook · by voice'],
  statLate: ['મોડા બાકી', 'लेट बाकी', 'Late amount'],
  statWeek: ['આ અઠવાડિયે', 'इस हफ़्ते', 'Due this week'],
  statPromise: ['આજના વાયદા', 'आज के वादे', 'Promises today'],
  allBtn: ['બધાનો હિસાબ', 'सबका हिसाब', 'All buyers'],
  qSale: ['માલ આપ્યો', 'माल दिया', 'New sale'],
  qPay: ['પૈસા આવ્યા', 'पैसे आए', 'Payment'],
  qRemind: ['યાદ કરાવો', 'याद दिलाओ', 'Remind'],
  qWho: ['કોના બાકી?', 'किसका बाकी?', 'Who owes?'],
  dockWrite: ['લખો', 'लिखें', 'Type'],
  dockSpeak: ['બોલો', 'बोलें', 'Speak'],
  dockExamples: ['ઉદાહરણ', 'उदाहरण', 'Examples'],
  listening: ['સાંભળી રહ્યો છું…', 'सुन रहा हूँ…', 'Listening…'],
  typeHere: ['અહીં લખો', 'यहाँ लिखें', 'Type here'],
  hello: ['નમસ્તે {owner}!', 'नमस्ते {owner}!', 'Hello {owner}!'],
  urgentDispute: ['{name}એ {n} વાર વાયદો તોડ્યો છે, {amt} બાકી. હવે પુરાવા ફાઇલ બનાવી શકાય.', '{name} ने {n} बार वादा तोड़ा है, {amt} बाकी। अब सबूत की फ़ाइल बन सकती है।', '{name} has broken {n} promises, {amt} pending. You can now make the evidence file.'],
  urgentBroken1: ['{name}એ વાયદો તોડ્યો છે, {amt} બાકી ({days} દિવસ મોડું).', '{name} ने वादा तोड़ा है, {amt} बाकी ({days} दिन लेट)।', '{name} broke a promise, {amt} pending ({days} days late).'],
  urgentLate: ['{name}ના {amt} {days} દિવસથી મોડા છે.', '{name} के {amt} {days} दिन से लेट हैं।', "{name}'s {amt} is {days} days late."],
  urgentToday: ['{name} આજે {amt} આપવાના છે.', '{name} आज {amt} देने वाले हैं।', '{name} promised to pay {amt} today.'],
  urgentClear: ['બધું બરાબર છે. હાલ કોઈનું મોડું નથી.', 'सब ठीक है। अभी कोई लेट नहीं है।', 'All good. Nobody is late right now.'],
  tryHeader: ['આમ બોલી જુઓ:', 'ऐसे बोलकर देखें:', 'Try saying:'],

  /* ---- buyer card ---- */
  bBroken1: ['1 વાર વાયદો તૂટ્યો', '1 बार वादा टूटा', 'Promise broken once'],
  bBrokenN: ['{n} વાર વાયદો તૂટ્યો', '{n} बार वादा टूटा', 'Promise broken {n} times'],
  bPromise: ['વાયદો: {date}', 'वादा: {date}', 'Promised: {date}'],
  bLate: ['{n} દિવસ મોડું', '{n} दिन लेट', '{n} days late'],
  bSoon: ['{n} દિવસમાં', '{n} दिन में', 'In {n} days'],
  bToday: ['આજે', 'आज', 'Today'],
  bPaid: ['ચૂકતે', 'चुकता', 'Paid'],
  bLastRem: ['છેલ્લી યાદ: {date}', 'आख़िरी याद: {date}', 'Last reminder: {date}'],
  bRemCount: ['{n} યાદ મોકલી', '{n} याद भेजी', '{n} reminders sent'],
  bRemind: ['યાદ કરાવો', 'याद दिलाओ', 'Remind'],
  bPaidBtn: ['પૈસા આવ્યા', 'पैसे आए', 'Payment'],
  bEvidence: ['પુરાવા ફાઇલ', 'सबूत फ़ाइल', 'Evidence file'],
  clearRow: ['{n} લોકોનું બધું ચૂકતે', '{n} लोगों का सब चुकता', '{n} buyers fully paid'],
  allTitle: ['બધાનો હિસાબ', 'सबका हिसाब', 'All buyers'],
  noBuyers: ['હજી કોઈ ખરીદનાર નથી.', 'अभी कोई खरीदार नहीं है।', 'No buyers yet.'],

  /* ---- forms / prompts ---- */
  formSale: ['માલ આપ્યો', 'माल दिया', 'New sale'],
  formPay: ['પૈસા આવ્યા', 'पैसे आए', 'Payment received'],
  formRemind: ['કોને યાદ કરાવવું?', 'किसे याद दिलाना है?', 'Remind whom?'],
  pickBuyer: ['ખરીદનાર પસંદ કરો', 'खरीदार चुनें', 'Choose buyer'],
  newBuyer: ['+ નવો ખરીદનાર', '+ नया खरीदार', '+ New buyer'],
  newBuyerName: ['નામ', 'नाम', 'Name'],
  newBuyerPhone: ['ફોન (વૈકલ્પિક)', 'फ़ोन (वैकल्पिक)', 'Phone (optional)'],
  amountLbl: ['રકમ (₹)', 'रकम (₹)', 'Amount (₹)'],
  daysLbl: ['ઉધારના દિવસ', 'उधार के दिन', 'Credit days'],
  fullBal: ['પૂરું બાકી ({amt})', 'पूरा बाकी ({amt})', 'Full balance ({amt})'],
  dateLbl: ['ક્યારે સુધી?', 'कब तक?', 'By when?'],
  pTomorrow: ['કાલે', 'कल', 'Tomorrow'],
  pFriday: ['શુક્રવાર', 'शुक्रवार', 'Friday'],
  pNextWeek: ['આવતા અઠવાડિયે', 'अगले हफ़्ते', 'Next week'],
  needBuyer: ['પહેલા ખરીદનાર પસંદ કરો.', 'पहले खरीदार चुनें।', 'Please choose a buyer first.'],
  needAmount: ['રકમ લખો.', 'रकम लिखें।', 'Enter an amount.'],
  fieldAmount: ['રકમ', 'रकम', 'Amount'],

  /* ---- confirmation ---- */
  cSale: ['માલ આપ્યો', 'माल दिया', 'Credit sale'],
  cPay: ['પૈસા આવ્યા', 'पैसे आए', 'Payment received'],
  cPromise: ['વાયદો', 'वादा', 'Promise'],
  rBuyer: ['ખરીદનાર', 'खरीदार', 'Buyer'],
  rAmount: ['રકમ', 'रकम', 'Amount'],
  rDays: ['ઉધાર', 'उधार', 'Credit'],
  rDue: ['ચૂકવવાની તારીખ', 'चुकाने की तारीख', 'Due date'],
  rBal: ['બાકી', 'बाकी', 'Balance'],
  rDate: ['વાયદાની તારીખ', 'वादे की तारीख', 'Promised date'],
  rSaid: ['તેમણે કહ્યું', 'उन्होंने कहा', 'They said'],
  daysU: ['{n} દિવસ', '{n} दिन', '{n} days'],
  warnBig: ['આ રકમ આ ખરીદનારના સામાન્ય બિલ કરતાં {x} ગણી વધુ છે. પાક્કું?', 'यह रकम इस खरीदार के सामान्य बिल से {x} गुना ज़्यादा है। पक्का?', "This is {x}× this buyer's usual bill. Are you sure?"],
  warnOver: ['બાકી રકમ ({bal}) કરતાં વધુ છે. વધારાના પૈસા એડવાન્સ તરીકે નોંધાશે.', 'बाकी रकम ({bal}) से ज़्यादा है। अतिरिक्त पैसे एडवांस के रूप में दर्ज होंगे।', 'More than the balance ({bal}). The extra will be noted as advance.'],
  editTitle: ['શું બદલવું છે?', 'क्या बदलना है?', 'What should change?'],

  /* ---- saved / toast ---- */
  savedToast: ['સેવ થયું', 'सेव हुआ', 'Saved'],
  undoBtn: ['પાછું લો', 'वापस लें', 'Undo'],
  undone: ['પાછું લીધું.', 'वापस ले लिया।', 'Undone.'],
  savedSale: ['સેવ થયું. {name}ના બાકી હવે {bal}.', 'सेव हुआ। {name} का बाकी अब {bal}।', 'Saved. {name} now owes {bal}.'],
  savedPay: ['સેવ થયું. {name}ના બાકી હવે {bal}.', 'सेव हुआ। {name} का बाकी अब {bal}।', 'Saved. {name} now owes {bal}.'],
  savedPayClear: ['સેવ થયું. {name}નો હિસાબ ચૂકતે.', 'सेव हुआ। {name} का हिसाब चुकता।', 'Saved. {name} is fully paid.'],
  savedPromise: ['સેવ થયું. {name} {date} સુધી આપશે.', 'सेव हुआ। {name} {date} तक देगा।', 'Saved. {name} will pay by {date}.'],
  savedRemind: ['{name}ને યાદ કરાવવાની નોંધ થઈ.', '{name} को याद दिलाने की नोंध हुई।', 'Reminder to {name} logged.'],

  /* ---- Munshi's questions & replies ---- */
  qAmountSale: ['કેટલા રૂપિયાનો માલ?', 'कितने रुपये का माल?', 'How much was the sale?'],
  qAmountPay: ['કેટલા રૂપિયા આવ્યા?', 'कितने रुपये आए?', 'How much was paid?'],
  qDays: ['કેટલા દિવસની ઉધાર?', 'कितने दिन की उधारी?', 'How many days of credit?'],
  qDate: ['ક્યારે સુધી આપશે?', 'कब तक देगा?', 'By when will they pay?'],
  qBuyer: ['કયો ખરીદનાર?', 'कौन सा खरीदार?', 'Which buyer?'],
  qAmbig: ['{a} કે {b}?', '{a} या {b}?', '{a} or {b}?'],
  sayConfSale: ['{name}, {amt}, {days} દિવસ. બરાબર છે?', '{name}, {amt}, {days} दिन। सही है?', '{name}, {amt}, {days} days. Is that right?'],
  sayConfPay: ['{name} પાસેથી {amt} મળ્યા. બરાબર છે?', '{name} से {amt} मिले। सही है?', '{name} paid {amt}. Is that right?'],
  sayConfPromise: ['{name} {date} સુધી આપશે. બરાબર છે?', '{name} {date} तक देगा। सही है?', '{name} will pay by {date}. Right?'],
  sayBig: ['આ સામાન્ય કરતાં {x} ગણું વધુ છે. પાક્કું?', 'यह सामान्य से {x} गुना ज़्यादा है। पक्का?', 'That is {x} times the usual bill. Are you sure?'],
  sayOver: ['આ બાકી રકમ કરતાં વધુ છે. ચાલુ રાખીએ?', 'यह बाकी रकम से ज़्यादा है। जारी रखें?', 'That is more than the balance. Continue?'],
  sayYesNo: ['હા કે ના બોલો.', 'हाँ या नहीं बोलें।', 'Please say yes or no.'],
  sayCancel: ['ઠીક છે, સેવ કર્યું નથી.', 'ठीक है, सेव नहीं किया।', 'Okay, nothing saved.'],
  sayWhatChange: ['શું બદલવું છે? નવી રકમ કે દિવસ બોલો, કે નીચે લખો.', 'क्या बदलना है? नई रकम या दिन बोलें, या नीचे लिखें।', 'What should change? Say the new amount or days, or type below.'],
  sayNoise: ['અવાજ સ્પષ્ટ ન આવ્યો, ફરી બોલો.', 'आवाज़ साफ़ नहीं आई, फिर बोलिए।', "I couldn't hear that clearly. Please say it again."],
  sayNoise2: ['હજી સ્પષ્ટ નથી. અહીં લખી દો.', 'अभी भी साफ़ नहीं है। यहाँ लिख दें।', 'Still not clear. Please type it here.'],
  sayDunno: ['સમજાયું નહીં. આમ બોલો: “ગુપ્તા ટ્રેડર્સને 40,000નો માલ આપ્યો”.', 'समझ नहीं आया। ऐसे बोलें: “गुप्ता ट्रेडर्स को 40,000 का माल दिया”।', 'I did not understand. Try: “Sold 40,000 to Gupta Traders”.'],
  sayMicOff: ['માઇક ચાલુ નથી. વાંધો નહીં, નીચે લખીને કામ ચલાવી શકો છો.', 'माइक चालू नहीं है। कोई बात नहीं, नीचे लिखकर काम चला सकते हैं।', 'The microphone is not available. No problem, you can type below.'],
  sayNoBal: ['{name}ના કંઈ બાકી નથી.', '{name} का कुछ बाकी नहीं है।', '{name} owes nothing.'],
  sayOneBal: ['{name}ના {amt} બાકી છે, {days} દિવસ મોડું.', '{name} के {amt} बाकी हैं, {days} दिन लेट।', '{name} owes {amt}, {days} days late.'],
  sayOneBalOk: ['{name}ના {amt} બાકી છે.', '{name} के {amt} बाकी हैं।', '{name} owes {amt}.'],
  sayPendHead: ['સૌથી જૂનું બાકી પહેલાં.', 'सबसे पुराना बाकी पहले।', 'Oldest dues first.'],
  sayPendItem: ['{name}, {days} દિવસ મોડું, {amt}.', '{name}, {days} दिन लेट, {amt}।', '{name}, {days} days late, {amt}.'],
  sayPendNone: ['હાલ કોઈનું મોડું બાકી નથી.', 'अभी किसी का लेट बाकी नहीं है।', 'Nobody is late right now.'],
  sayRemindIntro: ['{name} માટે રિમાઇન્ડર તૈયાર છે.', '{name} के लिए रिमाइंडर तैयार है।', 'Reminder for {name} is ready.'],
  sayEvidenceOk: ['{name}ની પુરાવા ફાઇલ તૈયાર છે.', '{name} की सबूत फ़ाइल तैयार है।', 'The evidence file for {name} is ready.'],
  sayEvidenceNo: ['{name}ના {n} જ વાયદા તૂટ્યા છે. ફાઇલ બે પછી બને છે.', '{name} के {n} ही वादे टूटे हैं। फ़ाइल दो के बाद बनती है।', '{name} has broken only {n} promise(s). The file needs two.'],
  sayNoBuyer: ['“{name}” નામનો ખરીદનાર મળ્યો નહીં.', '“{name}” नाम का खरीदार नहीं मिला।', 'No buyer named “{name}” found.'],
  sayAdded: ['{name} ઉમેર્યા.', '{name} जोड़ा गया।', '{name} added.'],

  /* ---- reminder card ---- */
  remTitle: ['યાદ કરાવવાનો સંદેશ', 'याद दिलाने का संदेश', 'Reminder message'],
  remTo: ['{name}ને · {lang}માં', '{name} को · {lang} में', 'To {name} · in {lang}'],
  remListen: ['સાંભળો', 'सुनें', 'Listen'],
  remStop: ['બંધ કરો', 'रोकें', 'Stop'],
  remSend: ['WhatsApp પર મોકલો', 'WhatsApp पर भेजें', 'Send on WhatsApp'],
  remNote: ['તમારા પોતાના WhatsAppમાં ખુલશે; તમે ચકાસીને Send દબાવો. ખર્ચ ₹0.', 'आपके अपने WhatsApp में खुलेगा; आप जाँचकर Send दबाएँ। खर्च ₹0।', 'Opens in your own WhatsApp; you check and send. Cost ₹0.'],
  remAddUpi: ['UPI ID ઉમેરો', 'UPI ID जोड़ें', 'Add UPI ID'],
  remNoPhone: ['આ ખરીદનારનો ફોન નંબર નથી. WhatsAppમાં તમે સંપર્ક પસંદ કરી શકશો.', 'इस खरीदार का फ़ोन नंबर नहीं है। WhatsApp में आप संपर्क चुन सकेंगे।', 'No phone number for this buyer. You can pick the contact in WhatsApp.'],
  langName: ['ગુજરાતી', 'हिन्दी', 'English'],

  /* ---- settings ---- */
  setBusiness: ['ધંધાનું નામ', 'कारोबार का नाम', 'Business name'],
  setOwner: ['તમારું નામ', 'आपका नाम', 'Your name'],
  setUpi: ['UPI ID', 'UPI ID', 'UPI ID'],
  setUpiHint: ['રિમાઇન્ડરમાં ઉમેરાશે', 'रिमाइंडर में जुड़ेगा', 'Added to reminders'],
  setLang: ['ભાષા', 'भाषा', 'Language'],
  setVoice: ['મુનશીનો અવાજ', 'मुंशी की आवाज़', "Munshi's voice"],
  setOn: ['ચાલુ', 'चालू', 'On'],
  setOff: ['બંધ', 'बंद', 'Off'],
  setReimport: ['હિસાબ ફરીથી ઇમ્પોર્ટ કરો', 'हिसाब फिर से इंपोर्ट करें', 'Import accounts again'],
  setReset: ['નમૂના ડેટા રીસેટ કરો', 'नमूना डेटा रीसेट करें', 'Reset sample data'],
  setResetAsk: ['બધો ડેટા કાઢીને નમૂના ડેટા ભરીએ?', 'सारा डेटा हटाकर नमूना डेटा भरें?', 'Remove all data and load the sample data?'],
  setInstall: ['ફોનમાં ઇન્સ્ટોલ કરો', 'फ़ोन में इंस्टॉल करें', 'Install on this phone'],

  /* ---- evidence file (English record) ---- */
  evBtnPrint: ['પ્રિન્ટ / PDF સેવ', 'प्रिंट / PDF सेव', 'Print / Save PDF']
} as const satisfies Record<string, readonly [string, string, string]>;

export type Key = keyof typeof D;
const IDX: Record<Lang, 0 | 1 | 2> = { gu: 0, hi: 1, en: 2 };

/** Look up a string and fill `{placeholders}`. */
export function t(lang: Lang, key: Key, params?: Record<string, string | number>): string {
  let s: string = D[key][IDX[lang]];
  if (params) for (const k of Object.keys(params)) s = s.split(`{${k}}`).join(String(params[k]));
  return s;
}

/** Example sentences the owner can tap ("Try saying…"). They are real input to the language layer. */
export const EXAMPLES: Record<Lang, string[]> = {
  gu: ['આજે કોના પૈસા બાકી છે?', 'ગુપ્તા ટ્રેડર્સને 40,000નો માલ આપ્યો, 30 દિવસની ઉધાર', 'ગુપ્તાને યાદ કરાવો', 'ગુપ્તા ટ્રેડર્સે કહ્યું શુક્રવાર સુધી આપશે', 'ગુપ્તા ટ્રેડર્સે 20,000 આપ્યા'],
  hi: ['आज किसका पैसा बाकी है?', 'गुप्ता ट्रेडर्स को 40,000 का माल दिया, 30 दिन की उधारी', 'गुप्ता को याद दिलाओ', 'गुप्ता ट्रेडर्स ने कहा शुक्रवार तक देगा', 'गुप्ता ट्रेडर्स ने 20,000 दिए'],
  en: ['Who owes me money today?', 'Sold 40,000 to Gupta Traders, 30 days credit', 'Remind Gupta', 'Gupta Traders said he will pay by Friday', 'Gupta Traders paid 20,000']
};
export const LANGS: { id: Lang; label: string }[] = [{ id: 'gu', label: 'ગુ' }, { id: 'hi', label: 'हि' }, { id: 'en', label: 'EN' }];
export const SPEECH_LANG: Record<Lang, string> = { gu: 'gu-IN', hi: 'hi-IN', en: 'en-IN' };
