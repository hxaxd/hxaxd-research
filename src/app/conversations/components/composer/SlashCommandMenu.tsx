import './SlashCommandMenu.css';

import { Minimize2, Sparkles } from 'lucide-react';
import { useId, useState, type KeyboardEvent } from 'react';
import { useTranslations } from 'use-intl';

import { skillCommandPrefix, skillSearchTerms, type SkillCommand } from '@/app/skills/commands';

const compactCommand = '/compact';

type Command = { name: string; description: string };

export function useSlashCommandMenu({ text, skillCommands, enabled, onChoose, onCompact }: {
  text: string;
  skillCommands: SkillCommand[];
  enabled: boolean;
  onChoose: (value: string) => void;
  onCompact: () => void;
}) {
  const t = useTranslations('conversations');
  const [active, setActive] = useState<number | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const listId = useId();
  const input = text.trimStart();
  const query = input.slice(1).toLowerCase();
  const commands = !dismissed && enabled && input.startsWith('/') && !/\s/.test(input)
    ? [{ name: compactCommand, description: t('compactDescription') },
        ...skillCommands.map(({ name, description }) => ({ name: `${skillCommandPrefix}${name}`, description }))]
      .filter(({ name, description }) => name.toLowerCase().includes(query) || description.toLowerCase().includes(query)
        || skillSearchTerms.get(name)?.includes(query))
    : [];
  const index = active !== null && active < commands.length ? active : null;

  function reset() {
    setActive(null);
    setDismissed(false);
  }

  function choose(command: Command) {
    onChoose(`${command.name} `);
    setDismissed(true);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (!commands.length || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return false;
    if (event.key === 'Escape') {
      event.preventDefault();
      setDismissed(true);
      setActive(null);
      return true;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const down = event.key === 'ArrowDown';
      const next = index === null ? (down ? 0 : commands.length - 1)
        : (index + (down ? 1 : -1) + commands.length) % commands.length;
      setActive(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
      return true;
    }
    const exact = commands.find(command => command.name === input);
    const command = index === null ? exact ?? commands[0] : commands[index];
    if (event.key === 'Tab' || (event.key === 'Enter' && (index !== null || !exact))) {
      event.preventDefault();
      if (event.key === 'Enter' && command.name === compactCommand) onCompact();
      else choose(command);
      return true;
    }
    return false;
  }

  return {
    menu: { commands, index, listId, choose },
    textareaAria: {
      'aria-controls': commands.length ? listId : undefined,
      'aria-activedescendant': index !== null ? `${listId}-${index}` : undefined,
    },
    reset,
    handleKeyDown,
  };
}

export function SlashCommandMenu({ commands, index, listId, choose }: {
  commands: Command[];
  index: number | null;
  listId: string;
  choose: (command: Command) => void;
}) {
  const t = useTranslations('conversations');
  if (!commands.length) return null;

  return <div className="composer-skills menu-surface" id={listId} role="listbox" aria-label={t('commands')}>
    {commands.map((command, i) => {
      const compact = command.name === compactCommand;
      const Icon = compact ? Minimize2 : Sparkles;
      return <button key={command.name} type="button" role="option" tabIndex={-1} id={`${listId}-${i}`}
        data-compact={compact} aria-label={command.name} aria-selected={i === index}
        aria-describedby={`${listId}-${i}-description`} onClick={() => choose(command)}>
        <Icon size={15} aria-hidden="true" />
        <span className="slash-command-name">{compact ? command.name : command.name.slice(skillCommandPrefix.length)}</span>
        {!compact && <span className="slash-command-syntax">{command.name}</span>}
        <span className="slash-command-description" id={`${listId}-${i}-description`}>{command.description}</span>
      </button>;
    })}
  </div>;
}
