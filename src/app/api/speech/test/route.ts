import { handleApiRequest, parseJsonInput } from '@/app/api/handle-request';
import { speechConnectionRefSchema } from '@/app/models/schema';
import { getAppRuntime } from '@/app/runtime';

export const runtime = 'nodejs';

export function POST(request: Request) {
  return handleApiRequest(request, async () => {
    const { connectionId } = parseJsonInput(speechConnectionRefSchema, await request.text());
    const message = await getAppRuntime().speech.test(connectionId, request.signal);
    return { ok: true, message };
  });
}
