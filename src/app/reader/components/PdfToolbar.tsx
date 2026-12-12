import './PdfToolbar.css';

import * as Menu from '@radix-ui/react-dropdown-menu';
import { Check, ChevronLeft, ChevronRight, Ellipsis, ListTree, Minus, Plus, Scan } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import { FileMenuItems } from './FileMenuItems';
import { ReaderToolbar } from './ReaderToolbar';

function PdfMenuChoice({ value, disabled, children }: { value: string; disabled?: boolean; children: ReactNode }) {
  return <Menu.RadioItem className="menu-item pdf-menu-choice" value={value} disabled={disabled}>
    <span>{children}</span>
    <Menu.ItemIndicator><Check size={16} aria-hidden="true" /></Menu.ItemIndicator>
  </Menu.RadioItem>;
}

export function PdfToolbar({
  url, page, count, mode, scale, colorMode, outlineOpen, selecting, exporting,
  jumpTo, changeMode, changeScale, changeColors, startCapture, onToggleOutline, onZoomOut, onZoomIn,
  onDownload, onReload, onOpenBeside, onCloseSplit,
}: {
  url: string;
  page: number;
  count: number;
  mode: string;
  scale: string;
  colorMode: 'appearance' | 'light' | 'dark';
  outlineOpen: boolean;
  selecting: boolean;
  exporting: boolean;
  jumpTo: (page: number) => void;
  changeMode: (mode: string) => void;
  changeScale: (scale: string) => void;
  changeColors: (mode: string) => void;
  startCapture: () => void;
  onToggleOutline: () => void;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onDownload?: () => void;
  onReload: () => void;
  onOpenBeside?: () => void;
  onCloseSplit?: () => void;
}) {
  const t = useTranslations();
  const fitScales = [{ id: 'page-width', name: t('files.fitWidth') }, { id: 'page-fit', name: t('files.fitPage') }];
  const zoomLevels = ['50', '75', '100', '125', '150', '200', '300'];
  if (/^\d+$/.test(scale) && !zoomLevels.includes(scale)) {
    zoomLevels.push(scale);
    zoomLevels.sort((a, b) => Number(a) - Number(b));
  }
  const scaleLabel = fitScales.find(item => item.id === scale)?.name ?? `${scale}%`;
  const colorLabels = {
    appearance: t('files.followAppearance'),
    light: t('settings.light'),
    dark: t('settings.dark'),
  };

  return <ReaderToolbar>
    <div className="pdf-controls" role="toolbar" aria-label={t('files.pdfTools')} inert={selecting}>
      <button type="button" className="icon-button pdf-toolbar-outline" aria-label={t('files.outline')} title={t('files.outline')} aria-expanded={outlineOpen} disabled={!count}
        onClick={onToggleOutline}><ListTree size={17} aria-hidden="true" /></button>
      <div className="pdf-navigation">
        <button type="button" className="icon-button" aria-label={t('files.previousPage')} disabled={!count || page <= 1} onClick={() => jumpTo(page - 1)}><ChevronLeft size={17} aria-hidden="true" /></button>
        <form onSubmit={event => { event.preventDefault(); const input = event.currentTarget.elements.namedItem('page') as HTMLInputElement; jumpTo(Number(input.value)); input.blur(); }}>
          <input key={page} name="page" type="number" inputMode="numeric" autoComplete="off" min={1} max={count || 1} defaultValue={page} aria-label={t('files.goToPage')} disabled={!count} />
          <span>/ {count || '—'}</span>
        </form>
        <button type="button" className="icon-button" aria-label={t('files.nextPage')} disabled={!count || page >= count} onClick={() => jumpTo(page + 1)}><ChevronRight size={17} aria-hidden="true" /></button>
      </div>
      <button type="button" className="icon-button pdf-toolbar-capture" disabled={!count} aria-label={t('files.capture')} title={t('files.capture')} onClick={startCapture}>
        <Scan size={17} aria-hidden="true" />
      </button>
      <Menu.Root modal={false}>
        <Menu.Trigger className="icon-button" aria-label={t('files.pdfOptions')} title={t('files.pdfOptions')}><Ellipsis size={18} aria-hidden="true" /></Menu.Trigger>
        <Menu.Portal>
          <Menu.Content className="menu-surface pdf-menu" align="end" sideOffset={6} collisionPadding={10} aria-label={t('files.pdfOptions')}>
            <Menu.RadioGroup value={mode} onValueChange={changeMode} aria-label={t('files.scrollMode')}>
              <PdfMenuChoice value="continuous" disabled={!count}>{t('files.continuous')}</PdfMenuChoice>
              <PdfMenuChoice value="page" disabled={!count}>{t('files.singlePage')}</PdfMenuChoice>
            </Menu.RadioGroup>
            <Menu.Separator className="menu-separator" />
            <Menu.RadioGroup value={scale} onValueChange={changeScale} aria-label={t('files.zoom')}>
              {fitScales.map(item => <PdfMenuChoice key={item.id} value={item.id} disabled={!count}>{item.name}</PdfMenuChoice>)}
            </Menu.RadioGroup>
            <Menu.Sub>
              <Menu.SubTrigger className="menu-item pdf-submenu-trigger" disabled={!count}>
                {t('files.zoom')}<span>{scaleLabel}</span><ChevronRight size={14} aria-hidden="true" />
              </Menu.SubTrigger>
              <Menu.Portal>
                <Menu.SubContent className="menu-surface pdf-menu pdf-submenu" sideOffset={6} collisionPadding={10}>
                  <Menu.Item className="menu-item" onSelect={onZoomOut}><Minus size={16} aria-hidden="true" />{t('files.zoomOut')}</Menu.Item>
                  <Menu.Item className="menu-item" onSelect={onZoomIn}><Plus size={16} aria-hidden="true" />{t('files.zoomIn')}</Menu.Item>
                  <Menu.Separator className="menu-separator" />
                  <Menu.RadioGroup value={scale} onValueChange={changeScale} aria-label={t('files.zoom')}>
                    {zoomLevels.map(level => <PdfMenuChoice key={level} value={level}>{level}%</PdfMenuChoice>)}
                  </Menu.RadioGroup>
                </Menu.SubContent>
              </Menu.Portal>
            </Menu.Sub>
            <Menu.Separator className="menu-separator" />
            <Menu.Item className="menu-item" disabled={!count} onSelect={onToggleOutline}>
              <ListTree size={16} aria-hidden="true" />{t(outlineOpen ? 'files.closeOutline' : 'files.outline')}
            </Menu.Item>
            <Menu.Item className="menu-item" disabled={!count} onSelect={startCapture}><Scan size={16} aria-hidden="true" />{t('files.capture')}</Menu.Item>
            <Menu.Sub>
              <Menu.SubTrigger className="menu-item pdf-submenu-trigger">
                {t('files.pageColors')}<span>{colorLabels[colorMode]}</span><ChevronRight size={14} aria-hidden="true" />
              </Menu.SubTrigger>
              <Menu.Portal>
                <Menu.SubContent className="menu-surface pdf-menu pdf-submenu" sideOffset={6} collisionPadding={10}>
                  <Menu.RadioGroup value={colorMode} onValueChange={changeColors} aria-label={t('files.pageColors')}>
                    {Object.entries(colorLabels).map(([id, label]) => <PdfMenuChoice key={id} value={id}>{label}</PdfMenuChoice>)}
                  </Menu.RadioGroup>
                </Menu.SubContent>
              </Menu.Portal>
            </Menu.Sub>
            <Menu.Separator className="menu-separator" />
            <FileMenuItems url={url} onReload={onReload} onDownload={onDownload}
              downloadDisabled={!count || exporting} onOpenBeside={onOpenBeside} onCloseSplit={onCloseSplit} />
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
    </div>
  </ReaderToolbar>;
}
