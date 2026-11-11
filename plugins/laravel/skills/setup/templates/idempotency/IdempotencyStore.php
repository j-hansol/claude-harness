<?php

declare(strict_types=1);

namespace App\Shared\Application\Ports;

use App\Shared\Application\Exceptions\IdempotencyConflict;
use App\Shared\Application\Exceptions\IdempotencyKeyMismatch;

/**
 * 멱등성 저장소 포트 (claude-harness laravel 플러그인, .claude/rules/laravel.md "멱등성" 절).
 *
 * 같은 (scope, key)로 들어온 작업은 한 번만 실행하고, 이후 요청에는 저장한 결과를 돌려준다.
 */
interface IdempotencyStore
{
    /**
     * @template T of array|string|int|float|bool|null
     *
     * @param  string  $scope  키가 유효한 범위(사용자, 메서드, 경로 또는 유스케이스 이름)
     * @param  string  $key  클라이언트가 만든 Idempotency-Key
     * @param  string  $requestHash  요청 본문 해시. 같은 키에 다른 본문이 오면 거부한다
     * @param  callable(): T  $work  한 번만 실행할 작업. JSON으로 저장할 수 있는 값을 반환해야 한다
     * @return T 처음 실행한 결과 또는 저장된 결과(JSON 왕복 후의 값)
     *
     * @throws IdempotencyConflict 같은 키의 첫 요청이 아직 처리 중일 때
     * @throws IdempotencyKeyMismatch 같은 키에 다른 본문이 왔을 때
     */
    public function run(string $scope, string $key, string $requestHash, callable $work): mixed;

    /** 저장된 키를 지운다. 실패한 요청을 같은 키로 다시 시도할 수 있게 할 때 쓴다. */
    public function forget(string $scope, string $key): void;

    /** 보관 기간이 지난 키를 지우고 지운 개수를 반환한다. */
    public function purgeExpired(): int;
}
