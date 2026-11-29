import { handleApiRequest, parseInput, parseJsonInput } from '@/app/api/handle-request';
import { deleteSkill, listSkills, toggleSkill } from '@/app/conversations/server/skills';
import { getAppRuntime } from '@/app/runtime';
import { deleteSkillSchema, skillsQuerySchema, toggleSkillSchema } from '@/app/settings/skills';
import { getWorkspace } from '@/app/workspaces/workspaces';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function configFor(workspaceId?: string) {
  const { config } = getAppRuntime();
  if (workspaceId) getWorkspace(config.workspaceDir, workspaceId);
  return config;
}

export function GET(request: Request) {
  return handleApiRequest(request, () => {
    const { workspaceId } = parseInput(skillsQuerySchema, Object.fromEntries(new URL(request.url).searchParams));
    return listSkills(configFor(workspaceId), workspaceId);
  });
}

export function PATCH(request: Request) {
  return handleApiRequest(request, async () => {
    const { id, enabled, workspaceId } = parseJsonInput(toggleSkillSchema, await request.text());
    return toggleSkill(configFor(workspaceId), id, enabled, workspaceId);
  });
}

export function DELETE(request: Request) {
  return handleApiRequest(request, () => {
    const { id, workspaceId } = parseInput(deleteSkillSchema, Object.fromEntries(new URL(request.url).searchParams));
    return deleteSkill(configFor(workspaceId), id, workspaceId);
  });
}
