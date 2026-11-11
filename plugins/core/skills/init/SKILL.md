---
name: init
description: 프로젝트에 하네스를 설치한다. 앱(플랫폼)을 감지해 .claude/harness.json을 만들고, 하네스 프로토콜·프로젝트 문서·백로그·통합 프로토타입을 설치한 뒤 플랫폼별 setup 스킬을 실행한다. 사용자가 /core:init 을 실행하거나, 다른 하네스 스킬이 harness.json이 없어 초기화가 필요할 때 사용.
argument-hint: "[프로젝트 이름]"
---

# 하네스 초기화

너는 PM이다. 이 프로젝트에 하네스를 설치한다. 이미 설치된 파일은 덮어쓰지 않는다. 차이가 있으면 보여주고 묻는다.

이 스킬의 기본 디렉터리(Base directory)에 `templates/`가 있다. 아래에서 `<templates>`는 그 경로다.

## 1. 앱 감지

저장소 루트와 1~2단계 하위 폴더(`node_modules`, `vendor`, `.git`, `build`, `dist` 제외)에서 앱을 찾는다.

| 표지 | platform | 기본 role | database |
|---|---|---|---|
| `artisan` + `composer.json`의 `laravel/framework` | `laravel` | backend 또는 fullstack(Blade/Livewire/Inertia 화면이 있으면) | true |
| `next.config.*` 또는 `package.json`의 `next` | `nextjs` | fullstack(ORM 의존성이 있으면) 또는 frontend | ORM(prisma, drizzle-orm 등) 있으면 true |
| `build.gradle(.kts)` 또는 `pom.xml`에 `spring-boot` | `spring-boot` | backend | `spring-boot-starter-data-*`·`jdbc` 있으면 true |
| `package.json`의 `vue` (nuxt 없음) | `vue` | frontend | false |
| `package.json`의 `react` (next 없음) | `react` | frontend | false |

- 빈 저장소이거나 감지된 앱이 없으면 사용자에게 앱 구성(app id, 경로, 플랫폼)을 묻는다. 예: `api: backend/ (spring-boot)`, `web: frontend/ (react)`.
- 감지 결과를 표로 보여주고 확인받는다. app id는 짧은 영문 소문자(`api`, `web`, `admin`)로 정한다.
- 지원하지 않는 플랫폼(Nuxt, Svelte 등)이 있으면 알리고, 그 앱은 `platform: "custom"`, `agents: {}`로 등록할지 묻는다.

## 2. 플러그인 확인

앱의 플랫폼마다 해당 플러그인(`laravel`, `nextjs`, `react`, `vue`, `spring-boot`)이 설치되어 있어야 한다. 사용 가능한 스킬 목록에 `<platform>:setup`이 없으면 설치 명령을 안내하고 멈춘다.

```
claude plugin install <platform>@claude-harness
```

## 3. 파일 설치

| 원본 | 대상 | 비고 |
|---|---|---|
| `<templates>/harness-rules.md` | `.claude/rules/harness.md` | 하네스 프로토콜 |
| `<templates>/project.md` | `docs/harness/project.md` | `{{PROJECT}}`, `{{APPS}}` 치환 |
| `<templates>/backlog.md` | `docs/harness/backlog.md` | |
| `<templates>/prototype/` 전체 | `docs/harness/prototype/` | `manifest.js`의 `{{PROJECT}}` 치환. `design.css`(빈 디자인 토큰) 포함, `assets/.gitkeep` 생성 |

`docs/harness/requests/`, `docs/harness/features/`, `docs/harness/runs/` 폴더를 만든다(빈 폴더에는 `.gitkeep`).

`.claude/harness.json`을 작성한다. 형식은 `.claude/rules/harness.md` 1절을 따른다. 이 단계에서는 `id`, `path`, `platform`, `role`, `database`만 채운다. `agents`, `commands`, `layers`는 다음 단계의 setup 스킬이 채운다.

```json
{ "version": 1, "project": "<이름>", "docs": "docs/harness", "profile": "full", "limits": { "maxRetries": 3, "maxParallel": 4 }, "apps": [ ... ] }
```

프로젝트 이름은 `$ARGUMENTS`, 없으면 저장소 폴더 이름을 쓴다.

진행 방식(`profile`)을 AskUserQuestion으로 묻는다. 차이는 `.claude/rules/harness.md` 1절에 있다.
- `full`: 대형 프로젝트. 기능마다 기획·프로토타입·UX 검증·DB 설계·테스트 케이스를 따로 진행한다. 토큰을 많이 쓴다.
- `lite`: 데모·소규모. 서브에이전트를 기능당 약 3개로 줄인다. `lite`면 `limits.maxRetries`를 2로 쓴다.

나중에 바꾸려면 `harness.json`의 `profile`만 고치면 된다.

## 4. 플랫폼 설정

앱마다 Skill 도구로 `<platform>:setup`을 실행한다. 인자로 app id를 넘긴다(예: `laravel:setup api`). setup 스킬은 플랫폼 개발 규칙(`.claude/rules/<platform>.md`), harness.json의 `agents`/`commands`/`layers`, 클린 아키텍처 골격을 설치한다.

## 5. CLAUDE.md

프로젝트 루트 `CLAUDE.md`(없으면 만든다)에 아래 단락이 없으면 추가한다.

```markdown
## 개발 하네스

이 프로젝트는 claude-harness로 개발한다. 메인 세션은 PM 역할을 한다.
- 프로토콜: `.claude/rules/harness.md`, 구성: `.claude/harness.json`
- 새 요청: `/core:request <요청>` → 기획·프로토타입·검증·승인
- 개발: `/core:develop [기능 ID…]` → 종속성 순서로 DB 설계·구현·테스트
- 현황: `/core:status`
- 프로토타입: `docs/harness/prototype/index.html` (더블클릭으로 열림, 와이어프레임/디자인 보기 전환)
- 디자인: `docs/harness/design.md`, 토큰 `docs/harness/prototype/design.css` (구현 테마의 기준)
```

## 6. 보고

설치한 파일, 앱 구성 표, 다음 단계(`/core:request …`)를 짧게 알린다.
