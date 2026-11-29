import './ComposerAttachments.css';

import { Paperclip, X } from 'lucide-react';
import { useRef } from 'react';
import { useTranslations } from 'use-intl';

import type { ImageClip, ReadingContext } from '@/app/files/schema';

import { FileAttachmentChip } from '../FileAttachmentChip';
import { ImageAttachment } from '../ImageAttachment';

export function AttachmentPicker({ disabled, onFiles }: { disabled: boolean; onFiles: (files: File[]) => void }) {
  const t = useTranslations('conversations');
  const input = useRef<HTMLInputElement>(null);
  const label = t('addAttachment');
  return <>
    <button type="button" className="icon-button attachment-picker" aria-label={label} title={label}
      disabled={disabled} onClick={() => input.current!.click()}><Paperclip size={18} aria-hidden="true" /></button>
    <input ref={input} type="file" multiple hidden onChange={event => {
      onFiles(Array.from(event.currentTarget.files ?? []));
      event.currentTarget.value = '';
    }} />
  </>;
}

export function ComposerAttachments({ attachments, clips, onRemoveFile, onRemoveImage, onOpenDocument }: {
  attachments: string[];
  clips: ImageClip[];
  onRemoveFile: (path: string) => void;
  onRemoveImage: (index: number) => void;
  onOpenDocument: (target: ReadingContext) => void;
}) {
  const t = useTranslations();
  if (!attachments.length && !clips.length) return null;
  return <div className="composer-attachments">
    {!!attachments.length && <div className="composer-files" role="group" aria-label={t('conversations.attachments')}>
      {attachments.map(path => <div className="composer-file" key={path}>
        <FileAttachmentChip path={path} onOpenDocument={onOpenDocument} />
        <button type="button" className="icon-button" aria-label={t('conversations.removeAttachment', { name: path.split('/').at(-1)! })}
          onClick={() => onRemoveFile(path)}><X size={14} aria-hidden="true" /></button>
      </div>)}
    </div>}
    {!!clips.length && <div className="composer-clips" role="group" aria-label={t('conversations.pendingImages')}>
      {clips.map((clip, index) => <div className="composer-clip" key={index}>
        <ImageAttachment src={`data:${clip.mimeType ?? 'image/png'};base64,${clip.data}`}
          label={`${clip.name ?? clip.path?.split('/').at(-1) ?? t('conversations.imageNumber', { value0: index + 1 })}${clip.page ? t('files.pageSuffix', { value0: clip.page }) : ''}`} />
        <button type="button" className="icon-button" aria-label={t('conversations.removeImage', { value0: index + 1 })}
          onClick={() => onRemoveImage(index)}><X size={16} aria-hidden="true" /></button>
      </div>)}
    </div>}
  </div>;
}
