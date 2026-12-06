const pasteCharThreshold = 800;
const pasteLineThreshold = 12;
export const maxPastes = 8;
export const maxMessageLength = 100_000;

export type PastedText = { id: string; text: string; lines: number; chars: number };

export function foldPastedText(value: string, id: string): PastedText | null {
  const text = value.replace(/\r\n?/g, '\n');
  const chars = text.length;
  const lines = text.split('\n').length;
  return chars >= pasteCharThreshold || lines >= pasteLineThreshold ? { id, text, lines, chars } : null;
}

export function composeMessageText(text: string, pastes: PastedText[]) {
  return [text, ...pastes.map(paste => paste.text)].map(part => part.trim()).filter(Boolean)
    .join('\n\n').slice(0, maxMessageLength).trimEnd();
}
