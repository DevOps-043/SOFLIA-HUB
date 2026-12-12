import type { BrowserWindow } from 'electron';
import type { WhatsAppService } from './whatsapp-service';
import type { CommunicationHubService } from './communication-hub/service';
import { communicationGateway } from './communication-hub/ipc-gateway';
import { communicationActor, communicationConnection } from './communication-hub/ipc-contract';
import { assertCommunicationOperation, withoutCommunicationOperation } from './communication-hub/operation-context';
import { legacyAccess, legacyGroup, legacyHistory, legacyNumbers, legacyPersonalization } from './communication-hub/legacy-contract';
import { publicWhatsAppStatus, WhatsAppEventViewers } from './communication-hub/whatsapp-event-viewers';
import { reviewWhatsAppAccess, reviewWhatsAppAllowedNumbers, reviewWhatsAppGroups } from './communication-hub/whatsapp-approval';
import type { TaskScheduler } from './task-scheduler';
import { isLegacyTaskId, isLegacyWhatsAppTask } from './task-scheduler/legacy-whatsapp';
import type { WhatsAppConfig } from './whatsapp/types';

interface Services {
  waService: WhatsAppService;
  communicationHubService?: CommunicationHubService;
  taskScheduler?: TaskScheduler;
  dailyBriefingService?: { updateConfig(config: { ownerNumber: string }): unknown };
}
export function registerWhatsAppHandlers(services: Services, windows: () => (BrowserWindow | null)[], initAgent: (key: string) => void): void {
  const { waService, communicationHubService: hub } = services;
  const gateway = communicationGateway(hub || waService, windows);
  const authorize = async (review?: () => string | undefined) => {
    if (!hub) throw new Error('Autorización de comunicación no disponible.');
    await hub.authorizeDeviceAction('whatsapp', review);
  };
  const viewers = new WhatsAppEventViewers(gateway, authorize, windows);
  let changing = false;
  const change = async (
    action: () => Promise<unknown>,
    review: (config: WhatsAppConfig) => string | undefined,
    afterChange?: (previous: WhatsAppConfig) => void,
  ) => {
    let locked = false;
    let inspected: WhatsAppConfig | undefined;
    try {
      await authorize(() => {
        if (changing) throw new Error('Hay otro cambio de WhatsApp en curso.');
        changing = locked = true;
        inspected = waService.config;
        return review(inspected);
      });
      assertCommunicationOperation();
      if (!inspected || waService.config !== inspected) throw new Error('La configuración de WhatsApp cambió durante la revisión.');
      await withoutCommunicationOperation(action);
      assertCommunicationOperation();
      afterChange?.(inspected);
      return { success: true };
    } finally {
      if (locked) changing = false;
    }
  };
  const refreshBriefing = (previous: WhatsAppConfig) => {
    const { masterNumber, allowedNumbers } = waService.config;
    const ownerNumber = masterNumber || allowedNumbers[0] || '';
    if (ownerNumber !== (previous.masterNumber || previous.allowedNumbers[0] || '')) {
      withoutCommunicationOperation(() => services.dailyBriefingService?.updateConfig({ ownerNumber }));
    }
  };
  gateway.register('whatsapp:connect', 0, async () => {
    await authorize();
    assertCommunicationOperation();
    await withoutCommunicationOperation(() => waService.connect());
    return { success: true };
  });
  gateway.register('whatsapp:disconnect', 0, () => change(() => waService.disconnect(), () => 'Desconectar WhatsApp de este dispositivo.'));
  gateway.register('whatsapp:get-status', 0, async (_args, _actor, event) => { await authorize(); assertCommunicationOperation(); const status = publicWhatsAppStatus(waService.getStatus()); viewers.enroll(event); return status; });
  gateway.register('whatsapp:list-legacy-routines', 0, async () => {
    await authorize();
    if (!services.taskScheduler) throw new Error('Planificador de WhatsApp no disponible.');
    return { success: true, routines: services.taskScheduler.listLegacyWhatsAppRoutines() };
  });
  gateway.register('whatsapp:cancel-legacy-routine', 1, async ([id]) => {
    if (!isLegacyTaskId(id)) throw new Error('Identificador de rutina no válido.');
    const scheduler = services.taskScheduler;
    if (!scheduler || !hub) throw new Error('Planificador de WhatsApp no disponible.');
    let task: ReturnType<TaskScheduler['getTask']> = null;
    await authorize(() => {
      const routine = scheduler.getTask(id);
      if (!routine || !isLegacyWhatsAppTask(routine)) return undefined;
      task = routine;
      return `Cancelar la rutina de WhatsApp ${id} y retirarla del dispositivo.`;
    });
    if (!task) return { success: true, cancelled: false };
    assertCommunicationOperation();
    return { success: true, cancelled: await scheduler.cancelLegacyWhatsAppTask(task) };
  });
  gateway.register('whatsapp:get-conversation-history', 1, async (args, actor) => { const filters = legacyHistory(args[0], actor); await authorize(); assertCommunicationOperation(); return { success: true, data: await withoutCommunicationOperation(() => waService.getConversationHistory(filters)) }; });
  gateway.register('whatsapp:get-conversation-history-stats', 1, async (args, actor) => { communicationActor(args[0], actor); await authorize(); assertCommunicationOperation(); return { success: true, data: await withoutCommunicationOperation(() => waService.getConversationHistoryStats()) }; });
  gateway.register('whatsapp:set-allowed-numbers', 2, async (args, actor) => {
    communicationActor(args[1], actor);
    const numbers = legacyNumbers(args[0]);
    return change(() => waService.setAllowedNumbers(numbers), current => reviewWhatsAppAllowedNumbers(current, numbers), refreshBriefing);
  });
  gateway.register('whatsapp:set-access-config', 1, async (args, actor) => {
    const config = legacyAccess(args[0], actor);
    return change(() => waService.setAccessConfig(config), current => reviewWhatsAppAccess(current, config), refreshBriefing);
  });
  gateway.register('whatsapp:set-group-config', 1, async (args, actor) => {
    const config = legacyGroup(args[0], actor);
    return change(() => waService.setGroupConfig(config), current => reviewWhatsAppGroups(current, config));
  });
  gateway.register('whatsapp:set-personalization', 1, async (args, actor) => {
    const update = legacyPersonalization(args[0], actor);
    return change(() => waService.setPersonalization(update), current =>
      update.whitelistEnabled === false && current.whitelistEnabled
        ? 'Desactivar la lista de contactos permitidos amplía quién puede escribirle a SofLIA.'
        : undefined);
  });
  gateway.register('whatsapp:set-api-key', 1, async args => {
    const update = communicationConnection({ provider: 'whatsapp', action: 'set-api-key', apiKey: args[0] }); if (update.provider !== 'whatsapp' || !update.apiKey) throw new Error('Clave no válida.'); const key = update.apiKey;
    await change(() => waService.saveApiKey(key), () => 'Cambiar clave del agente WhatsApp (valor oculto).'); assertCommunicationOperation(); withoutCommunicationOperation(() => initAgent(key)); return { success: true };
  });
  waService.on('qr', (qr: unknown) => viewers.publish('whatsapp:qr', qr));
  waService.on('status', (status: unknown) => viewers.publish('whatsapp:status', status));
}
