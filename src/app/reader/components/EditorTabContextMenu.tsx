import * as Menu from '@radix-ui/react-dropdown-menu';
import { ArrowLeft, ArrowRight, Columns2, Ellipsis, LocateFixed, Maximize, PanelRightClose, RefreshCw, RotateCcw, X } from 'lucide-react';
import type { ReactElement } from 'react';
import { useTranslations } from 'use-intl';

import { ContextMenu, ContextMenuItem, ContextMenuSeparator } from '@/shared/ui/ContextMenu';

import { CopyFilePathItem, DownloadFileItem } from '@/app/files/components/FilePathMenuItems';

export function EditorTabContextMenu({ trigger, workspaceId, path, count, index, onClose, onCloseOthers, onCloseRight,
  onCloseAll, onOpenBeside, onCloseSplit, onReload, onReveal, onReopenClosed, hasClosedTabs }: {
  trigger: ReactElement;
  workspaceId: string;
  path: string;
  count: number;
  index: number;
  onClose: () => void;
  onCloseOthers: () => void;
  onCloseRight: () => void;
  onCloseAll: () => void;
  onOpenBeside?: () => void;
  onCloseSplit?: () => void;
  onReload: () => void;
  onReveal: () => void;
  onReopenClosed: () => void;
  hasClosedTabs: boolean;
}) {
  const t = useTranslations();
  return <ContextMenu trigger={trigger}>
    <ContextMenuItem onSelect={onClose}><X size={15} aria-hidden="true" />{t('common.close')}</ContextMenuItem>
    <ContextMenuItem disabled={count <= 1} onSelect={onCloseOthers}><X size={15} aria-hidden="true" />{t('files.closeOtherTabs')}</ContextMenuItem>
    <ContextMenuItem disabled={index === count - 1} onSelect={onCloseRight}><X size={15} aria-hidden="true" />{t('files.closeTabsToRight')}</ContextMenuItem>
    <ContextMenuItem disabled={count <= 1} onSelect={onCloseAll}><X size={15} aria-hidden="true" />{t('files.closeAllTabs')}</ContextMenuItem>
    <ContextMenuSeparator />
    {onOpenBeside && <ContextMenuItem onSelect={onOpenBeside}>
      <Columns2 size={15} aria-hidden="true" />{t('files.openBeside')}
    </ContextMenuItem>}
    {onCloseSplit && <ContextMenuItem onSelect={onCloseSplit}>
      <PanelRightClose size={15} aria-hidden="true" />{t('files.closeSplitView')}</ContextMenuItem>}
    <ContextMenuItem onSelect={onReload}><RefreshCw size={15} aria-hidden="true" />{t('files.reloadFromDisk')}</ContextMenuItem>
    <ContextMenuItem onSelect={onReveal}><LocateFixed size={15} aria-hidden="true" />{t('files.revealInTree')}</ContextMenuItem>
    <ContextMenuItem onSelect={onReopenClosed} disabled={!hasClosedTabs}><RotateCcw size={15} aria-hidden="true" />{t('commands.reopenTab')}</ContextMenuItem>
    <CopyFilePathItem path={path} />
    <DownloadFileItem workspaceId={workspaceId} path={path} />
  </ContextMenu>;
}

export function EditorTabTouchMenu({ index, count, onReorder, onMove, onReveal, onToggleFocus, onReopenClosed, hasClosedTabs }: {
  index: number; count: number; onReorder: (index: number) => void; onMove?: () => void; onReveal: () => void;
  onToggleFocus?: () => void; onReopenClosed: () => void; hasClosedTabs: boolean;
}) {
  const t = useTranslations();
  return <Menu.Root modal={false}>
    <Menu.Trigger className="icon-button editor-tab-touch-menu" aria-label={t('files.tabActions')} title={t('files.tabActions')}>
      <Ellipsis size={16} aria-hidden="true" />
    </Menu.Trigger>
    <Menu.Portal><Menu.Content className="menu-surface" align="start" sideOffset={4}>
      <Menu.Item className="menu-item" disabled={index === 0} onSelect={() => onReorder(index - 1)}><ArrowLeft size={15} />{t('files.tabEarlier')}</Menu.Item>
      <Menu.Item className="menu-item" disabled={index === count - 1} onSelect={() => onReorder(index + 1)}><ArrowRight size={15} />{t('files.tabLater')}</Menu.Item>
      {onMove && <Menu.Item className="menu-item" onSelect={onMove}><Columns2 size={15} />{t('files.moveTabToOtherGroup')}</Menu.Item>}
      {onToggleFocus && <Menu.Item className="menu-item" onSelect={onToggleFocus}><Maximize size={15} />{t('commands.zen')}</Menu.Item>}
      <Menu.Item className="menu-item" onSelect={onReveal}><LocateFixed size={15} />{t('files.revealInTree')}</Menu.Item>
      <Menu.Item className="menu-item" disabled={!hasClosedTabs} onSelect={onReopenClosed}><RotateCcw size={15} />{t('commands.reopenTab')}</Menu.Item>
    </Menu.Content></Menu.Portal>
  </Menu.Root>;
}
