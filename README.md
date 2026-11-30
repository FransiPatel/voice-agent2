# DueNote

*Speak it. DueNote remembers it.*

DueNote helps small Indian suppliers get paid on time. The owner speaks or taps to record credit sales and payments, and DueNote keeps track of each buyer's promises to pay. It drafts polite WhatsApp reminders in the buyer's language and builds an evidence file when promises keep breaking.
It works alongside the books owners already keep (Tally, Vyapar, myBillBook, Khatabook, Excel) and runs entirely in the browser: no server, no paid API.

**Theme:** Livelihoods and small business.

---

## Quick start

```bash
git clone <this-repo-url> duenote
cd duenote
docker compose up --build
```

Open **http://localhost:8080** in **Google Chrome** and allow the microphone when asked.

- **No API keys are required**, and no `.env` file is needed.
- **Internet is needed to install and build:** `npm ci` (and so the Docker build) downloads SheetJS from `cdn.sheetjs.com`, along with the other packages from the npm registry. Chrome's voice recognition also needs internet at run time.

Without Docker (Node 20+):

```bash
npm ci
npm run dev        # http://localhost:5173
npm test           # unit + full-flow tests
npm run build      # static site in dist/
```

## Why localhost

Browser speech recognition only works in a **secure context**: `http://localhost` or `https://…`. If you open the app through a LAN address such as `http://192.168.1.20:8080`, Chrome disables the microphone. Everything else still works by typing. To use it from a phone, serve it over HTTPS (any static host works) or use port forwarding to `localhost`.

## Voice support

- **Voice input** uses the browser **Web Speech API in `hi-IN` mode**. It needs **Chrome** (desktop or Android) and an **internet connection**. Speak in Hindi/Hinglish or Indian English.
- **Gujarati input works by typing**, in Roman ("Bhavani Textiles na 20,000 aavya") or ગુજરાતી script. Voice recognition is not set to Gujarati.
- **Replies** are shown and spoken in **Gujarati, Hindi or English** (browser `speechSynthesis`, `gu-IN` / `hi-IN` / `en-IN`), matching the language you used. If no Gujarati voice is installed, a Hindi voice reads Gujarati replies.
- **Typing fallback for everything:** the keyboard button types the same sentences, and every step also has tap buttons and a keypad.
- Money is never saved without an explicit "haan / haa / yes" or a Confirm tap.

## How to try it

The demo clock starts on **Wed 25 Nov 2026**. The **+1 day** button is in the Demo panel: beside the phone on desktop, or under Settings → Demo panel on a phone. The **Play guided demo** button there runs a similar flow automatically.

Speak the Hindi or English sentences, or type any of them. Type the Gujarati ones (keyboard button in the dock).

1. **Import the sample:** Settings (⚙) → *Import from Tally / Excel / CSV* → choose [`samples/duenote-sample.csv`](samples/duenote-sample.csv). The preview shows 8 buyers, 10 bills and ₹4,85,000. Choose **Replace current data**.
2. **Who owes today?**

   | Hindi | Gujarati (type) | English |
   |---|---|---|
   | Aaj kiska paisa baaki hai? | Aaje konu baki che? / આજે કોનું બાકી છે? | Who owes me money today? |

3. **New sale by voice**, then say "Haan / Haa / Yes" to confirm:

   | Hindi | Gujarati (type) | English |
   |---|---|---|
   | Sharma Hardware ko 40,000 ka maal diya, 30 din ka credit. | Bhavani Textiles ne 40,000 no maal aapyo, 30 divas nu udhar. | Sold goods worth 40,000 to Pinto Enterprises, 30 days credit. |

4. **Remind on WhatsApp:** "Sharma Hardware ko reminder bhejo." / "Bhavani Textiles ne reminder mokalo." / "Send a reminder to Pinto Enterprises." Then **Approve** → **Send on WhatsApp**. WhatsApp opens with the message ready and you press Send there. The timeline logs it as *Opened in WhatsApp*.
5. **Buyer replied:** open the buyer (tap the card → *Full details*) → **Buyer replied** → type or speak the reply → **Next** → **Confirm**.

   | Hindi | Gujarati (type) | English |
   |---|---|---|
   | Kal tak payment kar denge. | Kale payment kari daish. | We will pay tomorrow. |

6. **+1 day** twice. The promise date passes and the card shows *1 broken promise*.
7. **Payment (partial):** "Sharma Hardware ne 20,000 diye." / "Bhavani Textiles na 20,000 aavya." / "Received 20,000 from Pinto Enterprises." → confirm. It is applied to the oldest bill first, and the balance updates everywhere.
8. **Second broken promise → evidence file:** record another reply ("Kal tak pakka de denge."), press **+1 day** twice, and DueNote offers the evidence file. Say "Haan" to open a printable one-page file with bills, payments, WhatsApp reminders and both broken promises.

Refresh the page at any point: everything is still there.

## Import format

The file is read **in the browser** with SheetJS. Nothing is uploaded. Both `.xlsx` and `.csv` work.

| | Columns |
|---|---|
| **Required** | `buyer_name`, `amount_due` |
| **Optional** | `phone`, `due_date` (YYYY-MM-DD or DD/MM/YYYY), `bill_no`, `bill_date`, `language` (`gu` / `hi` / `en`) |

Header aliases (case-insensitive):

- `buyer_name`: Party Name, Party's Name, Customer, Name
- `amount_due`: Pending Amount, Balance, Outstanding, Amount
- `due_date`: Due on, Due Date
- `phone`: Mobile, Phone No
- `bill_no`: Ref. No., Bill No
- `bill_date`: Date, Bill Date

A few more common spellings also work; the import screen lists them all.

- Indian number formats (`1,25,000`), `₹`/`Rs.` and a `Dr` suffix are understood. **`Cr` or negative amounts are skipped with a warning.**
- Excel date serials are converted. Blank rows are ignored, and `Total` / `Grand Total` rows are skipped.
- Title rows above the header (as in Tally exports) are fine: the header is found anywhere in the first 15 rows.
- Several rows for the same buyer become several bills for one buyer.
- Phones must be Indian mobiles (10 digits starting 6–9, with or without +91/91). Invalid ones are dropped with a note.
- **Preview first:** buyers, bills, total due, the first 10 rows and every skipped row with its reason. Then choose **Replace current data**, **Add to current data** or **Cancel**. Nothing changes until you choose. When adding, bill numbers the buyer already has are skipped.

Samples (also downloadable from the import screen):

- [`samples/duenote-sample.csv`](samples/duenote-sample.csv): 8 buyers, 10 bills, ₹4,85,000, with phones, `language` and a Total row.
- [`samples/tally-outstanding-sample.xlsx`](samples/tally-outstanding-sample.xlsx): a TallyPrime *Bills Receivable* layout (`Date, Ref. No., Party's Name, Pending Amount, Due on`) with title rows, a `Cr` row and a Grand Total. Regenerate it with `node scripts/make-samples.mjs`.

Exporting from your app (each tile on the import screen has the same hint): Tally → *Outstandings → Receivables → Export as Excel*; Vyapar / myBillBook → *party receivable report → Excel*; Khatabook → *customer report → Excel*.

## What is real and what is not

| Real, working now | Not included |
|---|---|
| Voice input (Chrome Web Speech) and typed input | Automatic WhatsApp sending: the owner presses **Send** in WhatsApp |
| Parsing of Hindi / Gujarati / English sentences | Delivery or read receipts (status is only "Opened in WhatsApp") |
| Ledger: bills, payments (oldest bill first), balances | Payment verification (UPI / bank) |
| Promises, broken-promise detection, dispute-ready status | Server sync, multi-device, logins |
| Evidence file (printable / Save as PDF) | Tally write-back (nothing is written into Tally or other apps) |
| CSV / XLSX import with preview | |
| `wa.me` WhatsApp links with the buyer's number and message | |
| Payments export as a Tally-style CSV that you import by hand | |

## Data and privacy

- All data stays **in this browser** (`localStorage`, key `duenote-v1`). There is no backend, and imported files are never uploaded.
- Clearing site data for the app (or Settings → Demo panel → Reset) removes it. Different browsers or devices do not share data.
- The microphone is used only while the mic button is active. Recognition audio goes to the browser's speech service (Google for Chrome).

## Third-party dependencies and cost

| What | Used for | Cost |
|---|---|---|
| Web Speech API (Chrome) | Speech recognition | Free |
| `speechSynthesis` | Spoken replies | Free |
| [SheetJS](https://sheetjs.com) `xlsx` 0.20.3 (Apache-2.0, installed with npm from the official SheetJS tarball, because the copy on the npm registry is outdated and has known CVEs) | Reading .xlsx / .csv in the browser | Free, open source |
| `wa.me` click-to-chat links | Opening WhatsApp with the reminder | Free |
| React, Vite, Tailwind CSS, lucide-react | UI and build | Free, open source |

Possible later upgrades (not included, would add cost or a backend): Sarvam AI or Bhashini speech for better Gujarati recognition, and the WhatsApp Business API for automatic sending and delivery status.

## Environment variables

All optional. Copy `.env.example` to `.env` and rebuild. These are **build-time** values (Vite), so restart `npm run dev` or run `docker compose up --build` again after changing them.

| Variable | Purpose | If not set |
|---|---|---|
| `VITE_DEFAULT_UPI_ID` | UPI ID pre-filled in Settings → *Your details*, added to reminders | Settings shows "not set"; reminders leave out UPI; it can still be typed in Settings |

Docker Compose passes `VITE_DEFAULT_UPI_ID` from your shell or `.env` as a build argument. Never commit `.env`.

## Tech stack and project structure

React 19 + TypeScript + Vite 6 + Tailwind CSS 4, Vitest for tests, and nginx (Docker) to serve the static build.

| Path | What lives there |
|---|---|
| `src/domain/` | Types and pure rules: balances, oldest-bill-first allocation, promise status / broken-promise check, buyer status, evidence (dispute) file, Indian phone numbers |
| `src/voice/` | Web Speech input/output and the rule-based parser (`parser.ts`, lexicon, numbers, dates, buyer-name matching) |
| `src/app/` | Store (state, effects, persistence), dialogue engine (`conversation.ts`, confirm-before-save), commands, replies in 5 language mixes, guided demo, "what changed" |
| `src/integrations/books/fileImport.ts` | CSV / XLSX importer (SheetJS, aliases, Dr/Cr, dates, preview) |
| `src/integrations/books/adapters.ts` | Payments export CSV for Tally / Vyapar / Khatabook |
| `src/integrations/reminders/channels.ts` | `wa.me` link builder |
| `src/data/` | Repository (localStorage / in-memory), demo seed data, migration of older saved data |
| `src/ui/` | React screens: home, buyer, import, reminder, evidence file, assistant dock, demo panel |
| `samples/`, `public/samples/` | Import samples (the `public` copy is what the app links to) |
| `Dockerfile`, `nginx.conf`, `docker-compose.yml` | Production image: Node 20 builds, nginx 1.27 serves `dist/` with SPA fallback |

`munshi-pwa/` is an earlier, separate prototype. It is not part of this app or its Docker image.
