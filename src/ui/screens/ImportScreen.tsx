import { ArrowLeft, FileSpreadsheet, Upload } from 'lucide-react';
import { formatINR } from '../../domain/money';
import { fullDate } from '../../app/i18n';
import { BOOKS_ADAPTERS } from '../../integrations/books/adapters';
import { MAPPING_FIELDS, type BooksAdapterId, type ColumnMapping } from '../../integrations/books/types';
import { SAMPLE_FILES } from '../../integrations/samples';
import { useAppState, useStore, useT } from '../useStore';
import { Btn, SourceTag } from '../components';

const SOURCES: BooksAdapterId[] = ['tally', 'vyapar', 'khatabook', 'csv'];

export function ImportScreen() {
  const s = useStore(); const st = useAppState(); const t = useT();
  const ses = st.importSession ?? { step: 'source' as const };
  const lang = st.data.settings.uiLang;
  const label = (id: BooksAdapterId) => (id === 'csv' ? t.other : BOOKS_ADAPTERS[id].label);

  const upload = (id: BooksAdapterId, f: File | undefined) => {
    if (!f) return;
    void f.text().then(text => s.importFile(id, { name: f.name, text }));
  };

  return (
    <div className="flex flex-col gap-4 pb-4">
      <div className="sticky top-0 z-10 -mx-4 flex items-center gap-2 bg-paper/95 px-2 py-2 backdrop-blur">
        <button type="button" onClick={() => (ses.step === 'source' ? s.goHome() : s.openImport())} aria-label={t.back} className="grid size-11 place-items-center rounded-xl"><ArrowLeft /></button>
        <h1 className="text-xl font-bold">{t.importTitle}</h1>
      </div>

      {ses.step === 'source' && (
        <>
          <p className="text-[15px] text-muted">{t.importFrom}</p>
          {ses.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">{ses.error}</p>}
          <div className="space-y-3">
            {SOURCES.map(id => (
              <div key={id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-line" data-source={id}>
                <div className="mb-3 flex items-center gap-2">
                  <FileSpreadsheet className="text-brand" />
                  <span className="text-lg font-semibold">{label(id)}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Btn tone="soft" size="sm" onClick={() => s.importFile(id, SAMPLE_FILES[id])} data-testid={`sample-${id}`}>{t.useSample}</Btn>
                  <label className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-sm font-semibold ring-1 ring-line">
                    <Upload size={16} />{t.uploadCsv}
                    <input type="file" accept=".csv,text/csv" className="sr-only" onChange={e => upload(id, e.target.files?.[0])} />
                  </label>
                </div>
                <p className="mt-2 truncate text-[12px] text-muted">{t.sampleOf(label(id))}: {SAMPLE_FILES[id].name}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {ses.step === 'mapping' && ses.headers && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{t.mapTitle}</h2>
          <p className="text-[15px] text-muted">{t.mapHint}</p>
          <p className="truncate text-[13px] text-muted">{ses.file?.name}</p>
          {MAPPING_FIELDS.map(({ field, required }) => (
            <label key={field} className="flex items-center justify-between gap-3 rounded-xl bg-white p-3 ring-1 ring-line">
              <span className="text-[15px] font-semibold">{t.field[field]}{required && <span className="ml-1 text-[12px] font-normal text-red-700">({t.required})</span>}</span>
              <select data-field={field} value={(ses.mapping as Partial<ColumnMapping>)?.[field] ?? ''} onChange={e => s.setMapping(field, e.target.value)}
                className="min-h-11 max-w-[50%] rounded-xl bg-paper px-2 text-[15px] ring-1 ring-line">
                <option value="">{t.notMapped}</option>
                {ses.headers!.map(h => <option key={h} value={h}>{h}</option>)}
              </select>
            </label>
          ))}
          {ses.sampleRows && (
            <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-line">
              <table className="w-full text-left text-[12px]">
                <thead><tr>{ses.headers.map(h => <th key={h} className="whitespace-nowrap border-b border-line px-2 py-1">{h}</th>)}</tr></thead>
                <tbody>{ses.sampleRows.map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k} className="whitespace-nowrap px-2 py-1">{c}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
          {ses.error && <p className="text-sm text-red-700">{ses.error}</p>}
          <Btn tone="primary" size="lg" className="w-full" disabled={!ses.mapping?.buyerName || !ses.mapping?.amount} onClick={() => s.applyMapping()}>{t.continue}</Btn>
        </section>
      )}

      {ses.step === 'preview' && ses.result && ses.rows && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{t.previewTitle(ses.rows.length + ses.result.skipped.length, label(ses.result.adapter))}</h2>
          <div className="rounded-xl bg-white p-3 ring-1 ring-line">
            <p className="mb-1 text-[13px] font-semibold uppercase tracking-wide text-muted">{t.mappedColumns}</p>
            <ul className="space-y-0.5 text-[14px]">
              {Object.entries(ses.result.mapping).filter(([, v]) => v).map(([k, v]) => (
                <li key={k} className="flex justify-between gap-2"><span className="text-muted">{t.field[k]}</span><span className="truncate font-semibold">“{v}”</span></li>
              ))}
            </ul>
          </div>
          <ul className="space-y-2" data-testid="import-preview">
            {ses.rows.map(r => (
              <li key={r.bill.row} data-status={r.status} className={`rounded-xl p-3 ring-1 ${r.status === 'duplicate' ? 'bg-stone-100 ring-stone-300' : 'bg-white ring-line'}`}>
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 truncate font-semibold">{r.bill.buyerName}</span>
                  <span className="shrink-0 font-bold tabular-nums">{formatINR(r.bill.amount)}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
                  <span>{r.bill.billNo}</span><span>· {t.dueDate}: {fullDate(r.bill.dueDate, lang)}</span>
                  {r.status === 'duplicate'
                    ? <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[12px] font-semibold text-amber-900">{t.rowDuplicate}</span>
                    : <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[12px] font-semibold text-emerald-800">{t.rowNew}{r.newBuyer ? ` · ${t.rowNewBuyer}` : ''}</span>}
                </div>
              </li>
            ))}
            {ses.result.skipped.map(k => (
              <li key={`s${k.row}`} className="rounded-xl bg-stone-50 p-3 text-[13px] text-muted ring-1 ring-stone-200">{t.rowSkipped} · row {k.row}: {k.reason}</li>
            ))}
          </ul>
          <div className="flex items-center gap-2 text-[13px] text-muted"><SourceTag label={t.from(t.sourceName[ses.result.source])} /></div>
          <Btn tone="primary" size="lg" className="w-full" data-testid="import-commit" disabled={!ses.rows.some(r => r.status === 'new')} onClick={() => void s.importCommit()}>
            {t.addBills(ses.rows.filter(r => r.status === 'new').length)}
          </Btn>
        </section>
      )}
    </div>
  );
}
