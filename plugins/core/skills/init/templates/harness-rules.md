# 하네스 프로토콜

이 프로젝트는 `claude-harness` 마켓플레이스의 멀티 에이전트 하네스로 개발한다. PM(메인 세션)과 모든 하네스 에이전트는 이 문서를 따른다. 플랫폼별 규칙은 `.claude/rules/<platform>.md`에 있다.

## 1. 설정 파일

`.claude/harness.json`이 프로젝트 구성의 단일 출처다. PM과 `/core:init`, 플랫폼 `setup` 스킬만 수정한다.

```json
{
  "version": 1,
  "project": "프로젝트 이름",
  "docs": "docs/harness",
  "profile": "full",
  "limits": { "maxRetries": 3, "maxParallel": 4 },
  "apps": [
    {
      "id": "api",
      "path": "backend",
      "platform": "laravel",
      "role": "backend",
      "database": true,
      "agents": { "db": "laravel:db-designer", "impl": "laravel:implementer" },
      "commands": { "test": "php artisan test --compact", "lint": "vendor/bin/pint --test", "typecheck": null, "dev": "composer run dev" },
      "layers": { "lang": "php", "extensions": [".php"], "rules": [] }
    }
  ]
}
```

- `profile`: 진행 방식. 모든 `/core:request`, `/core:develop`이 따른다.
  - `full`(기본): 기능마다 planner(spec) → prototyper → ux-reviewer → 승인 → db-designer → implementer + tester(cases) → tester(run). 대형 프로젝트용.
  - `lite`: 데모·소규모용. planner 한 번으로 분해와 설계를 함께 하고, UX 검증과 테스트 케이스 문서를 생략하고, DB 설계를 implementer가 함께 맡는다. 사람의 승인과 tester(run)는 유지한다. 서브에이전트 수가 기능당 약 7개에서 3개로 준다.
- `role`: `backend`(API 서버), `frontend`(화면만), `fullstack`(화면과 DB를 함께 다룸)
- `database`: 이 앱이 데이터베이스에 직접 접근하면 `true`. `true`인 앱만 DB 설계 단계가 있다.
- `commands`: 앱 경로에서 실행한다. `null`이면 해당 검사가 없다.
- `layers`: 클린 아키텍처 의존 규칙. 파일을 저장할 때마다 `core` 훅이 검사한다.

## 2. 문서 구조

모든 산출물은 `docs/harness/` 아래에 둔다. 경로가 곧 인계 계약이다.

```
docs/harness/
├── project.md                 # 프로젝트 개요, 역할, 용어, 공통 정책, 정보구조(IA)  — planner
├── design.md                  # 디자인 콘셉트, 색·글꼴·형태 규칙, 이미지·아이콘 가이드  — prototyper
├── backlog.md                 # 기능 레지스트리(상태·의존성)                          — PM만 수정
├── requests/R-001.md          # 요청 원문, 범위, 기능 매핑, 승인 기록                  — PM
├── runs/RUN-001.md            # 개발 실행 계획(웨이브)과 결과                          — PM
├── features/F-001-<slug>/
│   ├── spec.md                # 기능·화면 설계서                                       — planner
│   ├── ux-review.md           # 프로토타입 검증 결과                                    — ux-reviewer
│   ├── db.md                  # DB 설계                                                — db-designer
│   ├── impl-<app id>.md       # 구현 보고                                              — implementer
│   ├── test-cases.md          # 테스트 케이스                                           — tester
│   └── test-report.md         # 테스트 결과                                            — tester
└── prototype/                 # 프로젝트 전체를 하나로 통합한 Axure Publish형 프로토타입  — prototyper
    ├── index.html  player.js  player.css      # 플레이어(수정 금지)
    ├── publish.mjs                            # 퍼블리시: 파일 하나로 묶기(수정 금지)
    ├── manifest.js                            # 설정(역할, 변수, 적응형 뷰, 기본 보기)과 기능 파일 목록
    ├── design.css                             # 디자인 토큰(단일 출처). 디자인 보기와 구현 테마의 기준
    ├── assets/                                # 사용자가 준 로고·사진(퍼블리시 때 인라인)
    ├── masters.js                             # 공통 마스터(헤더, 내비게이션 등)
    ├── features/F-001.js                      # 기능별 페이지, 노트, 인터랙션(색은 쓰지 않고 토큰·클래스만)
    └── published/index.html                   # 퍼블리시 결과(승인용, 공유용)
```

자기 담당이 아닌 문서는 읽기만 한다. 다른 에이전트의 산출물을 고쳐야 하면 HANDOFF의 `issues`에 적어 PM에게 넘긴다.

## 3. 식별자

| 대상 | 형식 | 예 |
|---|---|---|
| 요청 | `R-<3자리>` | `R-007` |
| 기능 | `F-<3자리>` | `F-012` |
| 기능 항목 | `<기능>-FN<n>` | `F-012-FN2` |
| 업무 규칙 | `<기능>-BR<n>` | `F-012-BR3` |
| 화면 | `<기능>-S<n>` | `F-012-S1` |
| 화면 요소 | `<화면>-E<n>` | `F-012-S1-E4` |
| 메시지 | `<기능>-M<n>` | `F-012-M1` |
| 수용 기준 | `<기능>-AC<n>` | `F-012-AC2` |
| 테스트 케이스 | `<기능>-TC<n>` | `F-012-TC5` |
| 실행 | `RUN-<3자리>` | `RUN-003` |

번호는 재사용하지 않는다. 삭제된 항목은 설계서에 `(삭제, rev 3)`으로 남긴다. 코드 주석, 테스트 이름, 프로토타입 노트에 이 ID를 적어 추적성을 유지한다.

## 4. 기능 상태

`backlog.md`는 PM만 수정한다.

```
| ID | 기능 | 요청 | 앱 | 의존 | 상태 | rev | 비고 |
|---|---|---|---|---|---|---|---|
| F-001 | 회원 가입 | R-001 | api, web | - | done | 1 | |
| F-002 | 게시글 목록 | R-002 | api, web | F-001 | in-dev | 2 | RUN-002 |
```

```
planning → prototyping → ux-review → awaiting-approval → approved → in-dev → testing → done
                ↑______________|  (검증 실패)       |
planning ←───────────────────────────────────── changes-requested (사람의 수정 요청)
```

- 그 밖의 상태: `blocked`(선행 조건 미충족·해결 불가 문제), `on-hold`(사람이 보류)
- 화면이 없는 기능(`ui: false`)은 `planning → awaiting-approval`로 바로 간다.
- 완료된 기능을 고치는 요청이 오면 같은 ID의 `rev`를 올리고 `planning`부터 다시 진행한다. 새 기능이 아니다.

## 5. 기능 설계서 (`spec.md`)

작성 형식은 `core:planner` 에이전트 정의에 있다. 다른 에이전트는 아래만 알면 된다.

- frontmatter: `id`, `title`, `slug`, `rev`, `request`, `apps`, `depends_on`, `data`(DB 영향), `ui`(화면 있음)
- 절 번호: 1 개요, 2 기능 목록(FN), 3 업무 규칙(BR), 4 권한, 5 데이터 항목, 6 API 계약(쓰기 API는 멱등성 열 포함), 7 화면 설계(S, E, 인터랙션 표), 8 메시지(M), 9 비기능, 10 수용 기준(AC), 11 열린 질문, 12 변경 이력
- 필요한 절만 읽는다. 예: db-designer는 3·5·6·9절, 프로토타이퍼는 3·7·8절.

## 6. 에이전트 인계 (HANDOFF)

모든 하네스 에이전트는 응답 마지막에 다음 블록을 출력한다. 없으면 `core` 훅이 종료를 막는다.

```
HANDOFF
agent: <역할>
feature: <F-xxx 또는 R-xxx>
status: done | blocked | failed
next: <다음 역할 또는 pm>
artifacts: <작성·수정한 경로, 쉼표 구분>
summary: <한두 문장>
issues: <PM이 알아야 할 문제, 없으면 none>
```

- `blocked`: 입력이 부족하거나 모순되어 진행할 수 없다. `issues`에 필요한 결정을 적는다.
- `failed`: 시도했지만 목표를 달성하지 못했다(테스트 실패, 빌드 실패 등).

## 7. 구현 공통 원칙

- **최신 규칙**: 프로젝트에 설치된 버전(`composer.json`, `package.json`, `build.gradle*`, `pom.xml`)을 먼저 확인한다. 그 버전의 공식 권장 방식을 따르고, deprecated API를 쓰지 않는다. 확신이 없으면 공식 문서를 확인한다(WebFetch/WebSearch 또는 문서 MCP).
- **클린 아키텍처**: 의존은 안쪽으로만 향한다. `Presentation / Infrastructure → Application → Domain`
  - Domain: 엔터티, 값 객체, 도메인 서비스, 도메인 이벤트, 리포지토리 인터페이스. 프레임워크·ORM·HTTP를 모른다.
  - Application: 유스케이스(한 클래스/함수 = 한 유스케이스), 입출력 DTO, 포트(외부 의존 인터페이스), 트랜잭션 경계
  - Infrastructure: ORM 모델·리포지토리 구현, 외부 API 클라이언트, 메일·큐·스토리지 어댑터
  - Presentation: 컨트롤러, 라우트 핸들러, 화면 컴포넌트, 요청 검증, 응답 변환
  - 조립(Composition Root): 인터페이스와 구현의 연결은 한 곳(서비스 프로바이더, DI 설정, composition 모듈)에서만 한다.
- **기능 모듈 단위**: 코드는 기능(바운디드 컨텍스트) 폴더 아래에 계층으로 나눈다. 병렬 구현이 서로 다른 폴더를 건드리게 하기 위해서다.
- **공유 파일**: 라우트 등록, DI 설정, 메뉴처럼 여러 기능이 함께 고치는 파일은 `Edit`으로 필요한 줄만 바꾼다. 통째로 `Write`하지 않는다.
- **멱등성**: 상태를 바꾸는 쓰기 동작(생성, 제출, 결제, 상태 전이)은 같은 요청이 여러 번 와도 결과가 한 번 처리한 것과 같아야 한다. 방식은 `spec.md` 6절 API 계약의 `멱등성` 열이 정한다.

  | 방식 | 대상 | 중복 시 결과 |
  |---|---|---|
  | `natural` | PUT 전체 교체, DELETE, 상태 조건부 전이(`pending → paid`) | 같은 최종 상태. DELETE 재요청은 204 |
  | `unique` | 업무상 고유한 생성(사용자당 상품 후기 1개 등) | DB 고유 제약. 기존 리소스 반환(200) 또는 409 중 설계서가 정한 쪽 |
  | `key` | 그 밖의 POST 생성·제출·결제 | `Idempotency-Key` 헤더(UUID). 같은 키 + 같은 본문이면 첫 응답을 그대로 재생, 같은 키 + 다른 본문이면 422, 처리 중이면 409, 키 없음 400. 보관 기본 24시간 |

  - 보장의 기준은 서버다. 화면의 버튼 비활성은 보조 수단이다.
  - 화면은 방식과 상관없이 모든 제출에서 제출 중 버튼을 비활성으로 하고, 폼마다 키를 한 번 만들어 재시도에도 같은 키를 보내고, 성공하면 새 키를 만든다. 서버 렌더링 폼은 PRG(POST 후 리다이렉트)를 쓴다.
  - 외부 부작용(결제 API, 메일, 큐 발행)은 같은 키로 한 번만 실행되게 한다. 큐 작업과 이벤트 리스너는 같은 메시지를 두 번 받아도 안전해야 한다.
  - 쓰기 API에 멱등성 방식이 정해져 있지 않으면 임의로 정하지 말고 `blocked`로 보고한다.
- **디자인 토큰**: 화면 구현은 승인된 `docs/harness/prototype/design.css`의 `.wf[data-fidelity="design"]` 토큰을 앱의 테마로 옮겨 쓴다(방법은 플랫폼 규칙). 토큰 밖의 임의 색·글꼴·모서리를 쓰지 않는다. 토큰이 부족하면 만들지 말고 HANDOFF `issues`에 적는다. 아이콘 이름과 이미지 비율도 프로토타입을 따른다.
- **추적성**: 유스케이스, 검증 규칙, 테스트에 관련 `FN`/`BR`/`AC` ID를 주석이나 테스트 이름으로 남긴다.
- **범위**: 설계서에 없는 기능을 추가하지 않는다. 설계서가 틀렸다고 판단되면 구현하지 말고 `blocked`로 보고한다.
- **비밀값**: 키·비밀번호를 코드에 넣지 않는다. `.env.example`에 이름만 추가한다.

## 8. 반복 한도

같은 기능의 같은 단계(UX 검증, 테스트 수정)가 `limits.maxRetries`회를 넘으면 PM은 중단하고 사람에게 보고한다.

## 9. 토큰 절약

PM과 모든 에이전트가 따른다.

- `.claude/rules/`의 규칙은 자동으로 컨텍스트에 들어온다. 다시 Read하지 않는다.
- 큰 문서는 필요한 절만 읽는다. Grep으로 절 제목(`^## `)의 줄 번호를 찾고 offset/limit로 읽는다.
- 코드는 Glob/Grep으로 위치를 먼저 찾고 관련 파일만 읽는다. 폴더 전체를 훑지 않는다.
- 테스트·빌드는 요약 출력으로 실행한다(예: `php artisan test --compact`). 실패하면 실패한 테스트만 `--filter`로 다시 실행해 자세히 본다.
- PM은 서브에이전트 프롬프트에 파일 내용을 붙이지 않고 경로만 넘긴다. HANDOFF `summary`는 한두 문장으로 쓴다.
- 상태는 모두 `docs/harness/`에 있다. 메인 세션이 길어지면 `/clear` 뒤 `/core:status`나 `/core:develop`으로 이어서 진행해도 된다.
