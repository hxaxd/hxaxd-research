import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import { attachWorkspaceFile } from './components/composer/attach-workspace-file';
import { createConversationDrafts } from './components/composer/use-conversation-drafts';
import { maxTextQuotes, type Conversation, type ConversationQuote, type ConversationSnapshot, type WorkspaceConversationEvent } from './schema';
import { maxFileAttachments, maxImageClips, type ImageClip } from '@/app/files/schema';
import { requestJson } from '@/shared/http/request-json';

import { isRunning, summarizeTasks } from './task-status';
import { useMessageDelivery } from './components/use-message-delivery';
import { useConversationList } from './use-conversation-list';
import { resolveConversationId, writeWorkbenchLocation } from '@/app/workspaces/workbench-location';

export function useWorkspaceConversations({ workspaceId, initialConversations, initialConversationId, workbenchRef, reveal, conversationVisible }: {
  workspaceId: string;
  conversationVisible: boolean;
  initialConversations: Conversation[];
  initialConversationId: string | null;
  workbenchRef: RefObject<HTMLElement | null>;
  reveal: (side: 'conversation') => void;
}) {
  const t = useTranslations();
  const delivery = useMessageDelivery();
  const [tasksOpen, setTasksOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const createConversation = useCallback(() => setCreating(true), []);
  const [conversationId, setConversationId] = useState(() => resolveConversationId(initialConversations, initialConversationId));
  const { conversations, unreadIds, update } = useConversationList(initialConversations, conversationVisible && !tasksOpen ? conversationId : null);
  const currentConversation = conversations.find(item => item.id === conversationId);
  const activeConversation = useRef(conversationId);
  const pendingReference = useRef<{ controller: AbortController; id: Promise<string> } | null>(null);
  useEffect(() => () => pendingReference.current?.controller.abort(), []);
  const [drafts] = useState(createConversationDrafts);

  const activateConversation = useCallback((id: string | null) => {
    activeConversation.current = id;
    setConversationId(id);
  }, []);
  const selectConversation = useCallback((id: string | null) => {
    activateConversation(id);
    writeWorkbenchLocation({ conversation: id });
  }, [activateConversation]);
  const addConversation = useCallback((conversation: Conversation) => update({ conversation }), [update]);
  const renameConversation = useCallback(async (id: string, name: string) => {
    const renamed = await requestJson<Conversation>(
      `/api/workspaces/${workspaceId}/conversations/${id}`,
      { method: 'PATCH', body: JSON.stringify({ name }) },
    );
    update({ conversation: renamed });
  }, [workspaceId, update]);

  function onConversationEvent(event: WorkspaceConversationEvent) {
    update(event);
    if ('removed' in event) {
      drafts.clear(event.conversationId);
      if (activeConversation.current === event.conversationId)
        selectConversation(conversations.find(item => item.id !== event.conversationId)?.id ?? null);
    }
    if ('conversations' in event) {
      const ids = new Set(event.conversations.map(item => item.id));
      for (const item of conversations) if (!ids.has(item.id)) drafts.clear(item.id);
      if (activeConversation.current && !ids.has(activeConversation.current))
        selectConversation(event.conversations.at(0)?.id ?? null);
    }
  }

  async function deleteConversation(id: string) {
    await requestJson(`/api/workspaces/${workspaceId}/conversations/${id}`, { method: 'DELETE' });
    onConversationEvent({ conversationId: id, removed: true });
  }

  async function stopConversation(id: string) {
    const url = `/api/workspaces/${workspaceId}/conversations/${id}`;
    const { run, compacting } = await requestJson<ConversationSnapshot>(url);
    if (!compacting && isRunning(run))
      await requestJson(`${url}/stop`, { method: 'POST', body: JSON.stringify({ id: run.id }) });
  }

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
    setTasksOpen(false);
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

  const attachFile = useCallback(async (path: string) => {
    try {
      const id = await referenceConversation();
      if (!attachWorkspaceFile(drafts, id, path)) toast.error(t('errors.attachmentCount', { value0: maxFileAttachments }));
      showReferencedDraft(id);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) toast.error((error as Error).message);
    }
  }, [referenceConversation, drafts, showReferencedDraft, t]);

  function openTask(id: string) {
    selectConversation(id);
    setTasksOpen(false);
  }

  function onCreated(conversation: Conversation) {
    addConversation(conversation);
    openTask(conversation.id);
    reveal('conversation');
  }

  const otherTasks = conversations.filter(item => item.id !== conversationId);
  return { conversations, conversationId, currentConversation, activateConversation, delivery, otherTasks,
    workspaceStatus: summarizeTasks(conversations, unreadIds), creating, setCreating, createConversation,
    tasksOpen, setTasksOpen, openTask, onCreated,
    renameConversation, deleteConversation, stopConversation, onConversationEvent, unreadIds,
    referenceConversation, drafts, attachQuote, attachImage, attachFile };
}

export type WorkspaceConversations = ReturnType<typeof useWorkspaceConversations>;
