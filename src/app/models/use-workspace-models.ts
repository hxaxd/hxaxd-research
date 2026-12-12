import { useCallback, useEffect, useRef, useState } from 'react';
import { z } from 'zod';

import { parsePreference, readPreference, rememberPreference } from '@/app/settings/browser-preferences';
import { modelsChangedEvent } from './components/model-events';
import { thinkingLevelSchema, type ConfiguredModel, type ModelCatalog, type ThinkingLevel } from './schema';
import { requestJson } from '@/shared/http/request-json';

const thinkingPreferencesSchema = z.record(z.string(), thinkingLevelSchema);

export function useWorkspaceModels() {
  const [models, setModels] = useState<ConfiguredModel[]>([]);
  const [model, setModel] = useState('');
  const [modelError, setModelError] = useState('');
  const [modelIssues, setModelIssues] = useState<ModelCatalog['issues']>([]);
  const [thinkingPreferences, setThinkingPreferences] = useState<Record<string, ThinkingLevel>>(() =>
    thinkingPreferencesSchema.safeParse(parsePreference(readPreference('research-thinking-levels'))).data ?? {});
  const levels = models.find(item => item.id === model)?.thinkingLevels ?? [];
  const thinking = levels.includes(thinkingPreferences[model]) ? thinkingPreferences[model] : levels.includes('medium') ? 'medium' : levels[0];
  const selectThinking = useCallback((value: ThinkingLevel) => {
    const next = { ...thinkingPreferences, [model]: value };
    setThinkingPreferences(next);
    rememberPreference('research-thinking-levels', JSON.stringify(next));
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
        const saved = readPreference('research-model');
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
    rememberPreference('research-model', id);
  }, []);

  return { models, model, modelError, modelIssues, thinking, selectModel, selectThinking };
}
