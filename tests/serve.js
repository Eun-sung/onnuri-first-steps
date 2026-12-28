// 배포된 주소와 같은 모양(/onnuri-first-steps/)으로 사이트를 엽니다.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const BASE = '/onnuri-first-steps/';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
};

function find(url) {
  const { pathname } = new URL(url, 'http://localhost');
  if (!pathname.startsWith(BASE)) return null;
  const file = path.join(ROOT, decodeURIComponent(pathname.slice(BASE.length)) || 'index.html');
  if (!file.startsWith(ROOT + path.sep)) return null;
  return [file, `${file}.html`].find(f => fs.existsSync(f) && fs.statSync(f).isFile());
}

// 포트 0은 비어 있는 포트를 고릅니다. 여러 작업 폴더에서 동시에 점검해도 부딪치지 않습니다.
function serve(port = 0) {
  const server = http.createServer((req, res) => {
    if (req.url === '/') return res.writeHead(302, { location: BASE }).end();
    let file = null;
    try { file = find(req.url); } catch { /* 잘못된 주소는 404로 답합니다 */ }
    if (!file) return res.writeHead(404).end('404');
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({ server, url: `http://localhost:${server.address().port}${BASE}` }));
  });
}

module.exports = { serve };

if (require.main === module) {
  serve(Number(process.env.PORT) || 3000)
    .catch(error => { if (error.code === 'EADDRINUSE') return serve(); throw error; })
    .then(({ url }) => console.log(url));
}
