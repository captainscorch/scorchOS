<?php

declare(strict_types=1);

namespace App\Services;

use App\Http\Controllers\BlogPostMarkdownController;
use App\Http\Controllers\CaseStudyMarkdownController;
use App\Http\Controllers\HubMarkdownController;

/**
 * The markdown document behind an HTML page: the address it answers at and
 * the controller that renders it. One place knows which pages have a twin, so
 * the `Link` header and the `Accept` negotiation cannot drift apart.
 */
final class MarkdownTwin
{
    /**
     * Hub pages and the name of their twin in `/{page}.md`. The world and the
     * classic page are the landing page told two ways (see HomeVersion), so
     * all three addresses share the home document.
     */
    private const HUBS = [
        '/' => 'index',
        'world' => 'index',
        'classic' => 'index',
        'about' => 'about',
        'portfolio' => 'portfolio',
        'blog' => 'blog',
    ];

    /**
     * @param  class-string  $controller
     * @param  array<string, string>  $parameters
     */
    private function __construct(
        public readonly string $path,
        public readonly string $controller,
        public readonly array $parameters,
    ) {}

    /**
     * Twin of the page at a request path as `Request::path()` returns it, or
     * null when the page has none.
     */
    public static function ofPage(string $path): ?self
    {
        if (isset(self::HUBS[$path])) {
            $page = self::HUBS[$path];

            return new self($page.'.md', HubMarkdownController::class, ['page' => $page]);
        }

        if (str_ends_with($path, '.md')) {
            return null;
        }

        if (preg_match('#^case-study/(?<slug>[^/]+)$#', $path, $match) === 1) {
            return new self($path.'.md', CaseStudyMarkdownController::class, [
                'slug' => rawurldecode($match['slug']),
            ]);
        }

        if (preg_match('#^blog/(?<category>[^/]+)/(?<slug>[^/]+)$#', $path, $match) === 1) {
            return new self($path.'.md', BlogPostMarkdownController::class, [
                'category' => rawurldecode($match['category']),
                'slug' => rawurldecode($match['slug']),
            ]);
        }

        return null;
    }
}
