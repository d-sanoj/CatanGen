/**
 * Local preview server: `npm start`, then open http://localhost:5173.
 *
 * Sends every file with "no-store", so the browser always loads the newest code
 * after a git pull. (A plain static server lets the browser keep old scripts for
 * a while, which shows new pages running old code.)
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT) || 5173;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

/** The file a URL path points to, or null when it would leave the project folder. */
const fileFor = (urlPath) => {
  const path = normalize(decodeURIComponent(urlPath.split('?')[0]));
  const file = join(ROOT, path.endsWith('/') || path.endsWith(sep) ? join(path, 'index.html') : path);
  return file.startsWith(ROOT) ? file : null;
};

const server = createServer(async (request, response) => {
  const file = fileFor(request.url ?? '/');
  try {
    if (!file || !(await stat(file)).isFile()) throw new Error('not found');
    const body = await readFile(file);
    response.writeHead(200, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    response.end(body);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end('Not found');
  }
});

server.listen(PORT, () => console.log(`CatanGen is running at http://localhost:${PORT}`));
