<?php

declare(strict_types=1);

/*
 * 클린 아키텍처 의존 규칙 (claude-harness laravel 플러그인).
 * 규칙: .claude/rules/laravel.md 2절. 모듈을 추가하면 자동으로 검사 대상이 된다.
 */

arch('전역 금지 함수')
    ->expect(['dd', 'dump', 'ray', 'var_dump'])
    ->not->toBeUsed();

$modules = array_map('basename', glob(__DIR__.'/../../app/Modules/*', GLOB_ONLYDIR) ?: []);
$layers = array_merge(['App\\Shared'], array_map(fn (string $m): string => "App\\Modules\\{$m}", $modules));

foreach ($layers as $base) {
    arch("{$base} Domain은 프레임워크와 바깥 계층을 모른다")
        ->expect("{$base}\\Domain")
        ->not->toUse([
            'Illuminate',
            'Laravel',
            'Livewire',
            "{$base}\\Application",
            "{$base}\\Infrastructure",
            "{$base}\\Presentation",
        ]);

    arch("{$base} Application은 Infrastructure/Presentation/HTTP/DB를 모른다")
        ->expect("{$base}\\Application")
        ->not->toUse([
            'Illuminate\\Http',
            'Illuminate\\Database',
            'Illuminate\\Routing',
            'Illuminate\\Support\\Facades',
            'Livewire',
            "{$base}\\Infrastructure",
            "{$base}\\Presentation",
        ]);

    arch("{$base} Presentation은 Infrastructure와 Eloquent를 직접 쓰지 않는다")
        ->expect("{$base}\\Presentation")
        ->not->toUse([
            "{$base}\\Infrastructure",
            'Illuminate\\Database\\Eloquent',
            'Illuminate\\Support\\Facades\\DB',
        ]);

    arch("{$base} Domain/Application 클래스는 strict types를 쓴다")
        ->expect(["{$base}\\Domain", "{$base}\\Application"])
        ->toUseStrictTypes();
}

foreach ($modules as $m) {
    foreach (array_diff($modules, [$m]) as $other) {
        arch("{$m} 모듈은 {$other} 모듈의 내부 계층을 직접 쓰지 않는다")
            ->expect("App\\Modules\\{$m}\\Domain")
            ->not->toUse([
                "App\\Modules\\{$other}\\Infrastructure",
                "App\\Modules\\{$other}\\Presentation",
            ]);
    }
}
