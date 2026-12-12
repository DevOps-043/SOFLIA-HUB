import type { ScheduledTaskInfo } from './types';

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export function isLegacyWhatsAppTask(task: ScheduledTaskInfo): boolean {
  return task.kind === 'legacy_prompt'
    && task.channels?.includes('whatsapp') === true
    && canonicalWhatsAppPhone(task.phoneNumber) !== null;
}

export function canonicalWhatsAppPhone(phone: string): string | null {
  if (!/^\+?[\d\s().-]+$/.test(phone)) return null;
  const digits = phone.replace(/\D/g, '');
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  // WhatsApp todavía entrega el prefijo móvil 521 en algunas identidades mexicanas.
  return /^521\d{10}$/.test(digits) ? `52${digits.slice(3)}` : digits;
}

export function isWhatsAppTaskRecipient(task: ScheduledTaskInfo, sender: string): boolean {
  const phone = canonicalWhatsAppPhone(sender);
  return phone !== null && task.channels?.includes('whatsapp') === true
    && phone === canonicalWhatsAppPhone(task.phoneNumber);
}

export function isVerifiedDirectSender(jid: string, sender: string, isGroup: boolean): boolean {
  const phone = canonicalWhatsAppPhone(sender);
  if (isGroup || !phone) return false;

  const match = /^(\d+)(?::\d+)?@(s\.whatsapp\.net|c\.us|lid)$/.exec(jid);
  if (!match) return false;
  // El transporte entrega el teléfono resuelto para un LID, o los dígitos
  // del propio LID si todavía no se conoce la correspondencia.
  return match[2] === 'lid'
    ? sender !== match[1] && phone !== canonicalWhatsAppPhone(match[1])
    : phone === canonicalWhatsAppPhone(match[1]);
}

export function isLegacyTaskId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9_-]{1,64}$/i.test(value);
}

export function legacyWhatsAppEndDate(task: ScheduledTaskInfo): Date | null {
  if (task.runOnce || !isLegacyWhatsAppTask(task)) return null;

  const normalized = task.prompt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const match = /(?:^|[.!?]\s+|\n\s*)despues del (\d{1,2}) de ([a-z]+) de (\d{4}),\s*deten el monitoreo[.!]?$/i.exec(normalized);
  if (!match) return null;

  const day = Number(match[1]);
  const month = MESES.indexOf(match[2].toLowerCase());
  const year = Number(match[3]);
  const date = new Date(year, month, day);
  if (month < 0 || date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) return null;
  return date;
}

export function hasLegacyWhatsAppTaskExpired(task: ScheduledTaskInfo, now = new Date()): boolean {
  const endDate = legacyWhatsAppEndDate(task);
  if (!endDate) return false;
  endDate.setDate(endDate.getDate() + 1);
  return now >= endDate;
}
