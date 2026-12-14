// Local preview with the API routes: node tools/dev-server.mjs [port]
// Serves the repo root and runs api/*.js the way Vercel does (clean URLs too: /app is app.html). Set PINTEREST_* / NOTION_* in your shell to test sign-in.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const port = Number(process.argv[2] || 3000);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.json': 'application/json', '.woff2': 'font/woff2' };

createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path.startsWith('/api/')) {
    const name = path.slice(5).replace(/[^a-z-]/g, '');
    try {
      const mod = await import(join(root, 'api', name + '.js'));
      req.headers['x-forwarded-proto'] ??= 'http';
      return await mod.default(req, res);
    } catch (err) {
      res.statusCode = err.code === 'ERR_MODULE_NOT_FOUND' ? 404 : 500;
      return res.end(String(err.message));
    }
  }
  let file = join(root, normalize(path === '/' ? '/index.html' : path));
  try {
    if (!extname(file) && !(await stat(file).catch(() => null))?.isFile()) file += '.html';
    if (!(await stat(file)).isFile()) throw new Error();
    res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end('Not found'); }
}).listen(port, () => console.log(`OuterMind on http://localhost:${port}`));
