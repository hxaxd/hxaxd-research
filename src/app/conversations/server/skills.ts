import 'server-only';

import { lstatSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadSkills, type Skill } from '@earendil-works/pi-coding-agent';
import { z } from 'zod';

import type { AppConfig } from '@/app/config.mjs';
import { text as t } from '@/app/i18n/server.mjs';
import { enabledSkills, type SkillEntry } from '@/app/settings/skills';
import { ApiError } from '@/shared/http/api-error';
import type { SkillCommand } from '../skill-command';

const stateSchema = z.object({ disabled: z.array(z.string()) });
const skillName = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function workbenchSkillPaths(templateDir: string) {
  return ['settings', 'latex', 'translation', 'conversations']
    .map(feature => path.join(templateDir, 'app', feature, 'skills'));
}

export function workspaceSkillsDir(config: AppConfig, workspaceId: string) {
  return path.join(config.workspaceDir, workspaceId, '.pi', 'skills');
}

function customSkillFiles(root: string) {
  if (!lstatSync(root, { throwIfNoEntry: false })?.isDirectory()) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => path.join(root, entry.name, 'SKILL.md')).sort()
    .filter(file => lstatSync(file, { throwIfNoEntry: false })?.isFile());
}

function workspaceSkillFiles(config: AppConfig, workspaceId: string) {
  const workspace = path.join(config.workspaceDir, workspaceId);
  if (![workspace, path.join(workspace, '.pi')].every(dir => lstatSync(dir, { throwIfNoEntry: false })?.isDirectory())) return [];
  return customSkillFiles(workspaceSkillsDir(config, workspaceId));
}

function stateFile(config: AppConfig) { return path.join(config.dataDir, 'skills-state.json'); }

function disabledSkills(config: AppConfig) {
  try {
    return new Set(stateSchema.parse(JSON.parse(readFileSync(stateFile(config), 'utf8'))).disabled);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return new Set<string>();
    throw error;
  }
}

function saveDisabledSkills(config: AppConfig, disabled: Set<string>) {
  writeFileSync(stateFile(config), JSON.stringify({ disabled: [...disabled].sort() }, null, 2) + '\n');
}

function skillCatalog(config: AppConfig, workspaceId?: string) {
  const disabled = disabledSkills(config);
  const cwd = workspaceId ? path.join(config.workspaceDir, workspaceId) : config.workspaceDir;
  function load(scope: SkillEntry['scope'], skillPaths: string[]) {
    const { skills } = loadSkills({ cwd, agentDir: config.piDir, skillPaths, includeDefaults: false });
    return skills.flatMap((skill: Skill) => {
      if (skill.name.length > 64 || !skillName.test(skill.name)) return [];
      const stat = lstatSync(skill.filePath, { throwIfNoEntry: false });
      if (!stat?.isFile()) return [];
      const id = `${scope === 'workspace' ? `${scope}:${workspaceId}` : scope}:${skill.name}`;
      const entry: SkillEntry = {
        id, scope, name: skill.name, description: skill.description, path: skill.filePath,
        enabled: !disabled.has(id), removable: scope !== 'builtin',
      };
      return [{ entry, skill, mtimeMs: stat.mtimeMs }];
    }).sort((a, b) => a.entry.name.localeCompare(b.entry.name));
  }
  return [
    ...(workspaceId ? load('workspace', workspaceSkillFiles(config, workspaceId)) : []),
    ...load('user', customSkillFiles(config.userSkillsDir)),
    ...load('builtin', workbenchSkillPaths(config.templateDir)),
  ];
}

export function listSkills(config: AppConfig, workspaceId?: string) {
  return { skills: skillCatalog(config, workspaceId).map(({ entry }) => entry), userSkillsDir: config.userSkillsDir };
}

export function activeSkills(config: AppConfig, workspaceId: string) {
  const catalog = skillCatalog(config, workspaceId);
  const active = new Set(enabledSkills(catalog.map(({ entry }) => entry)));
  return catalog.filter(({ entry }) => active.has(entry));
}

export function listSkillCommands(config: AppConfig, workspaceId: string): SkillCommand[] {
  return activeSkills(config, workspaceId).map(({ entry: { name, description } }) => ({ name, description }));
}

export function toggleSkill(config: AppConfig, id: string, enabled: boolean, workspaceId?: string) {
  if (!skillCatalog(config, workspaceId).some(({ entry }) => entry.id === id))
    throw new ApiError(404, 'skill_not_found', t('errors.skillMissing'));
  const disabled = disabledSkills(config);
  if (enabled) disabled.delete(id);
  else disabled.add(id);
  saveDisabledSkills(config, disabled);
  return listSkills(config, workspaceId);
}

export function deleteSkill(config: AppConfig, id: string, workspaceId?: string) {
  const item = skillCatalog(config, workspaceId).find(({ entry }) => entry.id === id);
  if (!item) throw new ApiError(404, 'skill_not_found', t('errors.skillMissing'));
  if (!item.entry.removable) throw new ApiError(403, 'skill_not_removable', t('errors.skillNotRemovable'));
  // Only use paths found by the direct-child scan, never a path supplied by the request.
  const files = item.entry.scope === 'workspace' && workspaceId
    ? workspaceSkillFiles(config, workspaceId) : customSkillFiles(config.userSkillsDir);
  if (!files.includes(item.skill.filePath)) throw new ApiError(404, 'skill_not_found', t('errors.skillMissing'));
  rmSync(path.dirname(item.skill.filePath), { recursive: true, force: true });
  const disabled = disabledSkills(config);
  if (disabled.delete(id)) saveDisabledSkills(config, disabled);
  return listSkills(config, workspaceId);
}
