<?php

declare(strict_types=1);

namespace App\Shared\Presentation\Http\Middleware;

use App\Shared\Application\Exceptions\IdempotencyConflict;
use App\Shared\Application\Exceptions\IdempotencyKeyMismatch;
use App\Shared\Application\Ports\IdempotencyStore;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

/**
 * Idempotency-Key 미들웨어 (라우트 별칭: idempotent).
 *
 * spec.md API 계약의 멱등성 방식이 key인 JSON API 라우트에 붙인다.
 * - 키 없음: 400 / 처리 중: 409 / 같은 키에 다른 본문: 422
 * - 같은 키와 같은 본문: 저장한 첫 응답을 그대로 재생한다
 * - 2xx가 아닌 응답은 저장하지 않는다(검증 오류를 고친 뒤 같은 키로 다시 보낼 수 있다)
 */
final class EnsureIdempotency
{
    private const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

    public function __construct(
        private readonly IdempotencyStore $store,
    ) {}

    public function handle(Request $request, Closure $next): SymfonyResponse
    {
        if (in_array($request->method(), self::SAFE_METHODS, true)) {
            return $next($request);
        }

        $key = trim((string) $request->header('Idempotency-Key', ''));

        if ($key === '' || strlen($key) > 255) {
            return $this->problem(400, 'IDEMPOTENCY_KEY_REQUIRED', 'Idempotency-Key 헤더가 필요합니다(255자 이하).');
        }

        $scope = implode('|', [
            (string) ($request->user()?->getAuthIdentifier() ?? 'guest'),
            $request->method(),
            $request->route()?->uri() ?? $request->path(),
        ]);

        try {
            /** @var array{status: int, content_type: string|null, body: string} $stored */
            $stored = $this->store->run($scope, $key, $this->hash($request), function () use ($request, $next): array {
                $response = $next($request);

                return [
                    'status' => $response->getStatusCode(),
                    'content_type' => $response->headers->get('Content-Type'),
                    'body' => (string) $response->getContent(),
                ];
            });
        } catch (IdempotencyKeyMismatch $e) {
            return $this->problem(422, 'IDEMPOTENCY_KEY_MISMATCH', $e->getMessage());
        } catch (IdempotencyConflict $e) {
            return $this->problem(409, 'IDEMPOTENCY_IN_PROGRESS', $e->getMessage());
        }

        if ($stored['status'] < 200 || $stored['status'] >= 300) {
            $this->store->forget($scope, $key);
        }

        return new Response($stored['body'], $stored['status'], array_filter([
            'Content-Type' => $stored['content_type'],
        ]));
    }

    private function hash(Request $request): string
    {
        $content = (string) $request->getContent();

        // multipart 폼은 본문을 읽을 수 없으므로 입력 값과 파일 해시로 대신한다.
        if ($content === '') {
            $files = array_map(
                static fn ($file): ?string => method_exists($file, 'getRealPath') ? hash_file('sha256', (string) $file->getRealPath()) : null,
                $request->allFiles(),
            );
            $content = (string) json_encode([$request->except(array_keys($request->allFiles())), $files]);
        }

        return hash('sha256', $content);
    }

    private function problem(int $status, string $code, string $detail): JsonResponse
    {
        return new JsonResponse(
            ['type' => 'about:blank', 'title' => SymfonyResponse::$statusTexts[$status] ?? 'Error', 'status' => $status, 'detail' => $detail, 'code' => $code],
            $status,
            ['Content-Type' => 'application/problem+json'],
        );
    }
}
