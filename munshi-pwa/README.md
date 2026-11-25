# મુનશી · Munshi

Munshi works on top of your existing books (Tally, Vyapar, myBillBook, Khatabook or Excel). Speak or tap to record credit sales and payments, remember buyer promises, send polite reminders from your own WhatsApp, and build an evidence file if promises keep breaking.

Built for small suppliers in Gujarat (Gujarati default, Hindi and English too). Installable PWA, works offline, **runs for ₹0**: no backend, no paid API, no WhatsApp Business API, no payment gateway.

## Run

```bash
npm install
npm run dev          # http://localhost:5173  (voice needs Chrome on Android/desktop)
npm test             # 100 unit tests: understanding layer, import, dialogue engine
npm run build        # static site in dist/ (service worker + manifest included)
npm run preview      # serve the production build at http://localhost:4173 (test offline / install here)
```
Deploy `dist/` to any free static host (Netlify, Vercel, GitHub Pages, Cloudflare Pages). It must be served over HTTPS for the install prompt and the service worker (localhost counts as secure).

## What is where

| Path | What |
|---|---|
| `src/nlu/parseUtterance.ts` (+ `lexicon.ts`) | **Language-understanding layer, in its own module.** Sentence in → intent, buyer, amount, credit days, date, tags. Gujarati / Devanagari / Hinglish / English, numbers like `40k`, `40 હજાર`, `चालीस हज़ार`, `1 લાખ 20 હજાર`, Gujarati suffixes (`ગુપ્તાને`, `40,000નો`), and phonetic buyer matching so Gujarati speech finds a buyer saved as "Gupta". |
| `src/store.ts` | State + dialogue engine. Voice, typing, example chips and quick-action taps all end up in the same flows, so money is never changed without an explicit yes. |
| `src/import/importer.ts` | Excel / CSV import (SheetJS, runs on the phone, nothing is uploaded). Finds the header row in the first 15 rows, detects columns by English / Hindi / Gujarati keywords, handles Dr/Cr, Indian digits, Excel date serials, `dd/mm/yyyy`, "Total" rows, merges rows of the same party. |
| `src/domain/` | Ledger rules (oldest-bill-first payments, promise status, "one badge" priority, urgent item), sample data, reminder text per language, `wa.me` link. |
| `src/voice/speech.ts` | Web Speech API in (gu-IN / hi-IN / en-IN) and speechSynthesis out. Falls back to typing with a kind message if unavailable or denied. |
| `src/ui/` | Screens: onboarding, home, buyer card, conversation, sheets, evidence file. |
| `samples/` | `tally-outstanding.xlsx` (shaped like a TallyPrime Receivables export, 12 parties, ₹4,85,000) and `party-balances.csv`. `scripts/make-samples.mjs` regenerates the xlsx. |

## Plugging in Bhashini or Sarvam later
`parseUtterance` has the signature `Understand = (input, ctx) => Parsed` (`src/nlu/parseUtterance.ts`). Implement the same signature on top of an API (and, for speech, replace `listen()` in `src/voice/speech.ts`), then change the single import in `src/store.ts`. Nothing else knows how sentences are understood.

## Rules the app enforces
- Money changes only after an explicit yes (haan / હા / yes / sahi / ho). "ના, 45,000" corrects the amount.
- Ambiguous buyer ("Gupta" → Gupta Traders or Gupta Steel) → two buttons, never a guess.
- Missing field → asks only for that field; after two failed recognitions the keyboard opens.
- Amount over 10× the buyer's usual bill, or a payment above the balance → one extra confirmation.
- Every save shows "સેવ થયું · પાછું લો" for 6 seconds (undo).
- A promise whose date passes with money still due becomes **broken** (checked on every launch and when the app returns to the foreground). After 2 broken promises the evidence file is offered.
- Reminders open your own WhatsApp (`wa.me/91<number>?text=…`); you check and press Send. The owner's UPI ID is written into the text.

## Notes
- Data lives in `localStorage` (key `munshi.v1`) on the device, wrapped in try/catch.
- `xlsx@0.18.5` is the last version SheetJS published to npm; files are read locally only. Newer builds are on SheetJS's own CDN if you want them.
