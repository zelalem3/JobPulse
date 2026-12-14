<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AutoApplyAttempt extends Model
{
    protected $fillable = [
        'user_id',
        'job_listing_id',
        'status',
        'source',
        'site',
        'message',
        'job_snapshot',
        'filled_fields',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'job_snapshot' => 'array',
            'filled_fields' => 'array',
            'completed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function job(): BelongsTo
    {
        return $this->belongsTo(JobListing::class, 'job_listing_id');
    }
}
