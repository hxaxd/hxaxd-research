'use client';

import './TablePreview.css';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslations } from 'use-intl';

type Sheet = { name: string; rows: string[][]; columns: number };

function sheet(name: string, rows: string[][]): Sheet {
  return { name, rows, columns: rows.reduce((max, row) => Math.max(max, row.length), 0) };
}

async function readSheets(url: string, extension: string, signal: AbortSignal) {
  const response = await fetch(url, { cache: 'no-store', signal });
  if (!response.ok) throw new Error(response.statusText);
  if (extension === 'csv' || extension === 'tsv') {
    const [{ parse }, bytes] = await Promise.all([import('csv-parse/browser/esm/sync'), response.arrayBuffer()]);
    signal.throwIfAborted();
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return [sheet('', parse(text, { delimiter: extension === 'csv' ? ',' : '\t', relax_column_count: true }))];
  }

  const [{ read }, bytes] = await Promise.all([import('@e965/xlsx'), response.arrayBuffer()]);
  signal.throwIfAborted();
  const workbook = read(bytes, { dense: true, cellHTML: false });
  return workbook.SheetNames.map(name => {
    const data = workbook.Sheets[name]['!data'] ?? [];
    return sheet(name, data.map(row => row.map(cell =>
      cell.w ?? (cell.v != null ? String(cell.v) : cell.f ? '=' + cell.f : ''))));
  });
}

function columnName(index: number) {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + (n - 1) % 26) + name;
  }
  return name;
}

export function TablePreview({ url, name, extension }: { url: string; name: string; extension: string }) {
  const t = useTranslations('files');
  const [sheets, setSheets] = useState<Sheet[] | null>(null);
  const [index, setIndex] = useState(0);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    readSheets(url, extension, controller.signal)
      .then(setSheets)
      .catch(() => { if (!controller.signal.aborted) setSheets([]); });
    return () => controller.abort();
  }, [url, extension]);

  if (!sheets) return <p className="empty-small">{t('tableLoading')}</p>;
  if (!sheets.length) return <p role="alert" className="error-message">{t('tableFailed')}</p>;
  const current = sheets[index];
  const { rows, columns } = current;
  const pageSize = Math.max(1, Math.min(200, Math.floor(6000 / columns)));
  const start = page * pageSize;
  const end = Math.min(start + pageSize, rows.length);
  const headers = Array.from({ length: columns }, (_, col) => columnName(col));

  return <>
    <div className="table-preview" key={index + '-' + page}>
      {columns ? <table aria-label={current.name || name}>
        <thead><tr>
          <th aria-hidden="true" />
          {headers.map(label => <th scope="col" key={label}>{label}</th>)}
        </tr></thead>
        <tbody>{Array.from({ length: end - start }, (_, offset) => {
          const row = start + offset;
          return <tr key={row}>
            <th scope="row">{row + 1}</th>
            {headers.map((label, col) => <td key={label}>{rows[row]?.[col]}</td>)}
          </tr>;
        })}</tbody>
      </table> : <p className="empty-small">{t('tableEmpty')}</p>}
    </div>
    <div className="table-footer">
      {sheets.length > 1 ? <select aria-label={t('worksheet')} value={index} onChange={event => {
        setIndex(Number(event.target.value));
        setPage(0);
      }}>
        {sheets.map((item, i) => <option key={item.name} value={i}>{item.name}</option>)}
      </select> : current.name && <span>{current.name}</span>}
      <span className="table-dimensions">{t('tableSize', { rows: rows.length, columns })}</span>
      {rows.length > pageSize && <>
        <button type="button" className="icon-button" aria-label={t('previousPage')} disabled={!page} onClick={() => setPage(page - 1)}>
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <span aria-live="polite">{start + 1}–{end}</span>
        <button type="button" className="icon-button" aria-label={t('nextPage')} disabled={end === rows.length} onClick={() => setPage(page + 1)}>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </>}
    </div>
  </>;
}
