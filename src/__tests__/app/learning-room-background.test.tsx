import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LearningLiveSessionReference } from '../../shared/learning-live-session';
import { AppContent } from '../../app/AppContent';

const reference = { organization_slug: 'acme', session_id: '00000000-0000-4000-8000-000000000031' };
const mocks = vi.hoisted(() => ({
  request: (() => {}) as (value: LearningLiveSessionReference) => void,
  browserOpen: () => {},
  scopedMessages: vi.fn(),
  signedIn: true,
  restoring: false,
  workspaceLoaded: vi.fn(),
  chatScopeId: 'borrador',
  currentConversationId: null as string | null,
  roomMounts: 0,
}));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.signedIn ? { id: 'learner' } : null, dataUserId: mocks.signedIn ? 'learner' : null, loading: mocks.restoring, sofiaContext: { currentOrganization: { id: 'org', slug: 'acme' }, teams: [] } }) }));
vi.mock('../../hooks/useChatManager', () => ({ useChatManager: () => ({ conversations: [], chatScopeId: mocks.chatScopeId, currentConversationId: mocks.currentConversationId, getScopedMessagesHandler: () => mocks.scopedMessages }) }));
vi.mock('../../hooks/useFolderManager', () => ({ useFolderManager: () => ({}) }));
vi.mock('../../hooks/useIrisData', () => ({ useIrisData: () => ({}) }));
vi.mock('../../hooks/useTheme', () => ({ useTheme: () => ({ theme: 'dark', setTheme: vi.fn() }) }));
vi.mock('../../app/useAppBootstrap', () => ({ useAppBootstrap: vi.fn() }));
vi.mock('../../app/useAppDerivedData', () => ({ useAppDerivedData: () => ({}) }));
vi.mock('../../app/useAppIpcTriggers', () => ({ useAppIpcTriggers: () => ({}) }));
vi.mock('../../app/useAppViewHandlers', () => ({ useAppViewHandlers: () => ({}) }));
vi.mock('../../app/useAutoDismissNotice', () => ({ useAutoDismissNotice: vi.fn() }));
vi.mock('../../app/useCloseActiveChatMenu', () => ({ useCloseActiveChatMenu: vi.fn() }));
vi.mock('../../app/useLegacyUserMigration', () => ({ useLegacyUserMigration: vi.fn() }));
vi.mock('../../app/useMeetingTriggerNotice', () => ({ useMeetingTriggerNotice: vi.fn() }));
vi.mock('../../app/useShareLinkRouting', () => ({ useShareLinkRouting: vi.fn() }));
vi.mock('../../app/useLearningLiveSession', async () => {
  const { useState } = await import('react');
  return { useLearningLiveSession: ({ onRequested }: { onRequested: () => void }) => {
    const [selected, setSelected] = useState<LearningLiveSessionReference | null>(null);
    mocks.request = (value) => { setSelected(value); onRequested(); };
    return { reference: selected, select: mocks.request, dismiss: () => setSelected(null) };
  } };
});
vi.mock('../../services/integrated-browser-service', () => ({ integratedBrowserService: {
  isAvailable: () => true,
  subscribe: ({ onOpenRequested }: { onOpenRequested: () => void }) => { mocks.browserOpen = onOpenRequested; return () => {}; },
} }));
vi.mock('../../services/browser-writing', () => ({ improveBrowserSelection: vi.fn() }));
vi.mock('../../services/learning-live-service', () => ({ learningLiveService: { workspace: vi.fn().mockResolvedValue({ success: true, snapshot: { can_manage: false, session: { title: 'Clase del participante' } } }) } }));
vi.mock('../../components/Auth', () => ({ Auth: () => <button>Entrar a SofLIA</button> }));
vi.mock('../../app/AppLoadingScreen', () => ({ AppLoadingScreen: ({ isExiting }: { isExiting: boolean }) => <span data-testid="intro" data-exiting={isExiting} /> }));
vi.mock('../../app/AppModals', () => ({ AppModals: () => null }));
vi.mock('../../app/OrbWindowRoot', () => ({ OrbWindowRoot: () => null }));
vi.mock('../../components/ui/AppTitleBar', () => ({ AppTitleBar: () => <div>Controles de ventana</div> }));
vi.mock('../../app/AppSidebar', () => ({ AppSidebar: ({ onOpenBrowser }: { onOpenBrowser: () => void }) => <aside aria-label="Conversaciones"><button onClick={onOpenBrowser}>Abrir navegador</button></aside> }));
vi.mock('../../app/AppWorkspace', () => {
  mocks.workspaceLoaded();
  return { AppWorkspace: ({ browserWorkspaceOpen, onOpenLiveSessions }: { browserWorkspaceOpen: boolean; onOpenLiveSessions: () => void }) => <div>{browserWorkspaceOpen && <div data-testid="browser-workspace">Navegador</div>}<div data-testid="old-chat">Conversación anterior</div><button onClick={onOpenLiveSessions}>Ver sesiones</button></div> };
});
vi.mock('../../components/learning-live/LearningSessions', () => ({ LearningSessions: ({ onSelect }: { onSelect: (value: LearningLiveSessionReference) => void }) => <section aria-label="Agenda de sesiones"><button onClick={() => onSelect(reference)}>Seleccionar sesión</button></section> }));
vi.mock('../../components/learning-live/LearningWorkspace', async () => {
  const { useState } = await import('react');
  return { LearningWorkspace: function TestWorkspace({ onMinimize, onClose }: { onMinimize?: () => void; onClose: () => void }) {
    const [mount] = useState(() => { mocks.roomMounts += 1; return mocks.roomMounts; });
    return <section aria-label="Aula en curso" data-mount={mount}><button onClick={onMinimize}>Volver a mis sesiones</button><button onClick={onClose}>Salir del aula</button></section>;
  } };
});
vi.mock('../../components/agents/AgentActivityPanel', () => ({ AgentActivityPanel: () => <div data-testid="agents">Actividad de agentes</div> }));
vi.mock('../../components/agents/AgentActivityProvider', () => ({ AgentActivityProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('../../components/artifacts/ArtifactViewerProvider', () => ({ ArtifactViewerProvider: ({ children }: { children: React.ReactNode }) => children }));

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  mocks.signedIn = true;
  mocks.restoring = false;
  mocks.workspaceLoaded.mockClear();
  mocks.chatScopeId = 'borrador';
  mocks.currentConversationId = null;
});
afterEach(() => vi.useRealTimers());
async function openApp() {
  const app = render(<AppContent />);
  act(() => { vi.advanceTimersByTime(6000); });
  vi.useRealTimers();
  await act(async () => { await vi.dynamicImportSettled(); });
  return app;
}

describe('la clase continúa al salir del aula', () => {
  it('minimiza sin desmontar la llamada y la barra de clase en curso la restaura', async () => {
    mocks.roomMounts = 0;
    await openApp();
    await act(async () => { mocks.request(reference); await vi.dynamicImportSettled(); });
    const room = await screen.findByRole('region', { name: 'Aula en curso' }, { timeout: 5000 });
    expect(screen.queryByRole('region', { name: 'Clase en curso' })).not.toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Volver a mis sesiones' })); await vi.dynamicImportSettled(); });
    expect(await screen.findByRole('region', { name: 'Agenda de sesiones' })).toBeInTheDocument();
    expect(screen.getByTestId('live-room-host')).toHaveAttribute('data-state', 'background');
    expect(screen.getByTestId('live-room-host')).toHaveAttribute('inert');
    expect(screen.getByRole('complementary', { name: 'Conversaciones' })).toBeInTheDocument();
    const bar = await screen.findByRole('region', { name: 'Clase en curso' });
    await act(async () => { fireEvent.click(within(bar).getByRole('button', { name: 'Volver al aula' })); await vi.dynamicImportSettled(); });
    expect(screen.getByRole('region', { name: 'Aula en curso', hidden: true })).toBe(room);
    expect(screen.getByTestId('live-room-host')).toHaveAttribute('data-state', 'visible');
    expect(mocks.roomMounts).toBe(1);
    expect(screen.queryByRole('region', { name: 'Clase en curso' })).not.toBeInTheDocument();
  });
  it('abrir Sesiones durante la clase regresa al aula y salir la cierra', async () => {
    mocks.roomMounts = 0;
    await openApp();
    await act(async () => { mocks.request(reference); await vi.dynamicImportSettled(); });
    await screen.findByRole('region', { name: 'Aula en curso' }, { timeout: 5000 });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Volver a mis sesiones' })); await vi.dynamicImportSettled(); });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Abrir navegador' })); await vi.dynamicImportSettled(); });
    expect(await screen.findByTestId('browser-workspace')).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Ver sesiones' })); await vi.dynamicImportSettled(); });
    expect(screen.getByTestId('live-room-host')).toHaveAttribute('data-state', 'visible');
    expect(mocks.roomMounts).toBe(1);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Salir del aula' })); await vi.dynamicImportSettled(); });
    expect(screen.queryByTestId('live-room-host')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Clase en curso' })).not.toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Agenda de sesiones' })).toBeInTheDocument();
  });
});
