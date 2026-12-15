<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AuthenticateAutoApplyWorker
{
    public function handle(Request $request, Closure $next): Response
    {
        $expected = (string) config('services.auto_apply.worker_token');
        $provided = $request->bearerToken();

        abort_unless(
            $expected !== '' && is_string($provided) && hash_equals($expected, $provided),
            401,
            'Unauthorized worker request.',
        );

        return $next($request);
    }
}
