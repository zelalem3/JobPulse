<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class JobListing extends Model
{
    use HasFactory;

    public const CATEGORIES = [
        'Software Development',
        'Engineering',
        'Healthcare',
        'Finance & Accounting',
        'Business & Customer Relations',
        'People & Administration',
        'Education',
        'NGO',
        'Logistics',
        'Legal',
        'Other',
    ];

    public const CATEGORY_ALIASES = [
        'it' => 'Software Development',
        'ict' => 'Software Development',
        'it & telecom' => 'Software Development',
        'it & software' => 'Software Development',
        'it & professional' => 'Software Development',
        'it, computer science and software engineering' => 'Software Development',
        'information technology' => 'Software Development',
        'information systems' => 'Software Development',
        'computer science' => 'Software Development',
        'software engineering' => 'Software Development',
        'software' => 'Software Development',
        'tech' => 'Software Development',
        'technology' => 'Software Development',
        'computer' => 'Software Development',
        'data & ai' => 'Software Development',
        'cybersecurity' => 'Software Development',
        'networking' => 'Software Development',
        'telecommunications & tech' => 'Software Development',
        'finance' => 'Finance & Accounting',
        'banking' => 'Finance & Accounting',
        'accounting' => 'Finance & Accounting',
        'finance and accounting' => 'Finance & Accounting',
        'finance, accounting & banking' => 'Finance & Accounting',
        'marketing' => 'Business & Customer Relations',
        'sales' => 'Business & Customer Relations',
        'marketing & sales' => 'Business & Customer Relations',
        'marketing, sales & communications' => 'Business & Customer Relations',
        'sales & marketing' => 'Business & Customer Relations',
        'customer service' => 'Business & Customer Relations',
        'customer support' => 'Business & Customer Relations',
        'customer service & support' => 'Business & Customer Relations',
        'hr' => 'People & Administration',
        'human resources' => 'People & Administration',
        'human resources & talent' => 'People & Administration',
        'administration' => 'People & Administration',
        'admin' => 'People & Administration',
        'business administration' => 'People & Administration',
        'ngo & humanitarian' => 'NGO',
        'aviation & aerospace' => 'Engineering',
        'aviation' => 'Engineering',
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

        if (isset(self::CATEGORY_ALIASES[$normalized])) {
            return self::CATEGORY_ALIASES[$normalized];
        }

        foreach (self::CATEGORIES as $canonicalCategory) {
            if (mb_strtolower($canonicalCategory) === $normalized) {
                return $canonicalCategory;
            }
        }

        if (preg_match('/^it(?:\\b|[-, &])/i', trim($category))) {
            return 'Software Development';
        }

        return $category;
    }

    public static function categoryValuesFor(string $category): array
    {
        return array_merge(
            [$category],
            array_keys(array_filter(
                self::CATEGORY_ALIASES,
                fn (string $canonicalCategory) => $canonicalCategory === $category
            ))
        );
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
