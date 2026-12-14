import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { missingDependencies } from '../ensure-dependencies.mjs';

test('detecta paquetes sin instalar y versiones fijadas distintas antes de iniciar Vite', t => {
  const directory = mkdtempSync(path.join(tmpdir(), 'soflia-dependencies-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const install = (name, version) => {
    mkdirSync(path.join(directory, 'node_modules', name), { recursive: true });
    writeFileSync(path.join(directory, 'node_modules', name, 'package.json'), JSON.stringify({ name, version }));
  };
  writeFileSync(path.join(directory, 'package.json'), JSON.stringify({
    dependencies: { '@tiptap/react': '3.35.0', dompurify: '3.5.0', react: '^19.0.0' },
    devDependencies: { vite: '^8.0.0' },
  }));
  install('react', '19.2.0'); install('vite', '8.1.0'); install('dompurify', '3.4.0');
  assert.deepEqual(missingDependencies(directory), ['@tiptap/react (no instalado)', 'dompurify (instalado 3.4.0, se requiere 3.5.0)']);
  install('@tiptap/react', '3.35.0'); install('dompurify', '3.5.0');
  assert.deepEqual(missingDependencies(directory), []);
});
