<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Services\MarkdownTwin;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AddMarkdownAlternateLinkHeader
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if ($response->getStatusCode() !== 200) {
            return $response;
        }

        $twin = MarkdownTwin::ofPage($request->path());
        if ($twin === null) {
            return $response;
        }

        $response->headers->set(
            'Link',
            '<'.url('/'.$twin->path).'>; rel="alternate"; type="text/markdown"',
            false,
        );

        return $response;
    }
}
