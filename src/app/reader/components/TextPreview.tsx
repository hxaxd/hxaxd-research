'use client';

import { useTranslations } from 'use-intl';

import { memo, useMemo } from 'react';
import { defaultUrlTransform } from 'streamdown';

import { Markdown } from '@/shared/ui/Markdown';

import type { TextFile, ReadingContext } from '@/app/files/schema';
import { resolveWorkspaceLink } from '../workspace-link';

export const TextPreview = memo(function TextPreview({ file, workspaceId, path, onOpenDocument }: { file: TextFile } & (
  { workspaceId: string; path: string; onOpenDocument: (target: ReadingContext) => void } |
  { workspaceId?: never; path?: never; onOpenDocument?: never }
)) {
  const t = useTranslations();
  const markdown = useMemo(() => {
    if (!workspaceId || !path || !onOpenDocument) return null;
    const base = `http://workspace.local/api/workspaces/${workspaceId}/preview/${path.split('/').map(encodeURIComponent).join('/')}`;
    return {
      urlTransform: (url, key, node) => {
        const safe = defaultUrlTransform(url, key, node);
        if (!safe || /^(?:[a-z][a-z\d+.-]*:|#|\/\/)/i.test(safe)) return safe;
        const target = new URL(safe, base);
        return `${target.pathname}${target.search}${target.hash}`;
      },
      components: { a: ({ href, children }) => {
        const target = href && resolveWorkspaceLink(href, workspaceId, window.location.origin);
        if (!target) return <a href={href} target={href?.startsWith('http') ? '_blank' : undefined} rel="noreferrer">{children}</a>;
        const query = new URLSearchParams({ file: target.path });
        if (target.page !== undefined) query.set('page', String(target.page));
        if (target.mode) query.set('mode', target.mode);
        return <a href={`/workspaces/${workspaceId}?${query}`} onClick={event => {
          if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          onOpenDocument(target);
        }}>{children}</a>;
      } },
    } satisfies Pick<Parameters<typeof Markdown>[0], 'urlTransform' | 'components'>;
  }, [workspaceId, path, onOpenDocument]);
  return (
    <div className={markdown ? 'document-markdown markdown' : 'text-preview'}>
      {file.truncated && <p className="preview-notice">{t('files.truncated')}</p>}
      {markdown ? (
        <Markdown {...markdown}>{file.text}</Markdown>
      ) : <pre>{file.text}</pre>}
    </div>
  );
});
