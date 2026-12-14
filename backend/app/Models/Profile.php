<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Profile extends Model
{
    use HasFactory;

    protected $table = 'profiles'; 

    protected $fillable = [
        'user_id',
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
        'resume_path',
    ];

    protected $casts = [
        'open_to_work' => 'boolean',
        'authorized_to_work' => 'boolean',
        'requires_sponsorship' => 'boolean',
        'willing_to_relocate' => 'boolean',
        'years_of_experience' => 'integer',
        'expected_salary_min' => 'integer',
        'expected_salary_max' => 'integer',
        'preferred_locations' => 'array',
        'employment_types' => 'array',
        'work_experience' => 'array',
        'education' => 'array',
        'projects' => 'array',
        'certifications' => 'array',
        'languages' => 'array',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}