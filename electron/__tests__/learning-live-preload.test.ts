import { describe, expect, it, vi } from 'vitest';
import { exposeLearningLiveApi } from '../preload/learning-live-api';
import { ALLOWED_IPC_CHANNELS } from '../preload/channels';
import type { SafeIpc } from '../preload/types';
import type { WorkspaceOperation } from '../../src/shared/learning-workspace.contract';
import type { studioOperationSchema } from '../../src/shared/live-studio.contract';
import type { LiveNotesOperation } from '../../src/shared/live-notes.contract';
import type { z } from 'zod';

describe('contrato preload de clases Learning', () => {
  it('expone solo apertura consulta y suscripción con canales permitidos', async () => {
    const bridge = { exposeInMainWorld: vi.fn() };
    const ipc = { safeInvoke: vi.fn(), safeOn: vi.fn(() => () => {}) } as unknown as SafeIpc;
    exposeLearningLiveApi(bridge, ipc);
    const api = bridge.exposeInMainWorld.mock.calls[0][1] as {
      catalog: (request: { organization_slug: string; page: number }) => Promise<unknown>;
      open: (ref: { organization_slug: string; session_id: string }) => Promise<unknown>;
      workspace: (ref: { organization_slug: string; session_id: string }, operation: WorkspaceOperation) => Promise<unknown>;
      studio: (ref: { organization_slug: string; session_id: string }, operation: z.infer<typeof studioOperationSchema>) => Promise<unknown>;
      watchStudio: (ref: { organization_slug: string; session_id: string }) => Promise<unknown>;
      unwatchStudio: () => Promise<unknown>;
      onStudioEvent: (cb: () => void) => () => void;
      getPending: () => Promise<unknown>; onRequested: (cb: () => void) => () => void;
      dismissPending: (ref: { organization_slug: string; session_id: string }) => Promise<unknown>;
      notes: (ref: { organization_slug: string; session_id: string }, operation: LiveNotesOperation) => Promise<unknown>;
      captureStage: (rect: { x: number; y: number; width: number; height: number }) => Promise<unknown>;
    };
    const ref = { organization_slug: 'acme', session_id: '00000000-0000-4000-8000-000000000031' };
    await api.open(ref); await api.getPending(); api.onRequested(() => {});
    await api.dismissPending(ref);
    expect(ipc.safeInvoke).toHaveBeenCalledWith('learning-live:dismiss-pending', ref);
    expect(ALLOWED_IPC_CHANNELS).toContain('learning-live:dismiss-pending');
    await api.workspace(ref, { type: 'snapshot' });
    await api.studio(ref, { type: 'snapshot' });
    await api.watchStudio(ref); await api.unwatchStudio(); api.onStudioEvent(() => {});
    await api.catalog({ organization_slug: 'acme', page: 0 });
    await api.notes(ref, { type: 'context' });
    await api.captureStage({ x: 10, y: 20, width: 640, height: 360 });
    expect(ipc.safeInvoke).toHaveBeenCalledWith('learning-live:notes', { ...ref, operation: { type: 'context' } });
    expect(ipc.safeInvoke).toHaveBeenCalledWith('learning-live:capture-stage', { x: 10, y: 20, width: 640, height: 360 });
    expect(ipc.safeInvoke).toHaveBeenCalledWith('learning-live:catalog', { organization_slug: 'acme', page: 0 });
    expect(ipc.safeInvoke).toHaveBeenCalledWith('learning-live:workspace', { ...ref, operation: { type: 'snapshot' } });
    expect(ipc.safeInvoke).toHaveBeenCalledWith('learning-live:open', ref);
    expect(ipc.safeInvoke).toHaveBeenCalledWith('learning-live:studio', { ...ref, operation: { type: 'snapshot' } });
    expect(ipc.safeInvoke).toHaveBeenCalledWith('learning-live:watch-studio', ref);
    expect(ipc.safeInvoke).toHaveBeenCalledWith('learning-live:unwatch-studio');
    expect(ipc.safeOn).toHaveBeenCalledWith('learning-live:studio-event', expect.any(Function));
    for (const channel of ['learning-live:open', 'learning-live:workspace', 'learning-live:catalog', 'app:get-pending-learning-session', 'app:learning-session', 'learning-live:studio', 'learning-live:watch-studio', 'learning-live:unwatch-studio', 'learning-live:studio-event', 'learning-live:notes', 'learning-live:capture-stage'])
      expect(ALLOWED_IPC_CHANNELS).toContain(channel);
  });
});
