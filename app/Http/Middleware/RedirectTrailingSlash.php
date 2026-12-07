<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * One path, one URL: `/imprint/` moves to `/imprint` with a 301.
 *
 * Laravel serves both spellings with a 200, and each declares itself
 * canonical through `<link rel="canonical">`. To Google those are two pages
 * with the same content. Laravel's own redirect lives in `public/.htaccess`,
 * which only Apache reads, so it happens here, before routing.
 */
class RedirectTrailingSlash
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $path = $request->getPathInfo();

        // Reading requests only: a 301 on a POST would lose the body.
        if (! $request->isMethodCacheable() || $path === '/' || ! str_ends_with($path, '/')) {
            return $next($request);
        }

        // The query from the raw request URI on purpose, not from
        // getQueryString(): that one sorts the parameters, which looks
        // tampered with in the visitor's address bar.
        $query = (string) parse_url($request->getRequestUri(), PHP_URL_QUERY);

        return redirect()->to(
            $request->getSchemeAndHttpHost().rtrim($path, '/').($query === '' ? '' : '?'.$query),
            301,
        );
    }
}
