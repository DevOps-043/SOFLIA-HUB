import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

// Detecta un node_modules desactualizado tras actualizar la rama (p. ej. paquetes nuevos
// como @tiptap/react) y lo explica antes de que Vite falle con «Failed to resolve import».
export function missingDependencies(directory) {
  const manifest = JSON.parse(readFileSync(path.join(directory, 'package.json'), 'utf8'));
  const declared = { ...manifest.devDependencies, ...manifest.dependencies };
  const problems = [];
  for (const [name, range] of Object.entries(declared)) {
    const file = path.join(directory, 'node_modules', name, 'package.json');
    if (!existsSync(file)) { problems.push(`${name} (no instalado)`); continue; }
    // Solo las versiones fijadas se comparan; los rangos los resuelve el lock de npm.
    if (/^\d+\.\d+\.\d+$/.test(range)) {
      const installed = JSON.parse(readFileSync(file, 'utf8')).version;
      if (installed !== range) problems.push(`${name} (instalado ${installed}, se requiere ${range})`);
    }
  }
  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const problems = missingDependencies(root);
  if (problems.length) {
    console.error(`\nLas dependencias de SofLIA Hub no coinciden con package.json (${problems.length}):`);
    for (const problem of problems.slice(0, 12)) console.error(`  - ${problem}`);
    if (problems.length > 12) console.error(`  … y ${problems.length - 12} más`);
    console.error('\nEjecuta `npm install` en la raíz del proyecto y vuelve a intentarlo.\n');
    process.exit(1);
  }
}
