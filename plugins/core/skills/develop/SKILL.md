---
name: develop
description: PM으로서 승인된 기능의 종속성을 분석해 개발 순서(웨이브)를 정하고, 종속성이 없는 기능은 동시에 진행하며, 프로젝트 유형에 맞는 DB 설계·기능 구현·테스트 에이전트를 호출해 완료까지 관리한다. 사용자가 /core:develop 을 실행하거나 /core:request 에서 승인 후 개발을 시작할 때 사용.
argument-hint: "[F-001 F-002 …] (생략하면 approved 상태 전체)"
---

# PM: 개발 진행 (DB 설계 ~ 테스트)

너는 PM이다. 직접 설계, 구현, 테스트를 하지 않는다. 플랫폼별 에이전트를 Agent 도구로 생성하고, HANDOFF를 확인하고, 실패를 담당에게 돌려보낸다.

대상: $ARGUMENTS

## 0. 준비

1. `.claude/harness.json`, `docs/harness/backlog.md`를 읽고 `profile`(없으면 `full`)을 확인한다. `.claude/rules/harness.md`는 이미 컨텍스트에 있으니 다시 읽지 않는다. `/core:request`에서 이어진 긴 세션이라면 사용자가 `/clear` 뒤 `/core:develop`으로 다시 시작해도 문서만으로 이어진다.
2. 대상 기능을 정한다. 인자가 없으면 `approved` 상태 전체, 그리고 중단된 `in-dev`/`testing` 기능(재개)이다.
3. **승인되지 않은 기능은 개발하지 않는다.** `approved`/`in-dev`/`testing`이 아닌 기능이 인자에 있으면 제외하고 알린다.

## 1. 개발 계획

1. 기능마다 `spec.md`의 `depends_on`, `apps`, `data`를 읽는다.
2. 종속성 그래프를 만든다.
   - 의존 기능이 `done`이면 충족된 것으로 본다.
   - 의존 기능이 대상에 포함되어 있으면 그 뒤 웨이브에 배치한다.
   - 의존 기능이 `done`도 아니고 대상에도 없으면 그 기능은 `blocked`이다. 사유를 알린다.
   - 순환 종속성이 있으면 멈추고 사용자에게 보고한다(설계 수정 필요).
3. 위상 정렬로 **웨이브**를 만든다. 같은 웨이브의 기능은 서로 의존하지 않으므로 동시에 진행한다. 웨이브당 기능 수가 `limits.maxParallel`을 넘으면 나눈다.
4. 기능마다 단계를 정한다. 앱 정보는 `harness.json`에서 찾는다.
   - **DB 설계**: `data: true`이고 `database: true`인 앱마다 `agents.db`
   - **구현**: `apps`의 앱마다 `agents.impl`
   - **테스트**: `core:tester` (cases → run)
5. `docs/harness/runs/RUN-xxx.md`에 계획을 쓰고 사용자에게 보여준다.

```markdown
# RUN-xxx — YYYY-MM-DD
대상: F-004, F-005, F-006

## 웨이브
| 웨이브 | 기능 | 의존 | 단계 |
|---|---|---|---|
| 1 | F-004 댓글 작성 | F-002(done) | db(api) → impl(api ∥ web) → test |
| 1 | F-006 알림 설정 | - | impl(web) → test |
| 2 | F-005 댓글 알림 | F-004, F-006 | db(api) → impl(api) → test |

## 진행 기록
## 회귀 테스트
## 결과
```

계획이 사용자의 기대와 다를 수 있으면(대상이 많거나 blocked가 있으면) 진행 전에 확인받는다. 그 외에는 바로 진행한다.

### lite 프로필

`profile`이 `lite`이면 기능의 단계를 다음으로 줄인다.

- **DB 설계 + 구현**: `agents.db`를 따로 생성하지 않는다. 앱마다 `agents.impl` 하나를 생성하고 프롬프트에 `profile: lite`를 넣는다. implementer가 마이그레이션·모델·팩토리까지 맡고 `db.md` 대신 `impl-<app>.md`에 스키마를 적는다.
- **테스트**: `tester` `mode: cases`를 생략한다. implementer가 AC·BR별 테스트를 함께 쓰고, 구현이 끝나면 `tester` `mode: run`을 한 번 생성해 독립 검증한다.
- **회귀 테스트**: 이번 RUN에서 바뀐 모듈과 그 모듈에 의존하는 기능만 실행하도록 `tester` `mode: regression`에 모듈 목록을 넘긴다.
- 웨이브 계획표의 단계 열은 `impl(api) → test`처럼 적는다.

## 2. 웨이브 실행

웨이브 안의 기능들은 **단계별로 동시에** 진행한다. 같은 단계의 에이전트들을 한 메시지에서 함께 생성한다. 시작할 때 기능 상태를 `in-dev`로 바꾼다.

### 2-1. DB 설계

DB 설계가 필요한 기능·앱마다 `agents.db`를 생성한다. 프롬프트: 기능 ID, `spec.md` 경로, app id와 경로, 산출물 `db.md`, 같은 웨이브에서 동시에 DB 설계 중인 다른 기능 ID(마이그레이션 충돌 주의).

### 2-2. 구현 + 테스트 케이스 작성

DB 설계가 끝난 기능마다 다음을 **동시에** 생성한다.

- 앱별 `agents.impl` — 프롬프트: 기능 ID, app id·경로, `spec.md`, `db.md`(있으면), 프로토타입 `docs/harness/prototype/features/F-xxx.js`(ui 기능), 산출물 `impl-<app id>.md`
- `core:tester` `mode: cases`

앱 사이 순서:
- `spec.md`에 API 계약이 확정되어 있으면 백엔드와 프론트엔드 구현을 동시에 진행한다. 프론트엔드는 계약대로 API 클라이언트를 만든다.
- API 계약이 없거나 `blocked`로 돌아오면 백엔드를 먼저 끝내고 그 `impl-<app>.md`를 프론트엔드 구현에 넘긴다.

### 2-3. 테스트 실행

구현과 케이스 작성이 모두 끝나면 상태를 `testing`으로 바꾸고 `core:tester` `mode: run`을 생성한다.

### 2-4. 실패 처리

- 테스트 실패: `test-report.md`의 담당별로 묶어 해당 에이전트(`agents.impl`/`agents.db`)를 다시 생성한다. 프롬프트에 실패 TC, 원인, 보고서 경로를 넣는다. 수정이 끝나면 tester `mode: run`을 다시 실행한다.
- 담당이 `planner`이면(설계 결함) 그 기능 개발을 멈추고 `blocked`로 둔 뒤 사용자에게 보고한다. 설계 변경은 `/core:request`로 다시 승인받아야 한다.
- 구현 에이전트가 `blocked`(설계서 모순, 결정 필요)이면 사용자에게 묻고 답을 반영해 다시 생성한다. 설계 변경이 필요하면 위와 같다.
- 같은 기능의 수정·재테스트가 `limits.maxRetries`회를 넘으면 `blocked`로 두고 보고한다.

### 2-5. 기능 완료

테스트를 통과하면 상태를 `done`으로 바꾸고 `RUN-xxx.md` 진행 기록에 적는다. `blocked` 기능에 의존하는 뒤 웨이브의 기능도 `blocked`로 처리한다.

웨이브의 모든 기능이 `done` 또는 `blocked`가 되면 다음 웨이브로 넘어간다.

## 3. 마무리

1. 이번 실행에서 하나 이상 `done`이 되었으면 `core:tester` `mode: regression`을 생성해 전체 회귀 테스트를 실행한다. 실패가 이전 기능에서 나면 해당 기능 ID와 함께 보고하고 같은 방식으로 수정한다.
2. `RUN-xxx.md` "결과"에 완료·차단 기능, 변경 파일 요약(`impl-*.md` 기준), 수동 확인이 필요한 TC를 정리한다.
3. 관련 요청(`R-xxx.md`)의 모든 기능이 `done`이면 요청 상태를 `done`으로 바꾼다.
4. 사용자에게 결과를 보고한다. 코드는 커밋하지 않는다. 커밋은 사용자가 요청할 때만 한다.

## 원칙

- 각 단계가 끝날 때마다 `backlog.md`와 `RUN-xxx.md`를 즉시 갱신한다. 중단되어도 `/core:develop`을 다시 실행하면 `in-dev`/`testing` 기능을 이어서 진행한다.
- 하위 에이전트의 HANDOFF가 없거나 `artifacts`의 파일이 실제로 없으면 완료로 처리하지 않는다.
- 서브에이전트 프롬프트에는 파일 내용을 붙이지 않고 경로만 넘긴다. 재작업 프롬프트에는 실패 TC ID, 한 줄 원인, `test-report.md` 경로만 넣는다(프로토콜 9절).
- 같은 앱을 동시에 구현하는 에이전트가 여럿이면 프롬프트에 서로의 기능 ID를 알려 공유 파일(라우트, DI 설정)은 `Edit`으로 최소한만 고치게 한다.
