import { z } from 'zod';
import { idSchema } from '@/shared/schema';

const skillId = z.string().min(1).max(128).regex(/^[a-z\d:-]+$/i);
export const skillsQuerySchema = z.object({ workspaceId: idSchema.optional() });
export const toggleSkillSchema = skillsQuerySchema.extend({ id: skillId, enabled: z.boolean() });
export const deleteSkillSchema = skillsQuerySchema.extend({ id: skillId });
export const skillsSchema = z.object({
  skills: z.array(z.object({
    id: skillId,
    name: z.string(),
    description: z.string(),
    scope: z.enum(['builtin', 'user', 'workspace']),
    enabled: z.boolean(),
    removable: z.boolean(),
    path: z.string(),
  })),
  userSkillsDir: z.string(),
});
export type SkillsSettingsData = z.infer<typeof skillsSchema>;
export type SkillEntry = SkillsSettingsData['skills'][number];

// The catalog is ordered workspace, user, built-in. A disabled entry never shadows another scope.
export function enabledSkills<T extends Pick<SkillEntry, 'name' | 'enabled'>>(skills: T[]): T[] {
  const names = new Set<string>();
  return skills.filter(skill => {
    if (!skill.enabled || names.has(skill.name)) return false;
    names.add(skill.name);
    return true;
  });
}

export function skillsUrl(workspaceId?: string) {
  return `/api/settings/skills${workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : ''}`;
}

export const skillsChangedEvent = 'research-skills-changed';
