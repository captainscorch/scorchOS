<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * How much has been committed to this site's public repository, and when
 * last. The footer shows both. The server asks GitHub and keeps the answer,
 * so a visitor's browser never talks to GitHub itself.
 */
class RepositoryActivity
{
    private const SOURCE = 'https://api.github.com/repos/captainscorch/scorchOS/commits?per_page=1';

    private const KEY = 'repository-activity';

    /** How long an answer is kept, and how long a failure, in seconds. */
    private const FRESH = 3600;

    private const RETRY = 300;

    /**
     * @return array{count: int|null, last: string|null}
     */
    public function latest(): array
    {
        $kept = Cache::get(self::KEY);

        if (is_array($kept)) {
            return $kept;
        }

        $activity = $this->ask();

        Cache::put(self::KEY, $activity, $activity['last'] === null ? self::RETRY : self::FRESH);

        return $activity;
    }

    /**
     * With one commit per page, the number of the last page is the number of
     * commits; GitHub names that page in the `Link` header.
     *
     * @return array{count: int|null, last: string|null}
     */
    private function ask(): array
    {
        try {
            $response = Http::timeout(4)
                ->withHeaders(['Accept' => 'application/vnd.github+json', 'User-Agent' => 'captainscor.ch'])
                ->get(self::SOURCE);

            if (! $response->successful()) {
                return ['count' => null, 'last' => null];
            }

            preg_match('/<[^>]*[?&]page=(\d+)[^>]*>;\s*rel="last"/', (string) $response->header('Link'), $pages);

            $last = $response->json('0.commit.author.date');

            return [
                'count' => isset($pages[1]) ? (int) $pages[1] : null,
                'last' => is_string($last) ? $last : null,
            ];
        } catch (Throwable) {
            return ['count' => null, 'last' => null];
        }
    }
}
