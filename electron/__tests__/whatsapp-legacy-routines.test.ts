import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ getPath: vi.fn(), schedule: vi.fn(), validate: vi.fn() }));
vi.mock('electron', () => ({ app: { getPath: mocks.getPath } }));
vi.mock('node-cron', () => ({ default: { schedule: mocks.schedule, validate: mocks.validate } }));

import { TaskScheduler } from '../task-scheduler';
import { handleTaskSchedulerTool } from '../task-scheduler/tools';
import type { ScheduledTaskInfo } from '../task-scheduler/types';
import { handleLegacyRoutinesCommand } from '../wa-agent/chat-commands/legacy-routines';

const owner = '525500000001';
const ownerJid = `${owner}@s.whatsapp.net`;
const legacy: ScheduledTaskInfo = {
  id: 'rutina-ficticia',
  kind: 'legacy_prompt',
  source: 'legacy',
  phoneNumber: '+52 1 5500000001',
  channels: ['whatsapp'],
  cronExpression: '0 9-21/3 * * *',
  prompt: 'Monitorea precios. Después del 30 de noviembre de 2026, detén el monitoreo.',
  createdAt: '2026-11-13T03:06:09.957Z',
};

let dir: string;
let file: string;
let scheduler: TaskScheduler;
let stops: ReturnType<typeof vi.fn>[];

async function start(tasks: ScheduledTaskInfo[] = [legacy]) {
  await fs.writeFile(file, JSON.stringify(tasks));
  await scheduler.init();
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 11, 12));
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'soflia-rutinas-'));
  file = path.join(dir, 'scheduler-state.json');
  stops = [];
  mocks.getPath.mockReturnValue(dir);
  mocks.validate.mockReturnValue(true);
  mocks.schedule.mockReset().mockImplementation(() => {
    const stop = vi.fn();
    stops.push(stop);
    return { stop };
  });
  scheduler = new TaskScheduler();
});

afterEach(async () => {
  await scheduler.stop();
  await fs.rm(dir, { recursive: true, force: true });
  vi.useRealTimers();
});

describe('Rutinas heredadas de WhatsApp', () => {
  it('conserva en Integraciones la rutina vencida y no inicia su cron', async () => {
    await start();
    expect(mocks.schedule).not.toHaveBeenCalled();
    expect(scheduler.listLegacyWhatsAppRoutines()).toEqual([
      { id: legacy.id, status: 'expired', cronExpression: legacy.cronExpression, endsOn: expect.any(String) },
    ]);
  });

  it('corre el último día y detiene el cron si vence durante la sesión', async () => {
    vi.setSystemTime(new Date(2026, 10, 30, 21));
    await start();
    const trigger = vi.fn();
    scheduler.on('task-triggered', trigger);
    const tick = mocks.schedule.mock.calls[0][1];
    tick();
    expect(trigger).toHaveBeenCalledOnce();
    vi.setSystemTime(new Date(2026, 11, 1));
    tick();
    expect(trigger).toHaveBeenCalledOnce();
    expect(stops[0]).toHaveBeenCalledOnce();
    expect(scheduler.getTask(legacy.id)).not.toBeNull();
  });

  it('mantiene la programación cuando la fecha es inválida o pertenece al contenido', async () => {
    await start([
      { ...legacy, id: 'fecha-invalida', prompt: 'Después del 31 de noviembre de 2026, detén el monitoreo.' },
      { ...legacy, id: 'contenido', prompt: 'Consulta los resultados del 30 de noviembre de 2026.' },
      { ...legacy, id: 'instruccion-posterior', prompt: legacy.prompt + ' A continuación prepara el reporte.' },
      { ...legacy, id: 'otra-superficie', phoneNumber: '', channels: ['escritorio'] },
    ]);
    expect(mocks.schedule).toHaveBeenCalledTimes(4);
    expect(scheduler.listLegacyWhatsAppRoutines().map((routine) => routine.status)).toEqual([
      'active', 'active', 'active',
    ]);
  });

  it('acota la consulta y la baja al destinatario, verifica el identificador y persiste la cancelación', async () => {
    const other = { ...legacy, id: 'otra-rutina', phoneNumber: '15500000001' };
    await start([legacy, other]);
    const cmd = (command: string, args: string[] = [], jid = ownerJid, sender = owner, group = false) => (
      handleLegacyRoutinesCommand(scheduler, jid, sender, group, command, args)
    );
    const list = await cmd('/tareas');
    expect(list).toContain(legacy.id);
    expect(list).not.toContain(other.id);
    expect(await cmd('/cancelar-tarea', [other.id, 'confirmar'])).toMatch(/No encontré/);
    expect(await cmd('/cancelar-tarea', [legacy.id, 'confirmar'], ownerJid, owner, true)).toMatch(/privado/);
    expect(await cmd('/cancelar-tarea', [legacy.id, 'confirmar'], `${owner}@lid`)).toMatch(/privado/);
    expect(await cmd('/cancelar-tarea', [legacy.id, 'confirmar', 'extra'])).toMatch(/Usa/);
    expect(await cmd('/cancelar-tarea', [legacy.id])).toContain(`${legacy.id} confirmar`);
    expect(scheduler.getTask(legacy.id)).not.toBeNull();

    expect(await cmd('/cancelar-tarea', [legacy.id, 'confirmar'])).toMatch(/Rutina cancelada/);
    const restored = new TaskScheduler();
    await restored.init();
    expect(restored.getTask(legacy.id)).toBeNull();
    expect(restored.getTask(other.id)).not.toBeNull();
    await restored.stop();
  });

  it('no se pueden cancelar rutinas ajenas ni listar con un remitente vacío mediante las herramientas', async () => {
    await start();
    expect(await handleTaskSchedulerTool(scheduler, 'list_scheduled_tasks', {}, '')).toMatchObject({ count: 0 });
    expect(await handleTaskSchedulerTool(scheduler, 'delete_scheduled_task', { task_id: legacy.id }, '15500000001'))
      .toMatchObject({ success: false });
    expect(scheduler.getTask(legacy.id)).not.toBeNull();
  });

  it('restaura la rutina si falla guardar su cancelación', async () => {
    await start();
    const task = scheduler.getTask(legacy.id)!;
    await fs.rename(file, file + '.guardado');
    await fs.mkdir(file);

    await expect(scheduler.cancelLegacyWhatsAppTask(task)).rejects.toThrow('guardar la cancelación');
    expect(scheduler.getTask(legacy.id)).toBe(task);
    // Espera la escritura de recuperación antes de liberar el archivo de prueba.
    await scheduler.stop();
    await fs.rmdir(file);
    await fs.rename(file + '.guardado', file);
    await expect(scheduler.cancelLegacyWhatsAppTask(task)).resolves.toBe(true);
    expect(JSON.parse(await fs.readFile(file, 'utf-8'))).toEqual([]);
  });
});
