import { handleApiRequest, parseJsonInput, validatedIds } from '@/app/api/handle-request';
import { getAppRuntime } from '@/app/runtime';
import { renameSchema } from '@/shared/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = {
  params: Promise<{ workspaceId: string; conversationId: string }>;
};

export function GET(request: Request, context: Context) {
  return handleApiRequest(request, async () => {
    const { workspaceId, conversationId } = await validatedIds(context);
    const app = getAppRuntime();
    return app.sessions.snapshot(workspaceId, conversationId, await app.models.getRuntime());
  });
}

export function DELETE(request: Request, context: Context) {
  return handleApiRequest(request, async () => {
    const { workspaceId, conversationId } = await validatedIds(context);
    return getAppRuntime().sessions.remove(workspaceId, conversationId);
  });
}

export function PATCH(request: Request, context: Context) {
  return handleApiRequest(request, async () => {
    const { workspaceId, conversationId } = await validatedIds(context);
    return getAppRuntime().sessions.rename(
      workspaceId,
      conversationId,
      parseJsonInput(renameSchema, await request.text()).name,
    );
  });
}
