<?php

namespace Tests\Feature;

use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProfileApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_view_profile(): void
    {
        $user = User::factory()->create([
            'name'     => 'Zelalem',
            'location' => 'Addis Ababa',
        ]);
        $skill = Skill::factory()->create(['name' => 'Laravel']);
        $user->skills()->attach($skill);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/profile');

        $response->assertOk()
            ->assertJsonPath('name', 'Zelalem')
            ->assertJsonPath('location', 'Addis Ababa')
            ->assertJsonCount(1, 'skills')
            ->assertJsonMissingPath('password')
            ->assertJsonMissingPath('remember_token');
    }

    public function test_updating_name_does_not_touch_skills(): void
    {
        $user = User::factory()->create(['name' => 'Old Name']);
        $skill = Skill::factory()->create(['name' => 'Python']);
        $user->skills()->attach($skill);

        Sanctum::actingAs($user);

        $response = $this->putJson('/api/profile', [
            'name' => 'New Name',
        ]);

        $response->assertOk()
            ->assertJsonPath('message', 'Profile updated successfully.')
            ->assertJsonPath('user.name', 'New Name')
            ->assertJsonCount(1, 'user.skills'); // skills preserved in response

        // DB-level check (avoids null relation attribute)
        $this->assertEquals(1, $user->skills()->count());
        $this->assertTrue(
            $user->skills()->where('name', 'Python')->exists()
        );
    }

    public function test_updating_skills_replaces_the_list(): void
    {
        $user = User::factory()->create();
        $oldSkill = Skill::factory()->create(['name' => 'PHP']);
        $user->skills()->attach($oldSkill);

        Sanctum::actingAs($user);

        $response = $this->putJson('/api/profile', [
            'skills' => ['Laravel', 'React'],
        ]);

        $response->assertOk()
            ->assertJsonCount(2, 'user.skills');

        $this->assertEquals(2, $user->skills()->count());
        $this->assertTrue($user->skills()->where('name', 'Laravel')->exists());
        $this->assertTrue($user->skills()->where('name', 'React')->exists());
        $this->assertFalse($user->skills()->where('name', 'PHP')->exists());
    }

    public function test_user_can_update_phone_for_job_applications(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->putJson('/api/profile', [
            'phone' => '+251 911 234 567',
        ])->assertOk()
            ->assertJsonPath('user.profile.phone', '+251 911 234 567');
    }

    public function test_user_can_save_and_update_multiple_application_profile_entries(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->putJson('/api/profile', [
            'work_experience' => [
                ['job_title' => 'Engineer', 'company' => 'Acme'],
                ['job_title' => 'Developer', 'company' => 'Example'],
            ],
            'education' => [
                ['institution' => 'Example University', 'degree' => 'BSc'],
            ],
            'projects' => [
                ['project_name' => 'JobPulse', 'technologies' => ['Laravel', 'React']],
            ],
        ])->assertOk()
            ->assertJsonPath('user.profile.work_experience.0.job_title', 'Engineer')
            ->assertJsonPath('user.profile.work_experience.1.company', 'Example')
            ->assertJsonPath('user.profile.education.0.institution', 'Example University')
            ->assertJsonPath('user.profile.projects.0.technologies.1', 'React');

        $this->putJson('/api/profile', [
            'phone' => '+251 911 234 567',
        ])->assertOk();

        $this->getJson('/api/profile')
            ->assertOk()
            ->assertJsonCount(2, 'profile.work_experience')
            ->assertJsonPath('profile.education.0.degree', 'BSc')
            ->assertJsonPath('profile.projects.0.project_name', 'JobPulse');
    }

    public function test_nullable_preferred_lists_can_be_cleared(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->putJson('/api/profile', [
            'preferred_locations' => null,
            'employment_types' => null,
        ])->assertOk()
            ->assertJsonPath('user.profile.preferred_locations', [])
            ->assertJsonPath('user.profile.employment_types', []);
    }

    public function test_maximum_salary_cannot_be_lower_than_minimum_even_on_partial_update(): void
    {
        $user = User::factory()->create();
        $user->profile()->create([
            'expected_salary_min' => 50000,
            'expected_salary_max' => 80000,
        ]);
        Sanctum::actingAs($user);

        $this->putJson('/api/profile', [
            'expected_salary_max' => 40000,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('expected_salary_max');
    }

    public function test_user_can_update_password(): void
    {
        $user = User::factory()->create([
            'password' => bcrypt('password'),
        ]);

        Sanctum::actingAs($user);

        $response = $this->putJson('/api/profile/password', [
            'current_password'      => 'password',
            'password'              => 'new-password-123',
            'password_confirmation' => 'new-password-123',
        ]);

        $response->assertOk()
            ->assertJsonPath('message', 'Password updated successfully!');
    }

    public function test_guest_cannot_view_profile(): void
    {
        $this->getJson('/api/profile')
            ->assertUnauthorized();
    }

    public function test_user_can_upload_download_and_delete_their_cv(): void
    {
        Storage::fake('resumes');
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $upload = $this->postJson('/api/profile/resume', [
            'resume' => UploadedFile::fake()->create('resume.pdf', 100, 'application/pdf'),
        ]);

        $upload->assertOk()
            ->assertJsonPath('message', 'CV uploaded successfully.');

        $path = $upload->json('resume_path');
        Storage::disk('resumes')->assertExists($path);

        $this->get('/api/profile/resume')->assertOk();

        $this->deleteJson('/api/profile/resume')
            ->assertOk()
            ->assertJsonPath('message', 'CV removed successfully.');

        Storage::disk('resumes')->assertMissing($path);
        $this->assertNull($user->fresh()->profile->resume_path);
    }

    public function test_user_cannot_set_an_arbitrary_resume_path_in_profile_updates(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->putJson('/api/profile', [
            'resume_path' => 'resumes/another-user/cv.pdf',
        ])->assertUnprocessable();
    }

    public function test_user_cannot_download_another_users_cv(): void
    {
        Storage::fake('resumes');
        $owner = User::factory()->create();
        $owner->profile()->create([
            'resume_path' => "resumes/{$owner->id}/cv.pdf",
        ]);
        Storage::disk('resumes')->put(
            "resumes/{$owner->id}/cv.pdf",
            'private cv contents'
        );

        Sanctum::actingAs(User::factory()->create());

        $this->get('/api/profile/resume')->assertNotFound();
    }
}