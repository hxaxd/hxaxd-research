import { Columns2, PanelRightClose, RefreshCw, X } from 'lucide-react';
import type { ReactElement } from 'react';
import { useTranslations } from 'use-intl';

import { ContextMenu, ContextMenuItem, ContextMenuSeparator } from '@/shared/ui/ContextMenu';

import { CopyFilePathItem, DownloadFileItem } from '../FilePathMenuItems';

export function EditorTabContextMenu({ trigger, workspaceId, path, count, index, onClose, onCloseOthers, onCloseRight,
  onCloseAll, onOpenBeside, onCloseSplit, onReload }: {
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
    <CopyFilePathItem path={path} />
    <DownloadFileItem workspaceId={workspaceId} path={path} />
  </ContextMenu>;
}
