import './FileAttachmentChip.css';

import { FileTypeIcon } from '@/app/files/file-icon';
import type { ReadingContext } from '@/app/files/schema';

export function FileAttachmentChip({ path, onOpenDocument }: {
  path: string;
  onOpenDocument: (target: ReadingContext) => void;
}) {
  const name = path.split('/').at(-1)!;
  return <button className="file-attachment-chip" type="button" title={path} onClick={() => onOpenDocument({ path })}>
    <FileTypeIcon name={name} /><span>{name}</span>
  </button>;
}
