<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('job_alerts', function (Blueprint $table) {
            $table->timestamp('auto_apply_since')->nullable();
        });

        DB::table('job_alerts')
            ->whereNull('auto_apply_since')
            ->update(['auto_apply_since' => now()]);

        Schema::create('auto_apply_attempts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('job_listing_id')->constrained()->cascadeOnDelete();
            $table->string('status', 32);
            $table->string('site')->nullable();
            $table->text('message')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'job_listing_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('auto_apply_attempts');

        Schema::table('job_alerts', function (Blueprint $table) {
            $table->dropColumn('auto_apply_since');
        });
    }
};
