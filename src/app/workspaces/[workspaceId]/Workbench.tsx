'use client';

import '../../WorkbenchHeader.css';
import '../workbench.css';
import '@/app/conversations/conversations.css';

import { clsx } from 'clsx';
import { useTranslations } from 'use-intl';

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';

import { ConversationPanel } from '@/app/conversations/components/ConversationPanel';
import { createConversationDrafts } from '@/app/conversations/components/use-conversation-drafts';
import type { SkillCommand } from '@/app/conversations/skill-command';
import { CreateConversationDialog } from '@/app/conversations/components/CreateConversationDialog';
import { maxTextQuotes, type Conversation, type ConversationQuote } from '@/app/conversations/schema';
import { FilePreview, FilePreviewHeader } from '@/app/files/components/FilePreview';
import { FileBrowser } from '@/app/files/components/FileBrowser';
import { FileBrowserToolbar } from '@/app/files/components/FileBrowserToolbar';
import { ReaderToolbarProvider } from '@/app/files/components/ReaderToolbar';
import {
  fileChangeSchema,
  maxImageClips,
  readerRequestSchema,
  type ReadingContext,
  type PdfPageRequest,
  type ReaderRequest,
  type ViewMode,
  type ImageClip,
} from '@/app/files/schema';
import { modelsChangedEvent } from '@/app/models/components/model-events';
import type { ConfiguredModel, ModelCatalog } from '@/app/models/schema';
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
  skillCommands: SkillCommand[];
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
  skillCommands,
  initialLocation,
}: WorkbenchProps & Viewport) {
  const t = useTranslations();
  const workspaceId = initialWorkspace.id;
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [conversations, setConversations] = useState(initialConversations);
  const [reading, setReading] = useState(initialLocation.reading);
  const file = reading?.path ?? null;
  const viewMode = reading?.mode ?? 'preview';
  const [pdfPageRequest, setPdfPageRequest] = useState<PdfPageRequest | null>(() => {
    const target = initialLocation.reading;
    return target?.page ? { path: target.path, page: target.page } : null;
  });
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
  const reloadFile = useCallback(() => {
    if (file) setFileRevisions(current => ({ ...current, [file]: (current[file] ?? 0) + 1 }));
  }, [file]);
  const filesChanged = useEffectEvent((paths: string[]) => {
    refreshFiles(paths);
    if (!file) return;
    const html = viewMode === 'preview' && /\.html?$/i.test(file);
    const parent = file.slice(0, file.lastIndexOf('/') + 1);
    if (paths.includes('') || paths.includes(file) || (html && paths.some(path => path.slice(0, path.lastIndexOf('/') + 1) === parent))) {
      reloadFile();
    }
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
    writeWorkbenchLocation({ pane: next }, true);
    setPane(next);
  }, []);

  const reveal = useCallback((side: 'conversation' | 'materials') => {
    if (compact) navigate(side);
    else setOpen(side, true);
  }, [compact, navigate, setOpen]);

  const currentConversation = conversations.find(
    (item) => item.id === conversationId,
  );

  const openDocument = useCallback((target: ReadingContext) => {
    const next = documentReading(target);
    setReading(next);
    setPdfPageRequest(next.page === undefined ? null : { path: next.path, page: next.page });
    writeWorkbenchLocation({ reading: next, pane: 'reader' }, compact);
    setPane('reader');
  }, [compact]);

  const changeMode = useCallback((mode: ViewMode) => {
    if (!file) return;
    const next = { path: file, mode };
    setReading(next);
    writeWorkbenchLocation({ reading: next });
  }, [file]);

  const currentPage = reading?.page;
  const changePage = useCallback((page: number, request?: PdfPageRequest) => {
    if (file && currentPage !== page) {
      const next = { path: file, page };
      setReading(next);
      writeWorkbenchLocation({ reading: next });
    }
    if (request) setPdfPageRequest(current => current === request ? null : current);
  }, [file, currentPage]);

  const displayDocument = useEffectEvent((request: ReaderRequest) => {
    if (request.conversationId !== conversationId) return;
    openDocument(request);
  });

  const restoreNavigation = useEffectEvent(() => {
    const query = new URLSearchParams(window.location.search);
    const location = readWorkbenchLocation(query);
    setReading(location.reading);
    setPane(location.pane);
    setPdfPageRequest(location.reading?.page ? { path: location.reading.path, page: location.reading.page } : null);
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
    setReading(null);
    setPdfPageRequest(null);
    setPane('conversation');
    writeWorkbenchLocation({ reading: null, pane: 'conversation' });
  }, []);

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
  const readerHeader = useMemo(() => <FilePreviewHeader workspaceId={workspaceId} path={file} mode={viewMode} onModeChange={changeMode}
    onReload={reloadFile} toolbarRef={setReaderTools} />, [workspaceId, file, viewMode, changeMode, reloadFile]);
  return (
    <div className={clsx('app-shell workspace-shell', compact ? 'mobile-workbench' : 'desktop-workbench')}
      style={compact ? undefined : layout.style} data-materials-open={materialsOpen} data-conversation-open={conversationOpen}
      data-compact-pane={compact ? pane : undefined}>
      {compact ? (
        <MobileHeader pane={pane} navigate={navigate} workspace={workspaceSwitcher} reader={readerHeader} conversation={conversationSwitcher} />
      ) : (
        <DesktopHeader style={layout.columns.header} workspace={workspaceSwitcher} reader={readerHeader} conversation={conversationSwitcher}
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
              onChanged={refreshFiles}
            />
          </div>
        </aside>
        {!compact && <div className="split-handle materials-handle" {...layout.separator('materials')} />}
        <ReaderToolbarProvider value={readerTools}>
          <FilePreview
            inactive={compact && pane !== 'reader'}
            workspaceId={workspaceId}
            path={file}
            onReload={reloadFile}
            revision={file ? fileRevisions[file] ?? 0 : 0}
            onPageChange={changePage}
            mode={viewMode}
            pageRequest={pdfPageRequest}
            onOpenDocument={openDocument}
            onBrowse={browseFiles}
            onCapture={attachImage}
            onQuote={attachQuote}
          />
        </ReaderToolbarProvider>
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
                drafts={drafts}
                skillCommands={skillCommands}
                models={models}
                model={model}
                onModelChange={selectModel}
                reading={reading}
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
