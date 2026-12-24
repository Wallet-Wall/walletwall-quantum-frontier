// The Living Recovery, local preview: serves ONLY the built page, on loopback, so the browser treats it as a secure
// context (WebCrypto available), as the claude.ai artifact frame does. No other file is reachable. From exposure/tools.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
const PAGE = new URL('../dist/living-recovery.html', import.meta.url);
const PORT = Number(process.env.PORT || 5394);
createServer((req, res) => {
  if (req.url !== '/' && req.url !== '/index.html') { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  res.end(readFileSync(PAGE)); // read on every request, so a rebuild needs only a reload
}).listen(PORT, '127.0.0.1', () => console.log(`The Living Recovery on http://127.0.0.1:${PORT}/`));
