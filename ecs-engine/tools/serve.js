import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { extname } from 'node:path';
import { scriptModule } from './script-module.js';

const root = new URL('../', import.meta.url);
const assets = new URL('../../2.4NewProject/assets/', import.meta.url);
const samples = new Set(['Scene/helloworld.fire', 'Texture/singleColor.png',
  'Texture/singleColor.png.meta', 'Texture/HelloWorld.png', 'Texture/HelloWorld.png.meta',
  'Script/HelloWorld.js', 'Script/HelloWorld.js.meta']);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.fire': 'application/json', '.meta': 'application/json', '.png': 'image/png' };

export function serve(port = 0) {
  const server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      const name = path === '/' ? 'demo/index.html' : path.slice(1);
      let file;
      if (/^(src|demo)\/[\w.-]+\.(html|js|css)$/.test(name)) file = new URL(name, root);
      if (name.startsWith('sample/') && samples.has(name.slice(7))) file = new URL(name.slice(7), assets);
      if (!file) throw new Error('Not found');
      const data = await readFile(file);
      res.writeHead(200, { 'Content-Type': types[extname(name)] + '; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(name.startsWith('sample/Script/') && name.endsWith('.js') ? scriptModule(data.toString('utf8')) : data);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await serve(Number(process.argv[2] ?? 4315));
  console.log('ECS 2D   http://127.0.0.1:' + server.address().port);
}
