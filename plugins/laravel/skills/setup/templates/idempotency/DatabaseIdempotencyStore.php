<?php

declare(strict_types=1);

namespace App\Shared\Infrastructure\Idempotency;

use App\Shared\Application\Exceptions\IdempotencyConflict;
use App\Shared\Application\Exceptions\IdempotencyKeyMismatch;
use App\Shared\Application\Ports\IdempotencyStore;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * idempotency_keys 테이블을 쓰는 멱등성 저장소.
 *
 * (scope, key) 고유 제약에 processing 행을 먼저 넣어 동시에 들어온 같은 요청을 막는다.
 * 작업이 끝나면 결과를 저장하고, 작업이 예외로 끝나면 행을 지워 다시 시도할 수 있게 한다.
 */
final class DatabaseIdempotencyStore implements IdempotencyStore
{
    private const TABLE = 'idempotency_keys';

    public function __construct(
        private readonly int $ttlSeconds = 86400,
    ) {}

    public function run(string $scope, string $key, string $requestHash, callable $work): mixed
    {
        $now = CarbonImmutable::now();

        DB::table(self::TABLE)
            ->where('scope', $scope)
            ->where('key', $key)
            ->where('expires_at', '<', $now)
            ->delete();

        $inserted = DB::table(self::TABLE)->insertOrIgnore([
            'scope' => $scope,
            'key' => $key,
            'request_hash' => $requestHash,
            'status' => 'processing',
            'response' => null,
            'created_at' => $now,
            'expires_at' => $now->addSeconds($this->ttlSeconds),
        ]);

        if ($inserted === 0) {
            return $this->replay($scope, $key, $requestHash);
        }

        try {
            $result = $work();
        } catch (Throwable $e) {
            $this->forget($scope, $key);

            throw $e;
        }

        $encoded = json_encode($result, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);

        DB::table(self::TABLE)
            ->where('scope', $scope)
            ->where('key', $key)
            ->update(['status' => 'completed', 'response' => $encoded]);

        // 처음 실행과 재생이 같은 값을 반환하도록 JSON 왕복 결과를 돌려준다.
        return json_decode($encoded, true, 512, JSON_THROW_ON_ERROR);
    }

    public function forget(string $scope, string $key): void
    {
        DB::table(self::TABLE)->where('scope', $scope)->where('key', $key)->delete();
    }

    public function purgeExpired(): int
    {
        return DB::table(self::TABLE)->where('expires_at', '<', CarbonImmutable::now())->delete();
    }

    private function replay(string $scope, string $key, string $requestHash): mixed
    {
        $row = DB::table(self::TABLE)->where('scope', $scope)->where('key', $key)->first();

        if ($row === null) {
            // 첫 요청이 실패해 행이 막 지워졌다. 클라이언트가 다시 시도하면 된다.
            throw new IdempotencyConflict;
        }

        if (! hash_equals((string) $row->request_hash, $requestHash)) {
            throw new IdempotencyKeyMismatch;
        }

        if ($row->status !== 'completed') {
            throw new IdempotencyConflict;
        }

        return json_decode((string) $row->response, true, 512, JSON_THROW_ON_ERROR);
    }
}
