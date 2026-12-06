import './ComposerAttachments.css';

import { LoaderCircle, X } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { ImageClip, ReadingContext } from '@/app/files/schema';

import { FileAttachmentChip } from '../FileAttachmentChip';
import { ImageAttachment } from '../ImageAttachment';
import { ComposerPastedChip } from './ComposerPastedChip';
import type { PastedText } from './pasted-text';
import type { PendingUpload } from './use-composer-attachments';

export function ComposerAttachments({ attachments, clips, pastes, pendingUploads, onCancelUpload, onRemoveFile, onRemoveImage,
  onOpenDocument, onRemovePaste, onExpandPaste, canExpandPaste }: {
  attachments: string[];
  clips: ImageClip[];
  pastes: PastedText[];
  pendingUploads: PendingUpload[];
  onCancelUpload: (id: string) => void;
  onRemoveFile: (path: string) => void;
  onRemoveImage: (index: number) => void;
  onOpenDocument: (target: ReadingContext) => void;
  onRemovePaste: (id: string) => void;
  onExpandPaste: (paste: PastedText) => void;
  canExpandPaste: (paste: PastedText) => boolean;
}) {
  const t = useTranslations();
  if (!attachments.length && !clips.length && !pastes.length && !pendingUploads.length) return null;
  return <div className="composer-attachments">
    {!!(attachments.length || pendingUploads.length || pastes.length) && <div className="composer-files" role="group" aria-label={t('conversations.attachments')}>
      {pendingUploads.map(({ id, name }) => <div className="composer-file" data-uploading="true" key={id}>
        <span className="composer-upload" role="status" aria-label={t('conversations.uploadingAttachment', { name })}>
          <LoaderCircle size={14} className="tool-spinner" aria-hidden="true" /><span title={name}>{name}</span>
        </span>
        <Remove label={t('conversations.cancelUpload', { name })} onClick={() => onCancelUpload(id)} />
      </div>)}
      {attachments.map(path => <div className="composer-file" key={path}>
        <FileAttachmentChip path={path} onOpenDocument={onOpenDocument} />
        <Remove label={t('conversations.removeAttachment', { name: path.split('/').at(-1)! })} onClick={() => onRemoveFile(path)} />
      </div>)}
      {pastes.map(paste => <ComposerPastedChip key={paste.id} paste={paste} canExpand={canExpandPaste(paste)}
        onRemove={() => onRemovePaste(paste.id)} onExpand={() => onExpandPaste(paste)} />)}
    </div>}
    {!!clips.length && <div className="composer-clips" role="group" aria-label={t('conversations.pendingImages')}>
      {clips.map((clip, index) => <div className="composer-clip" key={index}>
        <ImageAttachment src={`data:${clip.mimeType ?? 'image/png'};base64,${clip.data}`}
          label={`${clip.name ?? clip.path?.split('/').at(-1) ?? t('conversations.imageNumber', { value0: index + 1 })}${clip.page ? t('files.pageSuffix', { value0: clip.page }) : ''}`} />
        <Remove label={t('conversations.removeImage', { value0: index + 1 })} onClick={() => onRemoveImage(index)} />
      </div>)}
    </div>}
  </div>;
}

function Remove({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="icon-button" aria-label={label} title={label} onClick={onClick}><X size={14} aria-hidden="true" /></button>;
}
