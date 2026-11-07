#!/usr/bin/env node
// PostToolUse 훅 (Write|Edit|MultiEdit): 저장한 파일이 클린 아키텍처 의존 규칙을 어기면 알린다(exit 2).
// 규칙은 프로젝트의 .claude/harness.json → apps[].layers 에 있다(플랫폼 setup 스킬이 작성).
//
// layers 형식:
// {
//   "lang": "php" | "ts" | "java",
//   "extensions": [".php"],
//   "rules": [
//     { "name": "domain", "paths": ["app/Modules/*/Domain/**"], "except": [], "forbid": ["\\\\Infrastructure\\\\", "^Illuminate\\\\"] }
//   ]
// }
// paths는 앱 경로 기준 glob, forbid는 import 대상(상대 경로는 앱 기준으로 풀어서도 검사)에 적용할 정규식이다.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }
const file = input.tool_input?.file_path;
if (!file) process.exit(0);

const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const cfgPath = path.join(projectDir, '.claude', 'harness.json');
if (!existsSync(cfgPath)) process.exit(0);

let cfg;
try { cfg = JSON.parse(readFileSync(cfgPath, 'utf8')); } catch { process.exit(0); }

const abs = path.resolve(projectDir, file);
if (!existsSync(abs)) process.exit(0);

// 가장 구체적인(경로가 긴) 앱을 고른다.
let app = null, rel = null;
for (const a of cfg.apps || []) {
  const root = path.resolve(projectDir, a.path || '.');
  const r = path.relative(root, abs);
  if (r.startsWith('..') || path.isAbsolute(r)) continue;
  if (!app || root.length > path.resolve(projectDir, app.path || '.').length) { app = a; rel = r.split(path.sep).join('/'); }
}
const layers = app?.layers;
if (!layers?.rules?.length) process.exit(0);

const DEFAULT_EXT = { php: ['.php'], ts: ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.vue'], java: ['.java', '.kt'] };
const exts = layers.extensions || DEFAULT_EXT[layers.lang] || [];
if (!exts.some((e) => rel.endsWith(e))) process.exit(0);

const globRe = (g) => new RegExp('^' + g
  .replace(/[.+^${}()|[\]\\]/g, '\\$&')
  .replace(/\*\*\//g, '\u0000')
  .replace(/\*\*/g, '\u0001')
  .replace(/\*/g, '[^/]*')
  .replace(/\?/g, '[^/]')
  .replace(/\u0000/g, '(?:.*/)?')
  .replace(/\u0001/g, '.*') + '$');
const matches = (globs, p) => (globs || []).some((g) => globRe(g).test(p));

const rules = layers.rules.filter((r) => matches(r.paths, rel) && !matches(r.except, rel));
if (!rules.length) process.exit(0);

const src = readFileSync(abs, 'utf8');
const lineOf = (i) => src.slice(0, i).split('\n').length;
const imports = [];
const collect = (re, group = 1) => { for (const m of src.matchAll(re)) imports.push({ spec: m[group], line: lineOf(m.index) }); };

switch (layers.lang) {
  case 'php':
    collect(/^\s*use\s+(?:function\s+|const\s+)?\\?([A-Za-z_][\w\\]*)/gm);
    collect(/(?<![\w\\$>])\\([A-Z]\w*(?:\\[A-Z]\w*)+)/g);
    break;
  case 'java':
    collect(/^\s*import\s+(?:static\s+)?([\w.]+(?:\.\*)?)/gm);
    break;
  default: // ts / js / vue
    collect(/(?:^|[\s;])(?:import|export)\s[^'"`;]*?\sfrom\s*['"]([^'"]+)['"]/g);
    collect(/(?:^|[\s;])import\s*['"]([^'"]+)['"]/g);
    collect(/(?:\bimport|\brequire)\s*\(\s*['"]([^'"]+)['"]\s*\)/g);
}

const violations = [];
for (const imp of imports) {
  const targets = [imp.spec];
  if (imp.spec.startsWith('.')) targets.push(path.posix.normalize(path.posix.join(path.posix.dirname(rel), imp.spec)));
  for (const rule of rules) {
    for (const f of rule.forbid || []) {
      if (targets.some((t) => new RegExp(f).test(t))) {
        violations.push(`  - ${rel}:${imp.line} [${rule.name}] '${imp.spec}' (금지 패턴: ${f})`);
      }
    }
  }
}
if (!violations.length) process.exit(0);

process.stderr.write(
  `클린 아키텍처 의존 규칙 위반 (app: ${app.id}, 규칙: .claude/harness.json → layers)\n` +
  [...new Set(violations)].join('\n') +
  `\n의존은 안쪽으로만 향해야 합니다: Presentation / Infrastructure → Application → Domain.\n` +
  `포트(인터페이스)를 안쪽 계층에 두고 구현은 Infrastructure에, 연결은 Composition Root에서 하세요. 자세한 규칙: .claude/rules/${app.platform}.md\n`
);
process.exit(2);
