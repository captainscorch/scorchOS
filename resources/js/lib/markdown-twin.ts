/**
 * Which markdown document an agent gets for a page. Mirrors the routes in
 * routes/web.php and the Link headers the server sends.
 */

const HUB_TWINS: Record<string, string> = {
    '/': '/index.md',
    '/world': '/index.md',
    '/classic': '/index.md',
    '/about': '/about.md',
    '/portfolio': '/portfolio.md',
    '/blog': '/blog.md',
};

const CONTENT_PAGE = /^\/(blog\/[^/]+\/[^/]+|case-study\/[^/]+)$/;

const normalise = (path: string): string => {
    const clean = (path.split(/[?#]/)[0] ?? '/').replace(/\/+$/, '');

    return clean === '' ? '/' : clean;
};

/** Path of the markdown twin of an HTML page, or null when the page has none. */
export const markdownTwinPath = (path: string): string | null => {
    const clean = normalise(path);

    if (HUB_TWINS[clean]) {
        return HUB_TWINS[clean];
    }

    return CONTENT_PAGE.test(clean) ? `${clean}.md` : null;
};

/** The HTML page a markdown twin belongs to, or null for anything that is not a twin. */
export const htmlPathForTwin = (path: string): string | null => {
    const clean = normalise(path);

    if (!clean.endsWith('.md')) {
        return null;
    }

    if (clean === '/index.md') {
        return '/';
    }

    const page = clean.slice(0, -3);

    return HUB_TWINS[page] || CONTENT_PAGE.test(page) ? page : null;
};
