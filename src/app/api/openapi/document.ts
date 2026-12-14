import 'server-only';

import { extendZodWithOpenApi, OpenApiGeneratorV31, OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

import manifest from '../../../../package.json';
import { conversationEventSchema } from '@/app/conversations/schema';
import { readerRequestSchema } from '@/app/files/schema';

import { registerConversationEventsPath, registerConversationImagesPath, registerConversationJsonPaths } from './conversations-paths';
import { registerAudioPaths, registerConnectionJsonPaths, registerModelSpeechJsonPaths } from './models-speech-paths';
import { registerWorkspaceAssetPaths, registerWorkspaceEventsPath, registerWorkspaceJsonPaths } from './workspaces-paths';

extendZodWithOpenApi(z);

export function generateOpenapi() {
  const registry = new OpenAPIRegistry();
  // Registration order determines the order of paths and methods in the published JSON.
  registerConnectionJsonPaths(registry);
  registerWorkspaceJsonPaths(registry);
  registerConversationJsonPaths(registry);
  registerModelSpeechJsonPaths(registry);
  registerConversationImagesPath(registry);
  registry.register('ReaderRequest', readerRequestSchema.clone());
  registerAudioPaths(registry);
  registerWorkspaceAssetPaths(registry);
  registry.register('ConversationEvent', conversationEventSchema.clone());
  registerWorkspaceEventsPath(registry);
  registerConversationEventsPath(registry);
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: '3.1.0',
    info: { title: 'Research Workbench', version: manifest.version },
  });
}
