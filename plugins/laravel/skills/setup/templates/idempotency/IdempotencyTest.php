<?php

declare(strict_types=1);

/*
 * 멱등성 미들웨어 테스트 (claude-harness laravel 플러그인).
 * tests/Pest.php가 이미 Feature 테스트에 RefreshDatabase를 적용하면 아래 uses() 줄을 지운다.
 */

use App\Shared\Application\Ports\IdempotencyStore;
use App\Shared\Presentation\Http\Middleware\EnsureIdempotency;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->counter = new stdClass;
    $this->counter->n = 0;
    $counter = $this->counter;

    Route::post('/_harness/idempotent', function () use ($counter) {
        $counter->n++;

        if (request()->input('fail') === true) {
            return response()->json(['message' => 'invalid'], 422);
        }

        return response()->json(['n' => $counter->n], 201);
    })->middleware(EnsureIdempotency::class);
});

it('같은 키와 같은 본문을 두 번 보내면 한 번만 실행하고 첫 응답을 재생한다', function (): void {
    $headers = ['Idempotency-Key' => 'key-1'];

    $first = $this->postJson('/_harness/idempotent', ['a' => 1], $headers);
    $second = $this->postJson('/_harness/idempotent', ['a' => 1], $headers);

    $first->assertCreated()->assertJson(['n' => 1]);
    $second->assertCreated()->assertJson(['n' => 1]);
    expect($this->counter->n)->toBe(1);
});

it('같은 키에 다른 본문을 보내면 422를 반환한다', function (): void {
    $headers = ['Idempotency-Key' => 'key-2'];

    $this->postJson('/_harness/idempotent', ['a' => 1], $headers)->assertCreated();
    $this->postJson('/_harness/idempotent', ['a' => 2], $headers)
        ->assertStatus(422)
        ->assertJson(['code' => 'IDEMPOTENCY_KEY_MISMATCH']);

    expect($this->counter->n)->toBe(1);
});

it('키가 없으면 400을 반환하고 실행하지 않는다', function (): void {
    $this->postJson('/_harness/idempotent', ['a' => 1])
        ->assertStatus(400)
        ->assertJson(['code' => 'IDEMPOTENCY_KEY_REQUIRED']);

    expect($this->counter->n)->toBe(0);
});

it('실패 응답은 저장하지 않아 고친 본문을 같은 키로 다시 보낼 수 있다', function (): void {
    $headers = ['Idempotency-Key' => 'key-3'];

    $this->postJson('/_harness/idempotent', ['fail' => true], $headers)->assertStatus(422);
    $this->postJson('/_harness/idempotent', ['a' => 1], $headers)->assertCreated();

    expect($this->counter->n)->toBe(2);
});

it('사용자가 다르면 같은 키라도 따로 실행한다', function (): void {
    $store = app(IdempotencyStore::class);

    $a = $store->run('user-a|POST|x', 'same', 'h', fn (): array => ['who' => 'a']);
    $b = $store->run('user-b|POST|x', 'same', 'h', fn (): array => ['who' => 'b']);

    expect($a)->toBe(['who' => 'a'])->and($b)->toBe(['who' => 'b']);
});
