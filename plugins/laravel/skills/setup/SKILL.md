---
name: setup
description: Laravel 앱에 하네스 플랫폼 설정을 설치한다. Laravel 개발 규칙(.claude/rules/laravel.md), harness.json의 에이전트·명령·계층 규칙, 클린 아키텍처 골격과 Pest Arch 테스트를 설치한다. /core:init 이 Laravel 앱마다 호출하거나 사용자가 /laravel:setup <app id> 로 실행할 때 사용.
argument-hint: "<app id>"
---

# Laravel 플랫폼 설정

대상 app id: $ARGUMENTS

이 스킬의 기본 디렉터리(Base directory)의 `templates/`를 `<templates>`라 한다. 이미 있는 파일은 덮어쓰지 않는다. 내용이 다르면 차이를 보여주고 묻는다.

## 1. 대상 확인

1. `.claude/harness.json`을 읽고 `apps`에서 app id를 찾는다. harness.json이 없으면 `/core:init`을 먼저 실행하라고 안내하고 멈춘다. app id가 없거나 목록에 없으면 경로를 묻고 `platform: "laravel"`로 추가한다.
2. 앱 경로에 `artisan`이 없으면(새 프로젝트) 생성 여부를 묻는다. 동의하면 `composer create-project laravel/laravel <경로>`로 만든다(테스트 프레임워크는 Pest). 동의하지 않으면 멈춘다.
3. `composer.json`에서 Laravel·PHP 버전, Pest·Larastan·Livewire·Sanctum 설치 여부를 확인한다.

## 2. 개발 규칙

`<templates>/laravel.md` → `.claude/rules/laravel.md`

- `{{PATHS}}`를 이 앱 경로의 YAML 목록으로 바꾼다: `  - "<경로>/**"` (루트 앱이면 `  - "**/*.php"`와 `  - "resources/**"`)
- 파일이 이미 있으면(다른 Laravel 앱) 본문은 두고 `paths`에 이 앱 경로만 추가한다.

## 3. harness.json

이 앱 항목에 다음을 채운다(기존 값이 있으면 유지하고 빠진 것만 채운다).

```json
"agents": { "db": "laravel:db-designer", "impl": "laravel:implementer" },
"commands": { "test": "php artisan test --compact", "lint": "vendor/bin/pint --test", "typecheck": "vendor/bin/phpstan analyse", "dev": "composer run dev" },
"layers": <templates/layers.json 내용>
```

- Larastan이 없으면 `typecheck`는 `null`. `database`가 `false`면 `agents.db`를 빼지 않되 PM이 호출하지 않는다.
- 명령은 앱 경로에서 실행된다.

## 4. 클린 아키텍처 골격

없는 것만 만든다. 네임스페이스는 `App\`.

1. `app/Modules/.gitkeep`
2. `app/Shared/Domain/Exceptions/DomainException.php` — 추상 도메인 예외(`errorCode(): string`, HTTP 상태와 무관)
3. `app/Shared/Application/Ports/TransactionManager.php` — `public function run(callable $work): mixed;`
4. `app/Shared/Infrastructure/Persistence/LaravelTransactionManager.php` — `DB::transaction` 구현
5. `app/Shared/SharedServiceProvider.php` — `TransactionManager` 바인딩, `bootstrap/providers.php`에 등록
6. `bootstrap/app.php`의 `withExceptions`에 `DomainException` → Problem Details JSON(`type`, `title`, `status`, `detail`, `code`) 변환을 추가한다(API 요청일 때). 상태 코드는 예외 클래스의 매핑 또는 기본 422.
7. `<templates>/ArchitectureTest.php` → `tests/Arch/ArchitectureTest.php`
8. 멱등성 골격(`.claude/rules/laravel.md` "멱등성" 절). `<templates>/idempotency/`의 파일을 그대로 복사한다.

   | 원본 | 대상 |
   |---|---|
   | `IdempotencyStore.php` | `app/Shared/Application/Ports/IdempotencyStore.php` |
   | `IdempotencyConflict.php`, `IdempotencyKeyMismatch.php` | `app/Shared/Application/Exceptions/` |
   | `DatabaseIdempotencyStore.php` | `app/Shared/Infrastructure/Idempotency/DatabaseIdempotencyStore.php` |
   | `EnsureIdempotency.php` | `app/Shared/Presentation/Http/Middleware/EnsureIdempotency.php` |
   | `create_idempotency_keys_table.php` | `php artisan make:migration create_idempotency_keys_table`로 만든 파일의 내용을 이 파일로 바꾼다 |
   | `IdempotencyTest.php` | `tests/Feature/Shared/IdempotencyTest.php` (`tests/Pest.php`가 Feature에 이미 `RefreshDatabase`를 쓰면 파일의 `uses()` 줄을 지운다) |

   - `SharedServiceProvider`에 `$this->app->singleton(IdempotencyStore::class, DatabaseIdempotencyStore::class);`를 추가한다.
   - `bootstrap/app.php`의 `withMiddleware`에 `$middleware->alias(['idempotent' => EnsureIdempotency::class]);`를 `Edit`으로 추가한다.
   - `routes/console.php`에 만료 키 정리를 추가한다: `Schedule::call(fn (IdempotencyStore $store) => $store->purgeExpired())->daily();`

모두 `declare(strict_types=1);`, `final`을 적용한다.

## 5. 개발 도구 (사용자 확인 후)

없으면 설치를 제안한다. 사용자가 동의한 것만 설치한다.
- Pest(`pestphp/pest`, `pestphp/pest-plugin-laravel`) — 하네스 테스트 기준. PHPUnit만 있으면 `pest --init` 마이그레이션 필요 여부를 함께 알린다.
- Larastan(`larastan/larastan`) — 정적 분석
- API가 있으면 Sanctum(`php artisan install:api`)

## 6. 검증

앱 경로에서 `php artisan test --compact --filter='Arch|Idempotency'`(Pest가 있으면)와 `vendor/bin/pint --test`를 실행해 결과를 보고한다. 실패해도 고치지 말고 결과만 알린다(기존 코드의 위반일 수 있다).
