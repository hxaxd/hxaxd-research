import { maxFileAttachments } from '@/app/files/schema';

import type { ConversationDrafts } from './use-conversation-drafts';

export function attachWorkspaceFile(drafts: ConversationDrafts, id: string, path: string) {
  const draft = drafts.get(id);
  if (draft.attachments.includes(path)) return true;
  if (draft.attachments.length >= maxFileAttachments) return false;
  drafts.update(id, current => ({ ...current, attachments: [...current.attachments, path] }));
  return true;
}
