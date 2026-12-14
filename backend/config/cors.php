<?php
return [
    'paths' => ['api/*', 'sanctum/csrf-cookie', 'auth/*', '*'],

    'allowed_methods' => ['*'],

    'allowed_origins' => [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        env('FRONTEND_URL'),
        "https://job-pulse-five.vercel.app"
    ],

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => ['Content-Disposition'],

    'max_age' => 0,

    'supports_credentials' => true,   // ← MUST be true for Sanctum
];