#!/usr/bin/env node
// SubagentStop 훅: 하네스 에이전트가 HANDOFF 블록 없이 끝내면 종료를 막는다(exit 2).
// 하네스 에이전트가 아닌 하위 에이전트(Explore 등)는 검사하지 않는다.
import { readFileSync, existsSync } from 'node:fs';

const ROLES = ['planner', 'prototyper', 'ux-reviewer', 'db-designer', 'implementer', 'tester'];

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }
if (input.stop_hook_active) process.exit(0);

const agent = String(input.agent_type || '');
if (agent && !ROLES.some((r) => agent === r || agent.endsWith(':' + r))) process.exit(0);

let text = typeof input.last_assistant_message === 'string' ? input.last_assistant_message : '';
if (!text) {
  const path = input.agent_transcript_path || input.transcript_path;
  if (!path || !existsSync(path)) process.exit(0);
  // 마지막 assistant 메시지만 본다. 앞부분에는 PM 프롬프트의 HANDOFF 형식 설명이 있다.
  const lines = readFileSync(path, 'utf8').trim().split('\n').reverse();
  for (const line of lines) {
    try {
      const e = JSON.parse(line);
      const msg = e.message || {};
      if ((e.type === 'assistant' || msg.role === 'assistant') && Array.isArray(msg.content)) {
        const t = msg.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
        if (t.trim()) { text = t; break; }
      }
    } catch { /* 무시 */ }
  }
  if (!text) process.exit(0);
}

const ok = /HANDOFF[\s\S]*\bstatus\s*:\s*(done|blocked|failed)\b[\s\S]*\bnext\s*:/i.test(text);
if (ok) process.exit(0);

process.stderr.write(
  '응답 마지막에 HANDOFF 블록을 출력한 뒤 종료하세요 (.claude/rules/harness.md 6절):\n' +
  'HANDOFF\nagent: <역할>\nfeature: <ID>\nstatus: done | blocked | failed\nnext: <역할 또는 pm>\nartifacts: <경로>\nsummary: <요약>\nissues: <문제 또는 none>\n'
);
process.exit(2);
