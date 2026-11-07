---
name: setup
description: React SPA(Vite) 앱에 하네스 플랫폼 설정을 설치한다. React 개발 규칙(.claude/rules/react.md), harness.json의 에이전트·명령·계층 규칙, 모듈형 클린 아키텍처 골격과 ESLint 계층 규칙을 설치한다. /core:init 이 React 앱마다 호출하거나 사용자가 /react:setup <app id> 로 실행할 때 사용.
argument-hint: "<app id>"
---

# React 플랫폼 설정

대상 app id: $ARGUMENTS

이 스킬의 기본 디렉터리(Base directory)의 `templates/`를 `<templates>`라 한다. 이미 있는 파일은 덮어쓰지 않는다. 내용이 다르면 차이를 보여주고 묻는다.

## 1. 대상 확인

1. `.claude/harness.json`을 읽고 `apps`에서 app id를 찾는다. harness.json이 없으면 `/core:init`을 먼저 실행하라고 안내하고 멈춘다. app id가 없거나 목록에 없으면 경로를 묻고 `platform: "react"`, `role: "frontend"`, `database: false`로 추가한다.
2. `package.json`이 없으면(새 프로젝트) 생성 여부를 묻는다. 동의하면 `npm create vite@latest <경로> -- --template react-ts`로 만든다.
3. `package.json`과 lock 파일에서 React·Vite 버전, 패키지 매니저, 라우터, TanStack Query, 폼 라이브러리, Vitest·Playwright·MSW, React Compiler 여부를 확인한다.

## 2. 개발 규칙

`<templates>/react.md` → `.claude/rules/react.md`

- `{{PATHS}}`를 이 앱 경로의 YAML 목록으로 바꾼다: `  - "<경로>/**"`
- 파일이 이미 있으면 본문은 두고 `paths`에 이 앱 경로만 추가한다.

## 3. harness.json

이 앱 항목에 다음을 채운다(기존 값이 있으면 유지). `<pm>`은 lock 파일 기준 패키지 매니저.

```json
"agents": { "impl": "react:implementer" },
"commands": { "test": "<pm> run test", "lint": "<pm> exec eslint .", "typecheck": "<pm> exec tsc -b --noEmit", "dev": "<pm> run dev" },
"layers": <templates/layers.json 내용>
```

- 프론트엔드 앱이므로 `agents.db`가 없다. `database: true`로 되어 있으면 사용자에게 확인한다(SPA는 DB에 직접 접근하지 않는다).
- `test` 스크립트가 없으면 5단계에서 Vitest를 설치한 뒤 `"test": "vitest run"`을 추가한다.

## 4. 클린 아키텍처 골격

없는 것만 만든다.

1. `src/modules/.gitkeep`
2. `src/shared/domain/errors.ts` — `DomainError`(code, message)
3. `src/shared/infrastructure/http.ts` — `fetch` 래퍼: 기본 URL(`import.meta.env.VITE_API_BASE_URL`), JSON 처리, 인증 헤더 훅, Problem Details → `DomainError` 변환
4. `src/app/` — 기존 진입점이 있으면 유지하고, 없으면 `main.tsx`, `providers.tsx`(QueryClientProvider), `routes.tsx` 뼈대
5. ESLint flat config에 계층 규칙(`no-restricted-imports` patterns, `files`별)을 `layers`와 같은 내용으로 추가한다.

## 5. 개발 도구 (사용자 확인 후)

없으면 설치를 제안한다. 동의한 것만 설치한다.
- TanStack Query, React Router(또는 사용자가 원하는 라우터), Zod
- Vitest + jsdom + Testing Library + MSW (+ `vitest.config.ts` 또는 `vite.config.ts`의 `test` 설정)
- Playwright

## 6. 검증

앱 경로에서 `commands.typecheck`, `commands.lint`를 실행해 결과를 보고한다. 실패해도 고치지 말고 결과만 알린다.
