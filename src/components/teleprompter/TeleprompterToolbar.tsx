import type { ReactNode } from 'react';
import { TELEPROMPTER_OPACITY } from '../../shared/teleprompter';
import { FONT_RANGE, SPEED_RANGE, type TeleprompterSettings } from './teleprompter-settings';
import { TeleprompterIcon, type TeleprompterIconName } from './TeleprompterIcon';

interface ToolbarProps {
  title: string;
  sectionLabel: string;
  playing: boolean;
  settings: TeleprompterSettings;
  onSettings: (patch: Partial<TeleprompterSettings>) => void;
  onToggle: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onRestart: () => void;
  onClose: () => void;
  onHoverChange: (hovering: boolean) => void;
}

function ToolButton({ icon, label, onClick, pressed, children }: {
  icon: TeleprompterIconName; label: string; onClick: () => void; pressed?: boolean; children?: ReactNode;
}) {
  return (
    <button type="button" className="tp-tool" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick}>
      <TeleprompterIcon name={icon} />{children}
    </button>
  );
}

/** Barra arrastrable: la ventana no tiene marco del sistema. */
export function TeleprompterToolbar(props: ToolbarProps) {
  const { settings, onSettings } = props;
  return (
    <header className="tp-bar" onMouseEnter={() => props.onHoverChange(true)} onMouseLeave={() => props.onHoverChange(false)}>
      <div className="tp-identity">
        <span className={`tp-dot ${props.playing ? 'is-playing' : ''}`} aria-hidden="true" />
        <div>
          <strong>{props.title}</strong>
          <span>{props.sectionLabel}</span>
        </div>
      </div>

      <div className="tp-controls" role="toolbar" aria-label="Controles del teleprompter">
        <div className="tp-group">
          <ToolButton icon="previous" label="Sección anterior" onClick={props.onPrevious} />
          <button type="button" className="tp-play" aria-label={props.playing ? 'Pausar' : 'Reproducir'} title={props.playing ? 'Pausar' : 'Reproducir'} onClick={props.onToggle}>
            <TeleprompterIcon name={props.playing ? 'pause' : 'play'} />
          </button>
          <ToolButton icon="next" label="Sección siguiente" onClick={props.onNext} />
          <ToolButton icon="restart" label="Volver al inicio" onClick={props.onRestart} />
        </div>

        <div className="tp-group" aria-label="Velocidad">
          <ToolButton icon="minus" label="Más lento" onClick={() => onSettings({ speed: settings.speed - 1 })} />
          <span className="tp-value" aria-live="polite" title="Velocidad">{settings.speed}<small>/{SPEED_RANGE.max}</small></span>
          <ToolButton icon="plus" label="Más rápido" onClick={() => onSettings({ speed: settings.speed + 1 })} />
        </div>

        <div className="tp-group tp-optional" aria-label="Tamaño de letra">
          <ToolButton icon="text" label="Letra más pequeña" onClick={() => onSettings({ fontSize: settings.fontSize - FONT_RANGE.step })}><small>−</small></ToolButton>
          <ToolButton icon="text" label="Letra más grande" onClick={() => onSettings({ fontSize: settings.fontSize + FONT_RANGE.step })}><small>+</small></ToolButton>
        </div>

        <div className="tp-group tp-optional">
          <ToolButton icon="mirror" label="Modo espejo" pressed={settings.mirror} onClick={() => onSettings({ mirror: !settings.mirror })} />
          <ToolButton icon="focus" label="Línea de lectura" pressed={settings.focusLine} onClick={() => onSettings({ focusLine: !settings.focusLine })} />
          <ToolButton icon="ghost" label="Modo fantasma: los clics atraviesan el texto" pressed={settings.ghost} onClick={() => onSettings({ ghost: !settings.ghost })} />
          <label className="tp-opacity" title="Opacidad">
            <span className="sr-only">Opacidad</span>
            <input
              type="range" min={TELEPROMPTER_OPACITY.min} max={TELEPROMPTER_OPACITY.max} step={0.05} value={settings.opacity}
              onChange={event => onSettings({ opacity: Number(event.target.value) })}
            />
          </label>
        </div>

        <ToolButton icon="close" label="Cerrar teleprompter" onClick={props.onClose} />
      </div>
    </header>
  );
}
