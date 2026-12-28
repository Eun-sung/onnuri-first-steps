// 브라우저 없이 데이터와 파일 목록을 점검합니다.
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const problems = [];
const need = (ok, message) => { if (!ok) problems.push(message); };

const STATUS = ['confirmed', 'conflict', 'outdated', 'unverified'];
const data = Object.fromEntries(fs.readdirSync(path.join(ROOT, 'data')).map(f => [f, JSON.parse(read(`data/${f}`))]));

(function walk(value, where) {
  if (Array.isArray(value)) return value.forEach((v, i) => walk(v, `${where}[${i}]`));
  if (!value || typeof value !== 'object') return;
  if ('status' in value) {
    need(STATUS.includes(value.status), `${where}: 모르는 status "${value.status}"`);
    if (value.status === 'conflict') need(value.statusNote || value.note, `${where}: conflict인데 화면에 보일 설명이 없습니다`);
    if (value.status === 'confirmed') need(value.source || value.links?.length, `${where}: confirmed인데 출처가 없습니다`);
  }
  Object.entries(value).forEach(([k, v]) => walk(v, `${where}.${k}`));
})(data, 'data');

const communities = data['communities.json'].items ?? data['communities.json'];
communities.forEach(c => ['checkedAt', 'status', 'services', 'place', 'links'].forEach(k => need(c[k], `communities ${c.id}: ${k}가 없습니다`)));

// 오프라인 목록과 실제 파일
const shell = [...read('sw.js').match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
const list = dir => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? list(`${dir}/${e.name}`) : `${dir}/${e.name}`);
const pages = fs.readdirSync(ROOT).filter(f => f.endsWith('.html'));
[...pages.map(p => p === 'index.html' ? './' : p), ...list('css'), ...list('js'), ...list('data')]
  .forEach(f => need(shell.includes(f), `sw.js의 SHELL에 ${f}가 없습니다`));
shell.filter(f => f !== './').forEach(f => need(fs.existsSync(path.join(ROOT, f)), `sw.js의 SHELL에 적힌 ${f} 파일이 없습니다`));

// 머리말과 꼬리말은 여섯 파일에 똑같이 들어 있어야 합니다
const part = (html, tag) => html.match(new RegExp(`<${tag}[\\s\\S]*?</${tag}>`))?.[0].replace(/ aria-current="page"/g, '');
const home = read('index.html');
pages.forEach(p => {
  const html = read(p);
  ['nav', 'footer'].forEach(tag => need(part(html, tag) && part(html, tag) === part(home, tag), `${p}: <${tag}>가 index.html과 다릅니다`));
  need(html.includes('교회 공식 사이트가 아닙니다'), `${p}: 공식 사이트가 아니라는 안내가 없습니다`);
  need(!html.includes('\u2014'), `${p}: 긴 줄표(em dash)가 있습니다`);
});
need(!JSON.stringify(data).includes('\u2014'), 'data: 긴 줄표(em dash)가 있습니다');
need(!fs.existsSync(path.join(ROOT, '.git')) || !require('node:child_process')
  .execFileSync('git', ['ls-files', 'reference'], { cwd: ROOT, encoding: 'utf8' }).trim(), 'reference/는 공개 저장소에 넣지 않습니다');

problems.forEach(p => console.log('FAIL', p));
console.log(problems.length ? `data: ${problems.length} FAILED` : 'data: ALL OK');
process.exitCode = problems.length ? 1 : 0;
