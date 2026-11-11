<?php

declare(strict_types=1);

namespace App\Shared\Application\Exceptions;

use RuntimeException;

/** 같은 Idempotency-Key의 첫 요청이 아직 처리 중이다. HTTP 409로 변환한다. */
final class IdempotencyConflict extends RuntimeException
{
    public function __construct()
    {
        parent::__construct('같은 요청을 처리하고 있습니다. 잠시 후 다시 시도하세요.');
    }
}
