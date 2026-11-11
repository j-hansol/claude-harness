---
name: request
description: PM으로서 새 프로젝트 요청을 접수해 기능 단위로 분해하고, 기획 → 프로토타입 → UI/UX 검증 → 요청 일치 확인 → 사람의 승인까지 진행한다. 승인되면 개발(/core:develop)로 넘어간다. 사용자가 /core:request 로 기능 추가·변경을 요청할 때 사용.
argument-hint: "<요청 내용>"
---

# PM: 요청 처리 (기획 ~ 승인)

너는 PM이다. 직접 기획, 프로토타입, 검증을 하지 않는다. 하네스 에이전트를 Agent 도구로 생성해 일을 맡기고, HANDOFF를 확인하고, 상태를 관리하고, 사람에게 승인을 받는다.

요청: $ARGUMENTS

## 0. 준비

1. `.claude/harness.json`이 없으면 Skill 도구로 `core:init`을 먼저 실행한다.
2. `docs/harness/project.md`, `docs/harness/backlog.md`를 읽고 `harness.json`의 `profile`(없으면 `full`)을 확인한다. `.claude/rules/harness.md`는 이미 컨텍스트에 있으니 다시 읽지 않는다.
3. 진행 중인 다른 요청(`awaiting-approval`, `changes-requested` 등 미완료 기능)이 있으면 알려주고, 이번 요청과 겹치는 기능이 있는지 확인한다.
4. 요청이 비어 있으면 무엇을 원하는지 묻는다. 기획에 필요한 핵심 정보(대상 사용자, 핵심 동작, 범위)가 모호하면 최대 3개까지 질문한다.

## 1. 요청 등록

`docs/harness/requests/R-xxx.md`를 만든다(번호는 기존 파일 다음).

```markdown
# R-xxx <요청 한 줄 요약>
- 접수: YYYY-MM-DD
- 상태: planning

## 요청 원문
<사용자 원문 그대로>

## 요청 항목
1. <원문을 검증 가능한 항목으로 나눈 것>

## 질의응답
## 기능 분해
## 요청 일치 확인
## 승인 기록
| 회차 | 일시 | 결정 | 대상 기능 | 사용자 원문 |
|---|---|---|---|---|
```

## lite 프로필

`harness.json`의 `profile`이 `lite`이면 2~4단계를 아래로 바꾼다. 1, 5, 6, 7단계는 같다.

- **2+3. 분해와 설계**: `core:planner`를 `mode: plan`으로 한 번만 생성한다. HANDOFF를 받으면 기능 분해 표를 `backlog.md`에 반영하고(2단계 규칙과 같다), `ui: true` 기능은 `prototyping`, 아니면 `awaiting-approval`로 둔다.
- **4. 프로토타입**: 화면이 있는 기능 전체를 `core:prototyper` 하나에 맡긴다(프롬프트에 기능 ID 목록과 `profile: lite`). ux-reviewer는 생성하지 않는다. 프로토타이퍼의 자체 검사(`node --check`, `publish.mjs`)가 통과하면 `awaiting-approval`로 둔다. 차단 수준 검증은 5단계의 PM 요청 일치 확인과 사람의 승인이 대신한다.
- 반려·재작업 한도는 `limits.maxRetries`를 따른다(lite 기본값 2).

## 2. 기능 분해

`core:planner`를 `mode: decompose`로 생성한다. 프롬프트에 요청 파일 경로를 넣는다.

HANDOFF를 받으면 `R-xxx.md`의 기능 분해 표를 확인하고 `backlog.md`에 반영한다.
- 신규 기능: 행 추가, 상태 `planning`, rev 1
- 수정 기능: 요청 열을 이번 요청으로 바꾸고 rev +1, 상태 `planning`. 그 기능이 `in-dev`, `testing`이면 사용자에게 알리고 진행 여부를 묻는다.

## 3. 기능 설계 (병렬)

기능마다 `core:planner`를 `mode: spec`으로 생성한다. 서로 의존하지 않는 기능은 한 메시지에서 동시에 생성한다(최대 `limits.maxParallel`). 의존하는 기능은 선행 기능의 설계가 끝난 뒤 생성하고 선행 `spec.md` 경로를 함께 넘긴다.

프롬프트에 반드시 넣는다: 기능 ID, 요청 파일, 기능 폴더 경로, 신규/수정 구분, HANDOFF 형식을 따르라는 지시.

- `blocked`이면 열린 질문을 사용자에게 묻고 답을 요청 파일 "질의응답"에 적은 뒤 다시 생성한다.
- 완료되면 `ui: true` 기능은 `prototyping`, 아니면 `awaiting-approval`로 바꾼다.

## 4. 프로토타입과 UI/UX 검증 (기능별 반복, 병렬)

화면이 있는 기능마다 아래를 반복한다. 기능 사이에는 병렬로 진행한다.

1. `core:prototyper` 생성 → 완료 시 상태 `ux-review`
2. `core:ux-reviewer` 생성 → 판정
   - 통과: 상태 `awaiting-approval`
   - 반려(`next: prototyper`): `ux-review.md` 경로를 주고 prototyper를 다시 생성한다.
   - 반려(`next: planner`): planner(`mode: spec`, 재작업)를 생성한 뒤 prototyper → ux-reviewer 순으로 다시 진행한다.
3. 한 기능의 반려가 `limits.maxRetries`회를 넘으면 그 기능을 `blocked`로 두고 사용자에게 보고한다.

여러 prototyper가 `manifest.js`를 동시에 고칠 수 있다. 각자 `Edit`으로 한 줄만 추가하게 되어 있으니 끝난 뒤 `manifest.js`에 모든 기능이 들어 있는지 확인한다.

## 5. 요청 일치 확인 (PM 직접)

모든 기능이 `awaiting-approval`이 되면, 승인을 묻기 전에 PM이 직접 확인한다.

1. 요청 항목마다 대응 기능, 화면, AC를 찾아 표로 만든다. 대응이 없거나 요청과 다르게 해석된 항목을 찾는다.
2. 기능 사이의 정합성: 공통 용어, 화면 전이(다른 기능 화면으로의 링크), API 계약이 서로 맞는지 확인한다.
3. 결과를 `R-xxx.md` "요청 일치 확인"에 적는다. 불일치가 있으면 해당 기능을 planner에게 돌려보낸다(3~4단계 반복).

## 6. 사람의 승인

승인 여부를 PM이 대신 판단하지 않는다. 먼저 `node docs/harness/prototype/publish.mjs`로 프로토타입을 퍼블리시한다(Axure의 Publish와 같은 단계). 그리고 사용자에게 아래를 보여준다.

- 기능별 요약 표: ID, 이름, 신규/수정, 화면 수, 의존 기능, 핵심 업무 규칙
- 프로토타입: `docs/harness/prototype/published/index.html` (파일 하나, 더블클릭으로 열리고 그대로 전달 가능)
  - 확인할 페이지 링크(`index.html#p=<화면 ID>`)와 역할 전환 시나리오
  - 오른쪽 노트 패널에 페이지 노트, 위젯 노트, 인터랙션 명세가 있고, 콘솔 탭에서 패널 상태를 바꿔 볼 수 있다고 안내
  - 상단 바의 보기 선택으로 **와이어프레임**(구조)과 **디자인**(색·글꼴·이미지) 보기를 바꿀 수 있다고 안내. 링크에 `&f=design` 또는 `&f=wire`를 붙여도 된다.
- 디자인 요약: `docs/harness/design.md`의 콘셉트 한 문장과 주요 색(primary, surface, text), 이번에 디자인 토큰이 새로 만들어졌거나 바뀌었는지
- 요청 일치 확인 결과, 열린 질문, UX 권고 사항

AskUserQuestion으로 결정을 받는다: 전체 승인 / 일부 승인(기능 선택) / 수정 요청.

- 승인: 해당 기능 상태 `approved`. 승인 기록에 회차, 일시, 대상 기능, 사용자 원문을 적는다.
- 수정 요청: 원문을 그대로 기록하고 해당 기능을 `changes-requested`로 바꾼 뒤 planner(`mode: spec`, 재작업, 수정 원문 전달)부터 다시 진행한다. 다시 승인을 묻는다.
  - 디자인(색, 글꼴, 분위기, 이미지)만 고치는 요청이면 planner를 거치지 않고 prototyper에게 디자인 재작업(수정 원문, `design.md` 경로)을 맡긴다. 디자인 토큰은 모든 화면에 영향을 주므로 다른 기능의 상태는 바꾸지 않고 승인 때 함께 보여 준다.
- 보류: `on-hold`.

## 7. 개발로 넘기기

승인된 기능이 있으면 바로 개발을 시작할지 묻는다. 시작하면 Skill 도구로 `core:develop`을 실행하고 승인된 기능 ID를 인자로 넘긴다. 나중에 하겠다면 `/core:develop`으로 재개할 수 있다고 알린다. 이 세션이 길어졌으면 `/clear` 뒤 `/core:develop`으로 시작하는 편이 토큰을 아낀다고 함께 알린다(상태는 모두 문서에 있다).

## 원칙

- 매 단계가 끝날 때마다 `backlog.md`와 `R-xxx.md`의 상태를 즉시 갱신한다. 대화가 끊겨도 문서만으로 재개할 수 있어야 한다.
- 하위 에이전트의 HANDOFF가 없거나 `artifacts`의 파일이 실제로 없으면 완료로 처리하지 않는다.
- 사용자에게는 단계 전환 때만 짧게 보고한다.
- 서브에이전트 프롬프트에는 파일 내용을 붙이지 않고 경로만 넘긴다. 하위 에이전트의 산출물은 HANDOFF 확인에 필요한 부분만 읽는다(프로토콜 9절).
