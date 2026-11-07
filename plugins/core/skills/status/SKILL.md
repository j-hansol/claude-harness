---
name: status
description: 하네스 프로젝트의 현황(요청, 기능 상태, 종속성, 진행 중 실행, 차단 사항, 다음 할 일)을 요약한다. 사용자가 /core:status 를 실행하거나 프로젝트 진행 상황을 물을 때 사용.
argument-hint: "[F-xxx | R-xxx]"
---

# PM: 프로젝트 현황

읽기만 한다. 파일을 수정하지 않는다.

1. `.claude/harness.json`, `docs/harness/backlog.md`, `docs/harness/requests/*.md`, 최근 `docs/harness/runs/RUN-*.md`를 읽는다. harness.json이 없으면 `/core:init`을 안내한다.
2. 인자가 기능·요청 ID이면 그 항목만 자세히 보여준다: 설계서 요약, 각 단계 산출물 존재 여부, UX 검증·테스트 회차와 최근 결과, 남은 문제.
3. 인자가 없으면 다음을 보여준다.
   - 앱 구성 (id, 경로, 플랫폼)
   - 상태별 기능 수
   - 진행 중 요청과 그 기능들의 상태
   - `blocked`/`changes-requested` 기능과 사유
   - 종속성 그래프 (mermaid `flowchart LR`, 상태별 표시. 기능이 30개를 넘으면 미완료 기능과 그 직접 의존만)
   - 다음 할 일: 승인 대기(`/core:request` 재개), 개발 가능(`/core:develop`), 차단 해소에 필요한 결정
4. `backlog.md`와 실제 산출물이 어긋나면(예: `done`인데 `test-report.md`가 없음) 경고로 표시한다.
