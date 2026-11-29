<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Services\HomeVersion;
use Illuminate\Http\Request;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class HomeVersionTest extends TestCase
{
    private const DESKTOP = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';

    private const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';

    public function test_home_is_the_world_on_every_device(): void
    {
        foreach ([self::DESKTOP, self::PHONE, ''] as $agent) {
            $this->get('/', ['User-Agent' => $agent, 'Sec-CH-UA-Mobile' => '?1'])
                ->assertOk()
                ->assertInertia(fn (AssertableInertia $page) => $page->component('World'));
        }
    }

    /**
     * @return array<string, array{string, string, string}>
     */
    public static function choices(): array
    {
        return [
            'classic on a desktop' => [self::DESKTOP, 'classic', 'Welcome'],
            'classic on a phone' => [self::PHONE, 'classic', 'Welcome'],
            'world on a phone' => [self::PHONE, 'world', 'World'],
            'an unknown value' => [self::DESKTOP, 'retro', 'World'],
            'an empty value' => [self::PHONE, '', 'World'],
        ];
    }

    #[DataProvider('choices')]
    public function test_the_visitors_own_choice_wins(string $agent, string $choice, string $component): void
    {
        $this->withUnencryptedCookie(HomeVersion::COOKIE, $choice)
            ->get('/', ['User-Agent' => $agent])
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component($component));
    }

    public function test_each_version_has_an_address_that_never_changes_its_mind(): void
    {
        $this->withUnencryptedCookie(HomeVersion::COOKIE, 'world')
            ->get('/classic', ['User-Agent' => self::DESKTOP])
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Welcome'));

        $this->withUnencryptedCookie(HomeVersion::COOKIE, 'classic')
            ->get('/world', ['User-Agent' => self::PHONE])
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('World'));
    }

    public function test_an_inertia_visit_takes_the_same_decision_as_a_page_load(): void
    {
        $visit = [
            'X-Inertia' => 'true',
            'X-Inertia-Version' => (string) app(HandleInertiaRequests::class)->version(Request::create('/')),
        ];

        $this->get('/', $visit + ['User-Agent' => self::DESKTOP])
            ->assertOk()
            ->assertHeader('X-Inertia', 'true')
            ->assertJsonPath('component', 'World');

        $this->get('/', $visit + ['User-Agent' => self::PHONE])
            ->assertOk()
            ->assertJsonPath('component', 'World');

        $this->withUnencryptedCookie(HomeVersion::COOKIE, 'classic')
            ->get('/', $visit + ['User-Agent' => self::DESKTOP])
            ->assertOk()
            ->assertJsonPath('component', 'Welcome');
    }

    public function test_home_tells_caches_what_its_answer_depends_on(): void
    {
        $page = $this->get('/', ['User-Agent' => self::DESKTOP, 'Accept' => 'text/html']);

        foreach (['X-Inertia', 'Accept', ...HomeVersion::VARIES] as $header) {
            $this->assertContains($header, $page->getVary(), "A page load of / does not vary by {$header}");
        }

        $visit = $this->get('/', [
            'User-Agent' => self::DESKTOP,
            'X-Inertia' => 'true',
            'X-Inertia-Version' => (string) app(HandleInertiaRequests::class)->version(Request::create('/')),
        ]);

        foreach (['X-Inertia', ...HomeVersion::VARIES] as $header) {
            $this->assertContains($header, $visit->getVary(), "An Inertia visit of / does not vary by {$header}");
        }
    }

    public function test_the_fixed_addresses_do_not_vary_by_visitor(): void
    {
        foreach (['/classic', '/world', '/about'] as $address) {
            $vary = $this->get($address, ['User-Agent' => self::DESKTOP])->getVary();

            $this->assertNotContains('User-Agent', $vary, "{$address} varies by User-Agent");
            $this->assertNotContains('Cookie', $vary, "{$address} varies by Cookie");
        }
    }

    /**
     * The loading screen takes its colour from the class on the root element.
     * It has to be there in the document itself: a script would set it only
     * after the first paint, and the page would change colour while it loads.
     */
    public function test_each_version_announces_its_look_before_any_script_runs(): void
    {
        $world = $this->get('/world', ['User-Agent' => self::PHONE])->assertOk()->getContent();

        $this->assertMatchesRegularExpression('/<html[^>]*class="page-world"/', $world);
        $this->assertStringContainsString('<meta name="theme-color" content="#f2f0ef">', $world);

        $classic = $this->get('/classic', ['User-Agent' => self::PHONE])->assertOk()->getContent();

        $this->assertMatchesRegularExpression('/<html[^>]*class="page-welcome"/', $classic);
        $this->assertStringContainsString('<meta name="theme-color" content="#040e0c">', $classic);

        $about = $this->get('/about', ['User-Agent' => self::PHONE])->assertOk()->getContent();

        $this->assertDoesNotMatchRegularExpression('/<html[^>]*class="[^"]*page-/', $about);
    }

    public function test_the_markdown_twin_of_home_is_the_same_for_every_device(): void
    {
        $desktop = $this->get('/', ['Accept' => 'text/markdown', 'User-Agent' => self::DESKTOP]);
        $phone = $this->get('/', ['Accept' => 'text/markdown', 'User-Agent' => self::PHONE]);

        $desktop->assertOk()->assertHeader('Content-Type', 'text/markdown; charset=UTF-8');
        $this->assertSame($desktop->getContent(), $phone->getContent());
        $this->assertSame($this->get('/index.md')->getContent(), $desktop->getContent());
    }
}
