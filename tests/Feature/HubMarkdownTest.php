<?php

declare(strict_types=1);

namespace Tests\Feature;

use Tests\TestCase;

class HubMarkdownTest extends TestCase
{
    public function test_portfolio_twin_lists_case_studies_with_their_exports(): void
    {
        $response = $this->get('/portfolio.md?lang=en');

        $response->assertOk();
        $response->assertHeader('Content-Type', 'text/markdown; charset=UTF-8');
        $response->assertSee('# Portfolio', false);
        $response->assertSee('### cale design', false);
        $response->assertSee('/case-study/cale.md', false);
        $this->assertStringContainsString('/portfolio>; rel="alternate"; type="text/html"', (string) $response->headers->get('Link'));
    }

    public function test_portfolio_twin_follows_the_order_of_the_portfolio(): void
    {
        $body = (string) $this->get('/portfolio.md?lang=en')->getContent();

        $this->assertLessThan(strpos($body, '### STARHAVOC'), strpos($body, '### lyftd.app'));
    }

    public function test_portfolio_twin_reads_yaml_escaped_apostrophes(): void
    {
        $body = (string) $this->get('/portfolio.md?lang=en')->getContent();

        $this->assertStringNotContainsString("''", $body);
    }

    public function test_about_twin_carries_bio_timeline_and_approach(): void
    {
        $response = $this->get('/about.md?lang=en');

        $response->assertOk();
        $response->assertSee('## Timeline', false);
        $response->assertSee('### unlimited.studio GmbH (2018 – Present)', false);
        $response->assertSee('## Approach', false);
        $response->assertDontSee('<br>', false);
    }

    public function test_blog_twin_lists_posts_newest_first(): void
    {
        $body = (string) $this->get('/blog.md?lang=en')->getContent();

        $this->assertStringContainsString('## Articles', $body);
        $this->assertLessThan(
            strpos($body, 'A CMS-Free Blog with Markdown and Gray Matter'),
            strpos($body, 'Liquid Glass on the Web with a Single SVG Filter'),
        );
        $this->assertStringContainsString('/blog/craft/liquid-glass-svg-filter.md', $body);
    }

    public function test_home_twin_answers_as_index_and_links_the_hubs(): void
    {
        $response = $this->get('/index.md?lang=en');

        $response->assertOk();
        $response->assertSee('# Daniel Schmier', false);
        $response->assertSee('/portfolio.md', false);
        $response->assertSee('/agents.md', false);
    }

    public function test_hub_twins_honour_the_lang_query(): void
    {
        $english = (string) $this->get('/about.md?lang=en')->getContent();
        $german = (string) $this->get('/about.md?lang=de')->getContent();

        $this->assertNotSame($english, $german);
        $this->assertStringContainsString('## Zeitstrahl', $german);
    }

    public function test_pages_without_a_twin_return_404(): void
    {
        $this->get('/playground.md')->assertNotFound();
    }

    public function test_hub_html_advertises_its_twin(): void
    {
        $pages = [
            '/' => '/index.md',
            '/world' => '/index.md',
            '/classic' => '/index.md',
            '/about' => '/about.md',
            '/portfolio' => '/portfolio.md',
        ];

        foreach ($pages as $page => $twin) {
            $response = $this->get($page);

            $response->assertOk();
            $this->assertStringContainsString(
                $twin.'>; rel="alternate"; type="text/markdown"',
                (string) $response->headers->get('Link'),
                "{$page} does not advertise {$twin}",
            );
        }
    }
}
