import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const project = resolve(root, '../2.4NewProject');
export const scratch = join(root, '.m0');
export const json = async path => JSON.parse(await readFile(path, 'utf8'));
export const manifest = await json(join(root, 'tests/fixtures/manifest.json'));
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');
export const fingerprint = sha(JSON.stringify(manifest));

// Pin both readers to identical asset contents, independent of Git's checkout EOL.
export async function checkSources() {
  const raw = {};
  for (const [path, expected] of Object.entries(manifest.sourceSHA256)) {
    if (!/^(assets|settings)\/[\w./-]+$|^project\.json$/.test(path) || path.includes('..')) {
      throw new Error('Unexpected fixture path ' + path);
    }
    const bytes = await readFile(join(project, path));
    raw[path] = sha(bytes);
    const digest = path.endsWith('.png') ? raw[path] : sha(bytes.toString('utf8').replaceAll('\r\n', '\n'));
    if (digest !== expected) throw new Error('Fixture changed: ' + path);
  }
  const info = await json(join(project, 'project.json'));
  const engine = await json(join(root, '../engine/2.4.15engine/package.json'));
  if (info.version !== manifest.reference || engine.version !== manifest.reference) {
    throw new Error('Project or upstream version mismatch');
  }
  return raw;
}
