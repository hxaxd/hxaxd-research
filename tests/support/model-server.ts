import { createServer } from 'node:http';
import { listenOnLoopback } from './loopback.mjs';

export async function startModelServer({ streamReply }: { streamReply?: AsyncIterable<string> } = {}) {
  const systemPrompts: string[] = [];
  const userPrompts: string[] = [];
  const userTurns: string[] = [];
  const imageUrls: string[] = [];
  const compactionPrompts: string[] = [];
  const compactionGates = new Set<() => void>();
  const subagentRequests: { task: string; tools: string[]; users: string[]; model: string; reasoning?: string; auth?: string; system: string }[] = [];
  const holdingSubagents = new Set<string>();
  const longSubagent = Promise.withResolvers<void>();
  const server = createServer(async (request, response) => {
    if (request.method === 'GET' && request.url === '/v1/models') {
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ data: [{ id: 'test-model' }, { id: 'text-only' }, { id: 'gpt-6-luna' }] }));
      return;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (request.url === '/v1/responses') {
      response.writeHead(200, { 'Content-Type': 'text/event-stream' });
      const emit = (event: object) => response.write(`data: ${JSON.stringify(event)}\n\n`);
      emit({ type: 'response.created', response: { id: 'response-test' } });
      const nativeSearch = body.tools?.some((tool: { type: string }) => tool.type === 'web_search');
      const latest = body.input.findLastIndex((item: { role?: string }) => item.role === 'user');
      const result = body.input.slice(latest + 1).findLast((item: { type: string }) => item.type === 'function_call_output');
      const item = !nativeSearch && !result
        ? { type: 'function_call', id: 'fc-search', call_id: 'search', name: 'web_search', arguments: JSON.stringify({ query: 'Find the official paper' }), status: 'completed' }
        : { type: 'message', id: 'msg-search', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: nativeSearch ? 'Retrieved [paper](https://arxiv.org/abs/1706.03762)' : result.output, annotations: [] }] };
      if (nativeSearch) {
        emit({ type: 'response.output_item.done', output_index: 0, item: { id: 'ws-search', type: 'web_search_call', status: 'completed' } });
        emit({ type: 'response.output_text.annotation.added', annotation: { type: 'url_citation', title: 'Attention Is All You Need', url: 'https://arxiv.org/abs/1706.03762' } });
      }
      emit({ type: 'response.output_item.added', output_index: 1, item });
      emit({ type: 'response.output_item.done', output_index: 1, item });
      emit({ type: 'response.completed', response: { id: 'response-test', status: 'completed', output: [item], usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } } });
      response.end();
      return;
    }
    const { messages } = body as {
      messages: { role: string; content: string | { text?: string; image_url?: { url: string } }[] }[];
    };
    const text = (content: string | { text?: string }[]) =>
      typeof content === 'string' ? content : content.map(part => part.text ?? '').join('');
    systemPrompts.push(messages.filter(message => message.role === 'system' || message.role === 'developer')
      .map(message => text(message.content)).join('\n'));
    const prompt = text(messages.findLast(message => message.role === 'user')!.content);
    userPrompts.push(prompt);
    const turn = messages.slice(messages.findLastIndex(message => message.role === 'assistant') + 1);
    userTurns.push(turn.filter(message => message.role === 'user').map(message => text(message.content)).join('\n'));
    for (const { content } of turn) if (typeof content !== 'string') {
      for (const part of content) if (part.image_url) imageUrls.push(part.image_url.url);
    }
    if (prompt.startsWith('[CHILD:')) {
      subagentRequests.push({
        task: prompt,
        tools: (body.tools ?? []).map((tool: { function: { name: string } }) => tool.function.name).sort(),
        users: messages.filter(message => message.role === 'user').map(message => text(message.content)),
        model: body.model, reasoning: body.reasoning_effort, auth: request.headers.authorization, system: systemPrompts.at(-1)!,
      });
    }
    if (prompt.includes('[FAIL]') || prompt === '[CHILD:FAIL]') {
      response.writeHead(401, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ error: { message: 'Test authentication failure', type: 'authentication_error' } }));
      return;
    }
    response.writeHead(200, { 'Content-Type': 'text/event-stream' });
    function frame(delta: object, reason: string | null) {
      response.write(`data: ${JSON.stringify({ id: 'test-completion', object: 'chat.completion.chunk', created: 0,
        model: 'test-model', choices: [{ index: 0, delta, finish_reason: reason }] })}\n\n`);
    }
    function calls(...entries: [string, object][]) {
      frame({ tool_calls: entries.map(([name, args], index) => ({
        index, id: `call-${name}`, type: 'function', function: { name, arguments: JSON.stringify(args) },
      })) }, 'tool_calls');
    }
    if ((prompt.startsWith('<conversation>\n') && prompt.includes('</conversation>')) ||
        (prompt.startsWith('# Conversation\n') && prompt.includes('Create a concise checkpoint'))) {
      compactionPrompts.push(prompt);
      if (prompt.includes('[HOLD-COMPACTION]')) {
        const gate = Promise.withResolvers<void>();
        const resume = () => { compactionGates.delete(resume); gate.resolve(); };
        response.once('close', resume);
        compactionGates.add(resume);
        await gate.promise;
        if (response.destroyed) return;
      }
      frame({ role: 'assistant', content: '## Earlier findings\nControl and treatment results were recorded.' }, 'stop');
    } else if (prompt.startsWith('[CHILD:HOLD ')) {
      holdingSubagents.add(prompt);
      response.on('close', () => holdingSubagents.delete(prompt));
      frame({ role: 'assistant', content: 'Child waiting' }, null);
      return;
    }
    if (prompt.startsWith('[SUBAGENT:')) {
      if (messages.at(-1)!.role === 'tool') frame({ content: text(messages.at(-1)!.content) }, 'stop');
      else {
        const tasks = prompt === '[SUBAGENT:SINGLE]' ? [{ task: '[CHILD:READ]' }]
          : prompt === '[SUBAGENT:STOP]' ? Array.from({ length: 6 }, (_, i) => ({ label: `Hold ${i + 1}`, task: `[CHILD:HOLD ${i + 1}]` }))
            : [
              { label: 'Read', task: '[CHILD:READ]', mode: 'read' },
              { label: 'Write', task: '[CHILD:WORK]', mode: 'work' },
              { label: 'Failure', task: '[CHILD:FAIL]' },
              { label: 'Long reply', task: '[CHILD:LONG]' },
            ];
        calls(['subagent', { tasks }]);
      }
    } else if (prompt === '[CHILD:READ]' || prompt === '[CHILD:WORK]') {
      const results = messages.filter(message => message.role === 'tool');
      if (results.length) frame({ content: results.map(result => text(result.content)).join('\n') }, 'stop');
      else if (prompt === '[CHILD:WORK]') calls(['write', { path: 'result.txt', content: 'Verified by child' }]);
      else calls(
        ['read', { path: 'evidence.txt' }],
        ['ask_user', { prompt: 'Never ask' }],
        ['open_document', { path: 'evidence.txt' }],
        ['subagent', { tasks: [{ task: 'Never recurse' }] }],
      );
    } else if (prompt === '[CHILD:LONG]') {
      await longSubagent.promise;
      if (response.destroyed) return;
      frame({ content: 'x'.repeat(23_998) + '🧪tail' }, 'stop');
    } else if (prompt.includes('[SLOW]')) {
      frame({ role: 'assistant', content: '回答中' }, null);
      return;
    } else if (prompt.includes('[STREAM]') && streamReply) {
      for await (const content of streamReply) frame({ content }, null);
      frame({}, 'stop');
    } else if (prompt.includes('[ASK]') && messages.at(-1)!.role !== 'tool') {
      frame({ tool_calls: [{ index: 0, id: 'ask-choice', type: 'function', function: {
        name: 'ask_user', arguments: JSON.stringify({ prompt: '由谁完成翻译？', options: ['当前助手', '注册模型'] }),
      } }] }, 'tool_calls');
    } else if (prompt.includes('[SEARCH]') && messages.at(-1)!.role !== 'tool') {
      frame({ tool_calls: [{ index: 0, id: 'search-paper', type: 'function', function: {
        name: 'web_search', arguments: JSON.stringify({ query: 'Find the official paper' }),
      } }] }, 'tool_calls');
    } else if (/\[OPEN(?:-BESIDE)?\]/.test(prompt) && messages.at(-1)!.role !== 'tool') {
      calls(['open_document', { path: 'paper.pdf', page: 3, ...(prompt.includes('[OPEN-BESIDE]') && { pane: 'beside' }) }]);
    } else if (prompt.includes('[ASK]') || prompt.includes('[SEARCH]')) {
      frame({ content: text(messages.at(-1)!.content) }, 'stop');
    } else if (prompt.includes('[INSTALL-SKILL]') && messages.at(-1)!.role !== 'tool') {
      frame({ tool_calls: [{ index: 0, id: 'install-skill', type: 'function', function: {
        name: 'write', arguments: JSON.stringify({ path: '.pi/skills/browser-notes/SKILL.md',
          content: '---\nname: browser-notes\ndescription: Organize reading notes\n---\nGroup notes by paper.\n' }),
      } }] }, 'tool_calls');
    } else if (prompt.includes('[EDIT]') && messages.at(-1)!.role !== 'tool') {
      frame({ tool_calls: [{ index: 0, id: 'edit-note', type: 'function', function: {
        name: 'edit', arguments: JSON.stringify({ path: 'note.txt', oldText: 'alpha', newText: 'beta' }),
      } }] }, 'tool_calls');
    } else if (prompt.includes('[EDIT]') && prompt.includes('[HOLD]')) {
      frame({ role: 'assistant', content: '回答中' }, null);
      return;
    } else if (prompt.includes('[REASONING]')) {
      frame({ content: JSON.stringify({ reasoning: body.reasoning_effort }) }, 'stop');
    } else {
      frame({ role: 'assistant', content: '测试回答' }, 'stop');
    }
    const promptTokens = prompt.includes('[HIGH-CONTEXT]') ? 20_000 : 1234;
    response.write(`data: ${JSON.stringify({ id: 'test-completion', object: 'chat.completion.chunk', created: 0,
      model: 'test-model', choices: [], usage: { prompt_tokens: promptTokens, completion_tokens: 26, total_tokens: promptTokens + 26 } })}\n\n`);
    response.end('data: [DONE]\n\n');
  });
  const origin = await listenOnLoopback(server);
  return {
    systemPrompts,
    userPrompts,
    userTurns,
    imageUrls,
    compactionPrompts,
    releaseCompaction() { for (const resume of compactionGates) resume(); },
    subagentRequests,
    holdingSubagents,
    releaseLongSubagent: longSubagent.resolve,
    config: {
      providers: {
        test: {
          baseUrl: origin + '/v1',
          api: 'openai-completions', apiKey: 'test-only-key',
          models: [
            { id: 'test-model', name: '测试模型', input: ['text', 'image'], contextWindow: 32000, maxTokens: 4096 },
            { id: 'text-only', name: '纯文本模型', input: ['text'], contextWindow: 32000, maxTokens: 4096 },
          ],
        },
      },
    },
    async close() {
      server.closeAllConnections();
      longSubagent.resolve();
      await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    },
  };
}
