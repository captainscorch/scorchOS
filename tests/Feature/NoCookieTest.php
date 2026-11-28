<?php

declare(strict_types=1);

namespace Tests\Feature;

use Tests\TestCase;

class NoCookieTest extends TestCase
{
    /**
     * The site has no cookie banner, so a visit must not set a cookie. The one
     * cookie there is, the choice of start page, is written in the browser
     * when the visitor uses the Classic/World switch (see HomeVersion).
     */
    public function test_a_visit_sets_no_cookie(): void
    {
        // Cookies do not depend on the built assets, so the test does not either
        $this->withoutVite();

        foreach (['/', '/world', '/classic', '/about', '/portfolio', '/blog', '/imprint', '/privacy', '/index.md'] as $address) {
            $response = $this->get($address);

            $response->assertOk();
            $this->assertSame([], $response->headers->getCookies(), "{$address} sets a cookie");
        }
    }
}
