import { memo, type CSSProperties, type ReactNode } from 'react';
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { SettingsButton, ThemeToggle } from '@/app/settings/components/SettingsDialog';
import './desktop.css';

export const DesktopHeader = memo(function DesktopHeader({ style, workspace, path, conversation, materialsOpen, conversationOpen, toggleMaterials, toggleConversation }: {
  style: CSSProperties;
  workspace: ReactNode;
  path: string | null;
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
        <button type="button" className="icon-button" aria-label={materialsLabel} title={materialsLabel}
          aria-expanded={materialsOpen} aria-controls="materials-panel" onClick={toggleMaterials}>
          {materialsOpen ? <PanelLeftClose size={18} aria-hidden="true" /> : <PanelLeftOpen size={18} aria-hidden="true" />}
        </button>
      </div>
      <div className="header-center">{path && <span className="reader-title" title={path}>{path}</span>}</div>
      <div className="header-actions">
        {conversationOpen && conversation}
        <button type="button" className="icon-button" aria-label={conversationLabel} title={conversationLabel}
          aria-expanded={conversationOpen} aria-controls="conversation-panel" onClick={toggleConversation}>
          {conversationOpen ? <PanelRightClose size={18} aria-hidden="true" /> : <PanelRightOpen size={18} aria-hidden="true" />}
        </button>
        <ThemeToggle /><SettingsButton />
      </div>
    </header>
  );
});
