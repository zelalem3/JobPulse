<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Auth\ApiRegisterController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Api\JobListingController;
use App\Http\Controllers\Api\JobSearchController;
use App\Http\Controllers\Api\SaveJobController; 
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\AlertController;
use Illuminate\Support\Facades\Mail;
use App\Http\Controllers\Api\RecommendationController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\SearchController;
use App\Http\Controllers\Api\TelegramWebhookController;
use App\Http\Controllers\Api\TelegramController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\AutoApplyController;
use App\Http\Controllers\Api\AutoApplySettingsController;
use App\Http\Controllers\Api\AutoApplyWorkerController;
use App\Http\Middleware\AuthenticateAutoApplyWorker;
use App\Http\Controllers\Api\ContactController;

Route::middleware('auth:sanctum')->group(function () {

    // Profile
    Route::get('profile', [ProfileController::class, 'show']);
    Route::put('profile', [ProfileController::class, 'update']);
    Route::put('/profile/password', [ProfileController::class, 'updatePassword']);
    Route::post('/profile/resume', [ProfileController::class, 'uploadResume']);
    Route::get('/profile/resume', [ProfileController::class, 'downloadResume']);
    Route::delete('/profile/resume', [ProfileController::class, 'deleteResume']);

    // Job Search
    Route::get('/jobs/search', [JobSearchController::class, 'search']);

    // Job Filters
    Route::get('/jobs/filters', [JobListingController::class, 'filters']);

    // Categories
    Route::get('/categories', [CategoryController::class, 'index']);
    Route::get('/categories/{category}', [CategoryController::class, 'jobs']);
    Route::get('/categories/{category}/jobs', [CategoryController::class, 'jobs']);

    // Telegram
    Route::post('/telegram/connect', [TelegramController::class, 'connect']);
    Route::delete('/telegram/disconnect', [TelegramController::class, 'disconnect']);
    Route::get('/telegram/status', [TelegramController::class, 'status']);

    // Dashboard
    Route::get('/dashboard/stats', [DashboardController::class, 'stats']);
    Route::get('/dashboard/graph', [DashboardController::class, 'graph']);
    Route::get('/dashboard/skills', [DashboardController::class, 'skills']);
    Route::get('/dashboard/topcompanies', [DashboardController::class, 'topcompanies']);

    // Saved Jobs
    Route::get('savedjobs', [SaveJobController::class, 'index']);
    Route::post('savejob/{id}', [SaveJobController::class, 'store']);
    Route::delete('savejob/{id}', [SaveJobController::class, 'destroy']);

    // Alerts
    Route::get('alerts', [AlertController::class, 'index']);
    Route::post('alerts', [AlertController::class, 'store']);
    Route::delete('alerts/{id}', [AlertController::class, 'destroy']);

    // Recommendations
    Route::get('/recommendations', [RecommendationController::class, 'index']);

    // Job Alerts
    Route::get('job-alerts', [AlertController::class, 'index']);
    Route::post('job-alerts', [AlertController::class, 'create']);
    Route::put('job-alerts/{id}', [AlertController::class, 'update']);
    Route::delete('job-alerts/{id}', [AlertController::class, 'destroy']);

    // Alert-triggered auto-apply
    Route::get('auto-apply/settings', [AutoApplySettingsController::class, 'show']);
    Route::put('auto-apply/settings', [AutoApplySettingsController::class, 'update']);
    Route::put('auto-apply/credentials/{site}', [AutoApplySettingsController::class, 'storeCredential']);
    Route::delete('auto-apply/credentials/{site}', [AutoApplySettingsController::class, 'deleteCredential']);
    Route::get('auto-apply/next', [AutoApplyController::class, 'next']);
    Route::get('auto-apply/attempts', [AutoApplyController::class, 'index']);
    Route::post('auto-apply/attempts', [AutoApplyController::class, 'start']);
    Route::post('auto-apply/manual-attempts', [AutoApplyController::class, 'startManual']);
    Route::post('auto-apply/inspect-page', [AutoApplyController::class, 'inspectPage'])
        ->middleware('throttle:10,1');
    Route::post('auto-apply/attempts/{attempt}/result', [AutoApplyController::class, 'report']);

    // Job Recommendation
    Route::get(
        '/job/recommendation/{job}',
        [RecommendationController::class, 'getRecommendation']
    );

    
});

Route::post('/contact', [ContactController::class, 'store'])
    ->middleware('throttle:3,1');


Route::prefix('internal/auto-apply')
    ->middleware([AuthenticateAutoApplyWorker::class, 'throttle:150,1'])
    ->group(function () {
        Route::post('/claim', [AutoApplyWorkerController::class, 'claim']);
        Route::post('/attempts/{attempt}/authorize', [AutoApplyWorkerController::class, 'authorizeSubmission']);
        Route::get('/attempts/{attempt}/resume', [AutoApplyWorkerController::class, 'resume']);
        Route::post('/attempts/{attempt}/result', [AutoApplyWorkerController::class, 'report']);
    });


/*
|--------------------------------------------------------------------------
| Public Job Routes
|--------------------------------------------------------------------------
*/

Route::post('/auth/login', [LoginController::class, 'login']);
Route::post('/auth/register', [ApiRegisterController::class, 'register']);
Route::get('/jobs/filters', [JobListingController::class, 'filters']);
Route::get('/jobs/search', [JobSearchController::class, 'search']);
// Categories
Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/categories/{category}', [CategoryController::class, 'jobs']);
Route::get('/categories/{category}/jobs', [CategoryController::class, 'jobs']);

Route::apiResource('jobs', JobListingController::class)
    ->only(['index', 'show']);

Route::get('/trigger-daily-recommendations', function (Request $request) {
    if ($request->query('token') !== env('CRON_SECRET_TOKEN')) {
        return response()->json(['error' => 'Unauthorized'], 401);
    }

    Artisan::call('recommendations:send');

    return response()->json([
        'status' => 'Recommendation emails triggered successfully!',
        'output' => Artisan::output()
    ]);
});
Route::post('/telegram/webhook', [TelegramWebhookController::class, 'handle']);

Route::get('/ping', function () {
    return response()->json(['status' => 'alive']);
});
Route::get('/prugejobs', function (Request $request) {
    if ($request->query('token') !== env('CRON_SECRET_TOKEN')) {
        return response()->json(['error' => 'Unauthorized'], 401);
    }
    
    Artisan::call('jobs:purge-old');

    return response()->json([
        'status' => 'Old Jobs Purged',
        'output' => Artisan::output(),
    ]);
});


Route::get('/cron/run', function (\Illuminate\Http\Request $request) {
    $secretToken = config('services.cron.token', env('CRON_SECRET_TOKEN'));

    if ($secretToken && $request->query('token') !== $secretToken) {
        return response()->json(['error' => 'Unauthorized'], 401);
    }

    Artisan::call('job-alerts:send');
    Artisan::call('queue:work', ['--stop-when-empty' => true, '--max-time' => 50]);

    return response()->json([
        'status'  => 'success',
        'message' => 'Done.',
    ]);
});   