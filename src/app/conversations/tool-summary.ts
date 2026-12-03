import type { ChatMessage } from './schema';

const text = (value: unknown) => typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';

export function toolArgumentSummary({ toolName, args = {} }: ChatMessage) {
  switch (toolName) {
    case 'web_search': return text(args.query);
    case 'ask_user': return text(args.prompt);
    case 'bash':
    case 'powershell': return text(args.command);
    default: return text(args.path) || text(args.file_path);
  }
}
