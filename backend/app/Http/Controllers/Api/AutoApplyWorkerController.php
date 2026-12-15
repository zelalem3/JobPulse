<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AutoApplyAttempt;
use App\Models\JobListing;
use App\Models\User;
use App\Services\AutoApplyMatcher;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class AutoApplyWorkerController extends Controller
{
    private const DAILY_LIMIT = 5;

    private const SITE_HOSTS = [
        'linkedin' => ['linkedin.com'],
        'hahu' => ['hahu.jobs'],
        'ethiojobs' => ['ethiojobs.net', 'ethiojobs.org.et', 'ethiojobs.info'],
    ];

    public function claim(AutoApplyMatcher $matcher)
    {
        AutoApplyAttempt::query()
            ->where('source', 'cron')
            ->where('status', 'starting')
            ->where('created_at', '<', now()->subMinutes(30))
            ->update([
                'status' => 'failed',
                'message' => 'The scheduled worker did not report a result.',
                'completed_at' => now(),
            ]);

        $users = User::query()
            ->select(['id', 'name', 'email', 'role', 'auto_apply_enabled'])
            ->where('auto_apply_enabled', true)
            ->with(['profile:id,user_id,resume_path'])
            ->orderBy('id')
            ->get();

        foreach ($users as $user) {
            $resumePath = $user->profile?->resume_path;
            if (! $resumePath || ! $this->isOwnedResumePath($resumePath, $user->id)) {
                continue;
            }

            $alerts = $user->jobAlerts()->whereNotNull('auto_apply_since')->get();
            if ($alerts->isEmpty() || $this->attemptsToday($user) >= self::DAILY_LIMIT) {
                continue;
            }

            $jobs = $matcher->matchingJobs($user, $alerts)
                ->with('company')
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->lazy(50);

            foreach ($jobs as $job) {
                $site = $this->siteForUrl($job->url);
                if (! $site) {
                    continue;
                }

                $claim = DB::transaction(function () use ($user, $job, $alerts, $matcher, $site) {
                    $lockedUser = User::query()
                        ->select(['id', 'auto_apply_enabled'])
                        ->whereKey($user->id)
                        ->lockForUpdate()
                        ->firstOrFail();

                    if (
                        ! $lockedUser->auto_apply_enabled ||
                        $this->attemptsToday($user) >= self::DAILY_LIMIT ||
                        AutoApplyAttempt::query()
                            ->where('user_id', $user->id)
                            ->where('job_listing_id', $job->id)
                            ->exists() ||
                        ! JobListing::query()->whereKey($job->id)->where('is_active', true)->exists() ||
                        ! $matcher->matchesAnyAlert($job, $alerts)
                    ) {
                        return null;
                    }

                    $credential = $user->jobSiteCredentials()->where('site', $site)->first();
                    if (! $credential) {
                        return null;
                    }

                    $attempt = AutoApplyAttempt::create([
                        'user_id' => $user->id,
                        'job_listing_id' => $job->id,
                        'status' => 'starting',
                        'source' => 'cron',
                        'site' => $site,
                        'job_snapshot' => [
                            'title' => $job->title,
                            'company' => $job->company?->name,
                            'description' => $job->description,
                            'requirements' => $job->requirements,
                            'location' => $job->location,
                            'category' => $job->category,
                            'source' => $job->source,
                            'url' => $job->url,
                        ],
                    ]);

                    return compact('attempt', 'credential');
                });

                if (! $claim) {
                    continue;
                }

                $attempt = $claim['attempt'];
                $credential = $claim['credential'];
                $profile = $user->profile()->firstOrFail()->makeHidden(['resume_path'])->toArray();
                $profile['name'] = $user->name;
                $profile['email'] = $user->email;
                $profile['role'] = $user->role;
                $profile['skills'] = $user->skills()->pluck('name')->all();

                return response()->json([
                    'task' => [
                        'attempt_id' => $attempt->id,
                        'site' => $site,
                        'job' => [
                            'title' => $job->title,
                            'company' => $job->company?->name,
                            'description' => $job->description,
                            'requirements' => $job->requirements,
                            'location' => $job->location,
                            'category' => $job->category,
                            'url' => $job->url,
                        ],
                        'profile' => $profile,
                        'credential' => [
                            'login_identifier' => $credential->login_identifier,
                            'password' => $credential->password,
                        ],
                        'resume_path' => "/api/internal/auto-apply/attempts/{$attempt->id}/resume",
                    ],
                    'daily_limit' => self::DAILY_LIMIT,
                    'attempts_today' => $this->attemptsToday($user),
                ])->header('Cache-Control', 'no-store, private');
            }
        }

        return response()->json([
            'task' => null,
            'daily_limit' => self::DAILY_LIMIT,
        ]);
    }

    public function resume(AutoApplyAttempt $attempt)
    {
        abort_unless($attempt->source === 'cron' && $attempt->status === 'starting', 404);

        $path = $attempt->user?->profile?->resume_path;
        abort_unless(
            $path && $this->isOwnedResumePath($path, $attempt->user_id) && Storage::disk('resumes')->exists($path),
            404,
            'No CV is available for this application.',
        );

        $response = Storage::disk('resumes')->download(
            $path,
            'resume.'.pathinfo($path, PATHINFO_EXTENSION),
        );
        $response->headers->set('Cache-Control', 'no-store, private');

        return $response;
    }

    public function authorizeSubmission(AutoApplyAttempt $attempt, AutoApplyMatcher $matcher)
    {
        abort_unless($attempt->source === 'cron' && $attempt->status === 'starting', 404);

        $user = $attempt->user;
        $job = $attempt->job;
        $resumePath = $user?->profile?->resume_path;
        $eligible = $user?->auto_apply_enabled
            && $job?->is_active
            && $resumePath
            && $this->isOwnedResumePath($resumePath, $attempt->user_id)
            && Storage::disk('resumes')->exists($resumePath)
            && $user->jobSiteCredentials()->where('site', $attempt->site)->exists()
            && $this->attemptsToday($user, $attempt->id) < self::DAILY_LIMIT
            && $matcher->matchesAnyAlert(
                $job,
                $user->jobAlerts()->whereNotNull('auto_apply_since')->get(),
            );

        if (! $eligible) {
            return response()->json([
                'authorized' => false,
                'message' => 'This application is no longer enabled or eligible.',
            ], 409);
        }

        return response()->json(['authorized' => true])
            ->header('Cache-Control', 'no-store, private');
    }

    public function report(Request $request, AutoApplyAttempt $attempt)
    {
        abort_unless($attempt->source === 'cron' && $attempt->status === 'starting', 404);

        $validated = $request->validate([
            'status' => ['required', Rule::in(['blocked', 'failed', 'submitted', 'submitted_unverified'])],
            'site' => ['required', Rule::in(array_keys(self::SITE_HOSTS))],
            'message' => ['nullable', 'string', 'max:1000'],
        ]);

        abort_unless($validated['site'] === $attempt->site, 422, 'The reported site does not match this attempt.');

        $attempt->update([
            ...$validated,
            'completed_at' => now(),
        ]);

        return response()->json(['status' => $attempt->status]);
    }

    private function attemptsToday(User $user, ?int $exceptAttemptId = null): int
    {
        $query = AutoApplyAttempt::query()
            ->where('user_id', $user->id)
            ->whereIn('source', ['alert', 'cron'])
            ->where('created_at', '>=', now()->startOfDay());

        if ($exceptAttemptId !== null) {
            $query->where('id', '<>', $exceptAttemptId);
        }

        return $query->count();
    }

    private function siteForUrl(?string $url): ?string
    {
        $parts = parse_url($url ?? '');
        if (
            ! is_array($parts) ||
            strtolower($parts['scheme'] ?? '') !== 'https' ||
            empty($parts['host']) ||
            isset($parts['user']) ||
            isset($parts['pass']) ||
            (isset($parts['port']) && $parts['port'] !== 443)
        ) {
            return null;
        }

        $host = strtolower(rtrim($parts['host'], '.'));
        foreach (self::SITE_HOSTS as $site => $domains) {
            foreach ($domains as $domain) {
                if ($host === $domain || str_ends_with($host, '.'.$domain)) {
                    return $site;
                }
            }
        }

        return null;
    }

    private function isOwnedResumePath(string $path, int $userId): bool
    {
        $prefix = "resumes/{$userId}/";
        if (! str_starts_with($path, $prefix)) {
            return false;
        }

        $filename = substr($path, strlen($prefix));

        return $filename !== ''
            && basename($filename) === $filename
            && in_array(strtolower(pathinfo($filename, PATHINFO_EXTENSION)), ['pdf', 'doc', 'docx'], true);
    }
}
