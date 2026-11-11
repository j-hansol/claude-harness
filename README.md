# Claude Harness

대형 프로젝트를 여러 번의 요청으로 나눠 진행하는 멀티 에이전트 개발 하네스입니다. Claude Code 플러그인 마켓플레이스로 배포합니다.

메인 세션이 PM이 되어 요청을 기능 단위로 나누고, 기획 → 프로토타입 → UI/UX 검증 → 사람의 승인 → DB 설계·구현·테스트를 진행합니다. 종속성이 없는 기능은 동시에 진행합니다. 모든 상태는 `docs/harness/` 문서에 남으므로 세션이 바뀌어도 이어서 진행할 수 있습니다.

## 플러그인

| 플러그인 | 버전 | 대상 | 제공 에이전트 | DB 설계 |
|---|---|---|---|---|
| `core` | 2.3.0 | 모든 유형의 부모 | planner, prototyper, ux-reviewer, tester | - |
| `laravel` | 3.3.0 | Laravel 13 | db-designer, implementer | 마이그레이션, Eloquent |
| `spring-boot` | 1.2.0 | Spring Boot 4 | db-designer, implementer | Flyway, JPA |
| `nextjs` | 1.3.0 | Next.js 16 App Router | db-designer, implementer | Prisma / Drizzle |
| `react` | 1.3.0 | React 19 + Vite SPA | implementer | - |
| `vue` | 1.3.0 | Vue 3 + Vite SPA | implementer | - |

플랫폼 플러그인은 모두 `core`에 의존합니다. 기획·프로토타입·검증·테스트는 `core`의 공통 에이전트를 그대로 쓰고(상속), DB 설계와 구현만 플랫폼별 에이전트가 맡습니다. 공통 tester는 앱의 플랫폼 규칙(`.claude/rules/<platform>.md`)에서 테스트 도구와 명령을 읽습니다.

## 설치

GitHub 저장소를 바로 마켓플레이스로 등록합니다. 저장소를 따로 받을 필요가 없습니다.

```bash
claude plugin marketplace add j-hansol/claude-harness
```

저장소가 바뀌면 다음 명령으로 최신 내용을 받습니다.

```bash
claude plugin marketplace update claude-harness
```

플러그인을 직접 고치며 쓰려면 저장소를 받아 로컬 폴더를 등록합니다.

```bash
git clone https://github.com/j-hansol/claude-harness.git
```

```bash
claude plugin marketplace add ./claude-harness
```

`core`와 프로젝트에 쓰는 플랫폼 플러그인을 설치합니다. 백엔드와 프론트엔드가 나뉜 프로젝트라면 플랫폼 플러그인을 여러 개 설치합니다.

```bash
claude plugin install core@claude-harness
```

```bash
claude plugin install spring-boot@claude-harness
```

```bash
claude plugin install react@claude-harness
```

훅 스크립트는 Node.js로 실행됩니다. Node.js가 없으면 훅만 동작하지 않고 나머지는 정상 동작합니다.

## 사용

| 명령 | 하는 일 |
|---|---|
| `/core:init [이름]` | 앱(플랫폼) 감지, `.claude/harness.json` 작성, 하네스 문서·프로토타입 설치, 플랫폼별 `setup` 실행 |
| `/core:request <요청>` | 요청 등록 → 기능 분해 → 기능 설계 → 프로토타입 → UI/UX 검증 → 요청 일치 확인 → 승인 |
| `/core:develop [F-xxx …]` | 승인된 기능의 종속성 분석 → 웨이브별 병렬 진행 → DB 설계 → 구현 → 테스트 → 회귀 테스트 |
| `/core:status [ID]` | 기능 상태, 종속성 그래프, 차단 사항, 다음 할 일 |
| `/<platform>:setup <app id>` | 플랫폼 규칙, 계층 규칙, 클린 아키텍처 골격 설치 (`/core:init`이 호출) |

```text
/core:init 쇼핑몰
/core:request 회원이 상품 후기를 작성하고 관리자가 숨길 수 있게 해줘
/core:develop
/core:request 후기에 사진을 첨부할 수 있게 해줘      ← 이후 요청은 기존 기능을 수정(rev 증가)하거나 새 기능을 추가
```

## 워크플로우

```mermaid
flowchart TD
    U[사용자 요청] --> PM[PM · 메인 세션]
    PM -->|decompose| PL1[planner: 기능 분해·종속성]
    PL1 --> PL2[planner: 기능별 설계서<br/>병렬]
    PL2 --> PR[prototyper: Axure형 목업<br/>기능별 병렬]
    PR --> UX{ux-reviewer<br/>설계 의도 일치?}
    UX -- 반려: 구현 누락 --> PR
    UX -- 반려: 설계 결함 --> PL2
    UX -- 통과 --> CHK[PM: 요청 일치 확인]
    CHK --> AP{사람의 승인}
    AP -- 수정 요청 --> PL2
    AP -- 승인 --> PLAN[PM: 종속성 분석 → 웨이브]
    PLAN --> DB[db-designer<br/>DB 접근 기능만]
    DB --> IM[implementer<br/>앱별 병렬]
    DB --> TC[tester: 케이스 작성]
    IM --> TR{tester: 실행}
    TC --> TR
    TR -- 실패 --> IM
    TR -- 통과 --> DONE[done → 다음 웨이브]
    DONE --> REG[tester: 회귀 테스트]
```

| 단계 | 담당 | 모델 | 산출물 (`docs/harness/`) |
|---|---|---|---|
| 요청 등록 | PM | - | `requests/R-xxx.md` |
| 기능 분해 | `core:planner` (decompose) | opus | 요청 파일의 기능 분해 표, `project.md` |
| 기능·화면 설계 | `core:planner` (spec) | opus | `features/F-xxx-<slug>/spec.md` |
| 프로토타입 | `core:prototyper` | sonnet | `prototype/features/F-xxx.js` |
| UI/UX 검증 | `core:ux-reviewer` | sonnet | `ux-review.md` |
| 요청 일치 확인·승인 | PM + 사람 | - | 요청 파일의 확인·승인 기록 |
| 개발 계획 | PM | - | `runs/RUN-xxx.md` |
| DB 설계 | `<platform>:db-designer` | sonnet | `db.md`, 마이그레이션 |
| 구현 | `<platform>:implementer` | sonnet | 코드, `impl-<app>.md` |
| 테스트 | `core:tester` (cases / run / regression) | sonnet | `test-cases.md`, `test-report.md` |

### 진행 방식 (`profile`)

`/core:init`에서 고르고, 나중에는 `.claude/harness.json`의 `profile`만 바꾸면 됩니다.

| 단계 | `full` (기본, 대형 프로젝트) | `lite` (데모·소규모) |
|---|---|---|
| 분해·설계 | planner decompose 1회 + 기능별 spec | planner `mode: plan` 1회 |
| 프로토타입 | 기능별 prototyper | prototyper 1회(화면 기능 전체) |
| UI/UX 검증 | 기능별 ux-reviewer | 생략(PM 요청 일치 확인 + 사람의 승인) |
| DB 설계 | db-designer | implementer가 함께 |
| 테스트 | tester cases + run | implementer가 AC별 테스트 작성, tester run 1회 |
| 회귀 테스트 | 전체 | 바뀐 모듈과 의존 기능 |
| 기능당 서브에이전트 | 약 7개 이상 | 약 3개 |

### 토큰 절약

- 데모나 작은 앱은 `lite`로 진행합니다.
- 규칙 문서(`.claude/rules/*.md`)는 자동으로 컨텍스트에 들어가므로 에이전트가 다시 읽지 않습니다. 플랫폼 규칙은 `paths` 조건으로 앱 파일을 다룰 때만 로드됩니다.
- 테스트는 요약 출력(`php artisan test --compact`)으로 돌리고, 실패한 테스트만 다시 자세히 봅니다.
- 상태가 모두 `docs/harness/`에 있으므로 `/core:request`가 끝나면 `/clear` 뒤 `/core:develop`으로 새 세션에서 시작해도 됩니다.
- `/cost`, `/context`로 세션 사용량을 확인합니다.

### 대형 프로젝트 운영

- **기능 레지스트리**: `backlog.md`가 모든 기능의 상태, 요청, 앱, 종속성, rev를 관리합니다. PM만 수정합니다.
- **요청 누적**: 이후 요청은 새 기능을 추가하거나 기존 기능의 `rev`를 올려 수정합니다. ID는 재사용하지 않습니다.
- **공통 문서**: `project.md`에 역할, 용어, 공통 정책, 정보구조(IA), 바운디드 컨텍스트를 모아 모든 설계가 같은 전제를 쓰게 합니다.
- **추적성**: `F-012-BR3`, `F-012-S1-E4`, `F-012-TC5` 같은 ID가 설계서 → 프로토타입 노트 → 코드 주석 → 테스트 이름까지 이어집니다.
- **종속성 스케줄링**: `spec.md`의 `depends_on`으로 위상 정렬해 웨이브를 만들고, 같은 웨이브의 기능은 단계별로 동시에 진행합니다. 백엔드와 프론트엔드는 설계서의 API 계약을 기준으로 동시에 구현합니다.
- **반복 한도**: 같은 단계가 `limits.maxRetries`(기본 3)회를 넘으면 멈추고 사람에게 보고합니다.

## 프로토타입

`docs/harness/prototype/`은 프로젝트 전체를 하나로 통합한 프로토타입입니다. Axure RP로 만들어 HTML로 Publish한 결과물과 같은 형태로 보고 조작합니다. `index.html`을 더블클릭하면 서버 없이 열립니다.

| Axure RP 퍼블리시 결과물 | 이 하네스의 프로토타입 |
|---|---|
| 상단 바: 페이지 이름, 이전/다음, 적응형 뷰, 배율, 핫스팟, 노트 | 같음 (+ 역할 전환, 초기화) |
| 페이지 패널(사이트맵 트리, 검색) | 메뉴별/기능별 트리, 검색, 모두 펼치기/접기 |
| 노트 패널: 페이지 노트, 위젯 노트, 노트 필드, 노란 푸트노트 | 같음 (+ 위젯별 인터랙션 명세 자동 표시) |
| 콘솔: 변수, 인터랙션 추적 | 변수 편집, 동적 패널 상태 전환, 페이지 전이, 오류, 인터랙션 기록 |
| 이벤트 → 케이스(If / Else If) → 액션, `[[식]]` | 같은 구조 (`interactions`) |
| 동적 패널 상태와 애니메이션, 라이트박스, 마스터, 전역 변수 | 같음 |
| 빈 곳을 클릭하면 상호작용 영역이 잠깐 강조됨 | 같음 |
| URL `#p=<페이지>`, `&c=1`(사이드바 없이 보기) | 같음 (+ 페이지 파라미터, `&f=wire|design` 보기) |
| 위젯 기본 스타일 | **와이어프레임** 보기: Axure 기본 위젯 라이브러리와 비슷한 회색조 / **디자인** 보기: `design.css` 토큰으로 색·글꼴·모서리·그림자 적용 |
| 아이콘, 이미지 | 내장 SVG 아이콘(`wf-icon`, 35종), 이미지 위젯(`wf-img`: 설명·비율, `assets/` 실제 이미지) |
| Publish / Share | `node docs/harness/prototype/publish.mjs` → `published/index.html` 파일 하나로 묶어 전달(이미지 인라인, 대비비 검사) |

기능마다 `features/F-xxx.js` 파일 하나에 페이지, 노트, 인터랙션을 정의합니다. 플레이어(`player.js`)는 외부 라이브러리 없이 동작합니다.

```js
interactions: {
  E2: {
    onClick: [
      { case: '검색어 2자 미만', if: "len(trim(value('E1'))) < 2", do: [['error', 'E1', '검색어는 2자 이상 입력하세요.']] },
      { case: '그 외', do: [['setState', 'list', 'loading'], ['wait', 300], ['setState', 'list', 'filled', { anim: 'fade' }]] }
    ]
  }
}
```

### 디자인

prototyper가 첫 화면 기능에서 프로젝트의 디자인을 제안합니다. 사람은 승인 때 디자인 보기로 확인하고 수정을 요청합니다.

| 산출물 | 내용 |
|---|---|
| `docs/harness/prototype/design.css` | 디자인 토큰(색 역할, 글꼴, 크기 단계, 모서리, 그림자, 간격)의 단일 출처 |
| `docs/harness/design.md` | 콘셉트와 근거, 색 역할표와 대비비, 이미지·아이콘 가이드, 변경 이력 |

- 기능 파일에는 색을 직접 쓰지 않고 위젯 클래스와 토큰만 씁니다. 디자인이 한 곳에 모이고 기능 파일이 작게 유지됩니다.
- 외부 웹폰트와 이미지 URL은 쓰지 않습니다. 사용자가 준 로고·사진은 `prototype/assets/`에 둡니다.
- `publish.mjs`가 글자/배경 대비비를 검사해 WCAG AA(4.5:1) 미만이면 경고합니다.
- 구현 단계에서 implementer가 같은 토큰을 앱 테마(Tailwind v4 `@theme` 또는 CSS 변수)로 옮겨, 승인된 프로토타입과 실제 화면의 모양을 맞춥니다.

## 클린 아키텍처 강제

모든 플랫폼이 의존을 안쪽으로만 향하게 합니다: `Presentation / Infrastructure → Application → Domain`. 코드는 바운디드 컨텍스트 모듈 아래에 계층으로 나눠 병렬 구현이 서로 다른 폴더를 건드리게 합니다.

| 수단 | 시점 | 위치 |
|---|---|---|
| 플랫폼 개발 규칙 | 에이전트 작업 시 | `.claude/rules/<platform>.md` |
| 저장 훅 (`core`) | `Write`/`Edit` 직후 | `harness.json`의 `apps[].layers` 규칙으로 import 검사 |
| Arch 테스트 / ESLint | 테스트·린트 실행 시 | Pest arch (Laravel), ArchUnit (Spring Boot), `no-restricted-imports` (TS) |

| 플랫폼 | 모듈 위치 | 계층 |
|---|---|---|
| Laravel | `app/Modules/<Context>/` | `Domain`, `Application`, `Infrastructure`, `Presentation` + `<Context>ServiceProvider` |
| Spring Boot | `<base>/<context>/` | `domain`, `application`, `adapter.in`, `adapter.out` + `config` |
| Next.js / React / Vue | `src/modules/<context>/` | `domain`, `application`, `infrastructure`, `presentation` + `composition.ts` |

## 멱등성

상태를 바꾸는 입력 기능(생성, 제출, 결제, 상태 전이)은 같은 요청이 여러 번 와도 결과가 한 번 처리한 것과 같아야 합니다. 설계 → 구현 → 테스트가 같은 기준을 씁니다.

| 단계 | 담당 | 하는 일 |
|---|---|---|
| 설계 | planner | API 계약의 쓰기 API마다 `멱등성` 열(`natural` / `unique` / `key`)과 중복 시 응답을 정하고, 중복 제출 AC를 둔다 |
| 프로토타입 | prototyper | 제출 중 버튼 비활성 상태를 보여 준다 |
| 구현 | implementer | 플랫폼 규칙의 "멱등성" 절대로 구현한다. 방식이 비어 있으면 `blocked` |
| 테스트 | tester | 쓰기 FN마다 중복 제출 TC가 필수다(같은 요청 2회 → 리소스 1개, 같은 응답) |

| 방식 | 대상 | 중복 시 |
|---|---|---|
| `natural` | PUT, DELETE, 상태 조건부 전이 | 같은 최종 상태 |
| `unique` | 업무상 고유한 생성 | DB 고유 제약, 기존 리소스 반환 또는 409 |
| `key` | 그 밖의 POST | `Idempotency-Key` 헤더. 같은 키는 첫 응답 재생, 다른 본문 422, 처리 중 409 |

Laravel은 `/laravel:setup`이 `app/Shared`에 `IdempotencyStore` 포트, DB 구현, `idempotent` 라우트 미들웨어, `idempotency_keys` 마이그레이션과 테스트를 설치합니다. 다른 플랫폼은 규칙 문서의 방법대로 처음 필요한 기능에서 만들고 재사용합니다.

## 에이전트 인계

하네스 에이전트는 응답 끝에 HANDOFF 블록을 반환합니다. 블록 없이 끝내면 `core`의 `SubagentStop` 훅이 종료를 막습니다.

```text
HANDOFF
agent: <역할>
feature: <F-xxx 또는 R-xxx>
status: done | blocked | failed
next: <다음 역할 또는 pm>
artifacts: <경로>
summary: <요약>
issues: <문제 또는 none>
```

## 저장소 구조

```
claude-harness/
├── .claude-plugin/marketplace.json
└── plugins/
    ├── core/
    │   ├── agents/          planner, prototyper, ux-reviewer, tester
    │   ├── skills/          init(+templates: 프로토콜, 문서, 프로토타입 플레이어), request, develop, status
    │   ├── hooks/hooks.json
    │   └── scripts/         check-handoff.mjs, check-layers.mjs
    └── <platform>/          laravel, spring-boot, nextjs, react, vue
        ├── agents/          implementer (+ db-designer)
        └── skills/setup/    SKILL.md + templates(<platform>.md, layers.json, Arch 테스트)
```

## 새 플랫폼 추가

1. `plugins/<platform>/`에 `plugin.json`(`dependencies: ["core"]`)을 만듭니다.
2. `agents/implementer.md`와 DB가 있는 플랫폼이면 `agents/db-designer.md`를 만듭니다. 입력·산출물·HANDOFF 형식은 기존 플랫폼과 같게 합니다.
3. `skills/setup/`에 개발 규칙 템플릿, `layers.json`, 설치 절차를 만듭니다. 규칙 문서에는 폴더 구조, 계층 규칙, 최신 규칙, 데이터베이스, 테스트 절을 둡니다(tester가 "테스트" 절을 읽습니다).
4. `core/skills/init/SKILL.md`의 감지 표와 `marketplace.json`에 추가합니다.
