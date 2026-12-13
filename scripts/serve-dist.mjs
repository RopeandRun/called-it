// Tiny static server for the exported web build (clean URLs like Expo Hosting). Dev and tests only.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
const root = process.argv[2] ?? 'dist';
const port = Number(process.argv[3] ?? 8081);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.css': 'text/css', '.ico': 'image/x-icon' };
createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const tries = [join(root, path), join(root, path + '.html'), join(root, path, 'index.html'), join(root, '+not-found.html')];
  const file = tries.find((f) => existsSync(f) && statSync(f).isFile());
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
}).listen(port, () => console.log(`serving ${root} on ${port}`));
