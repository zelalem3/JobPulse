<?php

namespace Tests\Feature;

use App\Models\JobListing;
use Tests\TestCase;

class JobsApiTest extends TestCase
{
    public function test_jobs_can_be_filtered_by_location(): void
    {
        JobListing::factory()->create(['location' => 'Addis Ababa']);
        JobListing::factory()->create(['location' => 'Remote']);

        $response = $this->getJson('/api/jobs?location=Addis%20Ababa');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_legacy_categories_are_returned_in_their_canonical_group(): void
    {
        $categoryGroups = [
            'Data & AI' => 'Software Development',
            'Cybersecurity' => 'Software Development',
            'Finance' => 'Finance & Accounting',
            'Accounting' => 'Finance & Accounting',
            'Marketing' => 'Business & Customer Relations',
            'Sales' => 'Business & Customer Relations',
            'Customer Service' => 'Business & Customer Relations',
            'Human Resources' => 'People & Administration',
            'Administration' => 'People & Administration',
            'NGO & Humanitarian' => 'NGO',
            'Aviation & Aerospace' => 'Engineering',
        ];

        foreach ($categoryGroups as $legacy => $canonical) {
            $job = new JobListing(['category' => $legacy]);
            $this->assertSame($canonical, $job->toArray()['category']);
            $this->assertContains(
                mb_strtolower($legacy),
                JobListing::categoryValuesFor($canonical)
            );
        }
    }
}
