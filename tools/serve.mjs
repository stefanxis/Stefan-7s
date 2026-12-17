import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const port = +process.env.PORT || 8080;
http.createServer((q, s) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join('dist', p);
  if (!fs.existsSync(f)) { s.writeHead(404); return s.end('nf'); } s.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(port, () => console.log('http://localhost:' + port));
