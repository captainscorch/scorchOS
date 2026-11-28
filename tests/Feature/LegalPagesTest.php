<?php

declare(strict_types=1);

namespace Tests\Feature;

use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class LegalPagesTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // The pages are tested as routes; whether the last build already knows them is beside the point
        $this->withoutVite();
    }

    public function test_the_site_notice_and_the_privacy_policy_are_pages(): void
    {
        $this->get('/imprint')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Imprint'));

        $this->get('/privacy')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Privacy'));
    }

    public function test_the_german_words_lead_to_the_same_pages(): void
    {
        $this->get('/impressum')->assertStatus(301)->assertRedirect('/imprint');
        $this->get('/datenschutz')->assertStatus(301)->assertRedirect('/privacy');
    }

    public function test_the_legal_pages_have_no_markdown_twin(): void
    {
        $this->get('/imprint.md')->assertNotFound();
        $this->get('/privacy.md')->assertNotFound();

        // Asked for markdown, they still answer with the page
        $this->get('/privacy', ['Accept' => 'text/markdown'])
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Privacy'));
    }
}
