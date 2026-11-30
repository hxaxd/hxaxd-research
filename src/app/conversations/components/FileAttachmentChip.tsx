import './FileAttachmentChip.css';

import { FileTypeIcon } from '@/app/files/file-icon';
import type { ReadingContext } from '@/app/files/schema';

import { DocumentContextMenu } from './DocumentContextMenu';

export function FileAttachmentChip({ path, onOpenDocument, onOpenBeside }: {
  path: string;
  onOpenDocument: (target: ReadingContext) => void;
  onOpenBeside?: (target: ReadingContext) => void;
}) {
  const name = path.split('/').at(-1)!;
  return <DocumentContextMenu target={{ path }} onOpenDocument={onOpenDocument} onOpenBeside={onOpenBeside}
    trigger={<button className="file-attachment-chip" type="button" title={path} onClick={() => onOpenDocument({ path })}>
      <FileTypeIcon name={name} /><span>{name}</span>
    </button>} />;
}
