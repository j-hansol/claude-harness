---
name: setup
description: Next.js 앱에 하네스 플랫폼 설정을 설치한다. Next.js 개발 규칙(.claude/rules/nextjs.md), harness.json의 에이전트·명령·계층 규칙, 모듈형 클린 아키텍처 골격과 ESLint 계층 규칙을 설치한다. /core:init 이 Next.js 앱마다 호출하거나 사용자가 /nextjs:setup <app id> 로 실행할 때 사용.
argument-hint: "<app id>"
---

# Next.js 플랫폼 설정

대상 app id: $ARGUMENTS

이 스킬의 기본 디렉터리(Base directory)의 `templates/`를 `<templates>`라 한다. 이미 있는 파일은 덮어쓰지 않는다. 내용이 다르면 차이를 보여주고 묻는다.

## 1. 대상 확인

1. `.claude/harness.json`을 읽고 `apps`에서 app id를 찾는다. harness.json이 없으면 `/core:init`을 먼저 실행하라고 안내하고 멈춘다. app id가 없거나 목록에 없으면 경로를 묻고 `platform: "nextjs"`로 추가한다.
2. `package.json`이 없으면(새 프로젝트) 생성 여부를 묻는다. 동의하면 `npx create-next-app@latest <경로> --ts --app --src-dir --eslint --tailwind --turbopack --import-alias "@/*"`로 만든다(Tailwind 여부는 묻는다).
3. `package.json`과 lock 파일에서 Next·React 버전, 패키지 매니저, ORM(prisma/drizzle-orm), Vitest·Playwright 여부, `src/` 사용 여부, `next.config.*`의 `cacheComponents`·`reactCompiler` 설정을 확인한다.
4. ORM이 있으면 `database: true`, `role: "fullstack"`인지 확인하고 다르면 사용자에게 묻고 고친다.

## 2. 개발 규칙

`<templates>/nextjs.md` → `.claude/rules/nextjs.md`

- `{{PATHS}}`를 이 앱 경로의 YAML 목록으로 바꾼다: `  - "<경로>/**"`
- 파일이 이미 있으면 본문은 두고 `paths`에 이 앱 경로만 추가한다.

## 3. harness.json

이 앱 항목에 다음을 채운다(기존 값이 있으면 유지). `<pm>`은 lock 파일 기준 패키지 매니저 실행 명령(`npm`, `pnpm`, `yarn`, `bun`).

```json
"agents": { "db": "nextjs:db-designer", "impl": "nextjs:implementer" },
"commands": { "test": "<pm> run test", "lint": "<pm> exec eslint .", "typecheck": "<pm> exec tsc --noEmit", "dev": "<pm> run dev" },
"layers": <templates/layers.json 내용>
```

- `src/`를 쓰지 않으면 `layers`의 `src/` 접두사를 제거한다.
- `test` 스크립트가 없으면 5단계에서 Vitest를 설치한 뒤 `"test": "vitest run"`을 추가한다.

## 4. 클린 아키텍처 골격

없는 것만 만든다.

1. `src/modules/.gitkeep`
2. `src/shared/domain/errors.ts` — `DomainError`(code, message) 기본 클래스
3. `src/shared/application/result.ts` — Server Action 결과 타입 `ActionResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string; fieldErrors?: Record<string, string[]> }`
4. ORM이 있으면 `src/shared/infrastructure/db.ts` — `import 'server-only'` + 클라이언트 싱글턴(개발 중 핫 리로드 중복 생성 방지). `server-only` 패키지가 없으면 설치한다.
5. ESLint flat config에 계층 규칙을 추가한다: `files`별 `no-restricted-imports`(patterns)로 `layers` 규칙과 같은 금지 대상을 설정한다. 기존 설정은 유지하고 블록만 추가한다.

## 5. 개발 도구 (사용자 확인 후)

없으면 설치를 제안한다. 동의한 것만 설치한다.
- Vitest + `@vitejs/plugin-react` + `@testing-library/react` + jsdom (+ `vitest.config.mts`)
- Playwright (`npm init playwright@latest`)
- Zod (입력 검증)

## 6. 검증

앱 경로에서 `commands.typecheck`, `commands.lint`를 실행해 결과를 보고한다. 실패해도 고치지 말고 결과만 알린다.
