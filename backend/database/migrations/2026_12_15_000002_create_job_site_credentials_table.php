<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('job_site_credentials', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('site', 32);
            $table->string('login_identifier');
            $table->text('password');
            $table->timestamps();

            $table->unique(['user_id', 'site']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('job_site_credentials');
    }
};
