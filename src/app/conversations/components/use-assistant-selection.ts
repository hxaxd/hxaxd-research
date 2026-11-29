import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

import type { AssistantQuote } from '../schema';

export function useAssistantSelection(history: RefObject<HTMLDivElement | null>, onQuote: (quote: AssistantQuote) => Promise<void>) {
  const [selection, setSelection] = useState<AssistantQuote | null>(null);
  const currentSelection = useRef<AssistantQuote | null>(null);
  const updateQuote = useCallback((quote: AssistantQuote | null) => {
    const previous = currentSelection.current;
    if (previous?.text === quote?.text && previous?.messageId === quote?.messageId) return;
    currentSelection.current = quote;
    setSelection(quote);
  }, []);
  const clearQuote = useCallback(() => {
    if (!currentSelection.current) return;
    document.getSelection()?.removeAllRanges();
    updateQuote(null);
  }, [updateQuote]);
  useEffect(() => {
    function updateSelection() {
      const selected = document.getSelection();
      if (!selected?.rangeCount || selected.isCollapsed) {
        updateQuote(null);
        return;
      }
      const node = selected.getRangeAt(0).commonAncestorContainer;
      const parent = node instanceof Element ? node : node.parentElement;
      const reply = parent?.closest<HTMLElement>('[data-reply-id]');
      const messageId = reply?.dataset.replyId;
      const text = messageId && history.current?.contains(reply) ? selected.toString().trim() : '';
      updateQuote(text && messageId ? { text, messageId } : null);
    }
    document.addEventListener('selectionchange', updateSelection);
    document.addEventListener('pointerup', updateSelection);
    window.addEventListener('blur', clearQuote);
    return () => {
      document.removeEventListener('selectionchange', updateSelection);
      document.removeEventListener('pointerup', updateSelection);
      window.removeEventListener('blur', clearQuote);
    };
  }, [history, updateQuote, clearQuote]);

  async function attachQuote(quote: AssistantQuote) {
    await onQuote(quote);
    if (currentSelection.current === quote) clearQuote();
  }

  return { selection, clearQuote, attachQuote };
}
