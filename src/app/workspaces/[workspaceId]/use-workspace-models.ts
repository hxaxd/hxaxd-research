import { useCallback, useEffect, useRef, useState } from 'react';
import { z } from 'zod';

import { modelsChangedEvent } from '@/app/models/components/model-events';
import { thinkingLevelSchema, type ConfiguredModel, type ModelCatalog, type ThinkingLevel } from '@/app/models/schema';
import { requestJson } from '@/shared/http/request-json';

export function useWorkspaceModels() {
  const [models, setModels] = useState<ConfiguredModel[]>([]);
  const [model, setModel] = useState('');
  const [modelError, setModelError] = useState('');
  const [modelIssues, setModelIssues] = useState<ModelCatalog['issues']>([]);
  const [thinkingPreferences, setThinkingPreferences] = useState<Record<string, ThinkingLevel>>(() => {
    try { return z.record(z.string(), thinkingLevelSchema).parse(JSON.parse(localStorage.getItem('research-thinking-levels') ?? '{}')); }
    catch { return {}; }
  });
  const levels = models.find(item => item.id === model)?.thinkingLevels ?? [];
  const thinking = levels.includes(thinkingPreferences[model]) ? thinkingPreferences[model] : levels.includes('medium') ? 'medium' : levels[0];
  const selectThinking = useCallback((value: ThinkingLevel) => {
    const next = { ...thinkingPreferences, [model]: value };
    setThinkingPreferences(next);
    try { localStorage.setItem('research-thinking-levels', JSON.stringify(next)); } catch { /* Storage is optional. */ }
  }, [model, thinkingPreferences]);

  const modelsRequest = useRef<AbortController | null>(null);
  useEffect(() => {
    async function refreshModels(refresh = false) {
      modelsRequest.current?.abort();
      const controller = new AbortController();
      modelsRequest.current = controller;
      const { signal } = controller;
      try {
        const next = await requestJson<ModelCatalog>('/api/models', {
          signal, headers: refresh ? { 'Cache-Control': 'no-cache' } : undefined,
        });
        if (signal.aborted) return;
        const saved = localStorage.getItem('research-model');
        setModels(next.models);
        setModelIssues(next.issues);
        setModel(current => next.models.find(model => model.id === current)?.id
          ?? next.models.find(model => model.id === saved)?.id ?? next.models[0]?.id ?? '');
        setModelError('');
      } catch (error) {
        if (signal.aborted) return;
        setModels([]);
        setModelIssues([]);
        setModel('');
        setModelError((error as Error).message);
      } finally {
        if (modelsRequest.current === controller) modelsRequest.current = null;
      }
    }

    const changed = () => void refreshModels(true);
    window.addEventListener(modelsChangedEvent, changed);
    void refreshModels();
    return () => {
      window.removeEventListener(modelsChangedEvent, changed);
      modelsRequest.current?.abort();
    };
  }, []);

  const selectModel = useCallback((id: string) => {
    setModel(id);
    localStorage.setItem('research-model', id);
  }, []);

  return { models, model, modelError, modelIssues, thinking, selectModel, selectThinking };
}
