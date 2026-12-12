import { useCallback, useEffect, useState } from 'react';

import { toast } from 'sonner';
import type { SkillCommand } from './commands';
import { enabledSkills, skillsChangedEvent, skillsUrl, type SkillsSettingsData } from './schema';
import { requestJson } from '@/shared/http/request-json';

export function useWorkspaceSkillCommands(workspaceId: string, initialSkillCommands: SkillCommand[]) {
  const [skillCommands, setSkillCommands] = useState(initialSkillCommands);
  const [skillRefresh, setSkillRefresh] = useState(0);
  const refreshSkills = useCallback(() => setSkillRefresh(current => current + 1), []);
  useEffect(() => {
    window.addEventListener(skillsChangedEvent, refreshSkills);
    return () => window.removeEventListener(skillsChangedEvent, refreshSkills);
  }, [refreshSkills]);
  useEffect(() => {
    if (!skillRefresh) return;
    const controller = new AbortController();
    void requestJson<SkillsSettingsData>(skillsUrl(workspaceId), { signal: controller.signal })
      .then(({ skills }) => {
        if (!controller.signal.aborted) setSkillCommands(enabledSkills(skills).map(({ name, description }) => ({ name, description })));
      }).catch(error => { if (!controller.signal.aborted) toast.error(error.message); });
    return () => controller.abort();
  }, [workspaceId, skillRefresh]);
  return { skillCommands, refreshSkills };
}
