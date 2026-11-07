---
name: setup
description: Vue 3 SPA(Vite) 앱에 하네스 플랫폼 설정을 설치한다. Vue 개발 규칙(.claude/rules/vue.md), harness.json의 에이전트·명령·계층 규칙, 모듈형 클린 아키텍처 골격과 ESLint 계층 규칙을 설치한다. /core:init 이 Vue 앱마다 호출하거나 사용자가 /vue:setup <app id> 로 실행할 때 사용.
argument-hint: "<app id>"
---

# Vue 플랫폼 설정

대상 app id: $ARGUMENTS

이 스킬의 기본 디렉터리(Base directory)의 `templates/`를 `<templates>`라 한다. 이미 있는 파일은 덮어쓰지 않는다. 내용이 다르면 차이를 보여주고 묻는다.

## 1. 대상 확인

1. `.claude/harness.json`을 읽고 `apps`에서 app id를 찾는다. harness.json이 없으면 `/core:init`을 먼저 실행하라고 안내하고 멈춘다. app id가 없거나 목록에 없으면 경로를 묻고 `platform: "vue"`, `role: "frontend"`, `database: false`로 추가한다.
2. `package.json`이 없으면(새 프로젝트) 생성 여부를 묻는다. 동의하면 `npm create vue@latest <경로>`로 만든다(TypeScript, Router, Pinia, Vitest, Playwright, ESLint 선택).
3. `package.json`과 lock 파일에서 Vue·Vite 버전, 패키지 매니저, Router·Pinia·서버 상태 도구(TanStack Vue Query, Pinia Colada), 폼 라이브러리, Vitest·Playwright·MSW 여부를 확인한다. `nuxt`가 있으면 이 플러그인 대상이 아니라고 알리고 멈춘다.

## 2. 개발 규칙

`<templates>/vue.md` → `.claude/rules/vue.md`

- `{{PATHS}}`를 이 앱 경로의 YAML 목록으로 바꾼다: `  - "<경로>/**"`
- 파일이 이미 있으면 본문은 두고 `paths`에 이 앱 경로만 추가한다.

## 3. harness.json

이 앱 항목에 다음을 채운다(기존 값이 있으면 유지). `<pm>`은 lock 파일 기준 패키지 매니저.

```json
"agents": { "impl": "vue:implementer" },
"commands": { "test": "<pm> run test:unit -- --run", "lint": "<pm> exec eslint .", "typecheck": "<pm> exec vue-tsc --noEmit", "dev": "<pm> run dev" },
"layers": <templates/layers.json 내용>
```

- `package.json`의 실제 테스트 스크립트 이름(`test`, `test:unit`)에 맞춘다. 워치 모드로 실행되지 않게 한다(`vitest run`).
- 프론트엔드 앱이므로 `agents.db`가 없다.

## 4. 클린 아키텍처 골격

없는 것만 만든다.

1. `src/modules/.gitkeep`
2. `src/shared/domain/errors.ts` — `DomainError`(code, message)
3. `src/shared/infrastructure/http.ts` — `fetch` 래퍼: 기본 URL(`import.meta.env.VITE_API_BASE_URL`), JSON 처리, 인증 헤더 훅, Problem Details → `DomainError` 변환
4. `src/app/` — 기존 `main.ts`, `App.vue`, `router/`가 `src/` 루트에 있으면 옮기지 말고 그대로 두고 규칙 문서와 다르다는 점만 알린다. 새 프로젝트면 `src/app/`으로 정리한다.
5. ESLint flat config에 계층 규칙(`no-restricted-imports` patterns, `files`별, `.vue` 포함)을 `layers`와 같은 내용으로 추가한다.

## 5. 개발 도구 (사용자 확인 후)

없으면 설치를 제안한다. 동의한 것만 설치한다.
- 서버 상태: `@tanstack/vue-query` 또는 Pinia Colada (사용자 선택)
- Zod + 폼 검증(VeeValidate 등)
- Vitest + Vue Test Utils + jsdom + MSW, Playwright

## 6. 검증

앱 경로에서 `commands.typecheck`, `commands.lint`를 실행해 결과를 보고한다. 실패해도 고치지 말고 결과만 알린다.
