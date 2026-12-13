import React from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'
import { isOrbWindow } from './app/window-mode'
import { prepareDesktopAuthStorage } from './services/auth-state'

const isPresentationRuntime = new URLSearchParams(window.location.search).get('view') === 'presentation'
  || window.location.pathname.startsWith('/presentacion/')
  || Boolean((window as Window & { __PULSE_PRESENTATION__?: unknown }).__PULSE_PRESENTATION__);

async function bootstrap() {
  const root = ReactDOM.createRoot(document.getElementById('root')!)
  if (new URLSearchParams(window.location.search).get('view') === 'studio-output') {
    const { StudioOutputReceiver } = await import('./components/learning-live/instructor/StudioOutputReceiver')
    root.render(<StudioOutputReceiver />)
    return
  }
  if (new URLSearchParams(window.location.search).get('view') === 'teleprompter') {
    // Ventana flotante del guion: solo recibe su propia API del preload, sin App ni Supabase.
    const { TeleprompterApp } = await import('./components/teleprompter/TeleprompterApp')
    root.render(<TeleprompterApp />)
    return
  }
  if (new URLSearchParams(window.location.search).get('view') === 'display-media-picker') {
    const { DisplayMediaPicker } = await import('./components/display-media/DisplayMediaPicker')
    root.render(<DisplayMediaPicker />)
    return
  }
  if (isPresentationRuntime) {
    // La vista previa vive en un iframe sandbox con origen opaco. Cargar solo
    // su runtime evita inicializar App/Supabase, que legitimamente intenta leer
    // localStorage y no debe recibir ese permiso dentro de la previsualizacion.
    const { PresentationPlayerApp } = await import('./presentation-runtime/PresentationPlayerApp.tsx')
    root.render(
      <React.StrictMode>
        <PresentationPlayerApp />
      </React.StrictMode>,
    )
    return
  }

  await prepareDesktopAuthStorage()
  const [{ default: App }, { registerMainProcessMessages }] = await Promise.all([
    isOrbWindow() ? import('./app/OrbApp') : import('./App.tsx'),
    import('./app/registerMainProcessMessages'),
  ])
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )

  // El renderer tambien debe poder montar una pantalla de recuperacion cuando
  // el preload no esta disponible. Una API IPC ausente nunca debe dejar la
  // ventana completamente en blanco.
  registerMainProcessMessages(window.ipcRenderer)
}

void bootstrap()
