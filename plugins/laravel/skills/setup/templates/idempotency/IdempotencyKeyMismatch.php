<?php

declare(strict_types=1);

namespace App\Shared\Application\Exceptions;

use RuntimeException;

/** 같은 Idempotency-Key에 다른 요청 본문이 왔다. HTTP 422로 변환한다. */
final class IdempotencyKeyMismatch extends RuntimeException
{
    public function __construct()
    {
        parent::__construct('이 Idempotency-Key는 다른 요청에 이미 사용되었습니다.');
    }
}
