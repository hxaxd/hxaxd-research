import { handleApiRequest, validatedIds } from '@/app/api/handle-request';
import { getAppRuntime } from '@/app/runtime';
import { clearWorkspaceMemory, readWorkspaceMemory } from '@/app/workspaces/server/memory';
import { getWorkspace } from '@/app/workspaces/workspaces';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ workspaceId: string }> };

async function workspace(context: Context) {
  const { workspaceId } = await validatedIds(context);
  const { workspaceDir } = getAppRuntime().config;
  getWorkspace(workspaceDir, workspaceId);
  return [workspaceDir, workspaceId] as const;
}

export function GET(request: Request, context: Context) {
  return handleApiRequest(request, async () => readWorkspaceMemory(...await workspace(context)));
}

export function DELETE(request: Request, context: Context) {
  return handleApiRequest(request, async () => clearWorkspaceMemory(...await workspace(context)));
}
