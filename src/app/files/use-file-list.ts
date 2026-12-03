import { useEffect, useState } from 'react';

import { requestJson } from '@/shared/http/request-json';

import type { FileEntry } from './schema';

export function useFileList(workspaceId: string, params: Record<string, string>, revision: number, enabled = true) {
  const url = `/api/workspaces/${workspaceId}/files?${new URLSearchParams(params)}`;
  const [result, setResult] = useState<{ url: string; files: FileEntry[] | null; error: string } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void requestJson<FileEntry[]>(url, { signal: controller.signal })
      .then(files => { if (!controller.signal.aborted) setResult({ url, files, error: '' }); })
      .catch(error => { if (!controller.signal.aborted) setResult({ url, files: null, error: error.message }); });
    return () => controller.abort();
  }, [url, revision, enabled]);
  return enabled && result?.url === url ? result : { files: null, error: '' };
}
