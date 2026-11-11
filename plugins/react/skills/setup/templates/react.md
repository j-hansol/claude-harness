---
paths:
{{PATHS}}
---

# React 개발 규칙 (SPA)

> 작성 기준: 2026-11, React 19.2 / Vite / TypeScript 5.x / TanStack Query 5 / React Router 7. 프로젝트의 `package.json`에 고정된 버전이 우선이다. 공식 문서(react.dev 등)와 다르면 공식 문서를 따르고 PM에게 알린다.
> 공통 원칙은 `.claude/rules/harness.md` 7절. SSR·SEO가 필요한 화면은 이 플러그인이 아니라 `nextjs` 플러그인 대상이다.

## 1. 폴더 구조 (모듈 + 클린 아키텍처)

```
src/
├── app/                                   # 앱 셸: main.tsx, 라우터, 프로바이더(QueryClient 등), 레이아웃
│   └── routes.tsx                         # 라우트 정의(지연 로딩)
├── modules/<context>/                     # 바운디드 컨텍스트 (project.md 7절), kebab-case
│   ├── domain/                            # 엔터티·값 객체·규칙·오류 (순수 TS)
│   ├── application/                       # 유스케이스, 포트(API·저장소 인터페이스), 입출력 타입
│   ├── infrastructure/                    # API 클라이언트(fetch), DTO ↔ 도메인 매퍼, storage 어댑터
│   ├── presentation/
│   │   ├── pages/                         # 라우트 단위 화면 (화면 ID 주석)
│   │   ├── components/
│   │   ├── hooks/                         # useXxxQuery / useXxxMutation (TanStack Query → 유스케이스)
│   │   └── schemas.ts                     # Zod 폼 스키마
│   ├── composition.ts                     # Composition Root: 포트-구현 연결, 유스케이스 인스턴스
│   └── index.ts                           # 공개 API (라우트, 다른 모듈이 쓰는 것)
└── shared/{domain,application,infrastructure,presentation}/   # infrastructure = http 클라이언트, presentation = UI 키트
```

- 의존 규칙은 `.claude/harness.json`의 `layers`(저장 시 검사)와 ESLint `no-restricted-imports`가 강제한다.

## 2. 계층 규칙

| 계층 | 허용 | 금지 |
|---|---|---|
| domain | 순수 TS | react, 라우터, 쿼리 라이브러리, application/infrastructure/presentation |
| application | domain, 자기 포트 | react, infrastructure, presentation |
| infrastructure | domain, application(포트), `shared/infrastructure/http` | react, presentation |
| presentation | application(composition 경유), domain 타입, react 생태계 | infrastructure 직접 import, `fetch` 직접 호출 |

- 화면은 훅(`presentation/hooks`)을 통해 유스케이스를 호출하고, 훅은 `composition.ts`에서 유스케이스를 얻는다.
- 서버 상태는 TanStack Query, 클라이언트 전역 상태는 최소화(필요하면 Zustand 등 프로젝트가 정한 것). 서버 데이터를 전역 스토어에 복사하지 않는다.
- API 오류(Problem Details 등)는 infrastructure에서 도메인 오류로 변환하고, 화면은 설계서의 메시지(M)로 보여준다.

## 3. 최신 React 규칙

- 함수 컴포넌트와 훅만. 클래스 컴포넌트, `defaultProps`, `forwardRef`(19에서 `ref`는 prop) 새로 쓰지 않는다.
- React Compiler를 쓰는 프로젝트면 `useMemo`/`useCallback`/`memo`를 습관적으로 쓰지 않는다.
- 폼: 프로젝트가 정한 방식(React Hook Form + Zod, 또는 React 19 `<form action>` + `useActionState`). 검증 규칙에 BR ID 주석, 메시지는 설계서 M 문구.
- 데이터 패칭은 `useEffect`로 하지 않는다. TanStack Query(`useQuery`/`useSuspenseQuery`/`useMutation`), 쿼리 키는 모듈별 팩토리로 관리, 변경 후 `invalidateQueries`.
- 라우팅: React Router 7(또는 프로젝트가 정한 TanStack Router). 라우트 단위 코드 분할(`lazy`), 권한 가드는 라우트 로더/래퍼에서. 서버 API가 최종 권한을 검사한다.
- 로딩·오류·빈 데이터 상태는 Suspense/Error Boundary와 명시적 빈 상태 컴포넌트로 구현하고 프로토타입의 동적 패널 상태와 일치시킨다.
- 접근성: 시맨틱 요소, 레이블, 키보드 조작, 포커스 관리(모달).
- 환경 변수는 `import.meta.env.VITE_*`. 비밀값을 넣지 않는다(번들에 노출된다).
- 린트: ESLint flat config(`eslint-plugin-react-hooks` 포함) 또는 프로젝트가 정한 Biome. 타입 검사 `tsc -b --noEmit` 또는 `tsc --noEmit`.

## 4. 테스트

| 수준 | 도구 | 위치 | 규칙 |
|---|---|---|---|
| unit | Vitest | `src/modules/<context>/**/__tests__/` | domain, 유스케이스(포트는 가짜 구현) |
| component | Vitest + Testing Library + MSW | 같은 폴더 | 화면·훅. 네트워크는 MSW로 설계서 API 계약대로 모킹 |
| e2e | Playwright | `tests/e2e/` | 화면 흐름, 권한, 상태 (백엔드는 MSW 또는 실제 서버) |

- 테스트 이름에 TC ID: `it('F-012-TC2 게시글이 없으면 빈 상태를 보여준다')`
- 사용자 관점으로 조회한다(`getByRole`, `getByLabelText`). 구현 세부(state, 클래스 이름)를 검사하지 않는다.
- 명령: `npm test`(`vitest run`), `npx tsc --noEmit`, `npx eslint .`, `npx playwright test`. 패키지 매니저는 lock 파일 기준.

## 5. 멱등성

보장은 서버가 한다. 화면은 중복 제출을 막고 서버 계약(`spec.md` 6절 `멱등성` 열)대로 키를 보낸다(방식 정의는 `.claude/rules/harness.md` 7절).

- 모든 제출 버튼은 TanStack Query `useMutation`의 `isPending` 동안 비활성으로 한다. 엔터 키 중복 제출도 같은 상태로 막는다.
- `key` 방식 API: 폼(제출 단위)마다 `crypto.randomUUID()`로 키를 한 번 만들고, 네트워크 오류 재시도에도 같은 키를 `Idempotency-Key` 헤더로 보낸다. 성공하면 키를 새로 만든다. 자동 재시도(`retry`)는 `key` 방식 요청에만 켠다.
- 응답 처리: 409(처리 중)는 잠시 뒤 같은 키로 다시 시도하거나 안내 메시지를 보여 주고, 422(키 불일치)는 새 키로 다시 제출하게 한다. 메시지는 설계서 M 문구를 쓴다.
- `unique`/`natural` 방식은 헤더를 보내지 않는다. 설계서가 정한 200/409 응답을 그대로 처리한다.
- MSW 모킹도 계약대로 같은 키 재요청에 첫 응답을, 본문 불일치에 422를 돌려준다.
- 테스트: 버튼을 빠르게 두 번 눌러도 요청이 한 번만 가는지, 재시도에 같은 키가 쓰이는지 컴포넌트 테스트로 확인한다.

## 6. 디자인 토큰

화면은 승인된 프로토타입의 디자인 토큰(`docs/harness/prototype/design.css`의 `.wf[data-fidelity="design"]` 블록)을 그대로 쓴다. 의도는 `docs/harness/design.md`에 있다.

- **첫 화면 기능**이 테마를 만든다. 이후 기능은 재사용하고, `design.css`가 바뀌었으면 테마도 같은 값으로 고친다.
  - Tailwind v4면 전역 CSS(`src/index.css`)의 `@theme`에 옮긴다: `--wf-primary` → `--color-primary`, `--wf-on-primary` → `--color-on-primary`, `--wf-surface`·`--wf-text`·`--wf-muted`·`--wf-border`·`--wf-bg`와 상태색도 같은 규칙. `--wf-font` → `--font-sans`, `--wf-radius*` → `--radius-*`, `--wf-shadow` → `--shadow-card`.
  - Tailwind가 없으면 `src/shared/presentation/styles/tokens.css`에 `:root { --color-primary: …; }`로 두고 앱 진입점에서 가져온다.
  - 테마 파일 맨 위에 "출처: docs/harness/prototype/design.css"를 주석으로 남긴다.
- 컴포넌트는 토큰 클래스나 `var(--color-…)`만 쓴다. 임의 hex 값을 쓰지 않는다. 반복되는 모양(버튼, 카드, 알림)은 `src/shared/presentation/ui/`의 공용 컴포넌트로 만든다.
- 아이콘은 프로토타입의 `data-icon` 이름을 따른다(프로젝트에 아이콘 패키지가 있으면 같은 의미의 아이콘). 이미지는 같은 비율(`aspect-ratio`, `object-fit: cover`)과 `data-alt` 내용의 `alt`를 쓴다. `assets/`의 파일은 `src/assets/` 또는 `public/`으로 옮긴다.
