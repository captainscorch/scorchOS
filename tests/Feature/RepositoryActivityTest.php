<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class RepositoryActivityTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Cache::flush();
    }

    public function test_the_server_asks_github_once_and_keeps_the_answer(): void
    {
        Http::fake([
            'api.github.com/*' => Http::response(
                [['commit' => ['author' => ['date' => '2026-11-27T21:14:03Z']]]],
                200,
                ['Link' => '<https://api.github.com/repositories/1/commits?per_page=1&page=2>; rel="next", <https://api.github.com/repositories/1/commits?per_page=1&page=412>; rel="last"'],
            ),
        ]);

        $this->get('/commits.json')
            ->assertOk()
            ->assertExactJson(['count' => 412, 'last' => '2026-11-27T21:14:03Z']);

        $this->get('/commits.json')->assertOk()->assertJsonPath('count', 412);

        Http::assertSentCount(1);
    }

    public function test_a_failure_is_answered_without_numbers_and_sets_no_cookie(): void
    {
        Http::fake(['api.github.com/*' => Http::response('rate limited', 403)]);

        $response = $this->get('/commits.json');

        $response->assertOk()->assertExactJson(['count' => null, 'last' => null]);
        $this->assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
        $this->assertSame([], $response->headers->getCookies());
    }
}
