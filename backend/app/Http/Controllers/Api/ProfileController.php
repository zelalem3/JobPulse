<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Skill;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\Validation\Rules\Password;

class ProfileController extends Controller
{
    /**
     * Get the authenticated user's profile.
     */
    public function show(Request $request)
    {
        $user = $request->user();

        // Ensure the user has a profile row
        $user->profile()->firstOrCreate(
            ['user_id' => $user->id]
        );

        $user->load(['skills', 'profile']);

        return response()->json($user);
    }

    /**
     * Update the authenticated user's profile.
     */
    public function update(Request $request)
    {
        $user = $request->user();

        $validated = $request->validate([
            // User fields (only identity-related)
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => [
                'sometimes',
                'string',
                'email',
                'max:255',
                Rule::unique('users')->ignore($user->id),
            ],
            'role' => ['sometimes', 'nullable', 'string', 'max:255'],

            // Profile fields
            'headline' => ['sometimes', 'nullable', 'string', 'max:255'],
            'bio' => ['sometimes', 'nullable', 'string'],
            'experience_level' => ['sometimes', 'nullable', 'string', 'max:50'],
            'years_of_experience' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:60'],
            'location' => ['sometimes', 'nullable', 'string', 'max:255'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:50'],
            'work_preference' => ['sometimes', 'nullable', 'string', 'max:50'],
            'expected_salary_min' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'expected_salary_max' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'salary_currency' => ['sometimes', 'nullable', 'string', 'regex:/^[A-Za-z]{3}$/'],
            'salary_period' => ['sometimes', 'nullable', Rule::in(['yearly', 'monthly', 'hourly'])],
            'availability' => ['sometimes', 'nullable', 'string', 'max:100'],
            'notice_period' => ['sometimes', 'nullable', 'string', 'max:100'],
            'open_to_work' => ['sometimes', 'boolean'],
            'authorized_to_work' => ['sometimes', 'nullable', 'boolean'],
            'requires_sponsorship' => ['sometimes', 'nullable', 'boolean'],
            'willing_to_relocate' => ['sometimes', 'nullable', 'boolean'],
            'preferred_locations' => ['sometimes', 'nullable', 'array', 'max:10'],
            'preferred_locations.*' => ['string', 'max:255'],
            'employment_types' => ['sometimes', 'nullable', 'array', 'max:6'],
            'employment_types.*' => [
                'string',
                Rule::in(['full_time', 'part_time', 'contract', 'internship', 'temporary', 'freelance']),
            ],
            'cover_letter' => ['sometimes', 'nullable', 'string', 'max:8000'],
            'github_url' => ['sometimes', 'nullable', 'url', 'max:255'],
            'linkedin_url' => ['sometimes', 'nullable', 'url', 'max:255'],
            'portfolio_url' => ['sometimes', 'nullable', 'url', 'max:255'],
            'resume_path' => ['prohibited'],
            'work_experience' => ['sometimes', 'array', 'max:25'],
            'work_experience.*' => ['array:job_title,company,location,employment_type,start_date,end_date,is_current,description,achievements'],
            'work_experience.*.job_title' => ['nullable', 'string', 'max:255'],
            'work_experience.*.company' => ['nullable', 'string', 'max:255'],
            'work_experience.*.location' => ['nullable', 'string', 'max:255'],
            'work_experience.*.employment_type' => ['nullable', 'string', 'max:100'],
            'work_experience.*.start_date' => ['nullable', 'date_format:Y-m-d'],
            'work_experience.*.end_date' => ['nullable', 'date_format:Y-m-d'],
            'work_experience.*.is_current' => ['sometimes', 'boolean'],
            'work_experience.*.description' => ['nullable', 'string', 'max:5000'],
            'work_experience.*.achievements' => ['sometimes', 'array', 'max:20'],
            'work_experience.*.achievements.*' => ['string', 'max:500'],
            'education' => ['sometimes', 'array', 'max:20'],
            'education.*' => ['array:institution,degree,field_of_study,location,start_date,end_date,is_current,grade,description'],
            'education.*.institution' => ['nullable', 'string', 'max:255'],
            'education.*.degree' => ['nullable', 'string', 'max:255'],
            'education.*.field_of_study' => ['nullable', 'string', 'max:255'],
            'education.*.location' => ['nullable', 'string', 'max:255'],
            'education.*.start_date' => ['nullable', 'date_format:Y-m-d'],
            'education.*.end_date' => ['nullable', 'date_format:Y-m-d'],
            'education.*.is_current' => ['sometimes', 'boolean'],
            'education.*.grade' => ['nullable', 'string', 'max:100'],
            'education.*.description' => ['nullable', 'string', 'max:3000'],
            'projects' => ['sometimes', 'array', 'max:30'],
            'projects.*' => ['array:project_name,role,url,start_date,end_date,description,technologies'],
            'projects.*.project_name' => ['nullable', 'string', 'max:255'],
            'projects.*.role' => ['nullable', 'string', 'max:255'],
            'projects.*.url' => ['nullable', 'url', 'max:2048'],
            'projects.*.start_date' => ['nullable', 'date_format:Y-m-d'],
            'projects.*.end_date' => ['nullable', 'date_format:Y-m-d'],
            'projects.*.description' => ['nullable', 'string', 'max:5000'],
            'projects.*.technologies' => ['sometimes', 'array', 'max:30'],
            'projects.*.technologies.*' => ['string', 'max:100'],
            'certifications' => ['sometimes', 'array', 'max:30'],
            'certifications.*' => ['array:name,issuer,issue_date,expiry_date,credential_id,credential_url'],
            'certifications.*.name' => ['nullable', 'string', 'max:255'],
            'certifications.*.issuer' => ['nullable', 'string', 'max:255'],
            'certifications.*.issue_date' => ['nullable', 'date_format:Y-m-d'],
            'certifications.*.expiry_date' => ['nullable', 'date_format:Y-m-d'],
            'certifications.*.credential_id' => ['nullable', 'string', 'max:255'],
            'certifications.*.credential_url' => ['nullable', 'url', 'max:2048'],
            'languages' => ['sometimes', 'array', 'max:20'],
            'languages.*' => ['array:language,proficiency'],
            'languages.*.language' => ['nullable', 'string', 'max:100'],
            'languages.*.proficiency' => ['nullable', 'string', 'max:100'],
            // Skills (only touched when sent)
            'skills' => ['sometimes', 'nullable', 'array'],
            'skills.*' => ['string', 'max:255'],
        ]);

        $profile = $user->profile;
        $minimumSalary = array_key_exists('expected_salary_min', $validated)
            ? $validated['expected_salary_min']
            : $profile?->expected_salary_min;
        $maximumSalary = array_key_exists('expected_salary_max', $validated)
            ? $validated['expected_salary_max']
            : $profile?->expected_salary_max;

        if (
            (array_key_exists('expected_salary_min', $validated) ||
                array_key_exists('expected_salary_max', $validated)) &&
            $minimumSalary !== null &&
            $maximumSalary !== null &&
            $maximumSalary < $minimumSalary
        ) {
            throw ValidationException::withMessages([
                'expected_salary_max' => 'The maximum salary must be at least the minimum salary.',
            ]);
        }

        // 1. Update User fields (identity only)
        $user->fill([
            'name'  => $validated['name']  ?? $user->name,
            'email' => $validated['email'] ?? $user->email,
            'role'  => $validated['role']  ?? $user->role,
        ]);

        if ($user->isDirty('email')) {
            $user->email_verified_at = null;
        }

        $user->save();

        // 2. Update or create Profile
        $profileData = collect($validated)->only([
            'headline',
            'bio',
            'experience_level',
            'years_of_experience',
            'location',
            'phone',
            'work_preference',
            'expected_salary_min',
            'expected_salary_max',
            'salary_currency',
            'salary_period',
            'availability',
            'notice_period',
            'open_to_work',
            'authorized_to_work',
            'requires_sponsorship',
            'willing_to_relocate',
            'preferred_locations',
            'employment_types',
            'cover_letter',
            'work_experience',
            'education',
            'projects',
            'certifications',
            'languages',
            'github_url',
            'linkedin_url',
            'portfolio_url',
        ])->toArray();

        foreach ([
            'work_experience' => 'job_title',
            'education' => 'institution',
            'projects' => 'project_name',
            'certifications' => 'name',
            'languages' => 'language',
        ] as $collection => $primaryField) {
            if (array_key_exists($collection, $profileData)) {
                $profileData[$collection] = $this->cleanProfileEntries(
                    $profileData[$collection],
                    $primaryField
                );
            }
        }

        foreach (['preferred_locations', 'employment_types'] as $listField) {
            if (array_key_exists($listField, $profileData)) {
                $profileData[$listField] = array_values(array_unique(array_filter(
                    array_map('trim', $profileData[$listField] ?? []),
                    fn (string $value) => $value !== ''
                )));
            }
        }

        if (isset($profileData['salary_currency'])) {
            $profileData['salary_currency'] = strtoupper($profileData['salary_currency']);
        }

        $user->profile()->updateOrCreate(
            ['user_id' => $user->id],
            $profileData
        );

        // 3. Skills (only if the frontend sent the "skills" key)
        if ($request->has('skills')) {
            $skillIds = [];

            foreach ($request->input('skills', []) as $skillName) {
                $skillName = trim($skillName);

                if ($skillName === '') {
                    continue;
                }

                $skill = Skill::firstOrCreate(['name' => $skillName]);
                $skillIds[] = $skill->id;
            }

            $user->skills()->sync($skillIds);
        }

        // 4. Clear recommendation cache
        Cache::forget(
            "job_recommendations:{$user->id}:" . now()->toDateString() . ":10"
        );

        // 5. Return fresh data
        $user->refresh();
        $user->load(['skills', 'profile']);

        return response()->json([
            'message' => 'Profile updated successfully.',
            'user' => $user,
        ], 200);
    }

    /**
     * Update the authenticated user's password.
     */
    public function updatePassword(Request $request)
    {
        $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);

        $request->user()->update([
            'password' => Hash::make($request->password),
        ]);

        return response()->json([
            'message' => 'Password updated successfully!',
        ], 200);
    }

    /**
     * Store the authenticated user's private CV.
     */
    public function uploadResume(Request $request)
    {
        $validated = $request->validate([
            'resume' => ['required', 'file', 'mimes:pdf,doc,docx', 'max:5120'],
        ]);

        $user = $request->user();
        $profile = $user->profile()->firstOrCreate(['user_id' => $user->id]);
        $file = $validated['resume'];
        $extension = strtolower($file->getClientOriginalExtension());
        $path = $file->storeAs(
            "resumes/{$user->id}",
            Str::uuid() . '.' . $extension,
            'resumes'
        );

        if ($path === false) {
            abort(500, 'The CV could not be stored.');
        }

        $previousPath = $profile->resume_path;
        $profile->resume_path = $path;
        $profile->save();

        if ($this->isOwnedResumePath($previousPath, $user->id)) {
            Storage::disk('resumes')->delete($previousPath);
        }

        return response()->json([
            'message' => 'CV uploaded successfully.',
            'resume_path' => $path,
        ]);
    }

    /**
     * Download the authenticated user's private CV.
     */
    public function downloadResume(Request $request)
    {
        $user = $request->user();
        $path = $user->profile?->resume_path;

        if (
            !$this->isOwnedResumePath($path, $user->id) ||
            !Storage::disk('resumes')->exists($path)
        ) {
            abort(404, 'No CV is available.');
        }

        return Storage::disk('resumes')->download($path, 'resume.' . pathinfo($path, PATHINFO_EXTENSION));
    }

    /**
     * Remove the authenticated user's private CV.
     */
    public function deleteResume(Request $request)
    {
        $user = $request->user();
        $profile = $user->profile;
        $path = $profile?->resume_path;

        if (!$this->isOwnedResumePath($path, $user->id)) {
            abort(404, 'No CV is available.');
        }

        if (!Storage::disk('resumes')->delete($path)) {
            abort(500, 'The CV could not be removed.');
        }

        $profile->resume_path = null;
        $profile->save();
        $user->forceFill(['auto_apply_enabled' => false])->save();

        return response()->json([
            'message' => 'CV removed successfully. Background auto-apply has been disabled.',
        ]);
    }

    private function isOwnedResumePath(?string $path, int $userId): bool
    {
        $prefix = "resumes/{$userId}/";
        if (!$path || !str_starts_with($path, $prefix)) {
            return false;
        }

        $filename = substr($path, strlen($prefix));
        return $filename !== '' &&
            basename($filename) === $filename &&
            in_array(strtolower(pathinfo($filename, PATHINFO_EXTENSION)), ['pdf', 'doc', 'docx'], true);
    }

    private function cleanProfileEntries(array $entries, string $primaryField): array
    {
        return array_values(array_filter(array_map(function (array $entry) {
            foreach ($entry as $key => $value) {
                if (is_string($value)) {
                    $entry[$key] = trim($value);
                } elseif (is_array($value)) {
                    $entry[$key] = array_values(array_filter(
                        array_map(
                            fn ($item) => is_string($item) ? trim($item) : $item,
                            $value
                        ),
                        fn ($item) => $item !== ''
                    ));
                }
            }

            return $entry;
        }, $entries), fn (array $entry) => ($entry[$primaryField] ?? '') !== ''));
    }
}