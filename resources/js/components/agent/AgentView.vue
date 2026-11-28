<script setup lang="ts">
import ViewModeSwitch from '@/components/agent/ViewModeSwitch.vue';
import { useCommandMenu } from '@/composables/useCommandMenu';
import { useViewMode } from '@/composables/useViewMode';
import { htmlPathForTwin, markdownTwinPath } from '@/lib/markdown-twin';
import { router, usePage } from '@inertiajs/vue3';
import { ArrowUpRight, Check, Copy } from 'lucide-vue-next';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';

/**
 * The site as an agent reads it: the markdown twin of the current page,
 * fetched from the same URL an agent would use and printed as it arrives.
 * Nothing is rewritten for the screen. Pages without a twin show llms.txt,
 * because that is what an agent falls back to.
 */

interface Segment {
    text: string;
    href?: string;
}

interface Line {
    kind: 'heading' | 'quote' | 'meta' | 'text' | 'blank';
    raw: string;
    segments: Segment[];
}

const { t, locale } = useI18n();
const { isAgent, setMode, syncAddress } = useViewMode();
const { isOpen: isCommandMenuOpen } = useCommandMenu();
const page = usePage();

const container = ref<HTMLElement | null>(null);
const lines = shallowRef<Line[]>([]);
const source = ref('');
const request = ref('');
const hasTwin = ref(true);
const status = ref<'loading' | 'ready' | 'error'>('loading');
const isSlow = ref(false);
const bytes = ref(0);
const statusCode = ref(0);
const contentType = ref('');
const isCopied = ref(false);

/** Lines up to this index are printed; the ones after it are still cipher. */
const revealed = ref(Infinity);
const tick = ref(0);

const REVEAL_LINES = 64;
const LINES_PER_FRAME = 2.4;
const CIPHER = '*?><[]&@#)(.%$-_:/;!';
const LINK = /\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s)>\]]+)/g;

let requestToken = 0;
let slowTimer: ReturnType<typeof setTimeout> | null = null;
let copyTimer: ReturnType<typeof setTimeout> | null = null;
let revealFrame = 0;

const size = computed(() => (bytes.value < 1024 ? `${bytes.value} B` : `${(bytes.value / 1024).toFixed(1)} kB`));
// A common rule of thumb for English prose; marked as an estimate in the UI
const tokens = computed(() => Math.round(source.value.length / 4).toLocaleString(locale.value === 'de' ? 'de-DE' : 'en-US'));
const gutter = computed(() => String(lines.value.length).length);

const segmentsOf = (raw: string): Segment[] => {
    const segments: Segment[] = [];
    let cursor = 0;

    for (const match of raw.matchAll(LINK)) {
        const start = match.index ?? 0;

        if (match[1] !== undefined) {
            // The label stays literal markdown; only the address is the link
            segments.push({ text: raw.slice(cursor, start) + `[${match[1]}](` }, { text: match[2], href: match[2] });
            cursor = start + match[0].length - 1;
        } else {
            segments.push({ text: raw.slice(cursor, start) }, { text: match[3], href: match[3] });
            cursor = start + match[0].length;
        }
    }

    segments.push({ text: raw.slice(cursor) });

    return segments.filter((segment) => segment.text !== '');
};

const parse = (text: string): Line[] => {
    let inFrontmatter = false;
    let inFence = false;

    return text
        .replace(/\n+$/, '')
        .split('\n')
        .map((raw, index): Line => {
            const trimmed = raw.trim();

            if ((index === 0 && trimmed === '---') || inFrontmatter) {
                inFrontmatter = index === 0 || trimmed !== '---';

                return { kind: 'meta', raw, segments: [{ text: raw }] };
            }

            if (trimmed.startsWith('```')) {
                inFence = !inFence;

                return { kind: 'meta', raw, segments: [{ text: raw }] };
            }

            if (inFence) {
                return { kind: 'meta', raw, segments: [{ text: raw }] };
            }

            if (trimmed === '') {
                return { kind: 'blank', raw, segments: [] };
            }

            const kind = /^#{1,6}\s/.test(raw) ? 'heading' : raw.startsWith('>') ? 'quote' : 'text';

            return { kind, raw, segments: segmentsOf(raw) };
        });
};

const cipherOf = (raw: string, index: number): string => {
    // Restless right at the edge of the print, still further down
    const seed = index - revealed.value < 5 ? tick.value : 0;
    let output = '';

    for (let position = 0; position < raw.length; position++) {
        const character = raw[position];
        output += character === ' ' ? ' ' : CIPHER[(position * 7 + index * 13 + seed * 5) % CIPHER.length];
    }

    return output;
};

const stopReveal = () => {
    cancelAnimationFrame(revealFrame);
    revealed.value = Infinity;
};

const startReveal = () => {
    cancelAnimationFrame(revealFrame);

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        revealed.value = Infinity;

        return;
    }

    revealed.value = 0;

    const step = () => {
        revealed.value += LINES_PER_FRAME;
        tick.value++;

        if (revealed.value < Math.min(REVEAL_LINES, lines.value.length)) {
            revealFrame = requestAnimationFrame(step);
        } else {
            revealed.value = Infinity;
        }
    };

    revealFrame = requestAnimationFrame(step);
};

const load = async () => {
    if (!isAgent.value) return;

    // A page visit replaces the address; the agent view stays linkable
    syncAddress();

    const twin = markdownTwinPath(page.url);
    const target = twin ? `${twin}?lang=${locale.value}` : '/llms.txt';
    const token = ++requestToken;

    request.value = target;
    hasTwin.value = twin !== null;
    status.value = 'loading';
    isSlow.value = false;

    if (slowTimer) clearTimeout(slowTimer);
    // No "fetching" flash for a document that arrives right away
    slowTimer = setTimeout(() => (isSlow.value = true), 200);

    try {
        const response = await fetch(target, { headers: { Accept: 'text/markdown, text/plain' } });

        if (!response.ok) {
            throw new Error(`${target} answered ${response.status}`);
        }

        const text = await response.text();

        if (token !== requestToken) return;

        source.value = text;
        statusCode.value = response.status;
        contentType.value = (response.headers.get('content-type') ?? '').split(';')[0].trim();
        bytes.value = new Blob([text]).size;
        lines.value = parse(text);
        status.value = 'ready';
        startReveal();

        await nextTick();
        container.value?.scrollTo({ top: 0, behavior: 'instant' });
    } catch {
        if (token === requestToken) {
            status.value = 'error';
        }
    } finally {
        if (token === requestToken && slowTimer) {
            clearTimeout(slowTimer);
            isSlow.value = false;
        }
    }
};

watch([isAgent, () => page.url, locale], load, { immediate: true });

watch(isAgent, (active) => {
    if (!active) {
        stopReveal();
    }
});

const copy = async () => {
    try {
        await navigator.clipboard.writeText(source.value);
        isCopied.value = true;

        if (copyTimer) clearTimeout(copyTimer);
        copyTimer = setTimeout(() => (isCopied.value = false), 1600);
    } catch {
        isCopied.value = false;
    }
};

// Links inside the document lead to other documents: a twin opens its page in
// this same view, a file opens as the file, everything else leaves the site.
const follow = (event: MouseEvent, href: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;

    let url: URL;

    try {
        url = new URL(href, window.location.origin);
    } catch {
        return;
    }

    if (url.origin !== window.location.origin) return;

    const html = htmlPathForTwin(url.pathname) ?? url.pathname;

    if (/\.(md|txt|xml)$/.test(html)) return;

    event.preventDefault();
    router.visit(html);
};

const isExternal = (href: string): boolean => {
    try {
        return new URL(href, window.location.origin).origin !== window.location.origin;
    } catch {
        return false;
    }
};

// The name leads home, to the page itself: clicking it is the way out of this view
const goHome = () => {
    setMode('human');
    router.visit('/');
};

const onKeyDown = (event: KeyboardEvent) => {
    // An Escape that closes the command menu belongs to the menu
    if (event.key === 'Escape' && isAgent.value && !event.defaultPrevented && !isCommandMenuOpen.value) {
        setMode('human');
    }
};

onMounted(() => document.addEventListener('keydown', onKeyDown));

onBeforeUnmount(() => {
    document.removeEventListener('keydown', onKeyDown);
    cancelAnimationFrame(revealFrame);
    if (slowTimer) clearTimeout(slowTimer);
    if (copyTimer) clearTimeout(copyTimer);
});
</script>

<template>
    <Teleport to="body">
        <div
            v-if="isAgent"
            ref="container"
            class="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-background font-mono text-neutral-700 dark:text-neutral-300"
        >
            <header class="sticky top-0 z-10 bg-background">
                <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 p-6 lg:px-8">
                    <a
                        href="/"
                        class="scramble-trigger text-sm font-bold tracking-wider text-neutral-900 uppercase dark:text-white"
                        @click.prevent="goHome"
                        >Daniel Schmier</a
                    >
                    <div class="flex items-center gap-3">
                        <ViewModeSwitch />
                        <kbd
                            class="hidden rounded-sm border border-neutral-300 bg-neutral-100/70 px-1 py-px font-mono text-[10px] leading-4 text-neutral-500 md:block dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-400"
                            :title="t('agent.leave')"
                            >esc</kbd
                        >
                    </div>
                    <div class="flex items-center gap-5 text-xs tracking-wider">
                        <button
                            type="button"
                            class="flex cursor-pointer items-center gap-1.5 text-neutral-500 transition-colors hover:text-neutral-900 disabled:cursor-default disabled:opacity-40 dark:hover:text-white"
                            :disabled="status !== 'ready'"
                            @click="copy"
                        >
                            <component :is="isCopied ? Check : Copy" class="size-3" :class="{ 'text-brand-500 dark:text-brand-400': isCopied }" />
                            <span aria-live="polite">{{ isCopied ? t('agent.copied') : t('agent.copy') }}</span>
                        </button>
                        <a
                            :href="request"
                            target="_blank"
                            rel="noopener"
                            class="flex items-center gap-1 text-neutral-500 transition-colors hover:cursor-ne-resize hover:text-neutral-900 dark:hover:text-white"
                            >{{ t('agent.raw') }}<ArrowUpRight class="size-3"
                        /></a>
                    </div>
                </div>
            </header>

            <main class="mx-auto max-w-7xl px-6 pt-10 pb-32 md:pt-16 lg:px-8">
                <p class="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs tracking-wider text-neutral-500 tabular-nums">
                    <span class="whitespace-nowrap">
                        <span class="text-brand-500 dark:text-brand-400">GET</span>
                        <span class="ml-2 text-neutral-900 dark:text-white">{{ request }}</span>
                    </span>
                    <template v-if="status === 'ready'">
                        <span>{{ statusCode }}</span>
                        <span>{{ contentType }}</span>
                        <span class="whitespace-nowrap">{{ size }}</span>
                        <span class="whitespace-nowrap">{{ t('agent.tokens', { count: tokens }) }}</span>
                    </template>
                </p>
                <p class="mt-3 max-w-2xl text-xs leading-relaxed text-neutral-500">
                    {{ hasTwin ? t('agent.hint') : t('agent.noTwin', { path: page.url.split('?')[0] }) }}
                </p>

                <p v-if="status === 'loading' && isSlow" class="mt-12 text-sm text-neutral-500">{{ t('agent.loading') }}</p>

                <p v-else-if="status === 'error'" class="mt-12 max-w-xl text-sm leading-relaxed">
                    {{ t('agent.error') }}
                </p>

                <div v-else-if="status === 'ready'" class="mt-12 max-w-[92ch] text-[13px] leading-[1.75] md:text-sm md:leading-[1.75]">
                    <div v-for="(line, index) in lines" :key="index" class="flex">
                        <span
                            class="hidden shrink-0 pr-5 text-right text-neutral-400 tabular-nums select-none sm:block dark:text-neutral-600"
                            :style="{ width: `calc(${gutter}ch + 1.25rem)` }"
                            aria-hidden="true"
                            >{{ index + 1 }}</span
                        >
                        <span v-if="line.kind === 'blank'" class="min-w-0 flex-1">&nbsp;</span>
                        <span
                            v-else-if="index >= revealed"
                            class="min-w-0 flex-1 break-words whitespace-pre-wrap text-brand-500/70 dark:text-brand-400/60"
                            aria-hidden="true"
                            >{{ cipherOf(line.raw, index) }}</span
                        >
                        <span
                            v-else
                            class="min-w-0 flex-1 break-words whitespace-pre-wrap"
                            :class="{
                                'font-bold text-neutral-900 dark:text-white': line.kind === 'heading',
                                'text-neutral-500': line.kind === 'quote' || line.kind === 'meta',
                            }"
                            ><template v-for="(segment, segmentIndex) in line.segments" :key="segmentIndex"
                                ><a
                                    v-if="segment.href"
                                    :href="segment.href"
                                    :target="isExternal(segment.href) ? '_blank' : undefined"
                                    :rel="isExternal(segment.href) ? 'noopener noreferrer' : undefined"
                                    class="border-b border-b-neutral-400/40 text-neutral-500 transition-colors hover:cursor-ne-resize hover:border-b-brand-400 hover:text-neutral-900 dark:border-b-neutral-600/60 dark:hover:text-white"
                                    @click="follow($event, segment.href)"
                                    >{{ segment.text }}</a
                                ><template v-else>{{ segment.text }}</template></template
                            ></span
                        >
                    </div>
                </div>
            </main>
        </div>
    </Teleport>
</template>
