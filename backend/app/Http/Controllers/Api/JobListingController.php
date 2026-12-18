<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\JobListing;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class JobListingController extends Controller
{
    /**
     * Display jobs with search, filtering, sorting and pagination.
     */
    public function index(Request $request)
    {
        $perPage = min((int) $request->input('per_page', 60), 100);

        $search = trim((string) $request->input('search', ''));
        $source = $request->input('source');
        $location = $request->input('location');
        $employmentType = $request->input('employment_type');
        $experienceLevel = $request->input('experience_level');
        $category = $request->input('category');
        $sort = $request->input('sort', 'newest');

        // Start query with active filter
        $query = JobListing::with([
            'skills',
            'company',
        ])->where('is_active', true);

        /*
        |--------------------------------------------------------------------------
        | Search
        |--------------------------------------------------------------------------
        */

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'ILIKE', "%{$search}%")
                    ->orWhere('location', 'ILIKE', "%{$search}%")
                    ->orWhere('description', 'ILIKE', "%{$search}%")
                    ->orWhere('requirements', 'ILIKE', "%{$search}%")
                    ->orWhere('responsibilities', 'ILIKE', "%{$search}%")
                    ->orWhere('category', 'ILIKE', "%{$search}%")
                    ->orWhereHas('company', function ($companyQuery) use ($search) {
                        $companyQuery->where(
                            'name',
                            'ILIKE',
                            "%{$search}%"
                        );
                    });
            });
        }

        /*
        |--------------------------------------------------------------------------
        | Source
        |--------------------------------------------------------------------------
        */

        if ($source) {
            $sources = array_filter(
                array_map('trim', explode(',', $source))
            );

            if (! empty($sources)) {
                $query->whereIn('source', $sources);
            }
        }

        /*
        |--------------------------------------------------------------------------
        | Location
        |--------------------------------------------------------------------------
        */

        if ($location) {
            $locations = array_filter(
                array_map('trim', explode(',', $location))
            );

            if (! empty($locations)) {
                $query->whereIn('location', $locations);
            }
        }

        /*
        |--------------------------------------------------------------------------
        | Employment Type
        |--------------------------------------------------------------------------
        */

        if ($employmentType) {
            $types = array_filter(
                array_map('trim', explode(',', $employmentType))
            );

            if (! empty($types)) {
                $query->whereIn('employment_type', $types);
            }
        }

        /*
        |--------------------------------------------------------------------------
        | Experience Level
        |--------------------------------------------------------------------------
        */

        if ($experienceLevel) {
            $levels = array_filter(
                array_map('trim', explode(',', $experienceLevel))
            );

            if (! empty($levels)) {
                $query->whereIn('experience_level', $levels);
            }
        }

        /*
        |--------------------------------------------------------------------------
        | Category
        |--------------------------------------------------------------------------
        */

        if ($category) {
            $categories = array_filter(
                array_map('trim', explode(',', $category))
            );

            if (! empty($categories)) {
                $expanded = [];
                $includeAllItCategories = false;
                foreach ($categories as $name) {
                    $canonical = JobListing::canonicalizeCategory($name);
                    $includeAllItCategories = $includeAllItCategories
                        || $canonical === 'Software Development';
                    $expanded = array_merge(
                        $expanded,
                        $canonical !== null
                            ? JobListing::categoryValuesFor($canonical)
                            : [$name]
                    );
                }
                $filterValues = array_values(array_unique(array_map('mb_strtolower', $expanded)));
                $query->where(function ($query) use ($filterValues, $includeAllItCategories) {
                    $query->whereIn(DB::raw('LOWER(TRIM(category))'), $filterValues);
                    if ($includeAllItCategories) {
                        $query->orWhereRaw("LOWER(TRIM(category)) LIKE 'it%'");
                    }
                });
            }
        }

        /*
        |--------------------------------------------------------------------------
        | Sorting
        |--------------------------------------------------------------------------
        */

        switch ($sort) {
            case 'oldest':
                $query->orderBy('posted_at', 'asc');
                break;

            case 'quality':
                $query->orderByDesc('quality_score');
                break;

            case 'deadline':
                $query->orderByRaw(
                    'deadline IS NULL, deadline ASC'
                );
                break;

            case 'newest':
            default:
                $query->orderByDesc('posted_at');
                break;
        }

        return response()->json(
            $query->paginate($perPage)
        );
    }

    /**
     * Return available filter options.
     */
    public function filters()
    {
        return response()->json([
            'sources' => JobListing::query()
                ->where('is_active', true)
                ->whereNotNull('source')
                ->where('source', '!=', '')
                ->distinct()
                ->orderBy('source')
                ->pluck('source')
                ->values(),

            'locations' => JobListing::query()
                ->where('is_active', true)
                ->whereNotNull('location')
                ->where('location', '!=', '')
                ->distinct()
                ->orderBy('location')
                ->pluck('location')
                ->values(),

            'employment_types' => JobListing::query()
                ->where('is_active', true)
                ->whereNotNull('employment_type')
                ->where('employment_type', '!=', '')
                ->distinct()
                ->orderBy('employment_type')
                ->pluck('employment_type')
                ->values(),

            'experience_levels' => JobListing::query()
                ->where('is_active', true)
                ->whereNotNull('experience_level')
                ->where('experience_level', '!=', '')
                ->distinct()
                ->orderBy('experience_level')
                ->pluck('experience_level')
                ->values(),

            'categories' => JobListing::query()
                ->where('is_active', true)
                ->whereNotNull('category')
                ->where('category', '!=', '')
                ->exists()
                    ? CategoryController::CATEGORIES
                    : [],
        ]);
    }

    /**
     * Display the specified job.
     */
    public function show(string $id)
    {
        $job = JobListing::with([
            'skills',
            'company',
        ])->where('is_active', true)->find($id);

        if (! $job) {
            return response()->json([
                'message' => 'Job not found.',
            ], 404);
        }

        return response()->json($job);
    }
}
