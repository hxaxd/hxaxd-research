import { text as t } from '../i18n/server.mjs';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { configurePiEnvironment } from './pi-environment.mjs';
import { readAppConfig } from '../config.mjs';
import { configureNetwork } from '../network.mjs';
import { z } from 'zod';

const requestSchema = z.object({
  system: z.string(),
  prompt: z.string(),
  thinkingLevel: z.enum(['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']).optional(),
  maxTokens: z.number().int().positive().optional(),
});

function describeModel(model, thinkingLevels) {
  return { id: `${model.provider}/${model.id}`, name: model.name,
    contextWindow: model.contextWindow, maxTokens: model.maxTokens, thinkingLevels: thinkingLevels(model) };
}

async function invokeModel(runtime, model, request, signal) {
  const input = requestSchema.parse(request);
  const result = await runtime.completeSimple(model, {
    systemPrompt: input.system,
    messages: [{ role: 'user', content: input.prompt, timestamp: Date.now() }],
  }, { signal, maxTokens: input.maxTokens ?? model.maxTokens, reasoning: input.thinkingLevel });
  return {
    text: result.content.filter(part => part.type === 'text').map(part => part.text).join(''),
    stopReason: result.stopReason, error: result.errorMessage, usage: result.usage,
  };
}

async function main() {
  const { values } = parseArgs({ options: {
    'pi-dir': { type: 'string' }, list: { type: 'boolean' },
    model: { type: 'string' }, input: { type: 'string' }, output: { type: 'string' },
  } });
  const config = readAppConfig(fileURLToPath(new URL('../../../', import.meta.url)));
  configureNetwork(config.network);
  const timeoutMs = config.timeouts.modelCatalogMs;
  if (!values['pi-dir']) throw new Error(t('errors.piDirectory'));
  configurePiEnvironment(values['pi-dir']);
  const { createModelRuntime, modelCatalog, resolveModel, thinkingLevels } = await import('./runtime.mjs');
  const controller = new AbortController();
  const cancel = () => controller.abort();
  process.once('SIGINT', cancel);
  process.once('SIGTERM', cancel);
  const runtime = await createModelRuntime(values['pi-dir'], controller.signal);
  if (values.list) {
    const catalog = values.model
      ? { models: [await resolveModel(runtime, values.model, controller.signal, timeoutMs)], issues: [] }
      : await modelCatalog(runtime, controller.signal, timeoutMs);
    console.log(JSON.stringify({ ...catalog, models: catalog.models.map(model => describeModel(model, thinkingLevels)) }));
    return;
  }
  if (!values.model || !values.input || !values.output)
    throw new Error(t('errors.modelArguments'));
  const model = await resolveModel(runtime, values.model, controller.signal, timeoutMs);
  const result = await invokeModel(runtime, model, JSON.parse(await readFile(values.input, 'utf8')), controller.signal);
  await writeFile(values.output, JSON.stringify(result, null, 2));
  if (['error', 'aborted', 'length'].includes(result.stopReason))
    throw new Error(t('errors.modelIncomplete', {value0: result.stopReason, value1: result.error ?? '', value2: values.output}));
  console.log(JSON.stringify({ output: values.output, stopReason: result.stopReason, usage: result.usage }));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
