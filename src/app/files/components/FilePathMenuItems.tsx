import { Copy, Download } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { ContextMenuItem, copyToClipboard } from '@/shared/ui/ContextMenu';

export function CopyFilePathItem({ path }: { path: string }) {
  const t = useTranslations();
  return <ContextMenuItem onSelect={() => void copyToClipboard(path, t('files.pathCopied'), t('common.copyFailed'))}>
    <Copy size={15} aria-hidden="true" />{t('files.copyPath')}
  </ContextMenuItem>;
}

export function DownloadFileItem({ workspaceId, path }: { workspaceId: string; path: string }) {
  const t = useTranslations();
  return <ContextMenuItem asChild>
    <a href={`/api/workspaces/${workspaceId}/file?path=${encodeURIComponent(path)}&download=1`} download>
      <Download size={15} aria-hidden="true" />{t('common.download')}
    </a>
  </ContextMenuItem>;
}
