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

const html = read('index.html')
  .replace('<link rel="stylesheet" href="player.css">', () => `<style>\n${read('player.css')}\n</style>`)
  .replace('<script src="player.js"></script>', () => bundle)
  .replace('<script src="manifest.js"></script>', () => `<script>/* manifest.js */\n${inline(read('manifest.js'))}\n</script>`)
  .replace('<title>Prototype</title>', () => `<title>${title}</title>\n  <meta name="generator" content="claude-harness prototype publish ${stamp}">`);

mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`퍼블리시 완료: ${out}`);
console.log(`기능 ${features.length}개, ${Math.round(html.length / 1024)} KB, ${stamp}`);
