'use client';

import '../../WorkbenchHeader.css';
import '../workbench.css';
import '@/app/conversations/conversations.css';

import { clsx } from 'clsx';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { FloatingVoiceAssistant } from '@/app/conversations/components/FloatingVoiceAssistant';
import { useMessageDelivery } from '@/app/conversations/components/use-message-delivery';
import { ConversationPanel } from '@/app/conversations/components/ConversationPanel';
import { createConversationDrafts } from '@/app/conversations/components/use-conversation-drafts';
import type { SkillCommand } from '@/app/conversations/skill-command';
import { CreateConversationDialog } from '@/app/conversations/components/CreateConversationDialog';
import { maxTextQuotes, type Conversation, type ConversationQuote } from '@/app/conversations/schema';
import { FilePreviewHeader } from '@/app/files/components/FilePreview';
import { FileBrowser } from '@/app/files/components/FileBrowser';
import { FileBrowserToolbar } from '@/app/files/components/FileBrowserToolbar';
import { EditorPane } from '@/app/files/components/EditorPane';
import { EditorDivider, splitColumns } from '@/app/files/components/EditorDivider';
import { activeTab, otherGroup, type EditorGroupId } from '@/app/files/editor-layout';
import { useEditorLayout } from './use-editor-layout';
import {
  fileChangeSchema,
  maxImageClips,
  readerRequestSchema,
  sameReading,
  type ReadingContext,
  type ReaderRequest,
  type ImageClip,
} from '@/app/files/schema';
import { modelsChangedEvent } from '@/app/models/components/model-events';
import { thinkingLevelSchema, type ConfiguredModel, type ModelCatalog, type ThinkingLevel } from '@/app/models/schema';
import { enabledSkills, skillsChangedEvent, skillsUrl, type SkillsSettingsData } from '@/app/settings/skills';
import type { Workspace } from '@/app/workspaces/schema';
import { requestJson } from '@/shared/http/request-json';
import { EntitySwitcher } from '@/shared/ui/EntityControls';

import { useWorkbenchViewport, type Viewport } from '../WorkbenchViewport';
import { WorkspaceSwitcher } from '@/app/workspaces/WorkspaceSwitcher';
import Loading from './loading';
import { DesktopHeader } from './desktop/DesktopHeader';
import { MobileHeader } from './mobile/MobileHeader';
import { documentReading } from '@/app/files/workspace-link';
import { readWorkbenchLocation, resolveConversationId, writeWorkbenchLocation, rememberWorkspace, type Pane } from './workbench-location';
import { CommandPalette } from '@/app/workspaces/CommandPalette';
import { useDesktopPanels } from './desktop/use-desktop-panels';

type WorkbenchProps = {
  initialWorkspace: Workspace;
  workspaces: Workspace[];
  workspaceIssues: string[];
  initialConversations: Conversation[];
  initialSkillCommands: SkillCommand[];
  initialLocation: ReturnType<typeof readWorkbenchLocation>;
};

export function Workbench(props: WorkbenchProps) {
  const viewport = useWorkbenchViewport();
  if (!viewport) return <Loading />;
  return <WorkbenchContent {...props} {...viewport} />;
}

function WorkbenchContent({
  width, compact,
  initialWorkspace,
  workspaces, workspaceIssues,
  initialConversations,
  initialSkillCommands,
  initialLocation,
}: WorkbenchProps & Viewport) {
  const t = useTranslations();
  const workspaceId = initialWorkspace.id;
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [skillCommands, setSkillCommands] = useState(initialSkillCommands);
  const [skillRefresh, setSkillRefresh] = useState(0);
  const refreshSkills = useCallback(() => setSkillRefresh(current => current + 1), []);
  useEffect(() => {
    window.addEventListener(skillsChangedEvent, refreshSkills);
    return () => window.removeEventListener(skillsChangedEvent, refreshSkills);
  }, [refreshSkills]);
  useEffect(() => {
    if (!skillRefresh) return;
    const controller = new AbortController();
    void requestJson<SkillsSettingsData>(skillsUrl(workspaceId), { signal: controller.signal })
      .then(({ skills }) => {
        if (!controller.signal.aborted) setSkillCommands(enabledSkills(skills).map(({ name, description }) => ({ name, description })));
      }).catch(() => { /* Keep the last available list if refresh fails. */ });
    return () => controller.abort();
  }, [workspaceId, skillRefresh]);
  const [conversations, setConversations] = useState(initialConversations);
  const editor = useEditorLayout(workspaceId, initialLocation.reading, initialLocation.pane);
  const { editors, pageRequests, open, closeActive, navigate: navigateEditor, restore } = editor;
  const reading = activeTab(editors);
  const file = reading?.path ?? null;
  const comparison = activeTab(editors, otherGroup(editors.activeGroup));
  const secondaryReading = sameReading(reading, comparison) ? null : comparison;
  const split = editors.secondary.tabs.length > 0;
  const readerRef = useRef<HTMLElement>(null);
  const [readerWide, setReaderWide] = useState(true);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setReaderWide(entry.contentRect.width >= 640));
    observer.observe(readerRef.current!);
    return () => observer.disconnect();
  }, []);
  const sideBySide = split && !compact && readerWide;
  const stacked = split && !sideBySide;
  const deferReaderResize = /\.pdf$/i.test(file ?? '') || (sideBySide && /\.pdf$/i.test(comparison?.path ?? ''));
  const [fileLists, setFileLists] = useState({ revision: 0, all: 0, directories: new Map<string, number>() });
  const [papersOnly, setPapersOnly] = useState(false);
  const [commandsOpen, setCommandsOpen] = useState(false);
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return;
      if (document.querySelector('[role="dialog"]:not(.command-palette)')) return;
      event.preventDefault();
      setCommandsOpen(open => !open);
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);
  const [creatingConversation, setCreatingConversation] = useState(false);
  const [readerTools, setReaderTools] = useState<HTMLElement | null>(null);
  const [fileRevisions, setFileRevisions] = useState<Record<string, number>>(
    {},
  );
  const [fileError, setFileError] = useState('');
  const refreshFiles = useCallback((paths?: string[]) => {
    if (paths?.length === 0) return;
    setFileLists(current => {
      const revision = current.revision + 1;
      const all = { revision, all: revision, directories: new Map<string, number>() };
      if (!paths) return all;
      const directories = new Map(current.directories);
      directories.set('', revision);
      for (const path of paths) {
        let parent = path.replace(/\/+$/, '');
        if (!parent) return all;
        while (parent) {
          directories.set(parent, revision);
          if (directories.size > 512) return all;
          parent = parent.slice(0, Math.max(0, parent.lastIndexOf('/')));
        }
      }
      return { ...current, revision, directories };
    });
  }, []);
  const reloadFile = useCallback((path: string) => {
    setFileRevisions(current => ({ ...current, [path]: (current[path] ?? 0) + 1 }));
  }, []);
  const filesChanged = useEffectEvent((paths: string[]) => {
    refreshFiles(paths);
    const touched = paths.includes('') ? [activeTab(editors, 'primary')?.path, activeTab(editors, 'secondary')?.path] : paths;
    const changed = new Set(touched);
    const openPaths = new Set([...editors.primary.tabs, ...editors.secondary.tabs].map(tab => tab.path));
    for (const path of changed) if (path && openPaths.has(path)) reloadFile(path);
  });
  const [conversationId, setConversationId] = useState(() =>
    resolveConversationId(initialConversations, initialLocation.conversation));
  const activeConversation = useRef(conversationId);
  const activateConversation = useCallback((id: string | null) => {
    activeConversation.current = id;
    setConversationId(id);
  }, []);
  const pendingReference = useRef<{ controller: AbortController; id: Promise<string> } | null>(null);
  useEffect(() => () => pendingReference.current?.controller.abort(), []);
  const [models, setModels] = useState<ConfiguredModel[]>([]);
  const [model, setModel] = useState('');
  // Composer drafts are subscribed to in the composer, not at the delivery owner.
  const delivery = useMessageDelivery();
  const [thinkingPreferences, setThinkingPreferences] = useState<Record<string, ThinkingLevel>>(() => {
    try { return z.record(z.string(), thinkingLevelSchema).parse(JSON.parse(localStorage.getItem('research-thinking-levels') ?? '{}')); }
    catch { return {}; }
  });
  const levels = models.find(item => item.id === model)?.thinkingLevels ?? [];
  const thinking = levels.includes(thinkingPreferences[model]) ? thinkingPreferences[model] : levels.includes('medium') ? 'medium' : levels[0];
  const selectThinking = useCallback((value: ThinkingLevel) => {
    const next = { ...thinkingPreferences, [model]: value };
    setThinkingPreferences(next);
    try { localStorage.setItem('research-thinking-levels', JSON.stringify(next)); } catch { /* Storage is optional. */ }
  }, [model, thinkingPreferences]);
  const [drafts] = useState(createConversationDrafts);
  const [modelError, setModelError] = useState('');
  const [modelIssues, setModelIssues] = useState<ModelCatalog['issues']>([]);
  const workbenchRef = useRef<HTMLElement>(null);
  const [pane, setPane] = useState(initialLocation.pane);
  const layout = useDesktopPanels(workbenchRef, compact ? null : width);
  const { setOpen } = layout;
  const materialsOpen = compact ? pane === 'materials' : layout.panels.materials.open;
  const conversationOpen = compact ? pane === 'conversation' : layout.panels.conversation.open;

  const navigate = useCallback((next: Pane) => {
    navigateEditor(next);
    setPane(next);
  }, [navigateEditor]);

  const reveal = useCallback((side: 'conversation' | 'materials') => {
    if (compact) navigate(side);
    else setOpen(side, true);
  }, [compact, navigate, setOpen]);

  const currentConversation = conversations.find(
    (item) => item.id === conversationId,
  );

  const openDocument = useCallback((target: ReadingContext, group: EditorGroupId | 'active' | 'beside' = 'active') => {
    const next = documentReading(target);
    // Plain file and tab opens preserve any mode/position already stored in that group.
    if (target.mode === undefined) delete next.mode;
    open(next, group, 'reader', true);
    setPane('reader');
  }, [open]);
  const openBeside = useCallback((target: ReadingContext) => openDocument(target, 'beside'), [openDocument]);
  const openFileBeside = useCallback((path: string) => openDocument({ path }, 'secondary'), [openDocument]);

  const displayDocument = useEffectEvent((request: ReaderRequest) => {
    if (request.conversationId !== conversationId) return;
    openDocument(request, request.pane);
  });

  const restoreNavigation = useEffectEvent(() => {
    const query = new URLSearchParams(window.location.search);
    const location = readWorkbenchLocation(query);
    restore(location.reading);
    setPane(location.pane);
    activateConversation(resolveConversationId(conversations, location.conversation));
    rememberWorkspace();
  });
  useEffect(() => {
    rememberWorkspace();
    window.addEventListener('popstate', restoreNavigation);
    return () => window.removeEventListener('popstate', restoreNavigation);
  }, [workspaceId]);

  useEffect(() => {
    const stream = new EventSource(
      `/api/workspaces/${workspaceId}/files/events`,
    );
    const controller = new AbortController();
    stream.addEventListener('reader', (event) => {
      try {
        displayDocument(readerRequestSchema.parse(JSON.parse(event.data)));
      } catch (error) {
        setFileError((error as Error).message);
      }
    });
    stream.onmessage = (event) => {
      try {
        const { paths } = fileChangeSchema.parse(JSON.parse(event.data));
        filesChanged(paths);
        setFileError('');
        if (paths.includes('workspace.json') || paths.includes('')) {
          void requestJson<Workspace>(`/api/workspaces/${workspaceId}`, { signal: controller.signal })
            .then(setWorkspace)
            .catch((error) => {
              if (!controller.signal.aborted) setFileError(error.message);
            });
        }
      } catch (error) {
        setFileError((error as Error).message);
      }
    };
    stream.onerror = () =>
      setFileError(t('files.reconnecting'));
    let connected = false;
    stream.onopen = () => {
      if (connected) filesChanged(['']);
      else refreshFiles();
      connected = true;
      setFileError('');
    };
    return () => {
      controller.abort();
      stream.close();
    };
  }, [workspaceId, refreshFiles, t]);

  const modelsRequest = useRef<AbortController | null>(null);
  useEffect(() => {
    async function refreshModels(refresh = false) {
      modelsRequest.current?.abort();
      const controller = new AbortController();
      modelsRequest.current = controller;
      const { signal } = controller;
      try {
        const next = await requestJson<ModelCatalog>('/api/models', {
          signal, headers: refresh ? { 'Cache-Control': 'no-cache' } : undefined,
        });
        if (signal.aborted) return;
        const saved = localStorage.getItem('research-model');
        setModels(next.models);
        setModelIssues(next.issues);
        setModel(current => next.models.find(model => model.id === current)?.id
          ?? next.models.find(model => model.id === saved)?.id ?? next.models[0]?.id ?? '');
        setModelError('');
      } catch (error) {
        if (signal.aborted) return;
        setModels([]);
        setModelIssues([]);
        setModel('');
        setModelError((error as Error).message);
      } finally {
        if (modelsRequest.current === controller) modelsRequest.current = null;
      }
    }

    const changed = () => void refreshModels(true);
    window.addEventListener(modelsChangedEvent, changed);
    void refreshModels();
    return () => {
      window.removeEventListener(modelsChangedEvent, changed);
      modelsRequest.current?.abort();
    };
  }, []);

  const selectModel = useCallback((id: string) => {
    setModel(id);
    localStorage.setItem('research-model', id);
  }, []);

  const selectConversation = useCallback((id: string) => {
    activateConversation(id);
    writeWorkbenchLocation({ conversation: id });
  }, [activateConversation]);

  const clearReading = useCallback(() => {
    closeActive();
    setPane('conversation');
  }, [closeActive]);

  const openFile = useCallback((path: string) => openDocument({ path }), [openDocument]);

  const browseFiles = useCallback(() => {
    reveal('materials');
    requestAnimationFrame(() => workbenchRef.current?.querySelector<HTMLInputElement>('.file-search input')?.focus());
  }, [reveal]);
  const openCommands = useCallback(() => setCommandsOpen(true), []);
  const toggleMaterials = useCallback(() => setOpen('materials', !materialsOpen), [setOpen, materialsOpen]);
  const toggleConversation = useCallback(() => setOpen('conversation', !conversationOpen), [setOpen, conversationOpen]);

  const addConversation = useCallback((conversation: Conversation) => {
    setConversations(current => [conversation, ...current]);
  }, []);

  const referenceConversation = useCallback(async () => {
    if (!workbenchRef.current) throw new DOMException('Workspace closed', 'AbortError');
    if (activeConversation.current) return activeConversation.current;
    if (pendingReference.current) return pendingReference.current.id;

    const controller = new AbortController();
    const id = requestJson<Conversation>(`/api/workspaces/${workspaceId}/conversations`, {
      method: 'POST', signal: controller.signal,
      body: JSON.stringify({ id: crypto.randomUUID(), name: t('conversations.materialQuestion') }),
    }).then(conversation => {
      controller.signal.throwIfAborted();
      addConversation(conversation);
      if (!activeConversation.current) selectConversation(conversation.id);
      return conversation.id;
    }).finally(() => { pendingReference.current = null; });
    pendingReference.current = { controller, id };
    return id;
  }, [workspaceId, t, addConversation, selectConversation]);

  const showReferencedDraft = useCallback((id: string) => {
    if (!workbenchRef.current || activeConversation.current !== id) return;
    reveal('conversation');
    if (window.matchMedia('(pointer: fine)').matches) {
      requestAnimationFrame(() => workbenchRef.current?.querySelector<HTMLTextAreaElement>('.composer textarea')?.focus({ preventScroll: true }));
    }
  }, [reveal]);

  const attachQuote = useCallback(async (quote: ConversationQuote) => {
    const id = await referenceConversation();
    drafts.update(id, current => {
      if (current.quotes.length >= maxTextQuotes) throw new Error(t('errors.quoteCount', {value0: maxTextQuotes}));
      return { ...current, quotes: [...current.quotes, quote] };
    });
    showReferencedDraft(id);
  }, [referenceConversation, drafts, showReferencedDraft, t]);

  const attachImage = useCallback(async (clip: ImageClip) => {
    const id = await referenceConversation();
    drafts.update(id, current => {
      if (current.clips.length >= maxImageClips) throw new Error(t('errors.imageCount', {value0: maxImageClips}));
      return { ...current, clips: [...current.clips, clip] };
    });
    showReferencedDraft(id);
  }, [referenceConversation, drafts, showReferencedDraft, t]);

  const workspaceSwitcher = useMemo(() => <WorkspaceSwitcher workspace={workspace} workspaces={workspaces} onRenamed={setWorkspace} />,
    [workspace, workspaces]);
  const conversationSwitcher = useMemo(() => (
    <EntitySwitcher key={conversationId} className="conversation-name" value={conversationId ?? ''}
      label={t('conversations.switch')} nameLabel={t('conversations.name')}
      items={conversations} onSelect={selectConversation}
      createLabel={t('conversations.create')} onCreate={() => setCreatingConversation(true)}
      onSave={async name => {
        const renamed = await requestJson<Conversation>(
          `/api/workspaces/${workspaceId}/conversations/${currentConversation!.id}`,
          { method: 'PATCH', body: JSON.stringify({ name }) },
        );
        setConversations(current => current.map(item => item.id === renamed.id ? renamed : item));
      }} />
  ), [conversationId, conversations, currentConversation, selectConversation, t, workspaceId]);
  const readerHeader = <FilePreviewHeader workspaceId={workspaceId} path={file} mode={reading?.mode ?? 'preview'}
    onModeChange={mode => { if (file) editor.setMode(editors.activeGroup, file, mode); }}
    onReload={() => { if (file) reloadFile(file); }} toolbarRef={setReaderTools}
    onOpenBeside={() => { if (reading) openBeside(reading); }} onCloseSplit={split ? editor.collapse : undefined} />;
  return (
    <div className={clsx('app-shell workspace-shell', compact ? 'mobile-workbench' : 'desktop-workbench')}
      style={compact ? undefined : layout.style} data-materials-open={materialsOpen} data-conversation-open={conversationOpen}
      data-compact-pane={compact ? pane : undefined}>
      {compact ? (
        <MobileHeader pane={pane} navigate={navigate} workspace={workspaceSwitcher} reader={readerHeader} conversation={conversationSwitcher} />
      ) : (
        <DesktopHeader style={layout.columns.header} workspace={workspaceSwitcher} path={file} conversation={conversationSwitcher}
          materialsOpen={materialsOpen} conversationOpen={conversationOpen}
          toggleMaterials={toggleMaterials} toggleConversation={toggleConversation} />
      )}
      {commandsOpen && <CommandPalette onDismiss={() => setCommandsOpen(false)} workspaceId={workspaceId} workspaces={workspaces} revision={fileLists.revision} onOpenFile={openFile}
        compact={compact}
        actions={{
          toggleMaterials: compact ? () => navigate('materials') : toggleMaterials,
          toggleConversation: compact ? () => navigate('conversation') : toggleConversation,
          newConversation: () => setCreatingConversation(true),
        }} />}
      {creatingConversation && <CreateConversationDialog workspaceId={workspaceId} onCreated={conversation => {
        addConversation(conversation);
        selectConversation(conversation.id);
        reveal('conversation');
      }} open onOpenChange={setCreatingConversation} />}
      <main
        ref={workbenchRef}
        style={compact ? undefined : layout.columns.main}
        className={clsx('workbench', !compact && layout.dragging && 'is-resizing')}
      >
        <aside
          className={clsx('materials-panel', layout.closing === 'materials' && 'collapse-pending')}
          id="materials-panel"
          tabIndex={-1}
          data-collapse-label={t('workspaces.collapseMaterials')}
          aria-label={t('files.materials')}
          data-open={materialsOpen}
        >
          <div className="panel-content" inert={!materialsOpen}>
            {workspaceIssues.map(issue => <p key={issue} role="alert" className="error-message">{issue}</p>)}
            {fileError && (
              <p className="error-message" role="alert">
                {fileError}
              </p>
            )}
            <FileBrowserToolbar onOpenCommands={openCommands} workspaceId={workspaceId} papersOnly={papersOnly} onPapersOnlyChange={setPapersOnly}
              onChanged={refreshFiles} onOpenFile={openFile} />
            <FileBrowser
              workspaceId={workspaceId}
              papersOnly={papersOnly}
              revisions={fileLists}
              activePath={file}
              onOpenFile={openFile}
              onOpenBeside={openFileBeside}
              compact={compact}
              onChanged={refreshFiles}
            />
          </div>
        </aside>
        {!compact && <div className="split-handle materials-handle" {...layout.separator('materials')} />}
        <section ref={readerRef} className="reader-panel" id="reader-panel" tabIndex={-1} aria-label={t('files.reader')}
          inert={compact && pane !== 'reader'} data-resize-mode={deferReaderResize ? 'deferred' : undefined}>
          <div className="editor-groups" data-split={sideBySide} style={sideBySide ? { gridTemplateColumns: splitColumns(editors.splitRatio) } : undefined}>
            {(['primary', 'secondary'] as const).map(id => {
              if (id === 'secondary' && !split) return null;
              const path = editors[id].activePath;
              return <EditorPane key={id} id={id} group={editors[id]} workspaceId={workspaceId}
                focused={editors.activeGroup === id} hidden={stacked && editors.activeGroup !== id} compact={compact}
                split={split} stacked={stacked} mobileTools={compact ? readerTools : null}
                revision={path ? fileRevisions[path] ?? 0 : 0} pageRequest={pageRequests[id] ?? null}
                onFocus={editor.focus} onSwitch={editor.swapFocus} onOpen={openDocument} onOpenBeside={openBeside}
                onClose={editor.close} onCloseSplit={editor.collapse} onMode={editor.setMode} onPage={editor.setPage}
                onReload={reloadFile} onBrowse={browseFiles} onCapture={attachImage} onQuote={attachQuote} />;
            })}
            {sideBySide && <EditorDivider ratio={editors.splitRatio} onResize={editor.setRatio} />}
          </div>
          {(compact ? pane === 'reader' : !conversationOpen) && !!model && <FloatingVoiceAssistant
            workspaceId={workspaceId} model={model} thinkingLevel={thinking} reading={reading} secondaryReading={secondaryReading}
            delivery={delivery} referenceConversation={referenceConversation} onReveal={id => {
              if (id) selectConversation(id);
              reveal('conversation');
            }} />}
        </section>
        {!compact && <div className="split-handle conversation-handle" {...layout.separator('conversation')} />}
        <section
          className={clsx('conversation-panel', layout.closing === 'conversation' && 'collapse-pending')}
          id="conversation-panel"
          data-collapse-label={t('workspaces.collapseConversation')}
          aria-label={t('conversations.title')}
          data-open={conversationOpen}
        >
          <div className="panel-content" inert={!conversationOpen}>
            {modelError && (
              <p className="error-message" role="alert">
                {modelError}
              </p>
            )}
            {modelIssues.map((issue) => (
              <p className="error-message" role="alert" key={issue.provider}>
                {issue.provider}：{issue.message}
              </p>
            ))}
            {currentConversation ? (
              <ConversationPanel
                workspaceId={workspaceId}
                conversation={currentConversation}
                delivery={delivery}
                thinking={thinking}
                onThinkingChange={selectThinking}
                drafts={drafts}
                skillCommands={skillCommands}
                onRunFinished={refreshSkills}
                models={models}
                model={model}
                onModelChange={selectModel}
                reading={reading}
                secondaryReading={secondaryReading}
                onClearReading={clearReading}
                onQuote={attachQuote}
                onOpenDocument={openDocument}
              />
            ) : (
              <div className="chat-empty">
                <p>{t('conversations.none')}</p>
                <button type="button" className="button secondary" onClick={() => setCreatingConversation(true)}>{t('conversations.create')}</button>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
