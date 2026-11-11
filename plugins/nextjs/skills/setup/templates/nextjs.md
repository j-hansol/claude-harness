---
paths:
{{PATHS}}
---

# Next.js 개발 규칙

> 작성 기준: 2026-11, Next.js 16 (App Router) / React 19.2 / TypeScript 5.x / Node 20.9+. 프로젝트의 `package.json`에 고정된 버전이 우선이다. 공식 문서(nextjs.org/docs)와 다르면 공식 문서를 따르고 PM에게 알린다.
> 공통 원칙은 `.claude/rules/harness.md` 7절. 이 문서는 Next.js에서 그것을 어떻게 적용하는지 정한다.

## 1. 폴더 구조 (모듈 + 클린 아키텍처)

```
src/
├── app/                                   # App Router: 라우팅·레이아웃 (Presentation 진입점, 얇게)
│   ├── (group)/<route>/page.tsx  layout.tsx  loading.tsx  error.tsx  not-found.tsx
│   └── api/<route>/route.ts               # 외부 클라이언트·웹훅용 공개 API만
├── modules/<context>/                     # 바운디드 컨텍스트 (project.md 7절), kebab-case
│   ├── domain/                            # 엔터티·값 객체·도메인 규칙·오류 (순수 TS)
│   ├── application/                       # 유스케이스, 포트(인터페이스), 입출력 타입
│   ├── infrastructure/                    # 리포지토리(ORM), 외부 API 어댑터 — 첫 줄 `import 'server-only'`
│   ├── presentation/
│   │   ├── components/                    # 서버/클라이언트 컴포넌트
│   │   ├── actions.ts                     # 'use server' Server Actions (입력 검증 → 유스케이스)
│   │   └── schemas.ts                     # Zod 스키마 (폼·액션 입력)
│   ├── composition.ts                     # Composition Root: 포트-구현 연결, 유스케이스 팩토리 (server-only)
│   └── index.ts                           # 다른 모듈에 공개하는 API
├── shared/{domain,application,infrastructure,presentation}/   # presentation = 공통 UI 컴포넌트
└── proxy.ts                               # (구 middleware.ts) 요청 전처리, 낙관적 리다이렉트
```

- `src/`를 쓰지 않는 프로젝트면 같은 구조를 루트에 둔다(harness.json `layers` 경로도 맞춘다).
- 의존 규칙은 `.claude/harness.json`의 `layers`(저장 시 검사)와 ESLint `no-restricted-imports`가 강제한다.

## 2. 계층 규칙

| 계층 | 허용 | 금지 |
|---|---|---|
| domain | 순수 TS | react, next, ORM, application/infrastructure/presentation |
| application | domain, 자기 포트 | react, next, ORM, infrastructure, presentation |
| infrastructure | domain, application(포트), ORM, `server-only` | presentation, `src/app` |
| presentation | application(타입·유스케이스는 composition 경유), domain 타입, react, next | infrastructure, ORM 직접 사용 |
| app (라우트) | presentation, composition, modules의 `index.ts` | infrastructure, ORM 직접 사용 |

- 페이지(서버 컴포넌트)와 Server Action은 `composition.ts`에서 유스케이스를 얻어 호출한다. ORM을 직접 부르지 않는다.
- 다른 모듈은 그 모듈의 `index.ts`로만 참조한다.
- 도메인 오류는 domain 오류 클래스로 던지고, Server Action은 `{ ok: false, code, message }` 형태의 결과로, Route Handler는 Problem Details(RFC 9457) JSON으로 변환한다.

## 3. 최신 Next.js 규칙

- **App Router만** 사용한다. Pages Router를 새로 만들지 않는다. 번들러는 Turbopack(기본).
- **서버 컴포넌트가 기본**이다. `'use client'`는 상호작용이 필요한 말단 컴포넌트에만 붙이고, 서버 전용 코드가 클라이언트 번들에 들어가지 않게 한다(`server-only`).
- **비동기 요청 API**: `params`, `searchParams`, `cookies()`, `headers()`, `draftMode()`는 `await`로 쓴다.
- **캐시**: 프로젝트가 Cache Components(`cacheComponents: true`)를 켰으면 `'use cache'` + `cacheLife` + `cacheTag`로 캐시하고, 동적 부분은 `<Suspense>`로 감싼다. 변경 후에는 Server Action에서 `updateTag`/`revalidateTag`/`refresh`로 갱신한다. 꺼져 있으면 프로젝트의 기존 캐시 방식을 따른다.
- **변경(mutation)**: 화면에서의 변경은 Server Action. 폼은 `useActionState`, 낙관적 갱신은 `useOptimistic`, 대기 상태는 `useFormStatus`. Route Handler는 외부 공개 API에만.
- **입력 검증**: Server Action·Route Handler 진입점에서 Zod로 검증(BR ID 주석, 메시지는 설계서 M 문구). 클라이언트 검증은 UX용 중복일 뿐이다.
- **인증·권한**: `proxy.ts`의 검사는 낙관적 리다이렉트용이다. 실제 권한 검사는 Server Action, 데이터 접근 계층(유스케이스)에서 반드시 다시 한다.
- **메타데이터·SEO**: `metadata`/`generateMetadata`, 설계서의 SEO 요구(9절)를 따른다.
- `next/image`, `next/font`, `next/link`를 쓴다. 환경 변수는 클라이언트에 필요한 것만 `NEXT_PUBLIC_`.
- React Compiler가 켜져 있으면 `useMemo`/`useCallback`을 습관적으로 쓰지 않는다.
- 린트는 ESLint CLI(flat config, `eslint-config-next`) 또는 프로젝트가 정한 Biome. `next lint`는 쓰지 않는다.
- 화면 구성·문구·상태(로딩=`loading.tsx`/Suspense, 오류=`error.tsx`, 빈 데이터)는 승인된 프로토타입과 일치시킨다.

## 4. 데이터베이스 (fullstack 앱)

- ORM은 프로젝트가 정한 것(Prisma 또는 Drizzle)을 쓴다. 새 프로젝트 기본은 Prisma(설치 버전의 설정 방식 — `prisma.config.ts`, 생성 클라이언트 `output`, 드라이버 어댑터 — 을 확인한다).
- 스키마 변경은 마이그레이션으로만: Prisma `prisma migrate dev --name <설명>`, Drizzle `drizzle-kit generate`. 적용된 마이그레이션은 수정하지 않는다.
- ORM 클라이언트는 `shared/infrastructure/db`에 싱글턴으로 두고 infrastructure 계층에서만 import한다.
- 시드: Prisma `prisma/seed.ts`(또는 config의 seed 명령), Drizzle은 `scripts/seed.ts`.

## 5. 테스트

| 수준 | 도구 | 위치 | 규칙 |
|---|---|---|---|
| unit | Vitest | `src/modules/<context>/**/__tests__/` | domain, 유스케이스(포트는 가짜 구현) |
| component | Vitest + Testing Library (jsdom) | 같은 폴더 | 클라이언트 컴포넌트. 비동기 서버 컴포넌트는 e2e로 |
| integration | Vitest + 테스트 DB(Testcontainers 또는 별도 DB) | `tests/integration/` | 리포지토리, Server Action |
| e2e | Playwright | `tests/e2e/` | 화면 흐름, 권한, 상태 |

- 테스트 이름에 TC ID: `it('F-012-TC4 검색어가 2자 미만이면 오류 메시지를 보여준다')`
- 명령: `npm test`(`vitest run`), `npx tsc --noEmit`, `npx eslint .`, e2e `npx playwright test`. 패키지 매니저는 lock 파일 기준(npm/pnpm/yarn/bun).

## 6. 보안

- 서버 비밀값은 `NEXT_PUBLIC_` 없이 서버에서만 읽는다. `.env.example`에 이름만.
- Server Action은 공개 엔드포인트와 같다고 보고 인증·권한·입력 검증을 매번 한다.
- `dangerouslySetInnerHTML` 금지(불가피하면 sanitize). 외부 이미지 도메인은 `images.remotePatterns`에 명시.

## 7. 멱등성

쓰기 FN은 `spec.md` 6절 `멱등성` 열의 방식대로 구현한다(방식 정의는 `.claude/rules/harness.md` 7절).

- **`key`**: 처음 필요한 기능에서 공통 코드를 만들고 이후 기능은 재사용한다.
  - `src/shared/application/ports/idempotency-store.ts` — `run<T>(scope, key, requestHash, work: () => Promise<T>)`, `forget`, `purgeExpired`
  - `src/shared/infrastructure/idempotency-store.ts` — ORM의 `idempotency_keys` 테이블(`(scope, key)` 고유). `processing` 행을 먼저 insert하고 완료 후 결과를 저장한다. 작업이 실패하면 행을 지운다.
  - Route Handler는 `Idempotency-Key` 헤더를, Server Action은 폼의 hidden 필드 `idempotencyKey`를 읽어 포트로 감싼다. 키 없음 400, 처리 중 409, 본문 불일치 422. 실패 결과는 저장하지 않는다.
- **`unique`**: DB 고유 제약 + 고유 위반 오류(Prisma `P2002` 등)를 infrastructure에서 도메인 오류로 변환한다.
- **`natural`**: 상태 전이는 조건부 update(`where: { id, status: 'pending' }`)의 영향 행 수로 확인한다.
- **화면**: 폼 컴포넌트가 `crypto.randomUUID()`로 키를 한 번 만들어 hidden 필드로 보내고 성공 후 새로 만든다. 제출 버튼은 `useActionState`의 `pending`(또는 `useFormStatus`)으로 비활성.
- **테스트**: 쓰기 FN마다 같은 요청 2회 → 행 1개·같은 결과 테스트.

## 8. 디자인 토큰

화면은 승인된 프로토타입의 디자인 토큰(`docs/harness/prototype/design.css`의 `.wf[data-fidelity="design"]` 블록)을 그대로 쓴다. 의도는 `docs/harness/design.md`에 있다.

- **첫 화면 기능**이 테마를 만든다. 이후 기능은 재사용하고, `design.css`가 바뀌었으면 테마도 같은 값으로 고친다.
  - Tailwind v4면 전역 CSS(`src/app/globals.css`)의 `@theme`에 옮긴다: `--wf-primary` → `--color-primary`, `--wf-on-primary` → `--color-on-primary`, `--wf-surface`·`--wf-text`·`--wf-muted`·`--wf-border`·`--wf-bg`와 상태색도 같은 규칙. `--wf-font` → `--font-sans`, `--wf-radius*` → `--radius-*`, `--wf-shadow` → `--shadow-card`.
  - Tailwind가 없으면 `src/shared/presentation/styles/tokens.css`에 `:root { --color-primary: …; }`로 두고 루트 레이아웃에서 가져온다.
  - 테마 파일 맨 위에 "출처: docs/harness/prototype/design.css"를 주석으로 남긴다.
- 컴포넌트는 토큰 클래스나 `var(--color-…)`만 쓴다. 임의 hex 값을 쓰지 않는다. 반복되는 모양(버튼, 카드, 알림)은 `src/shared/presentation/ui/`의 공용 컴포넌트로 만든다.
- 아이콘은 프로토타입의 `data-icon` 이름을 따른다(프로젝트에 아이콘 패키지가 있으면 같은 의미의 아이콘). 이미지는 `next/image`로 같은 비율을 쓰고 `alt`에 `data-alt` 내용을 쓴다. `assets/`의 파일은 `public/`으로 옮긴다.
