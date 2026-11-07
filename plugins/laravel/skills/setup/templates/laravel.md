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
- 명령: `php artisan test` (병렬: `--parallel`), 정적 검사 `vendor/bin/pint --test`, `vendor/bin/phpstan analyse`(설치된 경우)

## 6. 보안

- 권한은 Policy/Gate로 구현하고 설계서의 권한 표와 1:1로 맞춘다. 컨트롤러·Livewire에서 `authorize`.
- Mass assignment 방지(`$fillable`), 출력 이스케이프(`{{ }}`), CSRF(웹), rate limiting(`RateLimiter`).
- 비밀값은 `.env`, 이름만 `.env.example`에 추가한다.
