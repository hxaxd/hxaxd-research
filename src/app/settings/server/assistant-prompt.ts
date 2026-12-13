import 'server-only';

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

function readOptionalFile(filePath: string) {
  try {
    return readFileSync(/* turbopackIgnore: true */ filePath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export function readAssistantPrompt(dataDir: string, templateDir: string) {
  const custom = readOptionalFile(path.join(dataDir, 'assistant-prompt.md'));
  if (custom !== null) return custom;
  return readOptionalFile(path.join(templateDir, 'app/conversations/prompts/assistant-prompt.default.md')) ?? '';
}

export function writeAssistantPrompt(dataDir: string, prompt: string) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(path.join(dataDir, 'assistant-prompt.md'), prompt, 'utf8');
}
