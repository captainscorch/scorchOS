<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Http\Request;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class MarkdownNegotiationTest extends TestCase
{
    private const BROWSER_ACCEPT = 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8';

    /**
     * @return array<string, array{string, string}>
     */
    public static function pagesWithTwin(): array
    {
        return [
            'home' => ['/', '/index.md'],
            'world' => ['/world', '/index.md'],
            'classic' => ['/classic', '/index.md'],
            'about' => ['/about', '/about.md'],
            'portfolio' => ['/portfolio', '/portfolio.md'],
            'blog' => ['/blog', '/blog.md'],
            'case study' => ['/case-study/cale', '/case-study/cale.md'],
            'case study with a dot' => ['/case-study/way.food', '/case-study/way.food.md'],
            'blog post' => ['/blog/craft/concentric-border-radius', '/blog/craft/concentric-border-radius.md'],
        ];
    }

    #[DataProvider('pagesWithTwin')]
    public function test_page_answers_with_its_twin_when_markdown_is_asked_for(string $page, string $twin): void
    {
        $negotiated = $this->get($page, ['Accept' => 'text/markdown']);

        $negotiated->assertOk();
        $negotiated->assertHeader('Content-Type', 'text/markdown; charset=UTF-8');
        $this->assertSame($this->get($twin)->getContent(), $negotiated->getContent());
        $this->assertStringEndsWith($twin, (string) $negotiated->headers->get('Content-Location'));
        $this->assertContains('Accept', $negotiated->getVary());
    }

    #[DataProvider('pagesWithTwin')]
    public function test_page_stays_html_for_a_browser_and_varies_by_accept(string $page, string $twin): void
    {
        $response = $this->get($page, ['Accept' => self::BROWSER_ACCEPT]);

        $response->assertOk();
        $this->assertStringStartsWith('text/html', (string) $response->headers->get('Content-Type'));
        $this->assertContains('Accept', $response->getVary());
        $this->assertContains('X-Inertia', $response->getVary());
        $this->assertStringContainsString(
            $twin.'>; rel="alternate"; type="text/markdown"',
            (string) $response->headers->get('Link'),
        );
    }

    /**
     * @return array<string, array{string|null, bool}>
     */
    public static function acceptHeaders(): array
    {
        return [
            'markdown only' => ['text/markdown', true],
            'markdown with a charset' => ['text/markdown; charset=utf-8', true],
            'media type in upper case' => ['Text/Markdown', true],
            'markdown first, as agents send it' => ['text/markdown, text/html, */*', true],
            'markdown rated higher' => ['text/html;q=0.8, text/markdown;q=0.9', true],
            'markdown ahead of a wildcard' => ['text/markdown, */*;q=0.1', true],
            'markdown level with a wildcard' => ['*/*, text/markdown', true],
            'html first' => ['text/html, text/markdown', false],
            'html rated higher' => ['text/markdown;q=0.9, text/html', false],
            'xhtml rated higher' => ['text/markdown;q=0.5, application/xhtml+xml', false],
            'wildcard rated higher' => ['text/markdown;q=0.5, */*;q=0.8', false],
            'markdown refused' => ['text/markdown;q=0, */*', false],
            'wildcard only' => ['*/*', false],
            'text wildcard only' => ['text/*', false],
            'browser' => [self::BROWSER_ACCEPT, false],
            'plain text' => ['text/plain', false],
            'no header' => [null, false],
        ];
    }

    #[DataProvider('acceptHeaders')]
    public function test_accept_header_decides_between_markdown_and_html(?string $accept, bool $markdown): void
    {
        $response = $this->get('/about', $accept === null ? [] : ['Accept' => $accept]);

        $response->assertOk();
        $this->assertSame(
            $markdown,
            str_starts_with((string) $response->headers->get('Content-Type'), 'text/markdown'),
        );
        $this->assertContains('Accept', $response->getVary());
    }

    public function test_inertia_visits_are_left_alone(): void
    {
        $version = app(HandleInertiaRequests::class)->version(Request::create('/about'));

        $response = $this->get('/about', [
            'Accept' => 'text/markdown',
            'X-Inertia' => 'true',
            'X-Inertia-Version' => (string) $version,
        ]);

        $response->assertOk();
        $response->assertHeader('X-Inertia', 'true');
        $response->assertJsonPath('component', 'About');
        $this->assertNotContains('Accept', $response->getVary());
    }

    public function test_head_request_gets_the_headers_of_the_twin(): void
    {
        $response = $this->call('HEAD', '/about', server: ['HTTP_ACCEPT' => 'text/markdown']);

        $response->assertOk();
        $response->assertHeader('Content-Type', 'text/markdown; charset=UTF-8');
        $this->assertSame('', $response->getContent());
    }

    public function test_negotiated_twin_follows_the_language_of_the_request(): void
    {
        $german = $this->get('/about', ['Accept' => 'text/markdown', 'Accept-Language' => 'de-DE,de;q=0.9']);
        $english = $this->get('/about?lang=en', ['Accept' => 'text/markdown', 'Accept-Language' => 'de-DE,de;q=0.9']);

        $german->assertSee('## Zeitstrahl', false);
        $this->assertEqualsCanonicalizing(['Accept-Language', 'Accept'], $german->getVary());

        $english->assertSee('## Timeline', false);
        $this->assertSame(['Accept'], $english->getVary());
        $this->assertStringEndsWith('/about.md?lang=en', (string) $english->headers->get('Content-Location'));
    }

    public function test_negotiated_twin_is_kept_out_of_shared_caches(): void
    {
        $response = $this->get('/about', ['Accept' => 'text/markdown']);

        $this->assertTrue($response->headers->hasCacheControlDirective('private'));
        $this->assertFalse($response->headers->hasCacheControlDirective('public'));
    }

    public function test_unknown_content_is_not_found_in_either_variant(): void
    {
        $this->get('/case-study/this-slug-does-not-exist-xyz', ['Accept' => 'text/markdown'])->assertNotFound();
        $this->get('/blog/craft/this-slug-does-not-exist-xyz', ['Accept' => 'text/markdown'])->assertNotFound();
    }

    public function test_page_without_a_twin_ignores_the_header(): void
    {
        $response = $this->get('/playground', ['Accept' => 'text/markdown']);

        $response->assertOk();
        $this->assertStringStartsWith('text/html', (string) $response->headers->get('Content-Type'));
        $this->assertNotContains('Accept', $response->getVary());
    }

    public function test_twin_address_does_not_vary_by_accept(): void
    {
        $response = $this->get('/about.md', ['Accept' => self::BROWSER_ACCEPT]);

        $response->assertOk();
        $response->assertHeader('Content-Type', 'text/markdown; charset=UTF-8');
        $this->assertNotContains('Accept', $response->getVary());
    }

    /**
     * @return array<string, array{string}>
     */
    public static function twinsWithTranslations(): array
    {
        return [
            'hub' => ['/about.md'],
            'case study' => ['/case-study/cale.md'],
            'blog post' => ['/blog/journal/beyond-prompts-architecting-with-ai.md'],
        ];
    }

    #[DataProvider('twinsWithTranslations')]
    public function test_twin_varies_by_language_unless_the_address_names_it(string $twin): void
    {
        $english = $this->get($twin, ['Accept-Language' => 'en']);
        $german = $this->get($twin, ['Accept-Language' => 'de']);

        $this->assertNotSame($english->getContent(), $german->getContent());
        $this->assertContains('Accept-Language', $english->getVary());
        $this->assertContains('Accept-Language', $german->getVary());

        $named = $this->get($twin.'?lang=de', ['Accept-Language' => 'en']);

        $this->assertSame($german->getContent(), $named->getContent());
        $this->assertNotContains('Accept-Language', $named->getVary());
    }

    public function test_twin_answers_in_english_without_a_stated_language(): void
    {
        $this->assertTwinIsEnglish($this->get('/about.md'));
        $this->assertTwinIsEnglish($this->get('/about.md', ['Accept-Language' => 'fr-FR,fr;q=0.9']));
        $this->assertTwinIsEnglish($this->get('/about.md?lang=fr'));
    }

    public function test_agent_manual_is_one_document_for_every_client(): void
    {
        $response = $this->get('/agents.md', ['Accept-Language' => 'de']);

        $response->assertOk();
        $this->assertNotContains('Accept-Language', $response->getVary());
        $response->assertSee('Vary: Accept', false);
    }

    /**
     * @param  TestResponse<\Symfony\Component\HttpFoundation\Response>  $response
     */
    private function assertTwinIsEnglish(TestResponse $response): void
    {
        $response->assertOk();
        $response->assertSee('## Timeline', false);
        $response->assertDontSee('## Zeitstrahl', false);
    }
}
