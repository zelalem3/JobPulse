<?php

namespace App\Services;

use App\Models\JobAlert;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class AutoApplyMatcher
{
    public function matchingJobs(User $user, iterable $alerts): Builder
    {
        return JobListing::query()
            ->where('is_active', true)
            ->where(function (Builder $jobs) use ($alerts) {
                foreach ($alerts as $alert) {
                    if (! ($alert instanceof JobAlert)) {
                        continue;
                    }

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

    public function matchesAnyAlert(JobListing $job, iterable $alerts): bool
    {
        $text = mb_strtolower(implode(' ', array_filter([
            $job->title,
            $job->description,
            $job->requirements,
        ])));
        $location = mb_strtolower($job->location ?? '');
        $category = mb_strtolower($job->category ?? '');

        foreach ($alerts as $alert) {
            if (
                ! ($alert instanceof JobAlert) ||
                ! $job->created_at ||
                ! $alert->auto_apply_since ||
                $job->created_at->lt($alert->auto_apply_since)
            ) {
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
