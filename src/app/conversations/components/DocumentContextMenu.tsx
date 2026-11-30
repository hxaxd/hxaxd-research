import { Columns2, FileText } from 'lucide-react';
import type { ReactElement } from 'react';
import { useTranslations } from 'use-intl';

import { CopyFilePathItem } from '@/app/files/components/FilePathMenuItems';
import type { ReadingContext } from '@/app/files/schema';
import { ContextMenu, ContextMenuItem } from '@/shared/ui/ContextMenu';

export function DocumentContextMenu({ trigger, target, onOpenDocument, onOpenBeside }: {
  trigger: ReactElement;
  target: ReadingContext;
  onOpenDocument: (target: ReadingContext) => void;
  onOpenBeside?: (target: ReadingContext) => void;
}) {
  const t = useTranslations();
  return <ContextMenu trigger={trigger} allowNativeSelection>
    <ContextMenuItem onSelect={() => onOpenDocument(target)}><FileText size={15} aria-hidden="true" />{t('files.open')}</ContextMenuItem>
    {onOpenBeside && <ContextMenuItem onSelect={() => onOpenBeside(target)}>
      <Columns2 size={15} aria-hidden="true" />{t('files.openBeside')}
    </ContextMenuItem>}
    <CopyFilePathItem path={target.path} />
  </ContextMenu>;
}
