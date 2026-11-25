import { handleApiRequest, parseJsonInput } from '@/app/api/handle-request';
import { speechSynthesisSchema } from '@/app/speech/schema';
import { synthesisSelectionSchema } from '@/app/speech/providers';
import { getAppRuntime } from '@/app/runtime';

export const runtime = 'nodejs';

export function PATCH(request: Request) {
  return handleApiRequest(request, async () => {
    const selection = parseJsonInput(synthesisSelectionSchema, await request.text());
    return getAppRuntime().models.setSynthesis(selection);
  });
}

export function POST(request: Request) {
  return handleApiRequest(request, async () => {
    const { text } = parseJsonInput(speechSynthesisSchema, await request.text());
    return getAppRuntime().speech.synthesize(text, request.signal);
  });
}
