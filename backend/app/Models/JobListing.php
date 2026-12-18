<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class JobListing extends Model
{
    use HasFactory;

    public const LEGACY_IT_CATEGORIES = [
        'IT',
        'ICT',
        'IT & Telecom',
        'IT & Software',
        'IT & Professional',
        'IT, Computer Science and Software Engineering',
        'Information Technology',
        'Information Systems',
        'Computer Science',
        'Software Engineering',
        'Data & AI',
        'Cybersecurity',
        'Networking',
        'Telecommunications & Tech',
    ];

    protected $table = 'job_listings';

    protected $fillable = [
        'company_id',
        'title',
        'location',
        'requirements',
        'description',
        'employment_type',
        'experience_level',
        'salary',
        'category',
        'deadline',
        'posted_at',
        'source',
        'url',
        'responsibilities',
        'is_active',
        'quality_score',
    ];

    protected function casts(): array
    {
        return [
            'deadline' => 'date',
            'posted_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    public function getCategoryAttribute(?string $value): ?string
    {
        return self::canonicalizeCategory($value);
    }

    public static function canonicalizeCategory(?string $category): ?string
    {
        if ($category === null) {
            return null;
        }

        $normalized = mb_strtolower(trim($category));
        $legacyCategories = array_map('mb_strtolower', self::LEGACY_IT_CATEGORIES);

        if (
            in_array($normalized, $legacyCategories, true)
            || preg_match('/^it(?:\\b|[-, &])/i', trim($category))
        ) {
            return 'Software Development';
        }

        return $category;
    }

    public function company()
    {
        return $this->belongsTo(Company::class);
    }

    public function skills()
    {
        return $this->belongsToMany(
            Skill::class,
            'job_skill'
        );
    }

    public function autoApplyAttempts()
    {
        return $this->hasMany(AutoApplyAttempt::class);
    }

    public function scopeHighQuality($query)
    {
        return $query->where('quality_score', '>=', 80);
    }

    public function scopeMediumQuality($query)
    {
        return $query->whereBetween('quality_score', [50, 79]);
    }

    public function scopeLowQuality($query)
    {
        return $query->where('quality_score', '<', 50);
    }
    public function scopeByCategory($query, string $category)
    {
        return $query->where('category', $category);
    }

    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }
}