---
paths:
{{PATHS}}
---

# Vue 개발 규칙 (SPA)

> 작성 기준: 2026-11, Vue 3.5+ / Vite / TypeScript 5.x / Pinia 3 / Vue Router 4+. 프로젝트의 `package.json`에 고정된 버전이 우선이다. 공식 문서(vuejs.org 등)와 다르면 공식 문서를 따르고 PM에게 알린다.
> 공통 원칙은 `.claude/rules/harness.md` 7절. SSR이 필요한 Nuxt 앱은 이 플러그인의 대상이 아니다.

## 1. 폴더 구조 (모듈 + 클린 아키텍처)

```
src/
├── app/                                   # 앱 셸: main.ts, App.vue, router/, 플러그인 설치, 레이아웃
├── modules/<context>/                     # 바운디드 컨텍스트 (project.md 7절), kebab-case
│   ├── domain/                            # 엔터티·값 객체·규칙·오류 (순수 TS)
│   ├── application/                       # 유스케이스, 포트(API·저장소 인터페이스), 입출력 타입
│   ├── infrastructure/                    # API 클라이언트(fetch), DTO ↔ 도메인 매퍼, storage 어댑터
│   ├── presentation/
│   │   ├── pages/                         # 라우트 단위 화면 (.vue, 화면 ID 주석)
│   │   ├── components/
│   │   ├── composables/                   # useXxx (서버 상태 → 유스케이스)
│   │   ├── stores/                        # Pinia (클라이언트 상태만)
│   │   └── schemas.ts                     # Zod 폼 스키마
│   ├── routes.ts                          # 이 모듈의 라우트 (지연 로딩)
│   ├── composition.ts                     # Composition Root: 포트-구현 연결, 유스케이스 인스턴스
│   └── index.ts                           # 공개 API
└── shared/{domain,application,infrastructure,presentation}/   # infrastructure = http 클라이언트, presentation = UI 키트
```

- 의존 규칙은 `.claude/harness.json`의 `layers`(저장 시 검사, `.vue` 포함)와 ESLint `no-restricted-imports`가 강제한다.

## 2. 계층 규칙

| 계층 | 허용 | 금지 |
|---|---|---|
| domain | 순수 TS | vue, pinia, vue-router, application/infrastructure/presentation |
| application | domain, 자기 포트 | vue, pinia, infrastructure, presentation |
| infrastructure | domain, application(포트), `shared/infrastructure/http` | vue, presentation |
| presentation | application(composition 경유), domain 타입, vue 생태계 | infrastructure 직접 import, `fetch` 직접 호출 |

- 화면은 컴포저블을 통해 유스케이스를 호출하고, 컴포저블은 `composition.ts`에서 유스케이스를 얻는다.
- 서버 상태는 프로젝트가 정한 도구(TanStack Vue Query 또는 Pinia Colada)로 관리한다. Pinia 스토어에는 클라이언트 상태(UI, 세션)만 둔다.
- API 오류는 infrastructure에서 도메인 오류로 변환하고, 화면은 설계서 메시지(M)로 보여준다.

## 3. 최신 Vue 규칙

- `<script setup lang="ts">` + Composition API만. Options API, mixins, 이벤트 버스를 새로 쓰지 않는다.
- `defineProps`/`defineEmits`는 타입 기반 선언, props 구조 분해(반응성 유지), `defineModel`로 v-model, `useTemplateRef`로 템플릿 참조, `useId`로 접근성 ID.
- 반응성: `ref` 기본, 큰 불변 데이터는 `shallowRef`, 파생 값은 `computed`, 부수 효과는 `watch`/`watchEffect`(정리 함수 `onWatcherCleanup`).
- 폼: 프로젝트가 정한 방식(VeeValidate + Zod 등). 검증 규칙에 BR ID 주석, 메시지는 설계서 M 문구.
- 라우팅: Vue Router, 모듈별 `routes.ts`를 `app/router`에서 합친다. 지연 로딩(`() => import(...)`), 권한은 `meta` + 전역 가드. 서버 API가 최종 권한을 검사한다.
- 로딩·오류·빈 데이터 상태를 명시적으로 구현하고 프로토타입의 동적 패널 상태와 일치시킨다. `<Suspense>`는 실험적 기능이므로 프로젝트가 채택한 경우에만.
- 환경 변수는 `import.meta.env.VITE_*`. 비밀값을 넣지 않는다.
- 타입 검사 `vue-tsc --noEmit`(또는 `vue-tsc -b`), 린트 ESLint flat config(`eslint-plugin-vue`, `@vue/eslint-config-typescript`).

## 4. 테스트

| 수준 | 도구 | 위치 | 규칙 |
|---|---|---|---|
| unit | Vitest | `src/modules/<context>/**/__tests__/` | domain, 유스케이스(포트는 가짜 구현) |
| component | Vitest + Vue Test Utils(또는 Testing Library Vue) + MSW | 같은 폴더 | 화면·컴포저블. 네트워크는 MSW로 설계서 API 계약대로 모킹 |
| e2e | Playwright | `tests/e2e/` | 화면 흐름, 권한, 상태 |

- 테스트 이름에 TC ID: `it('F-012-TC2 게시글이 없으면 빈 상태를 보여준다')`
- 사용자 관점으로 조회한다(role, label, 텍스트). 내부 상태를 직접 검사하지 않는다.
- 명령: `npm test`(`vitest run`), `npx vue-tsc --noEmit`, `npx eslint .`, `npx playwright test`. 패키지 매니저는 lock 파일 기준.

## 5. 멱등성

보장은 서버가 한다. 화면은 중복 제출을 막고 서버 계약(`spec.md` 6절 `멱등성` 열)대로 키를 보낸다(방식 정의는 `.claude/rules/harness.md` 7절).

- 모든 제출 버튼은 제출 중 상태(`ref`) 또는 TanStack Vue Query `isPending` 동안 비활성으로 한다. 엔터 키 중복 제출도 같은 상태로 막는다.
- `key` 방식 API: 폼(제출 단위)마다 `crypto.randomUUID()`로 키를 한 번 만들고, 네트워크 오류 재시도에도 같은 키를 `Idempotency-Key` 헤더로 보낸다. 성공하면 키를 새로 만든다. 자동 재시도(`retry`)는 `key` 방식 요청에만 켠다.
- 응답 처리: 409(처리 중)는 잠시 뒤 같은 키로 다시 시도하거나 안내 메시지를 보여 주고, 422(키 불일치)는 새 키로 다시 제출하게 한다. 메시지는 설계서 M 문구를 쓴다.
- `unique`/`natural` 방식은 헤더를 보내지 않는다. 설계서가 정한 200/409 응답을 그대로 처리한다.
- MSW 모킹도 계약대로 같은 키 재요청에 첫 응답을, 본문 불일치에 422를 돌려준다.
- 테스트: 버튼을 빠르게 두 번 눌러도 요청이 한 번만 가는지, 재시도에 같은 키가 쓰이는지 컴포넌트 테스트로 확인한다.

## 6. 디자인 토큰

화면은 승인된 프로토타입의 디자인 토큰(`docs/harness/prototype/design.css`의 `.wf[data-fidelity="design"]` 블록)을 그대로 쓴다. 의도는 `docs/harness/design.md`에 있다.

- **첫 화면 기능**이 테마를 만든다. 이후 기능은 재사용하고, `design.css`가 바뀌었으면 테마도 같은 값으로 고친다.
  - Tailwind v4면 전역 CSS(`src/assets/main.css`(또는 프로젝트의 전역 CSS))의 `@theme`에 옮긴다: `--wf-primary` → `--color-primary`, `--wf-on-primary` → `--color-on-primary`, `--wf-surface`·`--wf-text`·`--wf-muted`·`--wf-border`·`--wf-bg`와 상태색도 같은 규칙. `--wf-font` → `--font-sans`, `--wf-radius*` → `--radius-*`, `--wf-shadow` → `--shadow-card`.
  - Tailwind가 없으면 `src/shared/presentation/styles/tokens.css`에 `:root { --color-primary: …; }`로 두고 앱 진입점에서 가져온다.
  - 테마 파일 맨 위에 "출처: docs/harness/prototype/design.css"를 주석으로 남긴다.
- 컴포넌트는 토큰 클래스나 `var(--color-…)`만 쓴다. 임의 hex 값을 쓰지 않는다. 반복되는 모양(버튼, 카드, 알림)은 `src/shared/presentation/ui/`의 공용 컴포넌트로 만든다.
- 아이콘은 프로토타입의 `data-icon` 이름을 따른다(프로젝트에 아이콘 패키지가 있으면 같은 의미의 아이콘). 이미지는 같은 비율(`aspect-ratio`, `object-fit: cover`)과 `data-alt` 내용의 `alt`를 쓴다. `assets/`의 파일은 `src/assets/` 또는 `public/`으로 옮긴다.
