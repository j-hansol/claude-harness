#!/usr/bin/env node
/*
 * 프로토타입 퍼블리시: 플레이어, 마스터, 모든 기능 파일을 HTML 파일 하나로 묶는다.
 * Axure의 Publish처럼 공유용 결과물을 만든다. 받은 사람은 파일 하나만 열면 된다.
 *
 *   node docs/harness/prototype/publish.mjs [출력 경로]
 *   기본 출력: docs/harness/prototype/published/index.html
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(path.join(dir, f), 'utf8');
const out = path.resolve(process.argv[2] || path.join(dir, 'published', 'index.html'));

let features = [];
let title = 'Prototype';
vm.runInNewContext(read('manifest.js'), {
  Proto: { config: (c) => { if (c && c.title) title = c.title; }, load: (list) => { features = list || []; } }
});

const scripts = ['player.js', 'masters.js', ...features.map((f) => `features/${f}.js`)];
const missing = scripts.filter((f) => !existsSync(path.join(dir, f)));
if (missing.length) {
  console.error('파일이 없습니다: ' + missing.join(', '));
  process.exit(1);
}

const inline = (code) => code.replace(/<\/script/gi, '<\\/script');
const bundle = scripts.map((f) => `<script>/* ${f} */\n${inline(read(f))}\n</script>`).join('\n') +
  '\n<script>Proto.bundled = true;</script>';
const stamp = new Date().toISOString().replace('T', ' ').slice(0, 16);

const hasDesign = existsSync(path.join(dir, 'design.css'));
let html = read('index.html')
  .replace('<link rel="stylesheet" href="player.css">', () => `<style>\n${read('player.css')}\n</style>`)
  .replace('<link rel="stylesheet" href="design.css">', () => hasDesign ? `<style>/* design.css */\n${read('design.css')}\n</style>` : '')
  .replace('<script src="player.js"></script>', () => bundle)
  .replace('<script src="manifest.js"></script>', () => `<script>/* manifest.js */\n${inline(read('manifest.js'))}\n</script>`)
  .replace('<title>Prototype</title>', () => `<title>${title}</title>\n  <meta name="generator" content="claude-harness prototype publish ${stamp}">`);

// assets/ 아래 파일 중 참조된 것만 data URI로 넣어 결과를 파일 하나로 유지한다.
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif' };
const assetCache = new Map();
const missingAssets = new Set();
html = html.replace(/(?<![\w/.-])assets\/[\w\-./%]+\.(png|jpe?g|gif|webp|svg|avif)\b/gi, (ref, ext) => {
  if (!assetCache.has(ref)) {
    const file = path.join(dir, decodeURIComponent(ref));
    if (!existsSync(file)) { missingAssets.add(ref); assetCache.set(ref, ref); }
    else assetCache.set(ref, `data:${MIME[ext.toLowerCase()]};base64,${readFileSync(file).toString('base64')}`);
  }
  return assetCache.get(ref);
});

mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`퍼블리시 완료: ${out}`);
console.log(`기능 ${features.length}개, 이미지 ${assetCache.size - missingAssets.size}개, ${Math.round(html.length / 1024)} KB, ${stamp}`);
if (missingAssets.size) console.warn('경고: 이미지 파일이 없습니다: ' + [...missingAssets].join(', '));
if (hasDesign) checkContrast();

// design.css 토큰의 글자/배경 대비비(WCAG 2.x)를 검사한다. 4.5:1 미만이면 경고한다.
function checkContrast() {
  const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
  const vars = (css, selector) => {
    const out = {};
    const re = new RegExp(selector.replace(/[.[\]"=()]/g, '\\$&') + '\\s*\\{([^}]*)\\}', 'g');
    for (const m of strip(css).matchAll(re)) {
      for (const d of m[1].matchAll(/(--wf-[\w-]+)\s*:\s*([^;]+);/g)) out[d[1]] = d[2].trim();
    }
    return out;
  };
  const base = vars(read('player.css'), '.wf');
  const design = vars(read('design.css'), '.wf[data-fidelity="design"]');
  if (!Object.keys(design).length) { console.log('디자인 토큰이 아직 없습니다(design.css). 디자인 보기는 와이어프레임과 같습니다.'); return; }
  const tokens = { ...base, ...design };
  const rgb = (v) => {
    if (!v) return null;
    let m = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (m) { const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]; return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
    m = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
    return m ? m.slice(1, 4).map(Number) : null;
  };
  const lum = (c) => { const [r, g, b] = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x); return (l1 + 0.05) / (l2 + 0.05); };
  const pairs = [
    ['--wf-text', '--wf-surface'], ['--wf-text', '--wf-bg'], ['--wf-muted', '--wf-surface'],
    ['--wf-primary', '--wf-surface'], ['--wf-danger', '--wf-surface'],
    ['--wf-on-primary', '--wf-primary'], ['--wf-on-secondary', '--wf-secondary'], ['--wf-on-danger', '--wf-danger']
  ];
  const bad = [];
  for (const [fg, bg] of pairs) {
    const a = rgb(tokens[fg]), b = rgb(tokens[bg]);
    if (!a || !b) continue;
    const r = ratio(a, b);
    if (r < 4.5) bad.push(`${fg} / ${bg} = ${r.toFixed(2)}:1`);
  }
  if (bad.length) console.warn('경고: 대비비 4.5:1 미만(WCAG AA)\n  ' + bad.join('\n  '));
  else console.log('대비비 검사 통과 (WCAG AA 4.5:1)');
}
