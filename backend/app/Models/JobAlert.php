<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class JobAlert extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'keyword',
        'location',
        'category',
        'email_enabled',
        'telegram_enabled',
        'last_checked_at',
        'auto_apply_since',
    ];

    protected $casts = [
        'email_enabled' => 'boolean',
        'telegram_enabled' => 'boolean',
        'last_checked_at' => 'datetime',
        'auto_apply_since' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (JobAlert $alert) {
            $alert->auto_apply_since ??= now();
        });
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
    public function deliveries()
    {
        return $this->hasMany(JobAlertDelivery::class, 'job_alert_id');
    }

}