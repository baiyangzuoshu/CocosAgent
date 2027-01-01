import { createServer } from 'node:http';
import { realpath, readFile } from 'node:fs/promises';
import { extname, isAbsolute, resolve, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const mime = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.css': 'text/css' };

export async function serveDirectory(directory, port = 0) {
  const root = await realpath(directory);
  const server = createServer(async (req, res) => {
    try {
      const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const name = url.endsWith('/') ? url + 'index.html' : url;
      const file = await realpath(resolve(root, '.' + name));
      const local = relative(root, file);
      if (isAbsolute(local) || local === '..' || local.startsWith('..' + sep)) throw new Error('Outside root');
      const data = await readFile(file);
      res.writeHead(200, { 'Content-Type': mime[extname(name)] ?? 'application/octet-stream' });
      res.end(data);
    } catch { res.writeHead(404).end(); }
  });
  return new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', () => ok(server));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const directory = process.argv[2] ?? new URL('../.m8/web/', import.meta.url);
  const server = await serveDirectory(directory, Number(process.argv[3] ?? 4316));
  console.log('http://127.0.0.1:' + server.address().port + '/');
}
