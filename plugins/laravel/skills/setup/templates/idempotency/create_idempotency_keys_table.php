<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * 멱등성 키 저장소 (claude-harness laravel 플러그인). DatabaseIdempotencyStore가 쓴다.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('idempotency_keys', function (Blueprint $table): void {
            $table->id();
            $table->string('scope', 255);
            $table->string('key', 255);
            $table->char('request_hash', 64);
            $table->string('status', 20); // processing | completed
            $table->longText('response')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('expires_at')->index();

            $table->unique(['scope', 'key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('idempotency_keys');
    }
};
