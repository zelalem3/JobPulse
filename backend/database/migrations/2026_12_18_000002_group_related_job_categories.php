<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $categoryGroups = [
            'Software Development' => [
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
            ],
            'Finance & Accounting' => [
                'Finance',
                'Banking',
                'Accounting',
                'Finance and Accounting',
                'Finance, Accounting & Banking',
            ],
            'Business & Customer Relations' => [
                'Marketing',
                'Sales',
                'Marketing & Sales',
                'Marketing, Sales & Communications',
                'Sales & Marketing',
                'Customer Service',
                'Customer Support',
                'Customer Service & Support',
            ],
            'People & Administration' => [
                'HR',
                'Human Resources',
                'Human Resources & Talent',
                'Administration',
                'Admin',
                'Business Administration',
            ],
            'NGO' => [
                'NGO & Humanitarian',
            ],
            'Engineering' => [
                'Aviation & Aerospace',
                'Aviation',
            ],
        ];

        foreach ($categoryGroups as $canonical => $aliases) {
            foreach ($aliases as $alias) {
                DB::table('job_listings')
                    ->whereRaw('LOWER(TRIM(category)) = ?', [strtolower($alias)])
                    ->update(['category' => $canonical]);
            }
        }

        DB::table('job_listings')
            ->whereRaw("LOWER(TRIM(category)) LIKE 'it%'")
            ->update(['category' => 'Software Development']);
    }

    public function down(): void
    {
        // Category grouping is intentionally irreversible.
    }
};
