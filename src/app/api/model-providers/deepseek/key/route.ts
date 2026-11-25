import { handleApiRequest, parseJsonInput } from '@/app/api/handle-request';
import { deepseekKeySchema } from '@/app/models/schema';
import { getAppRuntime } from '@/app/runtime';

export const runtime = 'nodejs';

export function PUT(request: Request) {
  return handleApiRequest(request, async () => {
    const { key, activateSpeech } = parseJsonInput(deepseekKeySchema, await request.text());
    return getAppRuntime().models.connectDeepseek(key, activateSpeech, request.signal);
  });
}
