<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AutoApplyAttempt;
use App\Models\JobListing;
use App\Models\User;
use App\Services\JobApplicationPageInspector;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use RuntimeException;

class AutoApplyController extends Controller
{
    private const DAILY_LIMIT = 5;

    public function inspectPage(Request $request, JobApplicationPageInspector $inspector)
    {
        $validated = $request->validate([
            'page' => ['required', 'array:title,text,controls,fields,forms'],
            'page.title' => ['nullable', 'string', 'max:200'],
            'page.text' => ['required', 'string', 'max:7000'],
            'page.controls' => ['present', 'array', 'max:100'],
            'page.controls.*' => ['required', 'array:id,label,tag,disabled,target_blank,form_id'],
            'page.controls.*.id' => ['required', 'string', 'regex:/^control-\d+$/'],
            'page.controls.*.label' => ['required', 'string', 'max:200'],
            'page.controls.*.tag' => ['required', 'string', 'max:20'],
            'page.controls.*.disabled' => ['required', 'boolean'],
            'page.controls.*.target_blank' => ['required', 'boolean'],
            'page.controls.*.form_id' => ['nullable', 'string', 'regex:/^form-\d+$/'],
            'page.fields' => ['present', 'array', 'max:80'],
            'page.fields.*' => ['required', 'array:id,form_id,label,type,required'],
            'page.fields.*.id' => ['required', 'string', 'regex:/^field-\d+$/'],
            'page.fields.*.form_id' => ['nullable', 'string', 'regex:/^form-\d+$/'],
            'page.fields.*.label' => ['required', 'string', 'max:200'],
            'page.fields.*.type' => ['required', 'string', 'max:40'],
            'page.fields.*.required' => ['required', 'boolean'],
            'page.forms' => ['present', 'array', 'max:20'],
            'page.forms.*' => ['required', 'array:id,field_ids'],
            'page.forms.*.id' => ['required', 'string', 'regex:/^form-\d+$/'],
            'page.forms.*.field_ids' => ['present', 'array', 'max:80'],
            'page.forms.*.field_ids.*' => ['required', 'string', 'regex:/^field-\d+$/'],
        ]);

        if (! config('services.openai.api_key')) {
            return response()->json([
                'message' => 'AI page inspection is not configured on the JobPulse server.',
            ], 503);
        }

        try {
            return response()->json([
                'analysis' => $inspector->inspect($validated['page']),
            ]);
        } catch (RuntimeException $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
            ], 502);
        }
    }

    public function next(Request $request)
    {
        $user = $request->user();
        $attemptsToday = $this->attemptsToday($user);

        if ($attemptsToday >= self::DAILY_LIMIT) {
            return response()->json([
                'job' => null,
                'daily_limit' => self::DAILY_LIMIT,
                'attempts_today' => $attemptsToday,
            ]);
        }

        $alerts = $user->jobAlerts()
            ->whereNotNull('auto_apply_since')
            ->get();

        if ($alerts->isEmpty()) {
            return response()->json([
                'job' => null,
                'daily_limit' => self::DAILY_LIMIT,
                'attempts_today' => $attemptsToday,
            ]);
        }

        $job = $this->matchingJobs($user, $alerts)
            ->with('company')
            ->orderByDesc('created_at')
            ->first();

        return response()->json([
            'job' => $job,
            'daily_limit' => self::DAILY_LIMIT,
            'attempts_today' => $attemptsToday,
        ]);
    }

    public function index(Request $request)
    {
        return AutoApplyAttempt::query()
            ->where('user_id', $request->user()->id)
            ->with([
                'job:id,company_id,title,description,location',
                'job.company:id,name',
            ])
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function start(Request $request)
    {
        return $this->startAttempt($request, false);
    }

    public function startManual(Request $request)
    {
        return $this->startAttempt($request, true);
    }

    private function startAttempt(Request $request, bool $manual)
    {
        $validated = $request->validate([
            'job_listing_id' => ['required', 'integer', 'exists:job_listings,id'],
        ]);
        $user = $request->user();

        $result = DB::transaction(function () use ($user, $validated, $manual) {
            User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

            if (! $manual && $this->attemptsToday($user) >= self::DAILY_LIMIT) {
                return ['error' => 'daily_limit'];
            }

            if (AutoApplyAttempt::query()
                ->where('user_id', $user->id)
                ->where('job_listing_id', $validated['job_listing_id'])
                ->exists()) {
                return ['error' => 'already_attempted'];
            }

            $job = JobListing::query()
                ->with('company')
                ->where('is_active', true)
                ->find($validated['job_listing_id']);

            if (! $job) {
                return ['error' => 'job_unavailable'];
            }

            if (! $manual) {
                $alerts = $user->jobAlerts()
                    ->whereNotNull('auto_apply_since')
                    ->get();

                if (! $this->matchesAnyAlert($job, $alerts)) {
                    return ['error' => 'no_longer_matches'];
                }
            }

            $attempt = AutoApplyAttempt::create([
                'user_id' => $user->id,
                'job_listing_id' => $job->id,
                'status' => 'starting',
                'source' => $manual ? 'manual' : 'alert',
                'job_snapshot' => $this->jobSnapshot($job),
            ]);

            return ['attempt' => $attempt, 'job' => $job];
        });

        if (isset($result['error'])) {
            $status = $result['error'] === 'daily_limit' ? 429 : 409;

            return response()->json([
                'message' => match ($result['error']) {
                    'daily_limit' => 'The daily auto-apply limit has been reached.',
                    'already_attempted' => 'An application was already attempted for this job.',
                    'job_unavailable' => 'This job is no longer available.',
                    default => 'This job no longer matches an active alert.',
                },
            ], $status);
        }

        return response()->json($result, 201);
    }

    private function jobSnapshot(JobListing $job): array
    {
        return [
            'title' => $job->title,
            'company' => $job->company?->name,
            'description' => $job->description,
            'location' => $job->location,
            'source' => $job->source,
            'url' => $job->url,
        ];
    }

    public function report(Request $request, AutoApplyAttempt $attempt)
    {
        abort_unless($attempt->user_id === $request->user()->id, 404);

        $validated = $request->validate([
            'status' => [
                'required',
                Rule::in(['blocked', 'failed', 'submitted', 'submitted_unverified']),
            ],
            'site' => ['nullable', 'string', 'max:255'],
            'message' => ['nullable', 'string', 'max:2000'],
            'filled_fields' => ['sometimes', 'array', 'max:100'],
            'filled_fields.*' => ['required', 'array:label,name,value'],
            'filled_fields.*.label' => ['required', 'string', 'max:255'],
            'filled_fields.*.name' => ['nullable', 'string', 'max:255'],
            'filled_fields.*.value' => ['required', 'string', 'max:30000'],
        ]);

        if (in_array($attempt->status, ['submitted', 'submitted_unverified'], true)) {
            return response()->json([
                'message' => 'This application result has already been recorded.',
            ], 409);
        }

        $attempt->update([
            ...$validated,
            'completed_at' => now(),
        ]);

        return response()->json(['attempt' => $attempt->refresh()]);
    }

    private function attemptsToday(User $user): int
    {
        return AutoApplyAttempt::query()
            ->where('user_id', $user->id)
            ->where('source', 'alert')
            ->where('created_at', '>=', now()->startOfDay())
            ->count();
    }

    private function matchingJobs(User $user, $alerts): Builder
    {
        return JobListing::query()
            ->where('is_active', true)
            ->where(function (Builder $jobs) use ($alerts) {
                foreach ($alerts as $alert) {
                    $jobs->orWhere(function (Builder $match) use ($alert) {
                        $match->where('created_at', '>=', $alert->auto_apply_since)
                            ->where(function (Builder $text) use ($alert) {
                                $keyword = '%'.mb_strtolower(trim($alert->keyword)).'%';
                                $text->whereRaw('LOWER(COALESCE(title, \'\')) LIKE ?', [$keyword])
                                    ->orWhereRaw('LOWER(COALESCE(description, \'\')) LIKE ?', [$keyword])
                                    ->orWhereRaw('LOWER(COALESCE(requirements, \'\')) LIKE ?', [$keyword]);
                            });

                        if ($alert->location) {
                            $location = mb_strtolower(trim($alert->location));
                            $match->whereRaw('LOWER(COALESCE(location, \'\')) LIKE ?', [
                                '%'.$location.'%',
                            ]);
                        }

                        if ($alert->category) {
                            $match->whereRaw('LOWER(COALESCE(category, \'\')) LIKE ?', [
                                '%'.mb_strtolower(trim($alert->category)).'%',
                            ]);
                        }
                    });
                }
            })
            ->whereDoesntHave('autoApplyAttempts', function (Builder $attempts) use ($user) {
                $attempts->where('user_id', $user->id);
            });
    }

    private function matchesAnyAlert(JobListing $job, $alerts): bool
    {
        $text = mb_strtolower(implode(' ', array_filter([
            $job->title,
            $job->description,
            $job->requirements,
        ])));
        $location = mb_strtolower($job->location ?? '');
        $category = mb_strtolower($job->category ?? '');

        foreach ($alerts as $alert) {
            if (! $job->created_at || $job->created_at->lt($alert->auto_apply_since)) {
                continue;
            }

            $keyword = mb_strtolower(trim($alert->keyword));
            if ($keyword === '' || ! str_contains($text, $keyword)) {
                continue;
            }

            if ($alert->location) {
                $alertLocation = mb_strtolower(trim($alert->location));
                if (! str_contains($location, $alertLocation)) {
                    continue;
                }
            }

            if ($alert->category && ! str_contains($category, mb_strtolower(trim($alert->category)))) {
                continue;
            }

            return true;
        }

        return false;
    }
}
