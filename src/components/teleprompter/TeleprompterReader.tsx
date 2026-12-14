import { useCallback, useEffect, type CSSProperties } from 'react';
import type { TeleprompterCommand, TeleprompterViewApi, TeleprompterViewState } from '../../shared/teleprompter';
import { TeleprompterToolbar } from './TeleprompterToolbar';
import { TeleprompterIcon } from './TeleprompterIcon';
import { FOCUS_LINE_RATIO, useTeleprompterScroll } from './useTeleprompterScroll';
import { FONT_RANGE, pixelsPerSecond, type TeleprompterSettings } from './teleprompter-settings';

const SHORTCUT_LABELS: Record<TeleprompterCommand, string> = {
  toggle: 'reproducir/pausar', faster: 'más rápido', slower: 'más lento', previous: 'sección anterior',
  next: 'sección siguiente', restart: 'inicio', 'toggle-ghost': 'modo fantasma',
};
const KEY_COMMANDS: Record<string, TeleprompterCommand> = {
  ' ': 'toggle', ArrowUp: 'faster', ArrowDown: 'slower', ArrowLeft: 'previous', ArrowRight: 'next', Home: 'restart',
};

interface ReaderProps {
  state: TeleprompterViewState | null;
  settings: TeleprompterSettings;
  onSettings: (patch: Partial<TeleprompterSettings>) => void;
  onBarHover: (hovering: boolean) => void;
  onDismiss: () => void;
  subscribeCommands?: TeleprompterViewApi['onCommand'];
}

/** Lectura del guion: barra de control, texto con línea de lectura y cuenta regresiva. */
export function TeleprompterReader({ state, settings, onSettings, onBarHover, onDismiss, subscribeCommands }: ReaderProps) {
  const script = state?.script ?? null;
  const {
    viewport, progressBar, playing, counting, activeIndex, toggle, jumpTo, restart, pause,
  } = useTeleprompterScroll({ pixelsPerSecond: pixelsPerSecond(settings), countdown: settings.countdown });

  const runCommand = useCallback((command: TeleprompterCommand) => {
    if (command === 'toggle') toggle();
    else if (command === 'faster') onSettings({ speed: settings.speed + 1 });
    else if (command === 'slower') onSettings({ speed: settings.speed - 1 });
    else if (command === 'previous') jumpTo(activeIndex - 1);
    else if (command === 'next') jumpTo(activeIndex + 1);
    else if (command === 'restart') restart();
    else onSettings({ ghost: !settings.ghost });
  }, [activeIndex, jumpTo, onSettings, restart, settings.ghost, settings.speed, toggle]);

  // Atajos globales: llegan aunque el foco esté en la videollamada.
  useEffect(() => subscribeCommands?.(runCommand), [runCommand, subscribeCommands]);

  // Teclado cuando la ventana tiene el foco.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === ' ' && event.target instanceof HTMLButtonElement && event.target.hasAttribute('popovertarget')) return;
      const command = KEY_COMMANDS[event.key];
      if (command) { event.preventDefault(); runCommand(command); return; }
      if (event.key === '+' || event.key === '=') onSettings({ fontSize: settings.fontSize + FONT_RANGE.step });
      else if (event.key === '-') onSettings({ fontSize: settings.fontSize - FONT_RANGE.step });
      else if (event.key.toLowerCase() === 'm') onSettings({ mirror: !settings.mirror });
      else if (event.key === 'Escape') pause();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSettings, pause, runCommand, settings.fontSize, settings.mirror]);

  const sections = script?.sections ?? [];
  const current = sections[Math.min(activeIndex, Math.max(sections.length - 1, 0))];
  const sectionKind = current?.kind === 'note' ? 'Nota del ponente' : 'Bloque';
  const sectionLabel = current
    ? `${sectionKind} ${activeIndex + 1} de ${sections.length}${current.minutes ? ` · ${current.minutes} min` : ''}`
    : 'Sin guion';
  const readingStyle = { '--tp-font-size': `${settings.fontSize}px`, '--tp-focus': `${FOCUS_LINE_RATIO * 100}%` } as CSSProperties;

  return (
    <div className={`dark tp-shell ${settings.ghost ? 'is-ghost' : ''}`} style={readingStyle}>
      <TeleprompterToolbar
        title={script?.title ?? 'Teleprompter'} sectionLabel={sectionLabel} playing={playing}
        settings={settings} onSettings={onSettings} onToggle={toggle}
        onPrevious={() => jumpTo(activeIndex - 1)} onNext={() => jumpTo(activeIndex + 1)}
        onRestart={restart} onClose={onDismiss} onHoverChange={onBarHover}
      />
      <div className="tp-progress" aria-hidden="true"><div ref={progressBar} /></div>

      <div className="tp-stage">
        <main ref={viewport} className="tp-viewport" aria-label="Guion" tabIndex={0}>
          {script ? (
            <article className={`tp-script ${settings.mirror ? 'is-mirrored' : ''}`}>
              {sections.map((section, index) => (
                <section key={section.id} data-teleprompter-section className={index === activeIndex ? 'is-active' : undefined}>
                  <h2>{section.title}</h2>
                  {section.text.split(/\n{2,}/).map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{paragraph}</p>)}
                </section>
              ))}
              <p className="tp-end">Fin del guion</p>
            </article>
          ) : (
            <div className="tp-empty" role="status">
              {state ? 'Abre el teleprompter desde la preparación de la sesión en el estudio.' : 'Cargando guion…'}
            </div>
          )}
        </main>
        {settings.focusLine && script && <div className="tp-focus" aria-hidden="true" />}
        {counting !== null && <div className="tp-countdown" role="status" aria-live="assertive">{counting}</div>}
      </div>

      {(state?.captureProtected || !!state?.shortcuts.length) && <footer className="tp-footer">
        {state?.captureProtected && (
          <span className="tp-protected" title="La ventana no aparece al compartir pantalla ni en grabaciones">
            <TeleprompterIcon name="shield" /> Oculto al compartir pantalla
          </span>
        )}
        {state?.shortcuts.length ? (
          <div className="tp-shortcuts" onMouseEnter={() => onBarHover(true)} onMouseLeave={() => onBarHover(false)}>
            <button type="button" popoverTarget="tp-keys" className="tp-tool">
              <TeleprompterIcon name="keyboard" /> Atajos
            </button>
            <ul id="tp-keys" popover="auto" className="tp-panel" aria-label="Atajos de teclado">
              {state.shortcuts.map(({ command, accelerator }) => (
                <li key={command} className="tp-row">
                  <span>{SHORTCUT_LABELS[command]}</span>
                  <kbd>{accelerator.replace('CommandOrControl', 'Ctrl')}</kbd>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </footer>}
    </div>
  );
}
