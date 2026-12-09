import { LiteralError, parseDefaultExport, type Literal } from '@/lib/literal';
import { computed, ref, shallowRef, watch } from 'vue';

/**
 * Daniel's skills live in one file, skills.js, as text. The About page shows
 * whatever that file says, and the editor on that page edits the very same
 * text: change a line and the page follows. A reload brings the original back.
 */

export interface SkillGroup {
    /** Key in the file, e.g. "backend". */
    key: string;
    /** Either plain items, or items under a label such as PHP or CSS. */
    rows: Array<{ label: string | null; items: string[] }>;
}

export interface Skills {
    designTools: string[];
    codeLanguages: string[];
    technologies: SkillGroup[];
}

const DEFAULTS = {
    designTools: ['Figma', 'Adobe CC', 'Photoshop', 'Illustrator', 'InDesign', 'After Effects', 'Premiere Pro'],
    codeLanguages: ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'PHP', 'Blade', 'Liquid', 'SQL'],
    technologies: {
        backend: {
            php: ['Laravel', 'Statamic', 'Livewire', 'Filament', 'Nova', 'Jetstream', 'Cashier', 'Spark', 'Inertia', 'Horizon', 'PHPUnit'],
            js: ['Nuxt', 'Next.js'],
            shopify: ['Liquid', 'Hydrogen (React)', 'Oxygen', 'Sanity'],
        },
        frontend: {
            js: ['Vue.js', 'React', 'Astro', 'Alpine.js'],
            css: ['Tailwind', 'shadcn-vue', 'Bootstrap'],
        },
        motion: ['Remotion', 'GSAP', 'Three.js'],
        mobile: ['Capacitor', 'iOS', 'Xcode', 'TestFlight', 'Swift (native plugins)'],
        devOps: [
            'CLI',
            'Homebrew',
            'Git',
            'GitHub Actions',
            'CI/CD',
            'AWS',
            'Hetzner',
            'Cloudflare',
            'Docker',
            'S3',
            'EC2',
            'Nginx',
            'Node.js',
            'Vite',
            'Valet',
            'Envoyer',
            'Forge',
        ],
        databases: ['MySQL', 'SQLite', 'GraphQL'],
        ai: ['Claude Code (CLI)', 'Claude API', 'OpenAI API', 'Agents', 'MCP', 'Prompt Engineering', 'Cursor'],
        analytics: [
            'Google Analytics',
            'Google Tag Manager',
            'Google Search Console',
            'Google Lighthouse',
            'PageSpeed Insights',
            'Conversions API',
            'Google Consent Mode',
            'Cloudflare Web Analytics',
            'Microsoft Clarity',
            'Meta Pixel',
            'Hotjar',
        ],
    },
    languages: ['German (native)', 'English (professional, C2)'],
    openSource: ['Omarchy (omarchy.org)', 'Laravel Cashier'],
};

const LINE_WIDTH = 78;

/** Writes a list the way a formatter would: on one line if it fits, otherwise filled line by line. */
const writeList = (items: string[], indent: string, lead: number): string => {
    const quoted = items.map((item) => `'${item.replace(/'/g, "\\'")}'`);
    const flat = `[${quoted.join(', ')}]`;

    // `lead` is what already stands on the line: the indent and the name of the list
    if (lead + flat.length + 1 <= LINE_WIDTH) return flat;

    const inner = `${indent}  `;
    const lines: string[] = [];
    let line = inner;

    quoted.forEach((item) => {
        if (line.length + item.length + 1 > LINE_WIDTH && line.trim() !== '') {
            lines.push(line.trimEnd());
            line = inner;
        }

        line += `${item}, `;
    });

    lines.push(line.trimEnd());

    return `[\n${lines.join('\n')}\n${indent}]`;
};

const writeValue = (value: unknown, indent: string, lead = indent.length): string => {
    if (Array.isArray(value)) return writeList(value as string[], indent, lead);

    const inner = `${indent}  `;
    const entries = Object.entries(value as Record<string, unknown>).map(
        ([key, entry]) => `${inner}${key}: ${writeValue(entry, inner, inner.length + key.length + 2)},`,
    );

    return `{\n${entries.join('\n')}\n${indent}}`;
};

const ORIGINAL = `// skills.js
// This file is the Skills section of this page: edit a line and the
// section follows as you type. Reloading the page brings my version back.

export default ${writeValue(DEFAULTS, '')};
`;

const LABELS: Record<string, string> = { php: 'PHP', js: 'JS', css: 'CSS', ai: 'AI' };

const labelOf = (key: string): string => LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1);

const listOf = (value: Literal | undefined): string[] =>
    Array.isArray(value) ? value.filter((item) => typeof item === 'string' || typeof item === 'number').map(String) : [];

/** Takes whatever the file exports and keeps what the page knows how to show. */
const read = (exported: Literal): Skills => {
    const file = exported && typeof exported === 'object' && !Array.isArray(exported) ? exported : {};
    const technologies = file.technologies && typeof file.technologies === 'object' && !Array.isArray(file.technologies) ? file.technologies : {};

    return {
        designTools: listOf(file.designTools),
        codeLanguages: listOf(file.codeLanguages),
        technologies: Object.entries(technologies).flatMap(([key, value]): SkillGroup[] => {
            if (Array.isArray(value)) {
                return [{ key, rows: [{ label: null, items: listOf(value) }] }];
            }

            if (value && typeof value === 'object') {
                return [{ key, rows: Object.entries(value).map(([label, items]) => ({ label: labelOf(label), items: listOf(items) })) }];
            }

            return [];
        }),
    };
};

const source = ref(ORIGINAL);
const problem = shallowRef<LiteralError | null>(null);
const skills = shallowRef<Skills>(read(parseDefaultExport(ORIGINAL)));

// A file with a mistake in it keeps showing what it said before the mistake
watch(source, (text) => {
    try {
        skills.value = read(parseDefaultExport(text));
        problem.value = null;
    } catch (error) {
        problem.value = error instanceof LiteralError ? error : new LiteralError('This file cannot be read', 1, 1);
    }
});

export function useSkills() {
    return {
        /** The text of skills.js as it currently stands. */
        source,
        skills,
        /** What is wrong with the text, if it cannot be read. */
        problem,
        isModified: computed(() => source.value !== ORIGINAL),
        reset: () => {
            source.value = ORIGINAL;
        },
    };
}
