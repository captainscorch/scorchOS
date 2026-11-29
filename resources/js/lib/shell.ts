/**
 * The shell behind both terminals of the site: the one in the command menu and
 * the one on the error pages. It knows nothing about Vue or the DOM. Whoever
 * hosts it says how to navigate, switch the theme and so on, and prints the
 * HTML a command returns.
 *
 * Everything it can read comes from the markdown twins of the site, the same
 * documents an agent gets: `cat about.md` fetches /about.md.
 */

export interface ShellHost {
    /** Opens a page of the site. */
    navigate: (path: string) => void;
    /** Leaves the terminal. */
    close: () => void;
    reload: () => void;
    locale: () => string;
    setLocale: (locale: 'en' | 'de') => void;
    isDark: () => boolean;
    setDark: (dark: boolean) => void;
    /** True where the page decides the theme itself (the world); the choice is then only kept. */
    ownsTheme?: () => boolean;
    setView: (mode: 'agent' | 'human') => void;
    user: string;
}

export interface ShellReply {
    /** HTML to print below the command. */
    output?: string;
    /** Wipes the screen before anything is printed. */
    clear?: boolean;
    /** A document is shown from its first line, not from its last. */
    fromTop?: boolean;
}

export interface Completion {
    /** The input with everything filled in that all candidates share, or null if nothing can be added. */
    value: string | null;
    /** Candidates, when there is more than one. */
    options: string[];
}

interface Entry {
    name: string;
    kind: 'dir' | 'file' | 'app';
    /** Address of the markdown document behind a file. */
    twin?: string;
    /** Address of the page it belongs to. */
    page?: string;
    title?: string;
    date?: string;
    tags?: string;
    summary?: string;
}

type Folder = 'portfolio' | 'blog';

const ROOT_LABEL = '~/scorchOS';

const ROOT: Entry[] = [
    { name: 'portfolio', kind: 'dir', twin: '/portfolio.md', page: '/portfolio', title: 'Case studies' },
    { name: 'blog', kind: 'dir', twin: '/blog.md', page: '/blog', title: 'Articles' },
    { name: 'README.md', kind: 'file', twin: '/index.md', page: '/', title: 'Home' },
    { name: 'about.md', kind: 'file', twin: '/about.md', page: '/about', title: 'About me' },
    { name: 'agents.md', kind: 'file', twin: '/agents.md', title: 'Manual for agents' },
    { name: 'llms.txt', kind: 'file', twin: '/llms.txt', title: 'Map of the site for agents' },
    { name: 'playground', kind: 'app', page: '/playground', title: 'Experiments' },
    { name: 'world', kind: 'app', page: '/world', title: 'The landing page as a flight' },
];

const ROUTES: Record<string, string> = {
    '/': '/',
    '/home': '/',
    '/about': '/about',
    '/portfolio': '/portfolio',
    '/blog': '/blog',
    '/playground': '/playground',
    '/world': '/world',
    '/classic': '/classic',
};

const COMMANDS: Array<{ name: string; usage: string; about: string; group: 'Look around' | 'Read' | 'Site' | 'Shell'; run?: string }> = [
    { name: 'ls', usage: 'ls [-l] [dir]', about: 'List what is here', group: 'Look around', run: 'ls' },
    { name: 'cd', usage: 'cd <dir>', about: 'Change directory, or cd /about to go to a page', group: 'Look around' },
    { name: 'tree', usage: 'tree', about: 'The whole site at a glance', group: 'Look around', run: 'tree' },
    { name: 'open', usage: 'open <name>', about: 'Open a page, a case study or an article', group: 'Look around' },
    { name: 'cat', usage: 'cat <file>', about: 'Read a page right here', group: 'Read' },
    { name: 'head', usage: 'head <file>', about: 'Only the first lines of it', group: 'Read' },
    { name: 'grep', usage: 'grep <term> [file]', about: 'Search case studies and articles', group: 'Read' },
    { name: 'projects', usage: 'projects', about: 'All case studies', group: 'Read', run: 'projects' },
    { name: 'posts', usage: 'posts', about: 'All articles', group: 'Read', run: 'posts' },
    { name: 'whois', usage: 'whois', about: 'Who is behind this site', group: 'Read', run: 'whois' },
    { name: 'theme', usage: 'theme [dark|light]', about: 'Switch between night and day', group: 'Site', run: 'theme' },
    { name: 'lang', usage: 'lang [en|de]', about: 'Switch the language', group: 'Site' },
    { name: 'view', usage: 'view [agent|human]', about: 'See the site the way an agent reads it', group: 'Site' },
    { name: 'world', usage: 'world [day|night]', about: 'Fly through the work', group: 'Site', run: 'world' },
    { name: 'neofetch', usage: 'neofetch', about: 'About this system', group: 'Shell', run: 'neofetch' },
    { name: 'history', usage: 'history', about: 'What you have typed so far', group: 'Shell', run: 'history' },
    { name: 'clear', usage: 'clear', about: 'Clear the screen', group: 'Shell', run: 'clear' },
    { name: 'exit', usage: 'exit', about: 'Leave the terminal', group: 'Shell', run: 'exit' },
];

// Understood, but not worth a line in the help
const QUIET_COMMANDS = [
    'help',
    'man',
    'pwd',
    'whoami',
    'date',
    'echo',
    'sudo',
    'goto',
    'less',
    'more',
    'about',
    'contact',
    'rm',
    'vim',
    'vi',
    'nano',
    'emacs',
    'ping',
];

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s)>\]]+)/g;

export const escapeHtml = (text: string): string =>
    text.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[character] ?? character);

const paint = {
    brand: (text: string) => `<span class="text-[#2ab193]">${text}</span>`,
    strong: (text: string) => `<span class="font-bold text-[#2ab193]">${text}</span>`,
    key: (text: string) => `<span class="text-[#60a5fa]">${text}</span>`,
    dim: (text: string) => `<span class="text-[#64748b]">${text}</span>`,
    error: (text: string) => `<span class="text-[#ff5f56]">${text}</span>`,
    bright: (text: string) => `<span class="font-bold text-[#f0fdfa]">${text}</span>`,
};

/** Something in the output that runs a command when it is clicked. */
const runs = (command: string, label: string, className = 'text-[#60a5fa]'): string =>
    `<button type="button" data-shell-run="${escapeHtml(command)}" class="cursor-pointer ${className} underline decoration-transparent underline-offset-4 transition-colors hover:decoration-current">${label}</button>`;

/** Something in the output that puts text on the prompt, for commands that still need an argument. */
const fills = (text: string, label: string): string =>
    `<button type="button" data-shell-fill="${escapeHtml(text)}" class="cursor-pointer text-[#60a5fa] underline decoration-transparent underline-offset-4 transition-colors hover:decoration-current">${label}</button>`;

const pad = (text: string, width: number): string => text + ' '.repeat(Math.max(1, width - text.length));

const distance = (a: string, b: string): number => {
    const row = Array.from({ length: b.length + 1 }, (_, index) => index);

    for (let i = 1; i <= a.length; i++) {
        let previous = row[0];
        row[0] = i;

        for (let j = 1; j <= b.length; j++) {
            const current = row[j];
            row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
            previous = current;
        }
    }

    return row[b.length];
};

const pathOf = (address: string): string => {
    try {
        return new URL(address, window.location.origin).pathname;
    } catch {
        return address;
    }
};

/** A markdown link at the start of a line; a bracket inside its label is escaped with a backslash. */
const LEADING_LINK = /^\[((?:\\.|[^\]\\])+)\]\(([^)\s]+)\)/;
/** A date of the site starts with a year, or names a span with a dash. */
const DATE = /^\d{4}\b| — /;

const unescapeLabel = (label: string): string => label.replace(/\\([\\[\]])/g, '$1');

/**
 * What a line of facts holds: the date first, then what else is listed. A
 * line with one fact only is a date if it reads like one.
 */
const readFacts = (facts: string | undefined, separator: string): Pick<Entry, 'date' | 'tags'> => {
    const parts = (facts ?? '').split(separator).map((part) => part.trim());
    const dated = parts.length > 1 || DATE.test(parts[0]);
    const tags = parts.slice(dated ? 1 : 0).join(separator);

    return { date: (dated && parts[0]) || undefined, tags: tags || undefined };
};

/**
 * Case studies as /portfolio.md lists them: a heading, the links, a line of
 * facts, a summary. A summary may be missing, and a paragraph is told by what
 * it is, not by where it stands: the links start with one, and the facts are
 * the paragraph after them that joins a date and the categories. Every case
 * study has both (see HubMarkdownTest); should one ever not, a lone
 * paragraph still counts as facts if it reads like a date.
 */
const parsePortfolio = (text: string): Entry[] =>
    text
        .split(/\n### /)
        .slice(1)
        .flatMap((block): Entry[] => {
            const lines = block.split('\n').map((line) => line.trim());
            // The last case study runs to the end of the list, not into whatever section follows it
            const next = lines.findIndex((line, index) => index > 0 && line.startsWith('#'));
            const [heading = '', ...paragraphs] = (next < 0 ? lines : lines.slice(0, next)).filter((line) => line !== '');
            const linkAt = paragraphs.findIndex((line) => LEADING_LINK.test(line));
            const link = LEADING_LINK.exec(paragraphs[linkAt] ?? '');

            if (!link) return [];

            const page = pathOf(link[2]);
            const slug = page.split('/').pop() ?? '';
            const rest = paragraphs.slice(linkAt + 1);
            const hasFacts = rest.length > 1 || (rest[0] ?? '').includes(' · ') || /^\d{4}\b/.test(rest[0] ?? '');

            return [
                {
                    name: `${slug}.md`,
                    kind: 'file',
                    twin: `${page}.md`,
                    page,
                    title: `${heading} — ${unescapeLabel(link[1])}`,
                    ...readFacts(hasFacts ? rest[0] : undefined, ' · '),
                    summary: hasFacts ? rest[1] : rest[0],
                },
            ];
        });

/**
 * Articles as /blog.md lists them: one bullet per article, with its facts
 * after a dash, and its summary on the next line if that line is indented
 * under the bullet. An article without a date or without a summary is still
 * an article.
 */
const parseBlog = (text: string): Entry[] => {
    const lines = text.split('\n');

    return lines.flatMap((line, index): Entry[] => {
        if (!line.startsWith('- ')) return [];

        const link = LEADING_LINK.exec(line.slice(2));

        if (!link) return [];

        const page = pathOf(link[2]);
        const slug = page.split('/').pop() ?? '';
        const facts = / — ([^—]+)$/.exec(line.slice(2 + link[0].length))?.[1];
        const below = lines[index + 1] ?? '';

        return [
            {
                name: `${slug}.md`,
                kind: 'file',
                twin: `${page}.md`,
                page,
                title: unescapeLabel(link[1]),
                ...readFacts(facts, ', '),
                summary: /^\s+\S/.test(below) && !below.trimStart().startsWith('- ') ? below.trim() : undefined,
            },
        ];
    });
};

export const createShell = (host: ShellHost) => {
    const history: string[] = [];
    const folders: Record<Folder, Entry[]> = { portfolio: [], blog: [] };
    let cwd: Folder | null = null;
    let library: Promise<void> | null = null;

    const read = async (address: string): Promise<{ text: string; status: number; bytes: number }> => {
        const response = await fetch(`${address}${address.includes('?') ? '&' : '?'}lang=${host.locale()}`, {
            headers: { Accept: 'text/markdown, text/plain' },
        });

        if (!response.ok) {
            throw new Error(String(response.status));
        }

        const text = await response.text();

        return { text, status: response.status, bytes: new Blob([text]).size };
    };

    /** The lists of case studies and articles; fetched once, when the terminal opens. */
    const load = (): Promise<void> =>
        (library ??= Promise.all([read('/portfolio.md'), read('/blog.md')])
            .then(([portfolio, blog]) => {
                folders.portfolio = parsePortfolio(portfolio.text);
                folders.blog = parseBlog(blog.text);
            })
            .catch(() => {
                // Without the lists the folders are empty; pages can still be opened by address.
                library = null;
            }));

    const label = (): string => (cwd ? `${ROOT_LABEL}/${cwd}` : ROOT_LABEL);
    const here = (): Entry[] => (cwd ? folders[cwd] : ROOT);
    const everything = (): Entry[] => [...ROOT, ...folders.portfolio, ...folders.blog];

    /** Finds what a path names: a file or folder here, `folder/file`, or a page address. */
    const find = (path: string): { entry: Entry; folder: Folder | null } | null => {
        const clean = path.replace(/^(\.\/|~\/scorchOS\/|~\/)/, '').replace(/\/$/, '');

        if (clean === '' || clean === '~' || clean === '.') return null;

        const [first, ...rest] = clean.split('/');

        if (rest.length > 0 && (first === 'portfolio' || first === 'blog')) {
            const entry = folders[first].find((item) => item.name === rest.join('/') || item.name === `${rest.join('/')}.md`);

            return entry ? { entry, folder: first } : null;
        }

        const local = here().find((item) => item.name === clean || item.name === `${clean}.md`);

        if (local) return { entry: local, folder: cwd };

        // Anything on the site can be named from anywhere: `open lyftd` works in every folder
        const anywhere = everything().find((item) => item.name === clean || item.name === `${clean}.md`);

        if (anywhere) {
            return { entry: anywhere, folder: folders.portfolio.includes(anywhere) ? 'portfolio' : folders.blog.includes(anywhere) ? 'blog' : null };
        }

        return null;
    };

    const routeOf = (path: string): string | null => {
        if (ROUTES[path]) return ROUTES[path];

        const known = everything().find((entry) => entry.page === path);

        return known?.page ?? null;
    };

    const suggestion = (name: string, candidates: string[]): string | null => {
        const best = candidates
            .map((candidate) => ({ candidate, score: distance(name.toLowerCase(), candidate.toLowerCase().replace(/\.md$/, '')) }))
            .sort((a, b) => a.score - b.score)[0];

        return best && best.score <= Math.max(2, Math.floor(name.length / 3)) ? best.candidate : null;
    };

    const missing = (command: string, path: string): string => {
        const guess = suggestion(
            path,
            everything().map((entry) => entry.name),
        );
        const hint = guess ? `\n${paint.dim('Did you mean')} ${runs(`${command} ${guess}`, escapeHtml(guess))}${paint.dim('?')}` : '';

        return paint.error(`${command}: no such file or directory: ${escapeHtml(path)}`) + hint;
    };

    const list = (entries: Entry[], folder: Folder | null, long: boolean): string => {
        if (entries.length === 0) {
            return paint.dim('Nothing here yet. The list could not be loaded; try again in a moment.');
        }

        const prefix = folder && folder !== cwd ? `${folder}/` : '';

        if (!long) {
            return entries
                .map((entry) => {
                    if (entry.kind === 'dir') return runs(`cd ${entry.name}`, `${escapeHtml(entry.name)}/`, 'font-bold text-[#2ab193]');
                    if (entry.kind === 'app') return runs(`open ${entry.name}`, `${escapeHtml(entry.name)}*`, 'text-[#a78bfa]');

                    return runs(`cat ${prefix}${entry.name}`, escapeHtml(entry.name), 'text-[#ccfbf1]');
                })
                .join(folder ? '\n' : '   ');
        }

        // Slugs are long and titles longer: the title leads, the file and its facts follow below it
        return entries
            .map((entry) => {
                const command =
                    entry.kind === 'dir' ? `cd ${entry.name}` : entry.kind === 'app' ? `open ${entry.name}` : `cat ${prefix}${entry.name}`;
                const name = entry.kind === 'dir' ? `${entry.name}/` : entry.kind === 'app' ? `${entry.name}*` : `${prefix}${entry.name}`;
                const facts = [name, entry.date, entry.tags].filter(Boolean).join('  ·  ');

                return `${runs(command, escapeHtml(entry.title ?? entry.name), 'text-[#f0fdfa]')}\n  ${paint.dim(escapeHtml(facts))}`;
            })
            .join('\n');
    };

    /** A markdown document as `cat` shows it: literal, with headings set off and addresses that can be followed. */
    const print = (text: string, limit = Infinity, raw = false): string => {
        let inFrontmatter = false;
        let inFence = false;
        let lines = text.replace(/\n+$/, '').split('\n');
        let folded = '';

        // Case studies open with a long block of metadata. It is part of the file,
        // but not what someone came to read, so it is folded into one line.
        const close = lines[0]?.trim() === '---' ? lines.indexOf('---', 1) : -1;

        if (!raw && close > 0) {
            folded = `${paint.dim(`--- ${close - 1} lines of front matter,`)} ${runs(`cat --raw ${lastRead}`, 'cat --raw', 'text-[#64748b]')} ${paint.dim('shows them ---')}\n`;
            lines = lines.slice(close + 1);

            while (lines[0]?.trim() === '') lines.shift();
        }

        const shown = lines.slice(0, limit).map((raw, index) => {
            const trimmed = raw.trim();

            if ((index === 0 && trimmed === '---') || inFrontmatter) {
                inFrontmatter = index === 0 || trimmed !== '---';

                return paint.dim(escapeHtml(raw));
            }

            if (trimmed.startsWith('```')) {
                inFence = !inFence;

                return paint.dim(escapeHtml(raw));
            }

            if (inFence || raw.startsWith('>')) return paint.dim(linked(raw));
            if (/^#{1,6}\s/.test(raw)) return paint.bright(escapeHtml(raw));

            return linked(raw);
        });

        if (lines.length > limit) {
            shown.push(paint.dim(`… ${lines.length - limit} more lines`));
        }

        return folded + shown.join('\n');
    };

    const linked = (raw: string): string => {
        let html = '';
        let cursor = 0;

        const anchor = (address: string) => {
            const path = pathOf(address);
            const internal = (() => {
                try {
                    return new URL(address, window.location.origin).origin === window.location.origin;
                } catch {
                    return false;
                }
            })();
            const classes = 'underline decoration-[#115e59] underline-offset-4 transition-colors hover:text-[#2ab193] hover:decoration-current';

            // A page of this site opens in place, a twin is read right here, everything else leaves
            if (internal && /\.(md|txt)$/.test(path)) {
                return `<button type="button" data-shell-run="cat ${escapeHtml(path)}" class="cursor-pointer text-left ${classes}">${escapeHtml(address)}</button>`;
            }

            if (internal) {
                return `<a href="${escapeHtml(path)}" data-shell-open="${escapeHtml(path)}" class="${classes}">${escapeHtml(address)}</a>`;
            }

            return `<a href="${escapeHtml(address)}" target="_blank" rel="noopener noreferrer" class="${classes}">${escapeHtml(address)}</a>`;
        };

        for (const match of raw.matchAll(LINK)) {
            const start = match.index ?? 0;

            if (match[1] !== undefined) {
                html += `${escapeHtml(raw.slice(cursor, start))}[${escapeHtml(match[1])}](${anchor(match[2])})`;
            } else {
                html += escapeHtml(raw.slice(cursor, start)) + anchor(match[3]);
            }

            cursor = start + match[0].length;
        }

        return html + escapeHtml(raw.slice(cursor));
    };

    const size = (bytes: number): string => (bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} kB`);

    /** Name of the file `cat` is printing, for the link that shows its front matter. */
    let lastRead = '';

    const cat = async (command: string, path: string | undefined, limit = Infinity, raw = false): Promise<ShellReply> => {
        if (!path) {
            return {
                output: `${paint.dim('usage:')} ${command} &lt;file&gt;   ${paint.dim('for example')} ${runs(`${command} about.md`, `${command} about.md`)}`,
            };
        }

        await load();

        // A twin can also be named by its address, as the links in a document do
        const byAddress = path.startsWith('/') ? everything().find((entry) => entry.twin === path) : undefined;
        const found = byAddress ? { entry: byAddress } : find(path);

        if (!found) return { output: missing(command, path) };

        // A folder is only read when a document linked to its list by address
        if (!found.entry.twin || (found.entry.kind !== 'file' && !byAddress)) {
            return {
                output: `${paint.error(`${command}: ${escapeHtml(path)}: is a directory`)}\n${paint.dim('Try')} ${runs(`ls ${found.entry.name}`, `ls ${escapeHtml(found.entry.name)}`)}`,
            };
        }

        try {
            const document = await read(found.entry.twin);

            lastRead = path;

            const header = `${paint.brand('GET')} ${escapeHtml(found.entry.twin)}  ${paint.dim(`${document.status}  ${size(document.bytes)}`)}`;
            const footer = found.entry.page
                ? `\n\n${paint.dim('The page itself:')} ${runs(`open ${found.entry.name}`, `open ${escapeHtml(found.entry.name)}`)}`
                : '';

            return { output: `${header}\n\n${print(document.text, limit, raw)}${footer}`, fromTop: true };
        } catch (error) {
            return { output: paint.error(`${command}: ${escapeHtml(found.entry.twin)} answered ${escapeHtml((error as Error).message)}`) };
        }
    };

    const open = async (target: string | undefined): Promise<ShellReply> => {
        if (!target) {
            return { output: `${paint.dim('usage:')} open &lt;name&gt;   ${paint.dim('for example')} ${runs('open portfolio', 'open portfolio')}` };
        }

        await load();

        const page = target.startsWith('/') ? routeOf(target.replace(/\/$/, '') || '/') : (find(target)?.entry.page ?? null);

        if (!page) return { output: missing('open', target) };

        host.navigate(page);

        return { output: paint.dim(`Opening ${escapeHtml(page)} …`) };
    };

    const grep = async (term: string | undefined, path: string | undefined): Promise<ShellReply> => {
        if (!term) {
            return {
                output: `${paint.dim('usage:')} grep &lt;term&gt; [file]   ${paint.dim('for example')} ${runs('grep shopify', 'grep shopify')}`,
            };
        }

        await load();

        const needle = term.toLowerCase();
        // The line is cut at the term first and escaped piece by piece: highlighting
        // inside already escaped text could land in the middle of an entity
        const pattern = new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
        const mark = (text: string): string =>
            text
                .split(pattern)
                .map((piece, index) =>
                    index % 2 === 1 ? `<mark class="bg-[#2ab193] text-[#04110f]">${escapeHtml(piece)}</mark>` : escapeHtml(piece),
                )
                .join('');

        if (path) {
            const found = find(path);

            if (!found?.entry.twin) return { output: missing('grep', path) };

            try {
                const document = await read(found.entry.twin);
                const hits = document.text
                    .split('\n')
                    .map((line, index) => ({ line, number: index + 1 }))
                    .filter(({ line }) => line.toLowerCase().includes(needle));

                return {
                    output:
                        hits.length > 0
                            ? hits.map(({ line, number }) => `${paint.dim(String(number).padStart(4))}  ${mark(line)}`).join('\n')
                            : paint.dim(`No line of ${escapeHtml(found.entry.name)} mentions "${escapeHtml(term)}".`),
                };
            } catch {
                return { output: paint.error(`grep: ${escapeHtml(found.entry.twin)} could not be read`) };
            }
        }

        const hits = (['portfolio', 'blog'] as const).flatMap((folder) =>
            folders[folder]
                .filter((entry) => [entry.name, entry.title, entry.tags, entry.summary].some((field) => field?.toLowerCase().includes(needle)))
                .map((entry) => ({ entry, folder })),
        );

        if (hits.length === 0) {
            return { output: paint.dim(`Nothing in the case studies or articles mentions "${escapeHtml(term)}".`) };
        }

        return {
            output: hits
                .map(({ entry, folder }) => {
                    const where =
                        [entry.title, entry.tags, entry.summary].find((field) => field?.toLowerCase().includes(needle)) ?? entry.title ?? '';

                    return `${runs(`cat ${folder}/${entry.name}`, `${folder}/${escapeHtml(entry.name)}`)}\n  ${mark(where)}`;
                })
                .join('\n'),
        };
    };

    const help = (): string => {
        const groups = ['Look around', 'Read', 'Site', 'Shell'] as const;

        return (
            groups
                .map((group) => {
                    const rows = COMMANDS.filter((command) => command.group === group)
                        .map((command) => {
                            const name = command.run ? runs(command.run, command.name) : fills(`${command.name} `, command.name);
                            const rest = command.usage.slice(command.name.length);

                            return `  ${name}${paint.dim(escapeHtml(pad(rest, 22 - command.name.length)))}${command.about}`;
                        })
                        .join('\n');

                    return `${paint.brand(group)}\n${rows}`;
                })
                .join('\n\n') + `\n\n${paint.dim('Tab completes, the arrow keys recall, and everything underlined can be clicked.')}`
        );
    };

    const tree = (): string => {
        const branch = (entries: Entry[], folder: Folder): string =>
            entries
                .map((entry, index) => {
                    const last = index === entries.length - 1;

                    return `${paint.dim(`│   ${last ? '└──' : '├──'}`)} ${runs(`cat ${folder}/${entry.name}`, escapeHtml(entry.name), 'text-[#ccfbf1]')}`;
                })
                .join('\n');

        const rows = ROOT.map((entry, index) => {
            const last = index === ROOT.length - 1;
            const stem = paint.dim(last ? '└──' : '├──');

            if (entry.kind === 'dir') {
                const folder = entry.name as Folder;

                return `${stem} ${runs(`cd ${entry.name}`, `${entry.name}/`, 'font-bold text-[#2ab193]')}\n${branch(folders[folder], folder)}`;
            }

            if (entry.kind === 'app') return `${stem} ${runs(`open ${entry.name}`, `${entry.name}*`, 'text-[#a78bfa]')}`;

            return `${stem} ${runs(`cat ${entry.name}`, entry.name, 'text-[#ccfbf1]')}`;
        }).join('\n');

        return `${paint.strong(ROOT_LABEL)}\n${rows}\n\n${paint.dim(`${folders.portfolio.length} case studies, ${folders.blog.length} articles`)}`;
    };

    const neofetch = (): string => {
        const art = [
            '   _____                     _',
            '  / ____|                   | |',
            ' | (___   ___ ___  _ __ ___| |__',
            "  \\___ \\ / __/ _ \\| '__/ __| '_ \\",
            '  ____) | (_| (_) | | | (__| | | |',
            ' |_____/ \\___\\___/|_|  \\___|_| |_|',
        ];
        const facts: Array<[string, string]> = [
            ['OS', 'scorchOS'],
            ['Host', window.location.host],
            ['Shell', 'zsh, more or less'],
            ['Stack', 'Laravel, Inertia, Vue, Tailwind'],
            ['Display', `${window.innerWidth}x${window.innerHeight}`],
            ['Theme', host.isDark() ? 'night' : 'day'],
            ['Locale', host.locale()],
            ['Content', `${folders.portfolio.length} case studies, ${folders.blog.length} articles`],
        ];
        const head = `${paint.strong(escapeHtml(host.user))}@${paint.strong('scorchOS')}`;
        const lines = [
            head,
            paint.dim('-'.repeat(host.user.length + 9)),
            ...facts.map(([key, value]) => `${paint.strong(pad(key, 9))}${escapeHtml(value)}`),
        ];
        const rows = Math.max(art.length, lines.length);

        return Array.from({ length: rows }, (_, index) => `${paint.brand(escapeHtml(pad(art[index] ?? '', 37)))}${lines[index] ?? ''}`).join('\n');
    };

    const cd = async (path: string | undefined): Promise<ShellReply> => {
        if (!path || path === '~' || path === '~/scorchOS') {
            cwd = null;

            return {};
        }

        if (path === '..' || path === '../') {
            cwd = null;

            return {};
        }

        await load();

        // An address goes to that page, as it always has in this terminal
        if (path.startsWith('/')) {
            return open(path);
        }

        const found = find(path);

        if (!found) return { output: missing('cd', path) };

        if (found.entry.kind === 'dir') {
            cwd = found.entry.name as Folder;

            return { output: list(folders[cwd], cwd, false) };
        }

        return found.entry.page ? open(path) : { output: paint.error(`cd: not a directory: ${escapeHtml(path)}`) };
    };

    const run = async (input: string): Promise<ShellReply> => {
        const command = input.trim();

        if (!command) return {};

        history.push(command);

        const [name, ...args] = command.split(/\s+/);
        const flags = args.filter((arg) => arg.startsWith('-'));
        const words = args.filter((arg) => !arg.startsWith('-'));

        switch (name.toLowerCase()) {
            case 'help':
            case 'man':
                return { output: help(), fromTop: true };
            case 'clear':
                return { clear: true };
            case 'ls': {
                await load();

                const long = flags.some((flag) => /l|a/.test(flag));

                if (!words[0]) return { output: list(here(), cwd, long) };

                const found = find(words[0]);

                if (!found) return { output: missing('ls', words[0]) };

                return found.entry.kind === 'dir'
                    ? { output: list(folders[found.entry.name as Folder], found.entry.name as Folder, long) }
                    : { output: list([found.entry], found.folder, true) };
            }
            case 'projects':
                await load();

                return { output: list(folders.portfolio, 'portfolio', true), fromTop: true };
            case 'posts':
                await load();

                return { output: list(folders.blog, 'blog', true), fromTop: true };
            case 'tree':
                await load();

                return { output: tree(), fromTop: true };
            case 'cd':
                return cd(words[0]);
            case 'pwd':
                return { output: label() };
            case 'open':
            case 'goto':
                return open(words[0]);
            case 'cat':
            case 'less':
            case 'more':
                return cat('cat', words[0], Infinity, flags.includes('--raw'));
            case 'head': {
                const count = Number(args[args.indexOf('-n') + 1]);

                return cat('head', words.filter((word) => word !== String(count))[0], Number.isFinite(count) && args.includes('-n') ? count : 12);
            }
            case 'grep':
                return grep(words[0], words[1]);
            case 'whois':
            case 'about':
                return cat('cat', 'about.md');
            case 'contact':
                return {
                    output: `${paint.dim('Everything is at the end of')} ${runs('cat about.md', 'about.md')}${paint.dim(', or on the page:')} ${runs('open about.md', 'open about')}`,
                };
            case 'whoami':
                return { output: escapeHtml(host.user) };
            case 'date':
                return { output: escapeHtml(new Date().toString()) };
            case 'echo':
                return { output: escapeHtml(args.join(' ')) };
            case 'history':
                return { output: history.map((entry, index) => `${paint.dim(String(index + 1).padStart(4))}  ${escapeHtml(entry)}`).join('\n') };
            case 'theme': {
                const next = words[0] === 'dark' || words[0] === 'night' ? true : words[0] === 'light' || words[0] === 'day' ? false : !host.isDark();

                host.setDark(next);

                // In the world the flight's time of day decides; the choice is kept for the other pages
                const note = host.ownsTheme?.() ? ` ${paint.dim('for the other pages; the world keeps its own time of day')}` : '';

                return { output: `${paint.dim('theme:')} ${next ? 'night' : 'day'}${note}` };
            }
            case 'lang': {
                if (words[0] !== 'en' && words[0] !== 'de') {
                    return {
                        output: `${paint.dim('lang:')} ${escapeHtml(host.locale())}   ${runs('lang en', 'lang en')}  ${runs('lang de', 'lang de')}`,
                    };
                }

                host.setLocale(words[0]);

                return { output: `${paint.dim('lang:')} ${words[0]}` };
            }
            case 'view': {
                const mode = words[0] === 'human' ? 'human' : 'agent';

                host.setView(mode);

                return { output: paint.dim(`Showing the site to ${mode === 'agent' ? 'an agent' : 'a human'} …`) };
            }
            case 'world':
                host.navigate(words[0] === 'day' || words[0] === 'night' ? `/world?at=${words[0]}` : '/world');

                return { output: paint.dim('Taking off …') };
            case 'neofetch':
                await load();

                return { output: neofetch() };
            case 'sudo':
                if (words[0] === 'retry') {
                    host.reload();

                    return {};
                }

                return { output: paint.error('Password required for sudo. Access denied.') };
            case 'rm':
                return {
                    output:
                        paint.error('rm: this is a portfolio, not a playground.') +
                        paint.dim(' That one is over there: ') +
                        runs('open playground', 'open playground'),
                };
            case 'vim':
            case 'vi':
            case 'nano':
            case 'emacs':
                return { output: `${paint.dim(`${escapeHtml(name)}: read-only file system. To read something, use`)} ${fills('cat ', 'cat')}` };
            case 'ping':
                return { output: 'pong' };
            case 'exit':
                host.close();

                return {};
            default: {
                await load();

                // A bare name of something on the site is taken as "open it"
                const named = find(name);

                if (named && args.length === 0) {
                    return named.entry.kind === 'file' ? cat('cat', name) : named.entry.kind === 'dir' ? cd(name) : open(name);
                }

                const guess = suggestion(name, [...COMMANDS.map((entry) => entry.name), ...QUIET_COMMANDS]);
                const hint = guess
                    ? `\n${paint.dim('Did you mean')} ${fills(`${guess} ${args.join(' ')}`.trim(), escapeHtml(guess))}${paint.dim('?')}`
                    : `\n${paint.dim('Type')} ${runs('help', 'help')} ${paint.dim('to see what there is.')}`;

                return { output: paint.error(`zsh: command not found: ${escapeHtml(name)}`) + hint };
            }
        }
    };

    const optionsFor = (command: string): string[] | null =>
        ({ theme: ['dark', 'light'], lang: ['en', 'de'], view: ['agent', 'human'], world: ['day', 'night'] })[command] ?? null;

    const candidates = (input: string): { stem: string; base: string; names: string[] } => {
        const tokens = input.split(/\s+/);

        if (tokens.length <= 1) {
            const names = [...COMMANDS.map((command) => command.name), 'help'].filter((name) => name.startsWith(tokens[0].toLowerCase()));

            return { stem: tokens[0], base: '', names: names.map((name) => `${name} `) };
        }

        const command = tokens[0].toLowerCase();
        const stem = tokens[tokens.length - 1];
        const base = input.slice(0, input.length - stem.length);
        const fixed = optionsFor(command);

        if (fixed) return { stem, base, names: fixed.filter((option) => option.startsWith(stem)) };

        const slash = stem.indexOf('/');
        const folder = slash > 0 ? stem.slice(0, slash) : null;

        if (folder === 'portfolio' || folder === 'blog') {
            return { stem, base, names: folders[folder].map((entry) => `${folder}/${entry.name}`).filter((name) => name.startsWith(stem)) };
        }

        const names = here()
            .filter((entry) => (command === 'cd' ? entry.kind === 'dir' : command === 'cat' || command === 'head' ? entry.kind !== 'app' : true))
            .map((entry) => (entry.kind === 'dir' ? `${entry.name}/` : entry.name));

        return { stem, base, names: names.filter((name) => name.toLowerCase().startsWith(stem.toLowerCase())) };
    };

    const complete = (input: string): Completion => {
        const { stem, base, names } = candidates(input);

        if (names.length === 0) return { value: null, options: [] };
        if (names.length === 1) return { value: base + names[0], options: [] };

        let shared = names[0];

        for (const name of names) {
            while (!name.toLowerCase().startsWith(shared.toLowerCase())) shared = shared.slice(0, -1);
        }

        return { value: shared.length > stem.length ? base + shared : null, options: names.map((name) => name.trim()) };
    };

    /** What the prompt offers in grey behind the cursor: the last command that began this way, or the one completion. */
    const suggest = (input: string): string => {
        if (!input.trim()) return '';

        const recalled = [...history].reverse().find((entry) => entry.startsWith(input) && entry !== input);

        if (recalled) return recalled.slice(input.length);

        const { base, names } = candidates(input);
        const full = names.length === 1 ? base + names[0] : '';

        return full.startsWith(input) ? full.slice(input.length).trimEnd() : '';
    };

    /** First line of a fresh terminal: where to start, each of them one click away. */
    const greeting = (): string =>
        `${paint.dim('Type')} ${runs('help', 'help')}${paint.dim(', or start with')} ${runs('ls', 'ls')}${paint.dim(',')} ${runs('projects', 'projects')}${paint.dim(',')} ${runs('posts', 'posts')} ${paint.dim('or')} ${runs('cat about.md', 'cat about.md')}${paint.dim('.')}`;

    return { run, complete, suggest, greeting, history, label, warm: load };
};

export type Shell = ReturnType<typeof createShell>;
