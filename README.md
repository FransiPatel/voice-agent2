# DueNote

*Speak it. DueNote remembers it.*

DueNote helps small suppliers get paid on time. Speak or tap to record credit sales and payments, keep track of buyer promises, send polite reminders from your own WhatsApp, and build an evidence file if promises keep breaking. It works on top of Tally, Vyapar, myBillBook, Khatabook or Excel.

Working prototype: no backend, static build.

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (use Chrome for voice)
npm test           # unit tests: parser, rules, adapters, full voice flow
npm run build      # static build in dist/ (deploy to Vercel as a static site)
```

## Structure

| Folder | What lives there |
|---|---|
| `src/domain` | Types (Buyer, Bill, Payment, PaymentPromise, Reminder, TimelineEvent) and pure rules: due date, status, oldest-bill-first allocation, broken-promise check, dispute file |
| `src/voice` | `SpeechInput` / `SpeechOutput` interfaces, Web Speech implementation (hi-IN), rule-based parser → `{intent, fields, confidence, language}` |
| `src/integrations` | `BooksAdapter` (Tally, Vyapar, Khatabook, generic CSV) and `ReminderChannel` (WhatsApp link, simulated call); bundled sample exports |
| `src/data` | `Repository` interface with localStorage (and in-memory) implementations — swap for an API later |
| `src/app` | Dialogue engine (pure), commands, replies in 5 language mixes, change tracking, store, guided demo |
| `src/ui` | React screens and components only — no business logic |

`PaymentPromise` is the spec's "Promise" (renamed so it doesn't shadow JavaScript's `Promise`).

The legacy single-file prototype is kept at `legacy/voice-khata-prototype.html`.
