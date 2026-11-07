# 하네스 프로토콜

이 프로젝트는 `claude-harness` 마켓플레이스의 멀티 에이전트 하네스로 개발한다. PM(메인 세션)과 모든 하네스 에이전트는 이 문서를 따른다. 플랫폼별 규칙은 `.claude/rules/<platform>.md`에 있다.

## 1. 설정 파일

`.claude/harness.json`이 프로젝트 구성의 단일 출처다. PM과 `/core:init`, 플랫폼 `setup` 스킬만 수정한다.

```json
{
  "version": 1,
  "project": "프로젝트 이름",
  "docs": "docs/harness",
  "limits": { "maxRetries": 3, "maxParallel": 4 },
  "apps": [
    {
      "id": "api",
      "path": "backend",
      "platform": "laravel",
      "role": "backend",
      "database": true,
      "agents": { "db": "laravel:db-designer", "impl": "laravel:implementer" },
      "commands": { "test": "php artisan test", "lint": "vendor/bin/pint --test", "typecheck": null, "dev": "composer run dev" },
      "layers": { "lang": "php", "extensions": [".php"], "rules": [] }
    }
  ]
}
```

- `role`: `backend`(API 서버), `frontend`(화면만), `fullstack`(화면과 DB를 함께 다룸)
- `database`: 이 앱이 데이터베이스에 직접 접근하면 `true`. `true`인 앱만 DB 설계 단계가 있다.
- `commands`: 앱 경로에서 실행한다. `null`이면 해당 검사가 없다.
- `layers`: 클린 아키텍처 의존 규칙. 파일을 저장할 때마다 `core` 훅이 검사한다.

## 2. 문서 구조

모든 산출물은 `docs/harness/` 아래에 둔다. 경로가 곧 인계 계약이다.

```
docs/harness/
├── project.md                 # 프로젝트 개요, 역할, 용어, 공통 정책, 정보구조(IA)  — planner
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
    ├── manifest.js                            # 설정(역할, 변수, 적응형 뷰)과 기능 파일 목록
    ├── masters.js                             # 공통 마스터(헤더, 내비게이션 등)
    ├── features/F-001.js                      # 기능별 페이지, 노트, 인터랙션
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

```yaml
---
id: F-012
title: 게시글 목록
slug: post-list
rev: 1
request: R-003          # 마지막으로 이 기능을 바꾼 요청
apps: [api, web]        # harness.json의 app id
depends_on: [F-001]     # 먼저 완료되어야 하는 기능
data: true              # DB 스키마·데이터에 영향이 있으면 true
ui: true                # 화면이 있으면 true
---
```

필수 섹션 (해당 없으면 "해당 없음"과 이유를 적는다):

1. **개요**: 목적, 대상 사용자(역할), 범위(포함/제외), 관련 기능
2. **기능 목록**: `FN` 별 설명, 기본 흐름, 대안 흐름, 예외 흐름
3. **업무 규칙**: `BR` 별 규칙. 검증 가능한 문장으로 쓴다(숫자, 경계값, 조건).
4. **권한**: 역할 × 기능 표 (허용/거부/조건부)
5. **데이터 항목**: 개념 엔터티, 필드(이름, 타입, 필수, 제약, 기본값), 관계. 물리 설계는 db-designer가 한다.
6. **API 계약**: 앱이 둘 이상이거나 `role: backend` 앱이 있으면 필수. 메서드, 경로, 요청, 응답, 오류 코드, 페이지네이션·정렬·필터 파라미터
7. **화면 설계**: 화면마다
   - 화면 ID, 이름, URL 경로, 메뉴 위치, 접근 권한
   - 와이어프레임(텍스트/ASCII)
   - 요소 표: `| 요소 ID | 이름 | 유형 | 설명 | 규칙 |`
   - 상태: 기본, 빈 데이터, 로딩, 오류, 권한별 차이
   - 인터랙션 표: `| 요소 | 이벤트 | 케이스(조건) | 동작 |` (Axure의 이벤트 → 케이스 → 액션과 같은 구조. 한 이벤트에 케이스가 여럿이면 위에서부터 처음 맞는 하나만 실행된다)
   - 화면 전이
8. **메시지**: `M` 별 문구와 노출 조건
9. **비기능 요구**: 성능, 보안, 감사 로그, 접근성, SEO(해당 시)
10. **수용 기준**: `AC` 별 Given / When / Then. 테스트 케이스의 근거가 된다.
11. **열린 질문**
12. **변경 이력**: `| rev | 요청 | 변경 내용 |`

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
- **추적성**: 유스케이스, 검증 규칙, 테스트에 관련 `FN`/`BR`/`AC` ID를 주석이나 테스트 이름으로 남긴다.
- **범위**: 설계서에 없는 기능을 추가하지 않는다. 설계서가 틀렸다고 판단되면 구현하지 말고 `blocked`로 보고한다.
- **비밀값**: 키·비밀번호를 코드에 넣지 않는다. `.env.example`에 이름만 추가한다.

## 8. 반복 한도

같은 기능의 같은 단계(UX 검증, 테스트 수정)가 `limits.maxRetries`회를 넘으면 PM은 중단하고 사람에게 보고한다.
