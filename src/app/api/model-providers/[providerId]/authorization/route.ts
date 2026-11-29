import { handleApiRequest, parseJsonInput } from '@/app/api/handle-request';
import { authorizationRequestSchema } from '@/app/models/schema';
import { getAppRuntime } from '@/app/runtime';

export const runtime = 'nodejs';

export function POST(request: Request, context: { params: Promise<{ providerId: string }> }) {
  return handleApiRequest(request, async () => {
    const { providerId } = await context.params;
    const { id } = parseJsonInput(authorizationRequestSchema, await request.text());
    return getAppRuntime().models.oauth.connect(providerId, id);
  });
}

export function DELETE(request: Request, context: { params: Promise<{ providerId: string }> }) {
  return handleApiRequest(request, async () => {
    const { providerId } = await context.params;
    const { id } = parseJsonInput(authorizationRequestSchema, await request.text());
    return getAppRuntime().models.oauth.cancel(providerId, id);
  });
}
