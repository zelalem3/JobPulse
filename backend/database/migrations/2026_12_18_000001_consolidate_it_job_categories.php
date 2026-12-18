<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $legacyCategories = [
            'IT',
            'ICT',
            'IT & Telecom',
            'IT & Software',
            'IT & Professional',
            'IT, Computer Science and Software Engineering',
            'Information Technology',
            'Information Systems',
            'Computer Science',
            'Software Engineering',
            'Data & AI',
            'Cybersecurity',
            'Networking',
            'Telecommunications & Tech',
        ];

        foreach ($legacyCategories as $category) {
            DB::table('job_listings')
                ->whereRaw('LOWER(TRIM(category)) = ?', [strtolower($category)])
                ->update(['category' => 'Software Development']);
        }

        DB::table('job_listings')
            ->whereRaw("LOWER(TRIM(category)) LIKE ?", ['it%'])
            ->update(['category' => 'Software Development']);
    }

    public function down(): void
    {
        // Category consolidation is intentionally irreversible.
    }
};
