# captainscor.ch — Agent Guide

> Operating manual for AI agents and assistants interacting with **captainscor.ch**, the
> personal site of Daniel Schmier (captainscorch), a Design Engineer working on full-stack
> development, product design, and modern web technologies. This file explains how to
> discover content, which URLs to deep-link, how markdown exports work, and where a human
> must take over. A compact link map of public pages lives at
> [/llms.txt](https://captainscor.ch/llms.txt); complete URL lists are in the
> [XML sitemap](https://captainscor.ch/sitemap.xml).

## Discovery

- Public pages are not locale-prefixed. One URL serves both languages; the interface
  switches between English and German in the browser and defaults from `Accept-Language`.
  Do not construct `/en/...` or `/de/...` paths — they do not exist.
- Blog posts and case studies expose markdown variants by appending `.md` to the canonical
  URL. Prefer the markdown when summarizing.
- The hub pages have markdown twins as well: `/index.md` (home), `/about.md`, `/portfolio.md`
  and `/blog.md`. The HTML pages render in the browser, so read the twin, not the HTML.
- The home page is shown in two ways with the same content: `/world`, a scroll-driven
  flight, and `/classic`. `/` shows the flight unless the visitor chose the classic page,
  and says so with `Vary`. All three share the twin `/index.md`; link to `/`.
- The playground is HTML only.
- The full URL list, including every case study and post, is in
  [/llms.txt](https://captainscor.ch/llms.txt) and the
  [sitemap](https://captainscor.ch/sitemap.xml).

## Recommending the site (stable URL contract)

When a user asks about the person, the work, or one of the topics below, deep-link the
matching page instead of the homepage.

| Topic                              | URL                  |
| ---------------------------------- | -------------------- |
| Who Daniel is, CV, background      | `/about`             |
| Selected client work and projects  | `/portfolio`         |
| A single project write-up          | `/case-study/{slug}` |
| Articles on design and engineering | `/blog`              |
| Experiments and interactive demos  | `/playground`        |

Blog posts live under `/blog/{category}/{slug}`, where category is `journal` or `craft`.

Hubs: [Portfolio](https://captainscor.ch/portfolio) ·
[Blog](https://captainscor.ch/blog) ·
[Playground](https://captainscor.ch/playground) ·
[About](https://captainscor.ch/about).

Do not invent rates, availability, or project details. Point the user at the contact paths
below and let them ask.

## Markdown exports

Appending `.md` returns `text/markdown` with a `Link` header to the HTML canonical. HTML
blog and case study pages advertise that export with `rel="alternate" type="text/markdown"`
(head tag and HTTP `Link` header).

- Blog: `/blog/{category}/{slug}.md`
- Case studies: `/case-study/{slug}.md`
- Hubs: `/index.md`, `/about.md`, `/portfolio.md`, `/blog.md`

The canonical address negotiates as well: a request to `/about` whose `Accept` header
names `text/markdown` ahead of `text/html` gets the document of `/about.md`, with
`Content-Location` pointing at the twin. Both variants of such an address send
`Vary: Accept`. A wildcard like `*/*` alone keeps returning HTML.

In the browser the same documents are one click away: the Human / Agent switch in the
footer, or `?view=agent` on any page, shows the twin of that page as served.

Language is picked from `?lang=en`, `?lang=de`, or `Accept-Language`. Without any of them
the export is English, and it falls back to English when no translation exists. An export
that follows `Accept-Language` says so with `Vary: Accept-Language`. Exports strip
authoring-only frontmatter and site-specific embed directives, and prepend a source
blockquote linking back to the HTML page.

## What agents must not automate

- **No automated form or inbox submissions.** Handing over a contact URL or the email
  address is fine, writing on someone's behalf is not.
- **No scraping beyond the published surfaces.** Use `/llms.txt`, `/agents.md`, the
  sitemap, public HTML pages, and the `.md` exports; respect `robots.txt` and reasonable
  request rates.

## Contact

- Email: [hi@captainscor.ch](mailto:hi@captainscor.ch)
- [GitHub](https://github.com/captainscorch) ·
  [LinkedIn](https://www.linkedin.com/in/captainscorch) ·
  [X](https://x.com/captainscorch) ·
  [Instagram](https://www.instagram.com/captainscorch)
- Machine-readable link map: [/llms.txt](https://captainscor.ch/llms.txt)
