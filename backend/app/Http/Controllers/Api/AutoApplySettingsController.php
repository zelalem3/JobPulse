<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\JobSiteCredential;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class AutoApplySettingsController extends Controller
{
    private const SITES = ['linkedin', 'hahu', 'ethiojobs'];

    public function show(Request $request)
    {
        $user = $request->user();

        return response()->json([
            'enabled' => (bool) $user->auto_apply_enabled,
            'credentials' => $this->credentialSummaries($user->jobSiteCredentials),
        ])->header('Cache-Control', 'no-store, private');
    }

    public function update(Request $request)
    {
        $validated = $request->validate([
            'enabled' => ['required', 'boolean'],
        ]);
        $userId = $request->user()->id;
        $result = DB::transaction(function () use ($validated, $userId) {
            $user = User::query()->whereKey($userId)->lockForUpdate()->firstOrFail();

            if ($validated['enabled']) {
                $configuredSites = $user->jobSiteCredentials()->pluck('site')->all();
                $missingSites = array_values(array_diff(self::SITES, $configuredSites));

                if ($missingSites !== []) {
                    return [
                        'error' => 'credentials',
                        'missing_sites' => $missingSites,
                    ];
                }

                $resumePath = $user->profile()->value('resume_path');
                if (! $this->isOwnedResumePath($resumePath, $user->id) || ! Storage::disk('resumes')->exists($resumePath)) {
                    return ['error' => 'resume'];
                }
            }

            $user->forceFill(['auto_apply_enabled' => $validated['enabled']])->save();

            return ['enabled' => (bool) $user->auto_apply_enabled];
        });

        if (($result['error'] ?? null) === 'credentials') {
            return response()->json([
                'message' => 'Save credentials for all supported job sites before enabling background auto-apply.',
                'missing_sites' => $result['missing_sites'],
            ], 422);
        }

        if (($result['error'] ?? null) === 'resume') {
            return response()->json([
                'message' => 'Upload a CV before enabling background auto-apply.',
            ], 422);
        }

        return response()->json($result);
    }

    public function storeCredential(Request $request, string $site)
    {
        abort_unless(in_array($site, self::SITES, true), 404);

        $validated = $request->validate([
            'login_identifier' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string', 'max:4096'],
        ]);

        $credential = $request->user()->jobSiteCredentials()->updateOrCreate(
            ['site' => $site],
            $validated,
        );

        return response()->json([
            'credential' => $this->credentialSummary($credential),
            'message' => 'Job-site credentials saved.',
        ])->header('Cache-Control', 'no-store, private');
    }

    public function deleteCredential(Request $request, string $site)
    {
        abort_unless(in_array($site, self::SITES, true), 404);

        $userId = $request->user()->id;

        DB::transaction(function () use ($userId, $site) {
            $user = User::query()->whereKey($userId)->lockForUpdate()->firstOrFail();
            $user->forceFill(['auto_apply_enabled' => false])->save();
            $user->jobSiteCredentials()->where('site', $site)->delete();
        });

        return response()->json([
            'enabled' => false,
            'message' => 'Credential removed and background auto-apply disabled.',
        ]);
    }

    private function credentialSummaries(iterable $credentials): array
    {
        return collect($credentials)
            ->map(fn (JobSiteCredential $credential) => $this->credentialSummary($credential))
            ->values()
            ->all();
    }

    private function credentialSummary(JobSiteCredential $credential): array
    {
        return [
            'site' => $credential->site,
            'login_identifier' => $credential->login_identifier,
            'configured' => true,
        ];
    }

    private function isOwnedResumePath(?string $path, int $userId): bool
    {
        $prefix = "resumes/{$userId}/";
        if (! $path || ! str_starts_with($path, $prefix)) {
            return false;
        }

        $filename = substr($path, strlen($prefix));

        return $filename !== ''
            && basename($filename) === $filename
            && in_array(strtolower(pathinfo($filename, PATHINFO_EXTENSION)), ['pdf', 'doc', 'docx'], true);
    }
}
