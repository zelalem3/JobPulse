<?php

namespace Tests\Feature;

use App\Models\AutoApplyAttempt;
use App\Models\JobAlert;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AutoApplyApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_next_returns_only_jobs_matching_an_alert_and_location(): void
    {
        $user = User::factory()->create();
        JobAlert::create([
            'user_id' => $user->id,
            'keyword' => 'Laravel',
            'location' => 'Addis Ababa',
        ]);
        $matchingJob = JobListing::factory()->create([
            'title' => 'Laravel Developer',
            'location' => 'Bole, Addis Ababa',
        ]);
        JobListing::factory()->create([
            'title' => 'Laravel Developer',
            'location' => 'Hawassa',
        ]);

        Sanctum::actingAs($user);

        $this->getJson('/api/auto-apply/next')
            ->assertOk()
            ->assertJsonPath('job.id', $matchingJob->id)
            ->assertJsonPath('daily_limit', 5);
    }

    public function test_attempts_are_unique_and_application_results_are_recorded(): void
    {
        $user = User::factory()->create();
        JobAlert::create([
            'user_id' => $user->id,
            'keyword' => 'Laravel',
        ]);
        $job = JobListing::factory()->create([
            'title' => 'Laravel Developer',
            'description' => 'Build Laravel APIs and maintain services.',
        ]);

        Sanctum::actingAs($user);

        $attempt = $this->postJson('/api/auto-apply/attempts', [
            'job_listing_id' => $job->id,
        ])
            ->assertCreated()
            ->assertJsonPath('attempt.job_snapshot.title', 'Laravel Developer')
            ->assertJsonPath('attempt.job_snapshot.description', 'Build Laravel APIs and maintain services.')
            ->json('attempt');

        $this->postJson("/api/auto-apply/attempts/{$attempt['id']}/result", [
            'status' => 'blocked',
            'site' => 'LinkedIn',
            'message' => 'A required application field needs review.',
            'filled_fields' => [
                [
                    'label' => 'Email address',
                    'name' => 'email',
                    'value' => 'applicant@example.com',
                ],
            ],
        ])->assertOk();

        $this->postJson('/api/auto-apply/attempts', [
            'job_listing_id' => $job->id,
        ])->assertStatus(409);

        $this->assertDatabaseHas('auto_apply_attempts', [
            'id' => $attempt['id'],
            'user_id' => $user->id,
            'job_listing_id' => $job->id,
            'status' => 'blocked',
            'site' => 'LinkedIn',
        ]);

        $otherUser = User::factory()->create();
        AutoApplyAttempt::create([
            'user_id' => $otherUser->id,
            'job_listing_id' => JobListing::factory()->create()->id,
            'status' => 'submitted',
        ]);

        $this->getJson('/api/auto-apply/attempts')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $attempt['id'])
            ->assertJsonPath('data.0.filled_fields.0.value', 'applicant@example.com')
            ->assertJsonPath('data.0.job_snapshot.description', 'Build Laravel APIs and maintain services.');

        $job->delete();
        $savedAttempt = AutoApplyAttempt::findOrFail($attempt['id']);
        $this->assertNull($savedAttempt->job_listing_id);
        $this->assertSame('Laravel Developer', $savedAttempt->job_snapshot['title']);
    }

    public function test_manual_attempts_are_recorded_without_an_alert(): void
    {
        $user = User::factory()->create();
        $job = JobListing::factory()->create([
            'title' => 'Support Engineer',
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/auto-apply/manual-attempts', [
            'job_listing_id' => $job->id,
        ])
            ->assertCreated()
            ->assertJsonPath('attempt.source', 'manual')
            ->assertJsonPath('attempt.job_snapshot.title', 'Support Engineer');
    }

    public function test_daily_limit_prevents_starting_a_sixth_attempt(): void
    {
        $user = User::factory()->create();
        JobAlert::create([
            'user_id' => $user->id,
            'keyword' => 'Laravel',
        ]);
        $job = JobListing::factory()->create([
            'title' => 'Laravel Developer',
        ]);

        foreach (range(1, 5) as $index) {
            AutoApplyAttempt::create([
                'user_id' => $user->id,
                'job_listing_id' => JobListing::factory()->create()->id,
                'status' => 'blocked',
                'source' => $index === 5 ? 'cron' : 'alert',
            ]);
        }

        Sanctum::actingAs($user);

        $this->postJson('/api/auto-apply/attempts', [
            'job_listing_id' => $job->id,
        ])->assertStatus(429);
    }

    public function test_jobs_published_before_an_alert_was_activated_are_not_queued(): void
    {
        $user = User::factory()->create();
        $alert = JobAlert::create([
            'user_id' => $user->id,
            'keyword' => 'Laravel',
        ]);
        $oldJob = JobListing::factory()->create([
            'title' => 'Laravel Developer',
            'created_at' => $alert->auto_apply_since->copy()->subMinute(),
        ]);

        Sanctum::actingAs($user);

        $this->getJson('/api/auto-apply/next')
            ->assertOk()
            ->assertJsonPath('job', null);

        $this->postJson('/api/auto-apply/attempts', [
            'job_listing_id' => $oldJob->id,
        ])->assertStatus(409);
    }
}
