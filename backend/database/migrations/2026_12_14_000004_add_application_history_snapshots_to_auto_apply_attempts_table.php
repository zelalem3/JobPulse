<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('auto_apply_attempts', function (Blueprint $table) {
            $table->dropForeign(['job_listing_id']);
            $table->foreignId('job_listing_id')->nullable()->change();
            $table->string('source', 16)->default('alert');
            $table->json('job_snapshot')->nullable();
            $table->json('filled_fields')->nullable();
        });

        Schema::table('auto_apply_attempts', function (Blueprint $table) {
            $table->foreign('job_listing_id')
                ->references('id')
                ->on('job_listings')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('auto_apply_attempts', function (Blueprint $table) {
            $table->dropForeign(['job_listing_id']);
            $table->dropColumn(['source', 'job_snapshot', 'filled_fields']);
        });

        Schema::table('auto_apply_attempts', function (Blueprint $table) {
            $table->foreign('job_listing_id')
                ->references('id')
                ->on('job_listings')
                ->cascadeOnDelete();
        });
    }
};
