import { handleApiRequest, parseJsonInput } from '@/app/api/handle-request';
import { getAppRuntime } from '@/app/runtime';
import { assistantPromptSchema } from '@/app/settings/assistant-prompt';
import { readAssistantPrompt, writeAssistantPrompt } from '@/app/settings/server/assistant-prompt';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  const { dataDir, templateDir } = getAppRuntime().config;
  return handleApiRequest(request, () => ({ prompt: readAssistantPrompt(dataDir, templateDir) }));
}

export function PUT(request: Request) {
  return handleApiRequest(request, async () => {
    const settings = parseJsonInput(assistantPromptSchema, await request.text());
    writeAssistantPrompt(getAppRuntime().config.dataDir, settings.prompt);
    return settings;
  });
}
