import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import { SettingsButton, ThemeToggle } from '@/app/settings/components/SettingsDialog';
import './desktop.css';

type ToggleProps = { open: boolean; onToggle: () => void };

export function PanelToggle({ side, open, onToggle }: ToggleProps & { side: 'materials' | 'conversation' }) {
  const t = useTranslations('workspaces');
  const materials = side === 'materials';
  const label = materials
    ? t(open ? 'collapseMaterials' : 'expandMaterials')
    : t(open ? 'collapseConversation' : 'expandConversation');
  const Icon = materials ? (open ? PanelLeftClose : PanelLeftOpen) : (open ? PanelRightClose : PanelRightOpen);
  return <button type="button" className="icon-button" aria-label={label} title={label}
    aria-expanded={open} aria-controls={`${side}-panel`} onClick={onToggle}>
    <Icon size={17} aria-hidden="true" />
  </button>;
}

export function ConversationActions({ open, onToggle }: ToggleProps) {
  return <div className="conversation-header-actions">
    <PanelToggle side="conversation" open={open} onToggle={onToggle} />
    <ThemeToggle />
    <SettingsButton />
  </div>;
}

export function MaterialsHeader({ children, onToggle }: { children: ReactNode; onToggle: () => void }) {
  return <header className="materials-header">
    {children}
    <PanelToggle side="materials" open onToggle={onToggle} />
  </header>;
}

export function ConversationHeader({ children, onToggle }: { children: ReactNode; onToggle: () => void }) {
  return <header className="conversation-header">
    {children}
    <ConversationActions open onToggle={onToggle} />
  </header>;
}
