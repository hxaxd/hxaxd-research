'use client';

import * as Menu from '@radix-ui/react-dropdown-menu';
import { Columns2, Download, PanelRightClose, RefreshCw } from 'lucide-react';
import { useTranslations } from 'use-intl';

export function FileMenuItems({ url, onReload, onDownload, downloadDisabled, onOpenBeside, onCloseSplit }: {
  url: string;
  onReload: () => void;
  onDownload?: () => void;
  downloadDisabled?: boolean;
  onOpenBeside?: () => void;
  onCloseSplit?: () => void;
}) {
  const t = useTranslations();
  const downloadLabel = <><Download size={16} aria-hidden="true" />{t('files.download')}</>;
  return <>
    {onOpenBeside && <Menu.Item className="menu-item" onSelect={onOpenBeside}>
      <Columns2 size={16} aria-hidden="true" />{t('files.openBeside')}
    </Menu.Item>}
    {onCloseSplit && <Menu.Item className="menu-item" onSelect={onCloseSplit}>
      <PanelRightClose size={16} aria-hidden="true" />{t('files.closeSplit')}
    </Menu.Item>}
    <Menu.Item className="menu-item" onSelect={onReload}>
      <RefreshCw size={16} aria-hidden="true" />{t('files.reload')}
    </Menu.Item>
    {onDownload ? <Menu.Item className="menu-item" disabled={downloadDisabled} onSelect={onDownload}>
      {downloadLabel}
    </Menu.Item> : <Menu.Item className="menu-item" asChild>
      <a href={`${url}&download=1`}>{downloadLabel}</a>
    </Menu.Item>}
  </>;
}
