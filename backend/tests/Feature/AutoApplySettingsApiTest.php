<?php

namespace Tests\Feature;

use App\Models\JobSiteCredential;
use App\Models\JobAlert;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AutoApplySettingsApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['app.key' => 'base64:'.base64_encode(str_repeat('a', 32))]);
    }

    public function test_credentials_are_encrypted_and_never_returned_by_the_settings_api(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->putJson('/api/auto-apply/credentials/linkedin', [
            'login_identifier' => 'candidate@example.com',
            'password' => 'site-password',
        ])->assertOk()
            ->assertJsonPath('credential.site', 'linkedin')
            ->assertJsonMissing(['password' => 'site-password']);

        $storedPassword = DB::table('job_site_credentials')
            ->where('user_id', $user->id)
            ->value('password');

        $this->assertNotSame('site-password', $storedPassword);
        $this->assertSame(
            'site-password',
            JobSiteCredential::query()->where('user_id', $user->id)->firstOrFail()->password,
        );

        $this->getJson('/api/auto-apply/settings')
            ->assertOk()
            ->assertJsonPath('enabled', false)
            ->assertJsonPath('credentials.0.login_identifier', 'candidate@example.com')
            ->assertJsonMissing(['password' => 'site-password']);
    }

    public function test_background_auto_apply_requires_all_credentials_and_a_resume(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->putJson('/api/auto-apply/settings', ['enabled' => true])
            ->assertUnprocessable()
            ->assertJsonPath('missing_sites.0', 'linkedin');

        foreach (['linkedin', 'hahu', 'ethiojobs'] as $site) {
            $this->putJson("/api/auto-apply/credentials/{$site}", [
                'login_identifier' => "{$site}@example.com",
                'password' => 'site-password',
            ])->assertOk();
        }

        $this->putJson('/api/auto-apply/settings', ['enabled' => true])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Upload a CV before enabling background auto-apply.');

        Storage::fake('resumes');
        $resumePath = "resumes/{$user->id}/resume.pdf";
        Storage::disk('resumes')->put($resumePath, 'private cv');
        $user->profile()->create(['resume_path' => $resumePath]);

        $this->putJson('/api/auto-apply/settings', ['enabled' => true])
            ->assertOk()
            ->assertJsonPath('enabled', true);

        $this->deleteJson('/api/auto-apply/credentials/hahu')
            ->assertOk()
            ->assertJsonPath('enabled', false);
    }

    public function test_worker_api_requires_the_configured_bearer_token(): void
    {
        config(['services.auto_apply.worker_token' => 'test-worker-token']);

        $this->postJson('/api/internal/auto-apply/claim')->assertUnauthorized();

        $this->withToken('test-worker-token')
            ->postJson('/api/internal/auto-apply/claim')
            ->assertOk()
            ->assertJsonPath('task', null);
    }

    public function test_worker_claims_only_eligible_jobs_and_records_the_result(): void
    {
        config(['services.auto_apply.worker_token' => 'test-worker-token']);
        Storage::fake('resumes');

        $user = User::factory()->create(['auto_apply_enabled' => true]);
        $resumePath = "resumes/{$user->id}/resume.pdf";
        Storage::disk('resumes')->put($resumePath, 'private cv');
        $user->profile()->create(['resume_path' => $resumePath]);
        JobAlert::create([
            'user_id' => $user->id,
            'keyword' => 'Laravel',
        ]);
        foreach (['linkedin', 'hahu', 'ethiojobs'] as $site) {
            $user->jobSiteCredentials()->create([
                'site' => $site,
                'login_identifier' => "{$site}@example.com",
                'password' => 'site-password',
            ]);
        }

        $job = JobListing::factory()->create([
            'title' => 'Laravel Developer',
            'url' => 'https://www.linkedin.com/jobs/view/123',
        ]);
        JobListing::factory()->create([
            'title' => 'Laravel Developer',
            'url' => 'https://linkedin.com.example.org/jobs/view/456',
            'created_at' => now()->addMinute(),
        ]);

        $response = $this->withToken('test-worker-token')
            ->postJson('/api/internal/auto-apply/claim')
            ->assertOk()
            ->assertJsonPath('task.site', 'linkedin')
            ->assertJsonPath('task.job.title', 'Laravel Developer')
            ->assertJsonPath('task.credential.password', 'site-password');

        $attemptId = $response->json('task.attempt_id');
        $this->assertSame(
            "/api/internal/auto-apply/attempts/{$attemptId}/resume",
            $response->json('task.resume_path'),
        );
        $this->withToken('test-worker-token')
            ->getJson("/api/internal/auto-apply/attempts/{$attemptId}/resume")
            ->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private');

        $this->assertDatabaseHas('auto_apply_attempts', [
            'id' => $attemptId,
            'user_id' => $user->id,
            'job_listing_id' => $job->id,
            'source' => 'cron',
            'status' => 'starting',
        ]);

        $this->withToken('test-worker-token')
            ->postJson("/api/internal/auto-apply/attempts/{$attemptId}/authorize")
            ->assertOk()
            ->assertJsonPath('authorized', true);

        $user->forceFill(['auto_apply_enabled' => false])->save();
        $this->withToken('test-worker-token')
            ->postJson("/api/internal/auto-apply/attempts/{$attemptId}/authorize")
            ->assertStatus(409)
            ->assertJsonPath('authorized', false);

        $this->withToken('test-worker-token')
            ->postJson("/api/internal/auto-apply/attempts/{$attemptId}/result", [
                'status' => 'blocked',
                'site' => 'linkedin',
                'message' => 'Manual verification is required.',
            ])
            ->assertOk()
            ->assertJsonPath('status', 'blocked');
    }
}
