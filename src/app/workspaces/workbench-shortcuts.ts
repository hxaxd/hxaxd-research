const navigation = [
  ['openPalette', 'primary', 'K'], ['openPalette', 'primary', 'P'],
  ['pickTheme', 'primary', 'T'],
  ['toggleMaterials', 'primary', 'B'], ['focusMaterials', 'primary', 'F', true],
  ['toggleConversation', 'primary', 'J'], ['settings', 'primary', ','], ['shortcuts', 'primary', '/'],
] as const;
const reading = [
  ['zen', 'alt', 'Z'], ['split', 'primary', '\\'], ['closeSplit', 'primary', '\\', true],
  ['closeTab', 'alt', 'W'], ['reopenTab', 'alt', 'T', true], ['numberedTab', 'alt', '1–9'],
] as const;
const conversation = [
  ['focusComposer', 'primary', 'L'], ['toggleTasks', 'primary', 'L', true],
] as const;

export const shortcutGroups = [
  ['navigationShortcuts', navigation], ['readingShortcuts', reading], ['conversationShortcuts', conversation],
] as const;
const shortcuts = shortcutGroups.flatMap(([, bindings]) => [...bindings]);
type Shortcut = (typeof shortcuts)[number];
export type ShortcutId = Shortcut[0];

export function shortcutLabel(id: ShortcutId, mac: boolean) {
  return shortcuts.filter(([name]) => name === id).map(([name, modifier, key, shift]) => {
    const mod = modifier === 'primary' ? (mac ? '⌘' : 'Ctrl') : (mac ? '⌥' : 'Alt');
    const keys = [mod, ...(shift ? [mac ? '⇧' : 'Shift'] : []), key].join(mac ? '' : '+');
    return name === 'pickTheme' ? `${mac ? '⌘K' : 'Ctrl+K'} ${keys}` : keys;
  });
}

export function isMacPlatform() {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
}

export function matchShortcut(event: KeyboardEvent) {
  const primary = event.ctrlKey || event.metaKey;
  if (event.isComposing || event.keyCode === 229 || event.getModifierState('AltGraph') || primary === event.altKey) return;
  const key = event.key.toUpperCase();
  const match = shortcuts.find(([, modifier, target, shift]) => (modifier === 'primary') === primary
    && !!shift === event.shiftKey && (key === target || (target === '\\' && event.code === 'Backslash')
      || (event.altKey && event.code === `Key${target}`)));
  if (match && match[0] !== 'numberedTab') return { id: match[0] } as const;
  const digit = /^[1-9]$/.test(key) ? key : /^Digit[1-9]$/.test(event.code) ? event.code.slice(-1) : '';
  if (event.altKey && !event.shiftKey && digit) return { id: 'numberedTab', index: Number(digit) - 1 } as const;
}
