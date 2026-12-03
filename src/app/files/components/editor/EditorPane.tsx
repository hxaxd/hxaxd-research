'use client';

import './EditorPane.css';

import { Columns2, X } from 'lucide-react';
import { memo, useCallback, useEffect, useId, useRef, useState, type ReactNode, type Ref } from 'react';
import { useTranslations } from 'use-intl';

import { FileTypeIcon } from '../../file-icon';
import type { EditorGroup, EditorGroupId } from '../../editor-layout';
import type { ImageClip, PdfPageRequest, ReadingContext, TextQuote, ViewMode } from '../../schema';
import { EditorBreadcrumb } from './EditorBreadcrumb';
import type { EditorLaunchActions } from './EditorLaunchpad';
import { useEditorDrop, type PlaceEditorTab } from './use-editor-drop';
import { EditorTabContextMenu, EditorTabTouchMenu } from './EditorTabContextMenu';
import { FilePreview, FilePreviewControls } from './FilePreview';
import { ReaderToolbarProvider } from './ReaderToolbar';
import type { TextEditHandle } from './TextEditor';

export const EditorPane = memo(function EditorPane({
  workspaceId, id, group, focused, hidden, compact, split, stacked, mobileTools, leading, trailing, revision, pageRequest,
  onFocus, onSwitch, onOpen, onOpenBeside, onClose, onCloseOthers, onCloseRight, onCloseAll, onCloseSplit, onMode, onPage, onReload, onCapture, onQuote, editRef, guard,
  onPlaceTab, onRevealInTree, onReopenClosed, hasClosedTabs, onToggleFocus, launch, listRevision,
}: {
  workspaceId: string;
  id: EditorGroupId;
  group: EditorGroup;
  focused: boolean;
  hidden: boolean;
  compact: boolean;
  split: boolean;
  stacked: boolean;
  mobileTools: HTMLElement | null;
  leading?: ReactNode;
  trailing?: ReactNode;
  revision: number;
  pageRequest: PdfPageRequest | null;
  onFocus: (group: EditorGroupId) => void;
  onSwitch: () => void;
  onOpen: (reading: ReadingContext, group: EditorGroupId) => void;
  onOpenBeside: (reading: ReadingContext) => void;
  onClose: (group: EditorGroupId, path: string) => void;
  onCloseOthers: (group: EditorGroupId, path: string) => void;
  onCloseRight: (group: EditorGroupId, path: string) => void;
  onCloseAll: (group: EditorGroupId) => void;
  onCloseSplit: () => void;
  onMode: (group: EditorGroupId, path: string, mode: ViewMode) => void;
  onPage: (group: EditorGroupId, path: string, page: number, request?: PdfPageRequest) => void;
  onReload: (path: string) => void;
  onPlaceTab: PlaceEditorTab;
  onRevealInTree: (path: string) => void;
  onReopenClosed: () => void;
  hasClosedTabs: boolean;
  onToggleFocus?: () => void;
  launch: EditorLaunchActions;
  listRevision: number;
  onCapture: (clip: ImageClip) => Promise<void>;
  onQuote: (quote: TextQuote) => Promise<void>;
  editRef: Ref<TextEditHandle>;
  guard: (groups: EditorGroupId[], action: () => void) => void;
}) {
  const t = useTranslations();
  const domId = useId();
  const selected = useRef<HTMLButtonElement>(null);
  const [groupTools, setGroupTools] = useState<HTMLDivElement | null>(null);
  const tab = group.tabs.find(item => item.path === group.activePath);
  const path = tab?.path ?? null;
  const [dirtyPath, setDirtyPath] = useState<string | null>(null);
  const changeDirty = useCallback((dirty: boolean) => setDirtyPath(dirty ? path : null), [path]);
  const guardExit = useCallback((exit: () => void) => guard([id], exit), [guard, id]);
  const mode = tab?.mode ?? 'preview';
  const focus = useCallback(() => onFocus(id), [id, onFocus]);
  const open = useCallback((reading: ReadingContext) => onOpen(reading, id), [id, onOpen]);
  const beside = useCallback(() => { if (tab) onOpenBeside(tab); }, [tab, onOpenBeside]);
  const reload = useCallback(() => { if (path) onReload(path); }, [path, onReload]);
  const changeMode = useCallback((value: ViewMode) => { if (path) onMode(id, path, value); }, [id, path, onMode]);
  const changePage = useCallback((page: number, request?: PdfPageRequest) => {
    if (path) onPage(id, path, page, request);
  }, [id, path, onPage]);
  useEffect(() => {
    if (hidden) return;
    const element = selected.current;
    const strip = element?.closest('.editor-tabs');
    if (!strip || !element) return;
    const { left, right } = element.getBoundingClientRect();
    const visible = strip.getBoundingClientRect();
    if (left < visible.left) strip.scrollLeft += left - visible.left;
    else if (right > visible.right) strip.scrollLeft += right - visible.right;
  }, [path, hidden, compact]);

  const drop = useEditorDrop({ id, group, split, onPlaceTab, onDropFile: (path, to) => onOpen({ path }, to) });
  const showTouchMenu = !compact || group.tabs.length > 1;
  const label = t(id === 'primary' ? 'files.primaryGroup' : 'files.secondaryGroup');
  const switchLabel = t(id === 'primary' ? 'files.switchToSecondary' : 'files.switchToPrimary');
  const showTabs = compact ? group.tabs.length > 1 || !!dirtyPath : !!group.tabs.length;
  return <section className="editor-pane" data-group={id} data-focused={focused} hidden={hidden}
    aria-label={label} onPointerDown={focus} onFocus={focus} {...drop.pane}>
    {drop.zone && <div className="editor-drop-zone" data-zone={drop.zone} aria-hidden="true" />}
    <ReaderToolbarProvider value={compact ? (focused ? mobileTools : null) : groupTools}>
      {(showTabs || stacked || leading || trailing) && <div className="editor-pane-header" data-bare={!showTabs && !stacked ? true : undefined}>
        {leading && <div className="editor-pane-leading">{leading}</div>}
        {showTabs && <div className="editor-tabs" role="tablist" aria-label={label}
          onWheel={event => {
            const el = event.currentTarget;
            if (el.scrollWidth > el.clientWidth && Math.abs(event.deltaY) > Math.abs(event.deltaX)) el.scrollLeft += event.deltaY;
          }}
          onDoubleClick={event => {
            if (event.target === event.currentTarget || (event.target as Element).closest('[role="tab"]')) onToggleFocus?.();
          }} onKeyDown={event => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) || (event.target as HTMLElement).role !== 'tab') return;
          const index = group.tabs.findIndex(item => item.path === path);
          const last = group.tabs.length - 1;
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? last
            : (index + (event.key === 'ArrowRight' ? 1 : last)) % group.tabs.length;
          event.preventDefault();
          open({ path: group.tabs[next].path });
          document.getElementById(`${domId}-tab-${next}`)?.focus({ preventScroll: true });
        }}>
          {group.tabs.map((item, index) => {
            const name = item.path.split('/').pop()!;
            const active = item.path === path;
            return <EditorTabContextMenu key={item.path} workspaceId={workspaceId} path={item.path} count={group.tabs.length} index={index}
              onClose={() => onClose(id, item.path)} onCloseOthers={() => onCloseOthers(id, item.path)}
              onCloseRight={() => onCloseRight(id, item.path)} onCloseAll={() => onCloseAll(id)}
              onOpenBeside={compact ? undefined : () => onOpenBeside(item)} onCloseSplit={!compact && split ? onCloseSplit : undefined}
              onReload={() => onReload(item.path)} onReveal={() => onRevealInTree(item.path)} onReopenClosed={onReopenClosed}
              hasClosedTabs={hasClosedTabs} trigger={<div className="editor-tab" data-active={active} {...drop.tab(item.path, index)}
              onMouseDown={event => { if (event.button === 1) event.preventDefault(); }}
              onAuxClick={event => { if (event.button === 1) { event.preventDefault(); onClose(id, item.path); } }}>
              <button type="button" role="tab" id={`${domId}-tab-${index}`} aria-controls={`${domId}-document`} aria-selected={active}
                ref={active ? selected : undefined} tabIndex={active ? 0 : -1} title={item.path} onClick={() => open({ path: item.path })}>
                <FileTypeIcon name={name} size={15} /><span>{name}</span>
                {item.path === dirtyPath && <i className="editor-tab-dirty" role="img" aria-label={t('files.unsavedChanges')} title={t('files.unsavedChanges')} />}
              </button>
              <button className="icon-button editor-tab-close" type="button" aria-label={t('files.closeTab', { value0: name })}
                title={t('files.closeTab', { value0: name })} onClick={() => {
                  onClose(id, item.path);
                  if (active) requestAnimationFrame(() => selected.current?.focus({ preventScroll: true }));
                }}><X size={14} aria-hidden="true" /></button>
              {showTouchMenu && <EditorTabTouchMenu index={index} count={group.tabs.length} hasClosedTabs={hasClosedTabs}
                onReorder={next => onPlaceTab(id, item.path, id, next)} onReveal={() => onRevealInTree(item.path)}
                onMove={split || group.tabs.length > 1 ? () => onPlaceTab(id, item.path, id === 'primary' ? 'secondary' : 'primary', undefined, !split) : undefined}
                onReopenClosed={onReopenClosed} onToggleFocus={onToggleFocus} />}
            </div>} />;
          })}
        </div>}
        {!compact && path && <div className="editor-controls">
          <FilePreviewControls workspaceId={workspaceId} path={path} mode={mode} onModeChange={changeMode}
            onReload={reload} toolbarRef={setGroupTools} onOpenBeside={beside} onCloseSplit={split ? onCloseSplit : undefined} />
          {!split && id === 'primary' && <button type="button" className="icon-button" aria-label={t('files.splitRight')}
            title={t('files.splitRight')} onClick={beside}><Columns2 size={16} aria-hidden="true" /></button>}
        </div>}
        {stacked && <button type="button" className="icon-button editor-group-switch" aria-label={switchLabel} title={switchLabel}
          onClick={onSwitch}><Columns2 size={17} aria-hidden="true" /></button>}
        {trailing && <div className="editor-pane-trailing">{trailing}</div>}
      </div>}
      {path && <EditorBreadcrumb workspaceId={workspaceId} path={path} revision={listRevision}
        onOpen={path => open({ path })} onReveal={onRevealInTree} />}
      <div className="editor-document" id={`${domId}-document`} role={showTabs ? 'tabpanel' : undefined}
        aria-labelledby={showTabs ? `${domId}-tab-${group.tabs.findIndex(item => item.path === path)}` : undefined}>
        <FilePreview key={path} editRef={editRef} guardExit={guardExit} onDirtyChange={changeDirty} workspaceId={workspaceId} path={path} mode={mode} initialPage={tab?.page} pageRequest={pageRequest}
          revision={revision} onReload={reload} onPageChange={changePage} onOpenDocument={open} onFocus={focus}
          launch={launch} onCapture={onCapture} onQuote={onQuote} onOpenBeside={beside} onCloseSplit={split ? onCloseSplit : undefined} />
      </div>
    </ReaderToolbarProvider>
  </section>;
});
