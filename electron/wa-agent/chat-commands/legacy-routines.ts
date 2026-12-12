import type { TaskScheduler } from '../../task-scheduler';
import {
  hasLegacyWhatsAppTaskExpired,
  isLegacyTaskId,
  isLegacyWhatsAppTask,
  isVerifiedDirectSender,
  isWhatsAppTaskRecipient,
} from '../../task-scheduler/legacy-whatsapp';

export async function handleLegacyRoutinesCommand(
  scheduler: TaskScheduler | null,
  jid: string,
  senderNumber: string,
  isGroup: boolean,
  command: string,
  args: string[],
): Promise<string> {
  if (!isVerifiedDirectSender(jid, senderNumber, isGroup)) {
    return 'Consulta o cancela tus rutinas en un chat privado con SofLIA.';
  }
  if (!scheduler) return 'El planificador de WhatsApp aún no está disponible.';

  if (command === '/tareas') {
    const tasks = scheduler.getTasks().filter((task) => isLegacyWhatsAppTask(task)
      && isLegacyTaskId(task.id) && isWhatsAppTaskRecipient(task, senderNumber));
    if (tasks.length === 0) return 'No tienes rutinas del planificador anterior de WhatsApp.';

    const entries = tasks.map((task) => {
      const label = (task.name || task.prompt).replace(/\s+/g, ' ').slice(0, 90);
      const status = hasLegacyWhatsAppTaskExpired(task) ? 'Vencida' : 'Programada';
      return `• ${status} · ${label}\n  \`${task.id}\``;
    });
    return ['*Tus rutinas de WhatsApp*', ...entries, '', 'Para cancelar una, escribe /cancelar-tarea ID.'].join('\n');
  }

  const [id, confirmation] = args;
  if (!isLegacyTaskId(id) || args.length > 2 || (confirmation && confirmation.toLowerCase() !== 'confirmar')) {
    return 'Usa /cancelar-tarea ID. Puedes consultar el ID en /tareas.';
  }
  const task = scheduler.getTask(id);
  if (!task || !isLegacyWhatsAppTask(task) || !isWhatsAppTaskRecipient(task, senderNumber)) {
    return 'No encontré esa rutina entre tus programaciones de WhatsApp.';
  }
  if (!confirmation) return `Para cancelar la rutina, escribe /cancelar-tarea ${id} confirmar.`;

  return await scheduler.cancelLegacyWhatsAppTask(task)
    ? 'Rutina cancelada. Se retiró del planificador de este dispositivo.'
    : 'No encontré esa rutina entre tus programaciones de WhatsApp.';
}
