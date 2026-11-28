<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Services\MarkdownTwin;
use Closure;
use Illuminate\Contracts\Container\Container;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\AcceptHeader;
use Symfony\Component\HttpFoundation\AcceptHeaderItem;
use Symfony\Component\HttpFoundation\Response;

/**
 * Content negotiation for pages with a markdown twin: a client that asks for
 * `text/markdown` at the page's own address gets the twin, rendered by the
 * same controller that answers at `{path}.md`. Everyone else gets the page.
 */
class ServeMarkdownTwin
{
    public function __construct(
        private readonly Container $container,
    ) {}

    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $twin = MarkdownTwin::ofPage($request->path());

        // Inertia visits ask for page props and say so in their own header
        if ($twin === null || ! $request->isMethodCacheable() || $request->headers->has('X-Inertia')) {
            return $next($request);
        }

        $response = $this->prefersMarkdown($request)
            ? $this->twinResponse($request, $twin)
            : $next($request);

        $this->varyBy($response, 'Accept');

        return $response;
    }

    /**
     * True when the client names `text/markdown` and rates it above HTML.
     * A wildcard alone never selects markdown, so `curl` and browsers keep
     * getting the page.
     */
    private function prefersMarkdown(Request $request): bool
    {
        $accept = AcceptHeader::fromString($request->headers->get('Accept'));

        $markdown = $this->named($accept, 'text/markdown');
        if ($markdown === null || $markdown->getQuality() <= 0.0) {
            return false;
        }

        $html = $this->named($accept, 'text/html') ?? $this->named($accept, 'application/xhtml+xml');
        if ($html !== null) {
            // Both named: the higher quality wins, the order settles a tie
            return $markdown->getQuality() > $html->getQuality()
                || ($markdown->getQuality() === $html->getQuality() && $markdown->getIndex() < $html->getIndex());
        }

        // HTML is covered by a wildcard at most; the named type wins a tie
        $wildcard = $this->named($accept, 'text/*') ?? $this->named($accept, '*/*');

        return $wildcard === null || $markdown->getQuality() >= $wildcard->getQuality();
    }

    private function named(AcceptHeader $accept, string $type): ?AcceptHeaderItem
    {
        foreach ($accept->all() as $item) {
            if (strtolower($item->getValue()) === $type) {
                return $item;
            }
        }

        return null;
    }

    private function twinResponse(Request $request, MarkdownTwin $twin): Response
    {
        /** @var Response $response */
        $response = $this->container->call($twin->controller, $twin->parameters);

        // The twin's own address returns this exact document for this query
        $query = $request->getQueryString();
        $response->headers->set('Content-Location', url('/'.$twin->path).($query === null ? '' : '?'.$query));

        // The same address also serves HTML. A shared cache that ignores
        // `Vary: Accept` would hand this document to a browser.
        $response->headers->set('Cache-Control', 'private, max-age=3600');

        return $response;
    }

    /**
     * Add a header name to `Vary` without dropping what is already there.
     */
    private function varyBy(Response $response, string $header): void
    {
        $vary = $response->getVary();

        if (! in_array(strtolower($header), array_map('strtolower', $vary), true)) {
            $vary[] = $header;
        }

        $response->headers->set('Vary', implode(', ', $vary));
    }
}
