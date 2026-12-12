import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { studioTestServer } from './server';
const tutorClient = fileURLToPath(new URL('./tutor-client.ts', import.meta.url));
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  envDir: false,
  plugins: [react(), studioTestServer(), {
    name: 'soflia-tutora-de-prueba',
    enforce: 'pre',
    resolveId(id, importer) {
      if (id === './openai-chat/client' && importer?.endsWith('/src/services/participant-tutor.ts')) return tutorClient;
    },
  }],
  server: { host: '127.0.0.1', port: 4321, strictPort: true, fs: { allow: [fileURLToPath(new URL('../../../', import.meta.url))] } },
});
