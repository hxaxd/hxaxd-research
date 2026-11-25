import type { CSSProperties, ReactNode } from 'react';
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { SettingsButton, ThemeToggle } from '@/app/settings/components/SettingsDialog';
import './desktop.css';

export function DesktopHeader({ style, workspace, reader, conversation, materialsOpen, conversationOpen, toggleMaterials, toggleConversation }: {
  style: CSSProperties;
  workspace: ReactNode;
  reader: ReactNode;
  conversation: ReactNode;
  materialsOpen: boolean;
  conversationOpen: boolean;
  toggleMaterials: () => void;
  toggleConversation: () => void;
}) {
  const t = useTranslations();
  const materialsLabel = t(materialsOpen ? 'workspaces.collapseMaterials' : 'workspaces.expandMaterials');
  const conversationLabel = t(conversationOpen ? 'workspaces.collapseConversation' : 'workspaces.expandConversation');
  return (
    <header className="app-header workbench-header" style={style}>
      <div className="header-materials">
        {workspace}
        <button className="icon-button" aria-label={materialsLabel} title={materialsLabel}
          aria-expanded={materialsOpen} aria-controls="materials-panel" onClick={toggleMaterials}>
          {materialsOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
        </button>
      </div>
      <div className="header-center">{reader}</div>
      <div className="header-actions">
        {conversationOpen && conversation}
        <button className="icon-button" aria-label={conversationLabel} title={conversationLabel}
          aria-expanded={conversationOpen} aria-controls="conversation-panel" onClick={toggleConversation}>
          {conversationOpen ? <PanelRightClose size={18} /> : <PanelRightOpen size={18} />}
        </button>
        <ThemeToggle /><SettingsButton />
      </div>
    </header>
  );
}
