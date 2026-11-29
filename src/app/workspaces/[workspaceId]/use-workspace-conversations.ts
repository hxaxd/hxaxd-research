import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useTranslations } from 'use-intl';

import { createConversationDrafts } from '@/app/conversations/components/composer/use-conversation-drafts';
import { maxTextQuotes, type Conversation, type ConversationQuote } from '@/app/conversations/schema';
import { maxImageClips, type ImageClip } from '@/app/files/schema';
import { requestJson } from '@/shared/http/request-json';

import { resolveConversationId, writeWorkbenchLocation } from './workbench-location';

export function useWorkspaceConversations({ workspaceId, initialConversations, initialConversationId, workbenchRef, reveal }: {
  workspaceId: string;
  initialConversations: Conversation[];
  initialConversationId: string | null;
  workbenchRef: RefObject<HTMLElement | null>;
  reveal: (side: 'conversation') => void;
}) {
  const t = useTranslations();
  const [conversations, setConversations] = useState(initialConversations);
  const [conversationId, setConversationId] = useState(() => resolveConversationId(initialConversations, initialConversationId));
  const currentConversation = conversations.find(item => item.id === conversationId);
  const activeConversation = useRef(conversationId);
  const pendingReference = useRef<{ controller: AbortController; id: Promise<string> } | null>(null);
  useEffect(() => () => pendingReference.current?.controller.abort(), []);
  // Only ConversationComposer subscribes to draft changes.
  const [drafts] = useState(createConversationDrafts);

  const activateConversation = useCallback((id: string | null) => {
    activeConversation.current = id;
    setConversationId(id);
  }, []);
  const selectConversation = useCallback((id: string | null) => {
    activateConversation(id);
    writeWorkbenchLocation({ conversation: id });
  }, [activateConversation]);
  const addConversation = useCallback((conversation: Conversation) => {
    setConversations(current => [conversation, ...current]);
  }, []);
  const renameConversation = useCallback(async (name: string) => {
    const renamed = await requestJson<Conversation>(
      `/api/workspaces/${workspaceId}/conversations/${currentConversation!.id}`,
      { method: 'PATCH', body: JSON.stringify({ name }) },
    );
    setConversations(current => current.map(item => item.id === renamed.id ? renamed : item));
  }, [workspaceId, currentConversation]);

  const deleteConversation = useCallback(async (id: string) => {
    await requestJson(`/api/workspaces/${workspaceId}/conversations/${id}`, { method: 'DELETE' });
    const remaining = conversations.filter(item => item.id !== id);
    setConversations(current => current.filter(item => item.id !== id));
    if (activeConversation.current === id) selectConversation(remaining[0]?.id ?? null);
    drafts.clear(id);
  }, [conversations, drafts, selectConversation, workspaceId]);

  const referenceConversation = useCallback(async () => {
    if (!workbenchRef.current) throw new DOMException('Workspace closed', 'AbortError');
    if (activeConversation.current) return activeConversation.current;
    if (pendingReference.current) return pendingReference.current.id;

    const controller = new AbortController();
    const id = requestJson<Conversation>(`/api/workspaces/${workspaceId}/conversations`, {
      method: 'POST', signal: controller.signal,
      body: JSON.stringify({ id: crypto.randomUUID(), name: t('conversations.materialQuestion') }),
    }).then(conversation => {
      controller.signal.throwIfAborted();
      addConversation(conversation);
      if (!activeConversation.current) selectConversation(conversation.id);
      return conversation.id;
    }).finally(() => { pendingReference.current = null; });
    pendingReference.current = { controller, id };
    return id;
  }, [workspaceId, t, addConversation, selectConversation, workbenchRef]);

  const showReferencedDraft = useCallback((id: string) => {
    if (!workbenchRef.current || activeConversation.current !== id) return;
    reveal('conversation');
    if (window.matchMedia('(pointer: fine)').matches) {
      requestAnimationFrame(() => workbenchRef.current?.querySelector<HTMLTextAreaElement>('.composer textarea')?.focus({ preventScroll: true }));
    }
  }, [reveal, workbenchRef]);

  const attachQuote = useCallback(async (quote: ConversationQuote) => {
    const id = await referenceConversation();
    drafts.update(id, current => {
      if (current.quotes.length >= maxTextQuotes) throw new Error(t('errors.quoteCount', {value0: maxTextQuotes}));
      return { ...current, quotes: [...current.quotes, quote] };
    });
    showReferencedDraft(id);
  }, [referenceConversation, drafts, showReferencedDraft, t]);

  const attachImage = useCallback(async (clip: ImageClip) => {
    const id = await referenceConversation();
    drafts.update(id, current => {
      if (current.clips.length >= maxImageClips) throw new Error(t('errors.imageCount', {value0: maxImageClips}));
      return { ...current, clips: [...current.clips, clip] };
    });
    showReferencedDraft(id);
  }, [referenceConversation, drafts, showReferencedDraft, t]);

  return { conversations, conversationId, currentConversation, selectConversation, activateConversation,
    addConversation, renameConversation, deleteConversation, referenceConversation, drafts, attachQuote, attachImage };
}
