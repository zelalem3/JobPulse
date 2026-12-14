<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('profiles', function (Blueprint $table) {
            $table->string('salary_currency', 3)->nullable();
            $table->string('salary_period', 16)->nullable();
            $table->string('notice_period', 100)->nullable();
            $table->text('cover_letter')->nullable();
            $table->boolean('authorized_to_work')->nullable();
            $table->boolean('requires_sponsorship')->nullable();
            $table->boolean('willing_to_relocate')->nullable();
            $table->json('preferred_locations')->nullable();
            $table->json('employment_types')->nullable();
            $table->json('work_experience')->nullable();
            $table->json('education')->nullable();
            $table->json('projects')->nullable();
            $table->json('certifications')->nullable();
            $table->json('languages')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('profiles', function (Blueprint $table) {
            $table->dropColumn([
                'salary_currency',
                'salary_period',
                'notice_period',
                'cover_letter',
                'authorized_to_work',
                'requires_sponsorship',
                'willing_to_relocate',
                'preferred_locations',
                'employment_types',
                'work_experience',
                'education',
                'projects',
                'certifications',
                'languages',
            ]);
        });
    }
};
