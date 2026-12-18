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

    public function test_legacy_it_categories_are_returned_as_software_development(): void
    {
        $categories = ['Data & AI', 'Cybersecurity'];
        $jobs = array_map(
            fn (string $category) => new JobListing(['category' => $category]),
            $categories
        );

        foreach ($jobs as $job) {
            $this->assertSame('Software Development', $job->toArray()['category']);
        }
    }
}