import { createServer } from 'node:http';

export function createApp(isDatabaseReady: () => boolean) {
  return createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    if (req.url !== '/api/health') {
      res.writeHead(404).end(JSON.stringify({ error: 'Not found' }));
      return;
    }
    if (req.method !== 'GET') {
      res.writeHead(405, { Allow: 'GET' }).end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }
    const ready = isDatabaseReady();
    res.writeHead(ready ? 200 : 503).end(JSON.stringify({ ready }));
  });
}
