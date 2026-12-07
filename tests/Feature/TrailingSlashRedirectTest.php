<?php

namespace Tests\Feature;

use App\Http\Middleware\RedirectTrailingSlash;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Component\HttpFoundation\Response;
use Tests\TestCase;

/**
 * The middleware is called directly instead of through `$this->get()`:
 * Laravel's test client already strips every trailing slash in
 * `prepareUrlForRequest()`, so the case would never arrive there.
 */
class TrailingSlashRedirectTest extends TestCase
{
    private function pass(string $uri, string $method = 'GET'): Response
    {
        return (new RedirectTrailingSlash)->handle(
            Request::create($uri, $method),
            fn (): Response => new Response('passed'),
        );
    }

    public function test_a_trailing_slash_redirects_to_the_canonical_path(): void
    {
        $response = $this->pass('https://site.test/imprint/');

        $this->assertInstanceOf(RedirectResponse::class, $response);
        $this->assertSame(301, $response->getStatusCode());
        $this->assertSame('https://site.test/imprint', $response->getTargetUrl());
    }

    public function test_the_query_string_keeps_its_order(): void
    {
        $response = $this->pass('https://site.test/imprint/?utm_source=google&channel=whatsapp');

        $this->assertInstanceOf(RedirectResponse::class, $response);
        $this->assertSame('https://site.test/imprint?utm_source=google&channel=whatsapp', $response->getTargetUrl());
    }

    public function test_nested_paths_are_normalised_too(): void
    {
        $response = $this->pass('https://site.test/case-study/hof-bissee/');

        $this->assertInstanceOf(RedirectResponse::class, $response);
        $this->assertSame('https://site.test/case-study/hof-bissee', $response->getTargetUrl());
    }

    public function test_the_root_and_canonical_paths_pass(): void
    {
        $this->assertSame('passed', $this->pass('https://site.test/')->getContent());
        $this->assertSame('passed', $this->pass('https://site.test/imprint')->getContent());
    }

    public function test_post_passes(): void
    {
        $this->assertSame('passed', $this->pass('https://site.test/imprint/', 'POST')->getContent());
    }

    public function test_it_runs_for_every_request(): void
    {
        $this->assertTrue($this->app->make(Kernel::class)->hasMiddleware(RedirectTrailingSlash::class));
    }
}
