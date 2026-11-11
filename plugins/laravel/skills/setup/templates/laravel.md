---
paths:
{{PATHS}}
---

# Laravel 개발 규칙

> 작성 기준: 2026-11, Laravel 13 / PHP 8.3+ / Pest 4. 프로젝트의 `composer.json`에 고정된 버전이 우선이다. 이 문서와 설치 버전의 공식 문서가 다르면 공식 문서를 따르고 PM에게 알린다.
> 공통 원칙은 `.claude/rules/harness.md` 7절. 이 문서는 Laravel에서 그것을 어떻게 적용하는지 정한다.

## 1. 폴더 구조 (모듈 + 클린 아키텍처)

```
app/
├── Modules/<Context>/                      # 바운디드 컨텍스트 (project.md 7절), PascalCase
│   ├── Domain/
│   │   ├── Entities/  ValueObjects/  Events/  Exceptions/  Services/
│   │   └── Repositories/<Name>Repository.php      # 인터페이스
│   ├── Application/
│   │   ├── UseCases/<Verb><Noun>.php               # 한 클래스 = 한 유스케이스, public function __invoke 또는 handle
│   │   ├── DTOs/                                    # readonly 입력/출력
│   │   └── Ports/                                   # 외부 의존 인터페이스(메일, 결제, 조회 쿼리)
│   ├── Infrastructure/
│   │   ├── Persistence/Eloquent/Models/  Persistence/Eloquent/Repositories/  Persistence/Mappers/
│   │   ├── Queries/                                 # 읽기 전용 조회(Application 쿼리 포트 구현)
│   │   └── Services/                                # 외부 API, 메일 등 포트 구현
│   ├── Presentation/
│   │   ├── Http/Controllers/  Http/Requests/  Http/Resources/
│   │   ├── Livewire/                                # 화면이 있는 경우
│   │   └── Console/
│   ├── routes/api.php  routes/web.php
│   └── <Context>ServiceProvider.php                # Composition Root: 바인딩, 라우트·이벤트 등록
└── Shared/{Domain,Application,Infrastructure,Presentation}/
database/migrations/  database/factories/  database/seeders/
tests/Unit/Modules/<Context>/  tests/Feature/Modules/<Context>/  tests/Arch/
```

- 모듈 프로바이더는 `bootstrap/providers.php`에 등록한다.
- 의존 규칙은 `.claude/harness.json`의 `layers`와 `tests/Arch/ArchitectureTest.php`가 강제한다.

## 2. 계층 규칙

| 계층 | 허용 | 금지 |
|---|---|---|
| Domain | 순수 PHP, 같은 모듈·Shared의 Domain | `Illuminate\*`, Eloquent, 파사드, Application/Infrastructure/Presentation |
| Application | Domain, 자기 Ports | `Illuminate\Http`, `Illuminate\Database`, 파사드, Infrastructure, Presentation |
| Infrastructure | Domain, Application, Laravel 전체 | Presentation |
| Presentation | Application(유스케이스, DTO), Laravel HTTP/Livewire | Infrastructure, Eloquent 직접 조회, `DB` 파사드 |

- **엔터티는 Eloquent 모델이 아니다.** Domain 엔터티는 순수 클래스이고, Eloquent 모델은 Infrastructure의 영속성 모델이다. 리포지토리 구현이 매퍼로 변환한다.
- **읽기 조회**(목록·검색·통계)는 Application의 쿼리 포트(`Ports/<Name>Query`)와 Infrastructure의 구현(`Queries/`)으로 분리해 DTO를 반환한다. 엔터티를 거치지 않아도 된다.
- **트랜잭션**은 유스케이스 단위다. Application의 `TransactionManager` 포트를 쓰고 Infrastructure에서 `DB::transaction`으로 구현한다.
- **도메인 오류**는 `Domain/Exceptions`의 도메인 예외로 던지고, `bootstrap/app.php`의 `withExceptions`에서 HTTP 응답(RFC 9457 Problem Details 형식 권장)으로 변환한다.
- 서비스 컨테이너 바인딩은 모듈 ServiceProvider에서만 한다. 유스케이스는 생성자 주입으로 받는다.

## 3. 최신 Laravel 규칙

- 모든 PHP 파일에 `declare(strict_types=1);`. `final` 클래스와 `readonly` 프로퍼티·클래스, 생성자 프로퍼티 승격, enum(값 집합), `match`를 사용한다.
- 애플리케이션 구성은 `bootstrap/app.php`(`withRouting`, `withMiddleware`, `withExceptions`)에서 한다. HTTP/Console Kernel을 만들지 않는다.
- Eloquent: `casts()` 메서드, `$fillable` 명시, `Model::shouldBeStrict()`(개발 환경), N+1 방지(`with`, `preventLazyLoading`), enum 캐스트.
- 입력 검증: Form Request(`rules()`, `messages()`), 규칙에 BR ID 주석. 검증된 값을 DTO로 변환해 유스케이스에 넘긴다.
- API: `routes/api.php` + `api` 접두사, 버전 경로(`/api/v1`), API Resource로 응답 변환, 페이지네이션은 Resource Collection, 인증은 Sanctum.
- 화면: Livewire 4(또는 프로젝트가 정한 Blade/Inertia). 컴포넌트는 유스케이스만 호출하고 Eloquent를 직접 조회하지 않는다. 화면 요소 문구와 상태는 승인된 프로토타입과 일치시킨다.
- 큐·이벤트: 도메인 이벤트는 Application에서 디스패치 포트로 발행하고 Infrastructure 리스너가 처리한다. 무거운 작업은 `ShouldQueue`.
- 설정은 `config()`로 읽는다. `env()`는 config 파일 안에서만.
- 정적 분석: Larastan(PHPStan) 레벨은 프로젝트 설정을 따른다. 코드 스타일: Laravel Pint.

## 4. 데이터베이스

- 마이그레이션: 익명 클래스, `up`/`down` 모두 작성, 외래 키는 `foreignId()->constrained()`와 삭제 정책 명시, 인덱스 명시.
- 파일 이름은 `php artisan make:migration`으로 만든다(타임스탬프 충돌 방지). 이미 배포된 마이그레이션은 수정하지 않고 새 마이그레이션을 추가한다.
- 팩토리·시더: Eloquent 모델마다 팩토리. 시더는 개발용 데이터만, 운영 필수 데이터(코드 테이블)는 별도 시더로 분리.
- Eloquent 모델 위치: `app/Modules/<Context>/Infrastructure/Persistence/Eloquent/Models/`. 팩토리 연결은 `#[UseFactory]` 또는 `newFactory()`.

## 5. 테스트

| 수준 | 도구 | 위치 | 규칙 |
|---|---|---|---|
| unit | Pest | `tests/Unit/Modules/<Context>/` | Domain, UseCase. 포트는 가짜 구현(in-memory)으로 대체 |
| feature | Pest + `RefreshDatabase` | `tests/Feature/Modules/<Context>/` | HTTP·Livewire, 실제 DB(테스트용 SQLite 메모리 또는 프로젝트 설정) |
| arch | Pest arch | `tests/Arch/` | 계층 의존 규칙 |
| e2e | Pest browser 테스트 또는 Playwright (설정된 경우) | `tests/Browser/` | 화면 흐름 |

- 테스트 이름에 TC ID를 넣는다: `it('F-012-TC4 검색어가 2자 미만이면 422를 반환한다', ...)`
- 명령: `php artisan test --compact` (병렬: `--parallel`, 실패 상세는 `--filter=<테스트>`로 다시 실행), 정적 검사 `vendor/bin/pint --test`, `vendor/bin/phpstan analyse`(설치된 경우)

## 6. 보안

- 권한은 Policy/Gate로 구현하고 설계서의 권한 표와 1:1로 맞춘다. 컨트롤러·Livewire에서 `authorize`.
- Mass assignment 방지(`$fillable`), 출력 이스케이프(`{{ }}`), CSRF(웹), rate limiting(`RateLimiter`).
- 비밀값은 `.env`, 이름만 `.env.example`에 추가한다.

## 7. 멱등성

쓰기 FN은 `spec.md` 6절 `멱등성` 열의 방식대로 구현한다(방식 정의는 `.claude/rules/harness.md` 7절). 공통 코드는 setup이 `app/Shared`에 설치한다.

- **`key` (JSON API)**: 라우트에 `->middleware('idempotent')`를 붙인다. 키 검사, 동시 요청 409, 본문 불일치 422, 응답 재생은 `EnsureIdempotency`가 한다. 컨트롤러는 따로 처리하지 않는다.
- **`key` (Livewire 제출)**: Livewire 액션은 HTTP 미들웨어를 거치지 않는다. 컴포넌트가 `mount()`에서 `$this->submissionKey = (string) Str::uuid()`를 만들어 입력 DTO에 넣고, 유스케이스가 `IdempotencyStore` 포트로 감싼다: `$this->idempotency->run('<유스케이스>|'.$userId, $dto->idempotencyKey, hash('sha256', serialize($dto->payload())), fn () => ...)`. 성공하면 키를 새로 만든다.
- **`unique`**: 마이그레이션에 고유 인덱스를 둔다(db-designer, lite면 implementer). 리포지토리는 `firstOrCreate`/`upsert`를 쓰고, 고유 제약 위반(`UniqueConstraintViolationException`)은 Infrastructure에서 도메인 예외로 바꾼다. 설계서가 200이면 기존 리소스를 반환하고, 409면 오류 코드를 반환한다.
- **`natural`**: 상태 전이는 조건부 갱신(`->where('status', 'pending')->update([...])`의 영향 행 수 확인) 또는 트랜잭션 안의 `lockForUpdate()`로 한다. 이미 목표 상태면 같은 결과를 돌려준다.
- **부작용**: 메일, 외부 결제, 이벤트 발행은 멱등 범위 안(같은 `run` 콜백 또는 같은 트랜잭션의 커밋 이후, `afterCommit`)에서 한 번만 실행한다. 큐 작업은 `ShouldBeUnique`(`uniqueId()`에 업무 키), 리스너는 처리 여부를 확인한 뒤 실행한다. 외부 결제 API가 멱등 키를 받으면 같은 키를 넘긴다.
- **화면**: 제출 버튼에 `wire:loading.attr="disabled"`(`wire:target`으로 해당 액션 지정). Blade 폼은 처리 후 `redirect()`(PRG).
- **테스트**: 쓰기 FN마다 같은 요청 2회 → 행 1개·같은 응답 테스트를 쓴다. `key`면 `postJson(..., headers: ['Idempotency-Key' => ...])`로 두 번 보낸다.

## 8. 디자인 토큰

화면은 승인된 프로토타입의 디자인 토큰(`docs/harness/prototype/design.css`의 `.wf[data-fidelity="design"]` 블록)을 그대로 쓴다. 의도는 `docs/harness/design.md`에 있다.

- **첫 화면 기능**이 테마를 만든다. 이후 기능은 재사용하고, `design.css`가 바뀌었으면 테마도 같은 값으로 고친다.
  - Tailwind v4(`resources/css/app.css`에 `@import "tailwindcss"`)면 `@theme`에 옮긴다: `--wf-primary` → `--color-primary`, `--wf-on-primary` → `--color-on-primary`, `--wf-surface` → `--color-surface`, `--wf-text` → `--color-text`, `--wf-muted` → `--color-muted`, `--wf-border` → `--color-border`, `--wf-bg` → `--color-bg`, 상태색도 같은 규칙. `--wf-font` → `--font-sans`, `--wf-radius*` → `--radius-*`, `--wf-shadow` → `--shadow-card`.
  - Tailwind가 없으면 `resources/css/tokens.css`에 `:root { --color-primary: …; }`로 두고 `app.css`에서 가져온다.
  - 테마 파일 맨 위에 "출처: docs/harness/prototype/design.css"를 주석으로 남긴다.
- Blade·Livewire는 토큰 클래스(`bg-primary text-on-primary`, `rounded-card`)만 쓴다. `bg-[#2f5bea]` 같은 임의 값과 인라인 `style`의 색은 쓰지 않는다.
- 위젯 대응: `wf-btn primary` → 주요 버튼 컴포넌트, `wf-card` → 카드, `wf-alert error` → 오류 알림. 반복되는 모양은 Blade 컴포넌트(`resources/views/components/`)로 만들어 재사용한다.
- 아이콘: 프로토타입의 `data-icon` 이름을 따른다. Blade Icons 계열 패키지가 있으면 같은 의미의 아이콘을, 없으면 인라인 SVG Blade 컴포넌트(`<x-icon name="search" />`)를 쓴다.
- 이미지: 프로토타입의 비율(`r-4x3` 등)을 `aspect-[4/3] object-cover`로 맞추고 `alt`에 `data-alt` 내용을 쓴다. `assets/`의 로고·사진은 `public/` 또는 `resources/images/`로 옮긴다.
