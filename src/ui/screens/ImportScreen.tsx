import { useRef } from 'react';
import { AlertTriangle, ArrowLeft, Download, FileSpreadsheet, Info, Replace, Upload, X } from 'lucide-react';
import { formatINR } from '../../domain/money';
import { formatIndianMobile } from '../../domain/phone';
import { fullDate } from '../../app/i18n';
import { ACCEPTED_FILES, HEADER_ALIASES, OPTIONAL_FIELDS, REQUIRED_FIELDS } from '../../integrations/books/fileImport';
import { useAppState, useStore, useT } from '../useStore';
import { Btn } from '../components';

type AppId = 'tally' | 'vyapar' | 'mybillbook' | 'khatabook';
const APPS: [AppId, string][] = [['tally', 'Tally'], ['vyapar', 'Vyapar'], ['mybillbook', 'myBillBook'], ['khatabook', 'Khatabook']];
const PREVIEW_ROWS = 10;
const SAMPLE_CSV = '/samples/duenote-sample.csv';
const SAMPLE_XLSX = '/samples/tally-outstanding-sample.xlsx';

/** Import from Tally / Excel / CSV: pick a file → preview → Replace / Add / Cancel. The file never leaves the device. */
export function ImportScreen() {
  const s = useStore(); const st = useAppState(); const t = useT();
  const ses = st.importSession ?? { step: 'source' as const };
  const lang = st.data.settings.uiLang;
  const input = useRef<HTMLInputElement>(null);

  const pick = () => input.current?.click();
  const read = (f: File | undefined) => {
    if (!f) return;
    const isText = /\.(csv|txt)$/i.test(f.name);
    (isText ? f.text() : f.arrayBuffer())
      .then(data => s.importFile({ name: f.name, data }))
      .catch(() => s.importError('This file could not be read.'));
  };

  const fileInput = (
    <input ref={input} type="file" accept={ACCEPTED_FILES} className="sr-only" tabIndex={-1} aria-hidden data-testid="import-file"
      onChange={e => { read(e.target.files?.[0]); e.target.value = ''; }} />
  );

  return (
    <div className="flex flex-col gap-4 pb-4">
      <div className="sticky top-0 z-10 -mx-4 flex items-center gap-2 bg-paper/95 px-2 py-2 backdrop-blur">
        <button type="button" onClick={() => (ses.step === 'source' ? s.goHome() : s.openImport())} aria-label={t.back} className="grid size-11 place-items-center rounded-xl"><ArrowLeft /></button>
        <h1 className="min-w-0 truncate text-xl font-bold">{t.importTitle}</h1>
      </div>
      {fileInput}

      {ses.step === 'source' && (
        <>
          <p className="text-[15px] text-muted">{t.importIntro}</p>
          {ses.error && <p role="alert" className="rounded-xl bg-red-soft p-3 text-sm text-red ring-1 ring-red/30" data-testid="import-error">{ses.error}</p>}
          <Btn tone="primary" size="lg" className="w-full" onClick={pick} data-testid="choose-file"><Upload size={20} />{t.chooseFile}</Btn>

          <section className="space-y-2" aria-label={t.fromApp}>
            <h2 className="text-[13.5px] font-bold uppercase tracking-wider text-muted">{t.fromApp}</h2>
            {APPS.map(([id, label]) => (
              <button key={id} type="button" onClick={pick} data-source={id}
                className="flex w-full items-start gap-3 rounded-2xl bg-card p-3.5 text-left shadow-sm ring-1 ring-line transition-colors hover:bg-chip/40">
                <FileSpreadsheet className="mt-0.5 shrink-0 text-brand" size={20} />
                <span className="min-w-0">
                  <span className="block text-[16px] font-semibold text-ink">{label}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-muted">{t.appHow[id]}</span>
                </span>
              </button>
            ))}
          </section>

          <section className="space-y-2 rounded-2xl bg-card p-4 text-[14px] shadow-sm ring-1 ring-line" data-testid="import-format">
            <h2 className="flex items-center gap-1.5 text-[15px] font-semibold text-ink"><Info size={16} />{t.formatTitle}</h2>
            <p><span className="font-semibold">{t.formatRequired}:</span> <code>{REQUIRED_FIELDS.join(', ')}</code></p>
            <p><span className="font-semibold">{t.formatOptional}:</span> <code>{OPTIONAL_FIELDS.join(', ')}</code> <span className="text-muted">(language: gu / hi / en)</span></p>
            <p className="text-muted">{t.formatNotes}</p>
            <details className="text-muted">
              <summary className="cursor-pointer font-semibold text-ink">{t.formatAliases}</summary>
              <ul className="mt-1 space-y-0.5 text-[13px]">
                {[...REQUIRED_FIELDS, ...OPTIONAL_FIELDS].map(f => <li key={f}><code>{f}</code>: {HEADER_ALIASES[f].slice(1).join(', ')}</li>)}
              </ul>
            </details>
            <div className="flex flex-col gap-1.5 pt-1">
              <a href={SAMPLE_CSV} download className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand underline underline-offset-2" data-testid="sample-csv"><Download size={16} />{t.downloadSampleCsv}</a>
              <a href={SAMPLE_XLSX} download className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand underline underline-offset-2" data-testid="sample-xlsx"><Download size={16} />{t.downloadSampleXlsx}</a>
            </div>
          </section>
        </>
      )}

      {ses.step === 'preview' && ses.parsed && (() => {
        const p = ses.parsed;
        return (
          <section className="space-y-3" data-testid="import-preview">
            <h2 className="truncate text-lg font-semibold">{t.previewTitle(p.fileName)}</h2>
            <div className="grid grid-cols-3 gap-2">
              {[[t.statBuyers, String(p.buyers), 'preview-buyers'], [t.statBills, String(p.bills), 'preview-bills'], [t.statTotal, formatINR(p.total), 'preview-total']].map(([k, v, id]) => (
                <div key={id} className="rounded-xl bg-card p-2.5 ring-1 ring-line">
                  <p className="text-[12px] font-semibold text-muted">{k}</p>
                  <p className="truncate text-[17px] font-bold tabular-nums" data-testid={id}>{v}</p>
                </div>
              ))}
            </div>

            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-muted">{t.firstRows(Math.min(PREVIEW_ROWS, p.rows.length))}</p>
              <div className="overflow-x-auto rounded-xl bg-card ring-1 ring-line">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="bg-chip text-muted">
                    <tr>{[t.colBuyer, t.colAmount, t.colDue, t.colPhone].map(h => <th key={h} scope="col" className="whitespace-nowrap px-2.5 py-2 font-semibold">{h}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {p.rows.slice(0, PREVIEW_ROWS).map(r => (
                      <tr key={r.row}>
                        <td className="px-2 py-2 font-semibold leading-snug">{r.buyerName}</td>
                        <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">{formatINR(r.amount)}</td>
                        <td className="whitespace-nowrap px-2 py-2">{fullDate(r.dueDate, lang)}</td>
                        <td className="whitespace-nowrap px-2.5 py-2 text-muted">{r.phone ? formatIndianMobile(r.phone).replace('+91 ', '') : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {p.skipped.length > 0 && (
              <div className="rounded-xl bg-chip p-3 ring-1 ring-line" data-testid="preview-skipped">
                <p className="mb-1 flex items-center gap-1.5 text-[13.5px] font-semibold text-ink"><AlertTriangle size={15} />{t.skippedTitle(p.skipped.length)}</p>
                <ul className="space-y-0.5 text-[13px] text-muted">{p.skipped.map(k => <li key={`s${k.row}`}>{t.rowLabel(k.row)}: {k.reason}</li>)}</ul>
              </div>
            )}
            {p.warnings.length > 0 && (
              <div className="rounded-xl bg-gold-soft p-3 ring-1 ring-gold/40" data-testid="preview-warnings">
                <p className="mb-1 text-[13.5px] font-semibold text-gold-ink">{t.warningsTitle(p.warnings.length)}</p>
                <ul className="space-y-0.5 text-[13px] text-gold-ink">{p.warnings.map((k, i) => <li key={`w${k.row}-${i}`}>{t.rowLabel(k.row)}: {k.reason}</li>)}</ul>
              </div>
            )}
            {!!ses.duplicates && <p className="text-[13px] text-muted">{t.duplicatesNote(ses.duplicates)}</p>}
            {ses.error && <p role="alert" className="rounded-xl bg-red-soft p-3 text-sm text-red ring-1 ring-red/30">{ses.error}</p>}

            <p className="text-[13px] text-muted">{t.nothingChanges}</p>
            <div className="grid gap-2">
              <Btn tone="primary" size="lg" className="w-full" onClick={() => void s.importCommit('add')} data-testid="import-add"><Upload size={18} />{t.addData}</Btn>
              <Btn size="lg" className="w-full" onClick={() => void s.importCommit('replace')} data-testid="import-replace"><Replace size={18} />{t.replaceData}</Btn>
              <p className="-mt-1 text-[12.5px] text-muted">{t.replaceHint}</p>
              <Btn tone="ghost" className="w-full" onClick={() => s.goHome()} data-testid="import-cancel"><X size={18} />{t.cancel}</Btn>
            </div>
          </section>
        );
      })()}
    </div>
  );
}
