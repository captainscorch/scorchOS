<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Http\Request;

/**
 * The landing page exists twice: as the flight through the world and as the
 * classic page. `/` serves one of them, `/world` and `/classic` each serve
 * their own. This is the one place that decides which version `/` shows.
 *
 * To make the classic page the start page again, change `DEFAULT`.
 */
enum HomeVersion: string
{
    case Classic = 'classic';
    case World = 'world';

    /**
     * Set by the Classic/World switch (VersionSwitch.vue) and read here as
     * plain text, so it is excluded from cookie encryption (bootstrap/app.php).
     */
    public const COOKIE = 'home_version';

    /**
     * What `/` shows to a visitor who has not chosen: the world, on every
     * device. It opens with its headline and sun in the page itself and
     * prints the rest in once the renderer has loaded, phones included.
     */
    public const DEFAULT = self::World;

    /**
     * Request headers the choice depends on; `/` names them in `Vary`.
     *
     * @var list<string>
     */
    public const VARIES = ['Cookie'];

    /**
     * What the visitor picked with the switch wins.
     */
    public static function for(Request $request): self
    {
        $chosen = $request->cookie(self::COOKIE);

        return (is_string($chosen) ? self::tryFrom($chosen) : null) ?? self::DEFAULT;
    }

    /**
     * Name of the Inertia page that renders this version.
     */
    public function component(): string
    {
        return match ($this) {
            self::Classic => 'Welcome',
            self::World => 'World',
        };
    }
}
