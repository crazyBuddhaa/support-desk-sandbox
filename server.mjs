import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 8080;
const DIR = path.dirname(new URL(import.meta.url).pathname);
const INDEX = path.join(DIR, 'index.html');
const clients = new Set();

const RELOAD_SNIPPET = `
<script>
(function(){
  const es = new EventSource('/__reload');
  es.onmessage = (e) => { if (e.data === 'reload') window.location.reload(); };
})();
</script>
</body>`;

let debounceTimer = null;
fs.watch(DIR, (eventType, filename) => {
  if (!filename || !filename.endsWith('.html')) return;
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    for (const res of clients) {
      res.write('data: reload\n\n');
    }
  }, 120);
});

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];

  if (url === '/__reload') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    });
    res.write(': connected\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  if (url === '/' || url === '/index.html') {
    fs.readFile(INDEX, 'utf8', (err, html) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Error loading index.html');
        return;
      }
      const injected = html.replace('</body>', RELOAD_SNIPPET);
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(injected);
    });
    return;
  }

  if (url === '/logo.png') {
    fs.readFile(path.join(DIR, 'logo.png'), (err, buf) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' });
      res.end(buf);
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Live-reload sandbox listening on port ${PORT}`);
});
