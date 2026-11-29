import './PdfOutline.css';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { useId, useState } from 'react';
import { useTranslations } from 'use-intl';

export type Outline = NonNullable<Awaited<ReturnType<PDFDocumentProxy['getOutline']>>>;

type OutlineNavigate = (dest: string | unknown[]) => void;

function OutlineItems({ items, navigate, id, hidden }: { items: Outline; navigate: OutlineNavigate; id?: string; hidden?: boolean }) {
  return <ul id={id} hidden={hidden}>
    {items.map((item, index) => <OutlineItem key={index} item={item} navigate={navigate} />)}
  </ul>;
}

function OutlineItem({ item, navigate }: { item: Outline[number]; navigate: OutlineNavigate }) {
  const t = useTranslations();
  const [open, setOpen] = useState(true);
  const id = useId();
  const branch = item.items.length > 0;
  return <li>
    <div className="pdf-outline-row">
      {branch && <button type="button" className="icon-button pdf-outline-toggle" aria-expanded={open} aria-controls={id}
        aria-label={t('files.toggleOutlineSection', { value0: item.title })} onClick={() => setOpen(value => !value)}>
        <ChevronRight size={16} aria-hidden="true" />
      </button>}
      <button type="button" disabled={!item.dest} onClick={() => navigate(item.dest!)}>{item.title}</button>
    </div>
    {branch && <OutlineItems items={item.items} navigate={navigate} id={id} hidden={!open} />}
  </li>;
}

export function PdfOutline({ outline, onNavigate, onClose }: {
  outline: Outline | null;
  onNavigate: OutlineNavigate;
  onClose: () => void;
}) {
  const t = useTranslations();
  return <nav className="pdf-outline" aria-label={t('files.documentOutline')}>
    <div className="pdf-outline-heading"><strong>{t('files.outline')}</strong><button type="button" className="icon-button" aria-label={t('files.closeOutline')} onClick={onClose}><ChevronLeft size={16} aria-hidden="true" /></button></div>
    {outline === null ? <p>{t('files.outlineLoading')}</p> : outline.length ? (
      <OutlineItems items={outline} navigate={onNavigate} />
    ) : <p>{t('files.noOutline')}</p>}
  </nav>;
}
