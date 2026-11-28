<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Services\HomeVersion;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * `/` shows the world, or the classic page to a visitor who chose it with the
 * switch (see HomeVersion). Its responses say so in `Vary`, so a cache keeps
 * the two apart. This sits outside the Inertia middleware, which sets `Vary` to its
 * own header and would drop anything a route added before it.
 */
class VaryHomeByVisitor
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if (! $request->routeIs('home')) {
            return $response;
        }

        $vary = $response->getVary();
        $named = array_map('strtolower', $vary);

        foreach (HomeVersion::VARIES as $header) {
            if (! in_array(strtolower($header), $named, true)) {
                $vary[] = $header;
            }
        }

        $response->headers->set('Vary', implode(', ', $vary));

        return $response;
    }
}
