// Serves public/ while you work on the game: npm run dev, or PORT=9000 npm run dev.
// Browsers may keep nothing, so a reload shows the last change in every module.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC = new URL('../public/', import.meta.url);
const PORT = Number(process.env.PORT) || 8080;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg' };

createServer(async (request, response) => {
  try {
    // URL resolves every "..", so an address cannot lead out of public/.
    const { pathname } = new URL(request.url, 'http://localhost');
    const file = fileURLToPath(new URL(`.${pathname.replace(/\/$/, '/index.html')}`, PUBLIC));
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(body);
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain' });
    response.end('Not found');
  }
})
  .on('error', (error) => {
    console.error(error.code === 'EADDRINUSE' ? `Port ${PORT} is in use. Try PORT=${PORT + 1} npm run dev` : error.message);
    process.exitCode = 1;
  })
  .listen(PORT, () => console.log(`Pipsqueak Peril is at http://localhost:${PORT}`));
