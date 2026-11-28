<?php

declare(strict_types=1);

namespace App\Services;

/**
 * Markdown twins of the hub pages. The site renders in the browser, so a client
 * that does not run JavaScript gets an empty shell from `/about` or `/portfolio`;
 * these documents carry the same content as text. Case studies and blog posts
 * have their own exports, see {@see \App\Http\Controllers\MarkdownExportController}.
 */
final class HubMarkdown
{
    /**
     * Hub pages with a twin, keyed by the name used in `/{page}.md`.
     *
     * @var list<string>
     */
    public const PAGES = ['index', 'about', 'portfolio', 'blog'];

    private const LABELS = [
        'en' => [
            'description' => 'Personal website, portfolio, blog and playground of Daniel Schmier, a design engineer based in Kassel, Germany.',
            'pages' => 'Pages',
            'about' => 'About: background, timeline and approach.',
            'portfolio' => 'Portfolio: all case studies.',
            'blog' => 'Blog: articles on design and engineering.',
            'playground' => 'Playground: interactive experiments (HTML only).',
            'latest' => 'Latest from the blog',
            'contact' => 'Contact',
            'timeline' => 'Timeline',
            'approach' => 'Approach',
            'skills' => 'The list of tools and technologies is on the HTML page.',
            'case_studies' => 'Case studies',
            'articles' => 'Articles',
            'markdown' => 'Markdown',
            'source' => 'Source',
        ],
        'de' => [
            'description' => 'Persönliche Website, Portfolio, Blog und Playground von Daniel Schmier, Design Engineer aus Kassel.',
            'pages' => 'Seiten',
            'about' => 'About: Werdegang, Zeitstrahl und Arbeitsweise.',
            'portfolio' => 'Portfolio: alle Case Studies.',
            'blog' => 'Blog: Artikel über Design und Entwicklung.',
            'playground' => 'Playground: interaktive Experimente (nur als HTML).',
            'latest' => 'Neu im Blog',
            'contact' => 'Kontakt',
            'timeline' => 'Zeitstrahl',
            'approach' => 'Arbeitsweise',
            'skills' => 'Die Liste der Tools und Technologien steht auf der HTML-Seite.',
            'case_studies' => 'Case Studies',
            'articles' => 'Artikel',
            'markdown' => 'Markdown',
            'source' => 'Quelle',
        ],
    ];

    public function __construct(
        private readonly string $baseUrl,
    ) {}

    public static function fromAppConfig(): self
    {
        return new self(rtrim((string) config('app.url'), '/'));
    }

    public function render(string $page, string $locale): ?string
    {
        $locale = $locale === 'de' ? 'de' : 'en';

        return match ($page) {
            'index' => $this->home($locale),
            'about' => $this->about($locale),
            'portfolio' => $this->portfolio($locale),
            'blog' => $this->blog($locale),
            default => null,
        };
    }

    /**
     * Canonical HTML URL a twin belongs to.
     */
    public function htmlUrl(string $page): string
    {
        return $page === 'index' ? $this->baseUrl.'/' : $this->baseUrl.'/'.$page;
    }

    private function home(string $locale): string
    {
        $labels = self::LABELS[$locale];
        $copy = $this->translations($locale);
        $u = $this->baseUrl;

        $posts = array_slice($this->posts($locale), 0, 3);
        $postLines = array_map(fn (array $post): string => $this->postLine($post, $labels), $posts);

        $lines = [
            '# Daniel Schmier',
            '',
            $this->sourceLine($labels, 'Daniel Schmier', $this->htmlUrl('index')),
            '',
            (string) data_get($copy, 'home.profile.title', 'Founder, Designer, Developer').'. '.(string) data_get($copy, 'home.intro.description', ''),
            '',
            $labels['description'],
            '',
            '## '.$labels['pages'],
            '',
            "- [About]({$u}/about) · [{$labels['markdown']}]({$u}/about.md) — {$labels['about']}",
            "- [Portfolio]({$u}/portfolio) · [{$labels['markdown']}]({$u}/portfolio.md) — {$labels['portfolio']}",
            "- [Blog]({$u}/blog) · [{$labels['markdown']}]({$u}/blog.md) — {$labels['blog']}",
            "- [Playground]({$u}/playground) — {$labels['playground']}",
            '',
            '## '.$labels['latest'],
            '',
            ...$postLines,
            '',
            '## '.$labels['contact'],
            '',
            '- [hi@captainscor.ch](mailto:hi@captainscor.ch)',
            '- [GitHub](https://github.com/captainscorch) · [LinkedIn](https://www.linkedin.com/in/captainscorch) · [X](https://x.com/captainscorch) · [Instagram](https://www.instagram.com/captainscorch)',
            "- [llms.txt]({$u}/llms.txt) · [agents.md]({$u}/agents.md)",
        ];

        return implode("\n", $lines)."\n";
    }

    private function about(string $locale): string
    {
        $labels = self::LABELS[$locale];
        $copy = $this->translations($locale);
        $present = (string) data_get($copy, 'bio.present', 'Present');

        $prose = data_get($copy, 'bio.prose', []);
        $story = is_array($prose) && $prose !== [] ? (string) end($prose) : '';

        $lines = [
            '# '.(string) data_get($copy, 'home.navigation.aboutMe', 'About me'),
            '',
            $this->sourceLine($labels, 'Daniel Schmier', $this->htmlUrl('about')),
            '',
            $this->plainText($story),
            '',
            '## '.$labels['timeline'],
        ];

        foreach ((array) data_get($copy, 'bio.timeline', []) as $entry) {
            if (! is_array($entry)) {
                continue;
            }

            $lines[] = '';
            $lines[] = '### '.($entry['title'] ?? '').' ('.$this->period((string) ($entry['date'] ?? ''), $present).')';
            $lines[] = '';
            $lines[] = $this->plainText((string) ($entry['content'] ?? ''));

            foreach ((array) ($entry['list'] ?? []) as $item) {
                $lines[] = '- '.$this->plainText((string) $item);
            }
        }

        $lines[] = '';
        $lines[] = '## '.$labels['approach'];
        $lines[] = '';

        foreach ((array) data_get($copy, 'bio.approach.items', []) as $item) {
            if (is_array($item)) {
                $lines[] = '- **'.rtrim((string) ($item['title'] ?? ''), '.').'.** '.$this->plainText((string) ($item['content'] ?? ''));
            }
        }

        $lines[] = '';
        $lines[] = $labels['skills'];

        return implode("\n", $lines)."\n";
    }

    private function portfolio(string $locale): string
    {
        $labels = self::LABELS[$locale];
        $copy = $this->translations($locale);
        $u = $this->baseUrl;

        $lines = [
            '# Portfolio',
            '',
            $this->sourceLine($labels, 'Portfolio', $this->htmlUrl('portfolio')),
            '',
            trim((string) data_get($copy, 'portfolio.hero.line1', '').' '.(string) data_get($copy, 'portfolio.hero.line2', '')),
            '',
            '## '.$labels['case_studies'],
        ];

        foreach ($this->caseStudies($locale) as $study) {
            $slug = rawurlencode($study['slug']);
            $facts = array_filter([$study['date'], implode(', ', $study['categories'])]);

            $lines[] = '';
            $lines[] = '### '.$study['client'];
            $lines[] = '';
            $lines[] = "[{$this->escapeLabel($study['title'])}]({$u}/case-study/{$slug}) · [{$labels['markdown']}]({$u}/case-study/{$slug}.md)";

            if ($facts !== []) {
                $lines[] = '';
                $lines[] = implode(' · ', $facts);
            }

            if ($study['preview'] !== '') {
                $lines[] = '';
                $lines[] = $study['preview'];
            }
        }

        return implode("\n", $lines)."\n";
    }

    private function blog(string $locale): string
    {
        $labels = self::LABELS[$locale];
        $copy = $this->translations($locale);

        $lines = [
            '# Blog',
            '',
            $this->sourceLine($labels, 'Blog', $this->htmlUrl('blog')),
            '',
            (string) data_get($copy, 'home.navigation.blogDescription', ''),
            '',
            '## '.$labels['articles'],
            '',
        ];

        foreach ($this->posts($locale) as $post) {
            $lines[] = $this->postLine($post, $labels);
        }

        return implode("\n", $lines)."\n";
    }

    /**
     * @param  array{slug: string, title: string, category: string, date: string, excerpt: string}  $post
     * @param  array<string, string>  $labels
     */
    private function postLine(array $post, array $labels): string
    {
        $url = $this->baseUrl.'/blog/'.strtolower($post['category']).'/'.rawurlencode($post['slug']);
        $facts = array_filter([$post['date'], $post['category']]);
        $line = "- [{$this->escapeLabel($post['title'])}]({$url}) · [{$labels['markdown']}]({$url}.md)";

        if ($facts !== []) {
            $line .= ' — '.implode(', ', $facts);
        }

        return $post['excerpt'] !== '' ? $line."\n  ".$post['excerpt'] : $line;
    }

    /**
     * @param  array<string, string>  $labels
     */
    private function sourceLine(array $labels, string $title, string $url): string
    {
        return "> **{$labels['source']}:** [{$title}]({$url})";
    }

    /**
     * Case studies in portfolio order. English files carry the facts, a translation
     * file overlays title and preview.
     *
     * @return list<array{slug: string, client: string, title: string, date: string, categories: list<string>, preview: string}>
     */
    private function caseStudies(string $locale): array
    {
        $rows = [];

        foreach (glob(resource_path('content/projects/en/*.md')) ?: [] as $file) {
            $frontmatter = $this->frontmatter($file);
            if ($frontmatter === null) {
                continue;
            }

            $translated = $locale === 'en' ? null : $this->frontmatter(resource_path("content/projects/{$locale}/".basename($file)));
            $slug = $this->scalar($frontmatter, 'slug') ?? basename($file, '.md');

            $rows[] = [
                'order' => (int) ($this->scalar($frontmatter, 'id') ?? 0),
                'slug' => $slug,
                'client' => $this->scalar($frontmatter, 'client') ?? $slug,
                'title' => $this->scalar($translated, 'title') ?? $this->scalar($frontmatter, 'title') ?? $slug,
                'date' => $this->scalar($frontmatter, 'date') ?? '',
                'categories' => $this->inlineList($frontmatter, 'category'),
                'preview' => $this->scalar($translated, 'story_preview') ?? $this->scalar($frontmatter, 'story_preview') ?? '',
            ];
        }

        usort($rows, fn (array $a, array $b): int => $a['order'] <=> $b['order']);

        return array_map(function (array $row): array {
            unset($row['order']);

            return $row;
        }, $rows);
    }

    /**
     * Blog posts, newest first.
     *
     * @return list<array{slug: string, title: string, category: string, date: string, excerpt: string}>
     */
    private function posts(string $locale): array
    {
        $rows = [];

        foreach (glob(resource_path('content/posts/en/*.md')) ?: [] as $file) {
            $frontmatter = $this->frontmatter($file);
            if ($frontmatter === null) {
                continue;
            }

            $translated = $locale === 'en' ? null : $this->frontmatter(resource_path("content/posts/{$locale}/".basename($file)));
            $slug = $this->scalar($frontmatter, 'slug') ?? basename($file, '.md');

            $rows[] = [
                'slug' => $slug,
                'title' => $this->scalar($translated, 'title') ?? $this->scalar($frontmatter, 'title') ?? $slug,
                'category' => $this->inlineList($frontmatter, 'category')[0] ?? 'Journal',
                'date' => $this->scalar($frontmatter, 'date') ?? '',
                'excerpt' => $this->scalar($translated, 'excerpt') ?? $this->scalar($frontmatter, 'excerpt') ?? '',
            ];
        }

        usort($rows, fn (array $a, array $b): int => strcmp($b['date'], $a['date']));

        return $rows;
    }

    /**
     * UI copy of the browser app, which is where the hub pages keep their text.
     *
     * @return array<string, mixed>
     */
    private function translations(string $locale): array
    {
        $contents = @file_get_contents(lang_path("{$locale}.json"));
        $decoded = $contents === false ? null : json_decode($contents, true);

        return is_array($decoded) ? $decoded : [];
    }

    private function frontmatter(string $path): ?string
    {
        if (! is_readable($path)) {
            return null;
        }

        $contents = file_get_contents($path);

        return $contents !== false && preg_match('/^---\s*\n(.*?)\n---/s', $contents, $match) === 1 ? $match[1] : null;
    }

    /**
     * A single-line YAML scalar. The content files only use plain and quoted
     * one-liners, so this stays a few lines instead of a YAML dependency.
     */
    private function scalar(?string $frontmatter, string $key): ?string
    {
        if ($frontmatter === null || preg_match('/^'.preg_quote($key, '/').':[ \t]*(.+)$/m', $frontmatter, $match) !== 1) {
            return null;
        }

        $raw = trim($match[1]);
        if ($raw === '' || str_starts_with($raw, '[') || str_starts_with($raw, '{')) {
            return null;
        }

        if (strlen($raw) >= 2 && $raw[0] === "'" && str_ends_with($raw, "'")) {
            return str_replace("''", "'", substr($raw, 1, -1));
        }

        if (strlen($raw) >= 2 && $raw[0] === '"' && str_ends_with($raw, '"')) {
            return stripcslashes(substr($raw, 1, -1));
        }

        return $raw;
    }

    /**
     * A value written either as `key: ['A', 'B']` or as a single scalar.
     *
     * @return list<string>
     */
    private function inlineList(string $frontmatter, string $key): array
    {
        if (preg_match('/^'.preg_quote($key, '/').':[ \t]*\[(.*)\]\s*$/m', $frontmatter, $match) === 1) {
            $items = array_map(fn (string $item): string => trim($item, " \t'\""), explode(',', $match[1]));

            return array_values(array_filter($items, fn (string $item): bool => $item !== ''));
        }

        $single = $this->scalar($frontmatter, $key);

        return $single === null ? [] : [$single];
    }

    /**
     * Timeline dates are stored as `2018-07-20 - Present`; a reader wants the years.
     */
    private function period(string $date, string $present): string
    {
        $parts = array_map(function (string $part) use ($present): string {
            $part = trim($part);

            if (preg_match('/^(\d{4})/', $part, $match) === 1) {
                return $match[1];
            }

            return $part === 'Present' ? $present : $part;
        }, explode(' - ', $date));

        return implode(' – ', array_unique($parts));
    }

    private function plainText(string $html): string
    {
        $withBreaks = preg_replace('/<br\s*\/?>\s*(<br\s*\/?>)?/i', "\n\n", $html) ?? $html;

        return trim(html_entity_decode(strip_tags($withBreaks), ENT_QUOTES | ENT_HTML5));
    }

    private function escapeLabel(string $text): string
    {
        return str_replace(['\\', '[', ']'], ['\\\\', '\\[', '\\]'], $text);
    }
}
