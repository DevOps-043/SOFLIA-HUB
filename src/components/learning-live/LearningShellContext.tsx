import { createContext, useContext } from 'react';

/** Acciones del contenedor de Hub disponibles dentro del aula; no conceden permisos académicos. */
export type LearningShell = {
  /** Abre una pestaña del navegador integrado y minimiza el aula sin cortar la llamada. */
  openBrowser?: (url?: string) => Promise<void>;
};

export const LearningShellContext = createContext<LearningShell>({});
export const useLearningShell = () => useContext(LearningShellContext);

/** Solo enlaces web públicos; el resto se ignora para no abrir protocolos locales. */
export function browsableUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? url.toString() : null;
  } catch { return null; }
}
