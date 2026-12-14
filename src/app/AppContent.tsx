import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Auth } from '../components/Auth';
import { AuthChrome } from '../components/auth/AuthChrome';
import { AppLoadingScreen, type StartupLogoExitTarget } from './AppLoadingScreen';
import { AppTitleBar } from '../components/ui/AppTitleBar';
import { useProjectWorkspace } from './useProjectWorkspace';
import type { ActiveView, ShareLinkNotice, ShareTarget } from './app-types';
import type { SettingsTab } from '../components/UnifiedSettingsModal';
import type { UserAISettings } from '../services/settings-service';
import { useAppBootstrap } from './useAppBootstrap';
import { useAppDerivedData } from './useAppDerivedData';
import { useAppIpcTriggers } from './useAppIpcTriggers';
import { useAppViewHandlers } from './useAppViewHandlers';
import { useAutoDismissNotice } from './useAutoDismissNotice';
import { useCloseActiveChatMenu } from './useCloseActiveChatMenu';
import { useLegacyUserMigration } from './useLegacyUserMigration';
import { useMeetingTriggerNotice } from './useMeetingTriggerNotice';
import { useLearningLiveSession } from './useLearningLiveSession';
import { useShareLinkRouting } from './useShareLinkRouting';
import { useAuth } from '../contexts/AuthContext';
import { useChatManager } from '../hooks/useChatManager';
import { useFolderManager } from '../hooks/useFolderManager';
import { useIrisData } from '../hooks/useIrisData';
import { useTheme } from '../hooks/useTheme';
import { integratedBrowserService, type BrowserSelectionActionRequest } from '../services/integrated-browser-service';
import { improveBrowserSelection } from '../services/browser-writing';
import { AgentActivityPanel } from '../components/agents/AgentActivityPanel';
import { ArtifactViewerProvider } from '../components/artifacts/ArtifactViewerProvider';
import { AgentActivityProvider } from '../components/agents/AgentActivityProvider';
import { isOrbWindow as detectOrbWindow } from './window-mode';

const STARTUP_INTRO_DURATION_MS = 4200;
const AppModals = lazy(() => import('./AppModals').then(module => ({ default: module.AppModals })));
const AppSidebar = lazy(() => import('./AppSidebar').then(module => ({ default: module.AppSidebar })));
const AppWorkspace = lazy(() => import('./AppWorkspace').then(module => ({ default: module.AppWorkspace })));
const OrbWindowRoot = lazy(() => import('./OrbWindowRoot').then(module => ({ default: module.OrbWindowRoot })));
const LiveClassReturnBar = lazy(() => import('../components/learning-live/LiveClassReturnBar').then(module => ({ default: module.LiveClassReturnBar })));
const LearningWorkspace = lazy(() => import('../components/learning-live/LearningWorkspace').then(module => ({ default: module.LearningWorkspace })));
const LearningSessions = lazy(() => import('../components/learning-live/LearningSessions').then(module => ({ default: module.LearningSessions })));
const STARTUP_AUTH_GRACE_MS = 700;
const STARTUP_OVERLAY_EXIT_MS = 1250;

type SidebarPosition = 'left' | 'right' | 'bottom';

function resolveStoredSidebarPosition(value: string | null): SidebarPosition {
  return value === 'right' || value === 'bottom' || value === 'left' ? value : 'left';
}

export function AppContent() {
  const auth = useAuth();
  const {
    user,
    dataUserId,
    loading,
    signOut,
    sofiaContext,
    liaDegraded,
    liaStatusMessage,
    retryConversations,
  } = auth;
  const [activeView, setActiveView] = useState<ActiveView>('chat');
  const [projectSelectionScope, setProjectSelectionScope] = useState<string | null>(null);
  const [unifiedProject, setUnifiedProject] = useState<{ workspaceId: string; projectId: string } | null>(null);
  const [isBrowserWorkspaceOpen, setIsBrowserWorkspaceOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [externalPrompt, setExternalPrompt] = useState<string | null>(null);
  const [externalSelection, setExternalSelection] = useState<BrowserSelectionActionRequest | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const [shareLinkNotice, setShareLinkNotice] = useState<ShareLinkNotice | null>(null);
  const [userSettings, setUserSettings] = useState<UserAISettings | null>(null);
  const [isUnifiedSettingsOpen, setIsUnifiedSettingsOpen] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState<SettingsTab>('ai');
  const [sidebarPosition, setSidebarPosition] = useState<SidebarPosition>(() => {
    return resolveStoredSidebarPosition(localStorage.getItem('sofLia_sidebarPosition'));
  });
  const dismissShareLinkNotice = useCallback(() => setShareLinkNotice(null), []);
  const userId = dataUserId ?? undefined;
  const orgId = sofiaContext?.currentOrganization?.id || '';
  // Equipos de la organizacion activa (equipos SOFIA = equipos IRIS por id) para segmentar IRIS.
  const orgTeamIds = useMemo(
    () => (sofiaContext?.teams || []).filter((team) => team.organization_id === orgId).map((team) => team.id),
    [sofiaContext?.teams, orgId],
  );
  const accessUserIds = useMemo(() => Array.from(new Set([dataUserId, user?.id].filter((value): value is string => Boolean(value)))), [dataUserId, user?.id]);
  const chat = useChatManager({ userId, orgId, accessUserIds });
  const folder = useFolderManager({ userId, orgId, accessUserIds, conversations: chat.conversations, setConversations: chat.setConversations });
  const iris = useIrisData(orgTeamIds);
  const { theme, setTheme } = useTheme();
  const isOrbWindow = detectOrbWindow();
  const [showStartupIntro, setShowStartupIntro] = useState(() => !isOrbWindow);
  const [startupAuthGraceElapsed, setStartupAuthGraceElapsed] = useState(() => isOrbWindow);
  const [renderStartupOverlay, setRenderStartupOverlay] = useState(() => !isOrbWindow);
  const [isStartupOverlayExiting, setIsStartupOverlayExiting] = useState(false);
  const ipc = useAppIpcTriggers({ isOrbWindow });
  const [liveRoomMinimized, setLiveRoomMinimized] = useState(false);
  const liveWorkspace = useLearningLiveSession({ auth, enabled: !isOrbWindow, onNotice: setShareLinkNotice, onRequested: () => { setIsBrowserWorkspaceOpen(false); setLiveRoomMinimized(false); setActiveView('live-sessions'); } });
  const liveRoomVisible = !!liveWorkspace.reference && activeView === 'live-sessions' && !liveRoomMinimized;
  // El aula sigue montada mientras exista: navegar por SofLIA no corta la llamada.
  // En segundo plano se vuelve invisible e inerte sin `display: none`, para que el
  // iframe siga renderizando video y pantalla compartida.
  const liveRoomInBackground = !!liveWorkspace.reference && !liveRoomVisible;
  const projectScopeStale = (activeView === 'project' || activeView === 'project-hub') && projectSelectionScope !== userId + '/' + orgId;
  const browserWorkspaceVisible = isBrowserWorkspaceOpen && !liveRoomVisible && !projectScopeStale;
  const closeLiveRoom = () => { setLiveRoomMinimized(false); liveWorkspace.dismiss(); setIsBrowserWorkspaceOpen(false); setActiveView('live-sessions'); };
  const minimizeLiveRoom = () => { setLiveRoomMinimized(true); setIsBrowserWorkspaceOpen(false); setActiveView('live-sessions'); };
  const restoreLiveRoom = () => { setLiveRoomMinimized(false); setIsBrowserWorkspaceOpen(false); setActiveView('live-sessions'); };
  // Prácticas del aula: la pestaña se abre en el navegador integrado y la clase sigue en segundo plano.
  const openLiveBrowser = useCallback(async (url?: string) => {
    const response = await integratedBrowserService.createTab(url);
    if (!response.success) throw new Error('No se pudo abrir el navegador integrado.');
    setLiveRoomMinimized(true); setIsBrowserWorkspaceOpen(true);
  }, []);
  const { getScopedMessagesHandler } = chat;
  const scopedMessagesHandler = useMemo(() => getScopedMessagesHandler(folder.currentFolderId), [folder.currentFolderId, getScopedMessagesHandler]);
  const handlers = useAppViewHandlers({ activeView, chat, folder, setActiveView, setExternalPrompt });
  const derived = useAppDerivedData({ auth, chat, folder, userSettings });
  const projectWorkspace = useProjectWorkspace({ selectionScope: projectSelectionScope, activeView, unifiedProject, chat, folder, userId, orgId, browserOpen: browserWorkspaceVisible, setBrowserOpen: setIsBrowserWorkspaceOpen, onExit: () => { setExternalSelection(null); setExternalPrompt(null); setActiveView('chat'); } });

  const openFolderProject = (id: string) => { setExternalSelection(null); setExternalPrompt(null); setProjectSelectionScope(userId + '/' + orgId); handlers.handleOpenProject(id); };

  useLegacyUserMigration(user?.id, userId);
  useCloseActiveChatMenu(chat.activeMenuChatId, chat.setActiveMenuChatId);
  useAppBootstrap({ chat, folder, orgId, setUserSettings, userId });
  useShareLinkRouting({ chat: { loadInitialConversations: chat.loadInitialConversations }, folder: { loadInitialFolders: folder.loadInitialFolders }, handleOpenProject: openFolderProject, handleSelectConversation: handlers.handleSelectConversation, orgId, pendingShareLink: ipc.pendingShareLink, setPendingShareLink: ipc.setPendingShareLink, setShareLinkNotice, userId });
  useMeetingTriggerNotice({ pendingMeetingTrigger: ipc.pendingMeetingTrigger, setPendingMeetingTrigger: ipc.setPendingMeetingTrigger, setShareLinkNotice, userId });
  useAutoDismissNotice(shareLinkNotice, dismissShareLinkNotice);

  useEffect(() => {
    if (!user || !integratedBrowserService.isAvailable()) return undefined;
    return integratedBrowserService.subscribe({
      onOpenRequested: () => setIsBrowserWorkspaceOpen(true),
      // El menu contextual adjunta la seleccion al compositor del chat; nunca
      // envia el turno. El usuario escribe su peticion y decide cuando mandarla.
      onSelectionAction: (request) => {
        setIsBrowserWorkspaceOpen(true);
        setExternalSelection(request);
      },
      // Mejorar la redaccion se resuelve en el panel de la propia pagina: no
      // abre el chat ni toca la conversacion. Siempre se responde —con texto o
      // con error— para que el panel no se quede esperando.
      onWritingRequest: (request) => {
        void improveBrowserSelection(request)
          .then((text) => integratedBrowserService.resolveWriting({ requestId: request.requestId, text }))
          .catch((error) => integratedBrowserService.resolveWriting({
            requestId: request.requestId,
            error: error instanceof Error ? error.message : 'No se pudo mejorar el texto.',
          }))
          .catch(() => undefined);
      },
    });
  }, [user]);

  useEffect(() => {
    if (isOrbWindow) {
      setShowStartupIntro(false);
      setStartupAuthGraceElapsed(true);
      return undefined;
    }

    const introTimer = window.setTimeout(() => {
      setShowStartupIntro(false);
    }, STARTUP_INTRO_DURATION_MS);
    const authGraceTimer = window.setTimeout(() => {
      setStartupAuthGraceElapsed(true);
    }, STARTUP_INTRO_DURATION_MS + STARTUP_AUTH_GRACE_MS);

    return () => {
      window.clearTimeout(introTimer);
      window.clearTimeout(authGraceTimer);
    };
  }, [isOrbWindow]);

  useEffect(() => {
    const loadSidebarPosition = async () => {
      try {
        if (window.computerUse?.getSidebarPosition) {
          const pos = await window.computerUse.getSidebarPosition();
          if (pos === 'left' || pos === 'right' || pos === 'bottom') {
            setSidebarPosition(pos);
            localStorage.setItem('sofLia_sidebarPosition', pos);
          }
        }
      } catch (err) {
        console.error('Error loading sidebar position from backend:', err);
      }
    };
    loadSidebarPosition();

    const handleUpdate = () => {
      setSidebarPosition(resolveStoredSidebarPosition(localStorage.getItem('sofLia_sidebarPosition')));
    };
    window.addEventListener('sofLia_sidebarPositionChanged', handleUpdate);
    return () => window.removeEventListener('sofLia_sidebarPositionChanged', handleUpdate);
  }, []);

  // El formulario puede aparecer al resolverse la sesión. Una transición que
  // ya comenzó no vuelve a cubrir el acceso cuando el usuario empieza a entrar.
  const shouldShowStartupIntro = renderStartupOverlay && !isStartupOverlayExiting && !isOrbWindow
    && (user ? showStartupIntro : loading && !startupAuthGraceElapsed);
  const startupLogoExitTarget: StartupLogoExitTarget = user
    ? sidebarPosition === 'right'
      ? 'workspace-right'
      : sidebarPosition === 'bottom'
        ? 'workspace-bottom'
        : 'workspace-left'
    : 'login';

  useEffect(() => {
    if (shouldShowStartupIntro || !renderStartupOverlay) return undefined;

    setIsStartupOverlayExiting(true);
    const overlayTimer = window.setTimeout(() => {
      setRenderStartupOverlay(false);
      setIsStartupOverlayExiting(false);
    }, STARTUP_OVERLAY_EXIT_MS);

    return () => window.clearTimeout(overlayTimer);
  }, [renderStartupOverlay, shouldShowStartupIntro]);

  const appShell = !user && !isOrbWindow ? (
    auth.sessionRecovery ? (
      <AuthChrome>
        <p className="text-center text-sm" role="status">
          {auth.sessionRecovery === 'retrying' ? 'Esperando conexión para recuperar tu sesión…' : 'Comprobando tu sesión…'}
        </p>
      </AuthChrome>
    ) : <Auth key="auth" sessionRequest={liveWorkspace.pendingReference} sessionRequestError={liveWorkspace.pendingError} onDismissSessionRequest={liveWorkspace.dismiss} />
  ) : isOrbWindow ? (
    <Suspense fallback={<div role="status">Cargando avatar…</div>}><OrbWindowRoot key="orb-window" /></Suspense>
  ) : (
    <AgentActivityProvider activeConversationId={chat.chatScopeId} conversationTitles={Object.fromEntries(chat.conversations.map(conversation => [conversation.id, conversation.title]))} openConversation={id => { void handlers.handleSelectConversation(id); }}><ArtifactViewerProvider key={(user?.id ?? "") + ":" + orgId + ":" + chat.chatScopeId}>
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-background dark:bg-background-dark">
      {!browserWorkspaceVisible && <AppTitleBar />}
      <div className="relative flex min-h-0 flex-1 w-full overflow-hidden">
      <div className={`flex min-h-0 min-w-0 flex-1 overflow-hidden ${!projectWorkspace.navigation && !browserWorkspaceVisible && !liveRoomVisible && sidebarPosition === 'bottom' ? 'flex-col-reverse' : !liveRoomVisible && sidebarPosition === 'right' ? 'flex-row-reverse' : 'flex-row'}`}>
        {(!browserWorkspaceVisible || !!projectWorkspace.navigation) && !liveRoomVisible && <Suspense fallback={null}><AppSidebar
          projectNavigation={projectWorkspace.navigation}
          activeView={activeView}
          browserOpen={browserWorkspaceVisible}
          auth={auth}
          avatarUrl={derived.avatarUrl ?? undefined}
          chat={chat}
          displayName={derived.displayName}
          folder={folder}
          initials={derived.initials}
          iris={iris}
          isSidebarOpen={isSidebarOpen}
          position={sidebarPosition}
          onDeleteConversation={handlers.handleDeleteConversation}
          onDeleteFolder={handlers.handleDeleteFolder}
          onIrisIssueClick={handlers.handleIrisIssueClick}
          onIrisProjectClick={handlers.handleIrisProjectClick}
          onNewChat={handlers.handleNewChat}
          onOpenProject={openFolderProject}
          activeUnifiedProjectId={unifiedProject?.projectId ?? null}
          onOpenUnifiedProject={(workspaceId, projectId) => {
            setExternalSelection(null); setExternalPrompt(null);
            setProjectSelectionScope(userId + '/' + orgId);
            setUnifiedProject({ workspaceId, projectId });
            setActiveView('project-hub');
          }}
          onOpenMeetings={() => setActiveView('meetings')}
          onOpenBrowser={() => setIsBrowserWorkspaceOpen(true)}
          onOpenSettings={() => { setActiveSettingsTab('ai'); setIsUnifiedSettingsOpen(true); }}
          onSelectConversation={handlers.handleSelectConversation}
          onSignOut={signOut}
          onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          setTheme={setTheme}
          theme={theme}
        /></Suspense>}
        {liveWorkspace.reference && <div className={liveRoomVisible ? 'flex min-h-0 min-w-0 flex-1 flex-col' : 'pointer-events-none fixed inset-0 -z-10 flex flex-col opacity-0'} data-testid="live-room-host" data-state={liveRoomVisible ? 'visible' : 'background'} aria-hidden={!liveRoomVisible || undefined} inert={!liveRoomVisible}><Suspense fallback={<div role="status">Cargando aula…</div>}><LearningWorkspace key={`${user?.id}:${liveWorkspace.reference.organization_slug}:${liveWorkspace.reference.session_id}`} reference={liveWorkspace.reference} onClose={closeLiveRoom} onBackToSessions={closeLiveRoom} onMinimize={minimizeLiveRoom} onOpenBrowser={openLiveBrowser} /></Suspense></div>}
        {!liveRoomVisible && !browserWorkspaceVisible && activeView === 'live-sessions' && <Suspense fallback={<div role="status">Cargando sesiones…</div>}><LearningSessions key={`${user?.id}:${orgId}`} organizationSlug={sofiaContext?.currentOrganization?.slug} organizationName={sofiaContext?.currentOrganization?.name} onOpenManagement={async (url) => {
          const response = await integratedBrowserService.createTab(url);
          if (!response.success) throw new Error('No se pudo abrir Learning.');
          setIsBrowserWorkspaceOpen(true);
        }} onSelect={liveWorkspace.select} onClose={() => setActiveView('chat')} /></Suspense>}
        {!liveRoomVisible && (activeView !== 'live-sessions' || browserWorkspaceVisible) && <Suspense fallback={<div role="status">Cargando espacio de trabajo…</div>}><AppWorkspace key={(userId ?? '') + ':' + orgId}
          accessUserIds={accessUserIds}
          activeView={activeView}
          avatarUrl={derived.avatarUrl ?? undefined}
          browserWorkspaceOpen={browserWorkspaceVisible}
          onCloseBrowserWorkspace={() => setIsBrowserWorkspaceOpen(false)}
          chat={chat}
          currentConversation={derived.currentConversation}
          currentFolder={derived.currentFolder}
          unifiedProject={unifiedProject}
          projectWorkspace={projectWorkspace}
          externalPrompt={externalPrompt}
          externalSelection={externalSelection}
          onExternalSelectionProcessed={() => setExternalSelection(null)}
          folder={folder}
          liaDegraded={liaDegraded}
          liaStatusMessage={liaStatusMessage}
          onRetryConversations={retryConversations}
          onDeleteConversation={handlers.handleDeleteConversation}
          onExternalPromptProcessed={() => setExternalPrompt(null)}
          onMessagesChange={scopedMessagesHandler}
          onNewChat={handlers.handleNewChat}
          onNewChatInProject={handlers.handleNewChatInProject}
          onNewChatWithMessage={handlers.handleNewChatWithMessage}
          onSelectConversation={handlers.handleSelectConversation}
          onOpenBrowser={() => setIsBrowserWorkspaceOpen(true)}
          onOpenMeetings={() => { setIsBrowserWorkspaceOpen(false); setActiveView('meetings'); }}
          onOpenLiveSessions={() => { if (liveWorkspace.reference) restoreLiveRoom(); else { liveWorkspace.dismiss(); setIsBrowserWorkspaceOpen(false); setActiveView('live-sessions'); } }}
          orgId={orgId}
          setShareTarget={setShareTarget}
          shareLinkNotice={shareLinkNotice}
          userId={userId}
          userSettings={userSettings}
        /></Suspense>}
        <Suspense fallback={null}><AppModals
          folder={folder}
          movingChat={derived.movingChat}
          shareTarget={shareTarget}
          userId={userId}
          orgId={orgId}
          user={user}
          userSettings={userSettings}
          sofiaContext={sofiaContext}
          isUnifiedSettingsOpen={isUnifiedSettingsOpen}
          activeSettingsTab={activeSettingsTab}
          onSetShareTarget={setShareTarget}
          onSetUserSettings={setUserSettings}
          onSetUnifiedSettingsOpen={setIsUnifiedSettingsOpen}
          onConfirmDeleteFolder={handlers.handleConfirmDeleteFolder}
          onCancelDeleteFolder={handlers.handleCancelDeleteFolder}
        /></Suspense>
      </div>
      {/* En el navegador el panel flota dentro de su layout para reservar espacio a la vista nativa. */}
      {!browserWorkspaceVisible && !liveRoomVisible && <AgentActivityPanel className="absolute bottom-3 right-3 top-3 z-40 max-w-[calc(100%-24px)]" />}
      {liveRoomInBackground && <Suspense fallback={null}><LiveClassReturnBar onReturn={restoreLiveRoom} /></Suspense>}
      </div>
    </div>
    </ArtifactViewerProvider></AgentActivityProvider>
  );

  return (
    <div className={`h-screen w-screen overflow-hidden ${isOrbWindow ? 'bg-transparent' : 'bg-[#f4faf9] dark:bg-[#080b11]'}`}>
      <div className="h-full w-full" aria-hidden={shouldShowStartupIntro}>
        {appShell}
      </div>
      {renderStartupOverlay && (
        <AppLoadingScreen
          isExiting={isStartupOverlayExiting}
          isOrbWindow={isOrbWindow}
          logoExitTarget={startupLogoExitTarget}
          themeMode={theme}
        />
      )}
    </div>
  );
}
