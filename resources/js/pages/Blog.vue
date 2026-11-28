<script setup lang="ts">
import ArrowLoop from '@/components/ArrowLoop.vue';
import CommandTrigger from '@/components/CommandTrigger.vue';
import FooterArea from '@/components/FooterArea.vue';
import ProgressiveBlur from '@/components/ProgressiveBlur.vue';
import TextReveal from '@/components/TextReveal.vue';
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';
import { useActiveIndicator } from '@/composables/useActiveIndicator';
import { useCommandMenu } from '@/composables/useCommandMenu';
import { usePosts, type BlogPost } from '@/composables/usePosts';
import { formatDate } from '@/lib/dates';
import { library } from '@fortawesome/fontawesome-svg-core';
import { faSparkles } from '@fortawesome/sharp-light-svg-icons';
import { Head, Link } from '@inertiajs/vue3';
import { breakpointsTailwind, useBreakpoints } from '@vueuse/core';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

library.add(faSparkles);

const { t, locale } = useI18n();
const { open: openCommandMenu } = useCommandMenu();
const { posts, getAllCategories } = usePosts();

const getCategoryIcon = (category: string | null) => {
    switch (category) {
        case 'Journal':
            return '/icons/system-regular-20-bookmark-hover-bookmark-1.json';
        case 'Craft':
            return '/icons/system-regular-34-code-hover-code.json';
        default:
            return '/icons/system-regular-20-bookmark-hover-bookmark-1.json';
    }
};

const pageTitle = 'Blog – Daniel Schmier';
const pageDescription = 'Articles and insights on design, development, the creative industry and creative explorations.';
const ogTitle = 'Blog – Daniel Schmier';

const ogUrl = computed(() => {
    if (typeof window !== 'undefined') {
        return window.location.href;
    }
    return '';
});

const selectedCategory = ref<string | null>(null);
const filterGroup = ref<HTMLElement | null>(null);
const { indicatorStyle, animated } = useActiveIndicator(filterGroup, selectedCategory);
const categories = getAllCategories();

const filteredPosts = computed(() => {
    if (!selectedCategory.value) {
        return posts.value;
    }
    return posts.value.filter((post) => post.category.includes(selectedCategory.value!));
});

const toggleCategory = (category: string | null) => {
    selectedCategory.value = selectedCategory.value === category ? null : category;
};

// Pagination. A row of the index takes a fraction of the room a card took, so a page holds more.
const breakpoints = useBreakpoints(breakpointsTailwind);
const isMobile = breakpoints.smaller('md');
const currentPage = ref(1);
const perPage = computed(() => (isMobile.value ? 7 : 11));

const paginatedPosts = computed(() => {
    const start = (currentPage.value - 1) * perPage.value;
    return filteredPosts.value.slice(start, start + perPage.value);
});

// The newest post of the current filter stands large above the index; further pages are index only
const leadPost = computed(() => (currentPage.value === 1 ? (paginatedPosts.value[0] ?? null) : null));
const indexPosts = computed(() => (leadPost.value ? paginatedPosts.value.slice(1) : paginatedPosts.value));

const hrefOf = (post: BlogPost): string => `/blog/${post.category[0].toLowerCase()}/${post.slug}`;

// Reset pagination when category changes
watch(selectedCategory, () => {
    currentPage.value = 1;
});
</script>

<template>
    <Head :title="pageTitle">
        <!-- Standard meta tags -->
        <meta name="description" :content="pageDescription" />

        <!-- Open Graph / Facebook (Meta) -->
        <meta property="og:url" :content="ogUrl" />
        <meta property="og:title" :content="ogTitle" />
        <meta property="og:description" :content="pageDescription" />

        <!-- Twitter (X) -->
        <meta name="twitter:url" :content="ogUrl" />
        <meta name="twitter:title" :content="ogTitle" />
        <meta name="twitter:description" :content="pageDescription" />
    </Head>
    <div class="min-h-screen bg-white pt-32 pb-20 text-neutral-900 md:pt-40 md:pb-0 dark:bg-black dark:text-white">
        <!-- Header / Navigation -->
        <header class="pointer-events-none fixed top-0 right-0 left-0 z-100 mx-auto">
            <ProgressiveBlur class="absolute inset-0 -z-10 h-full w-full" />
            <div class="mx-auto flex w-full max-w-7xl items-center justify-between p-6 px-6 sm:px-6 md:p-6 lg:px-8">
                <!-- Name (Top Left) -->
                <div class="pointer-events-auto">
                    <Link
                        href="/"
                        class="scramble-trigger vt-site-name inline-block text-sm font-bold tracking-wider text-neutral-900 uppercase dark:text-white"
                        >Daniel Schmier</Link
                    >
                </div>

                <div
                    class="vt-site-nav pointer-events-auto fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-1/2 flex -translate-x-1/2 transform items-center gap-2 rounded-full border border-neutral-200 bg-white/80 p-1.5 shadow-2xl backdrop-blur-xs md:absolute md:bottom-auto dark:border-white/10 dark:bg-neutral-900/80"
                    ref="filterGroup"
                >
                    <span
                        aria-hidden="true"
                        class="pointer-events-none absolute top-0 left-0 rounded-full bg-neutral-900 shadow-lg dark:bg-white"
                        :class="animated && 'transition-[transform,width,opacity] duration-500 ease-spring motion-reduce:transition-none'"
                        :style="indicatorStyle"
                    />
                    <button
                        @click="toggleCategory(null)"
                        :data-active="selectedCategory === null"
                        class="relative flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors duration-300"
                        :class="
                            selectedCategory === null
                                ? 'text-white dark:text-black'
                                : 'text-neutral-500 hover:cursor-pointer hover:bg-neutral-100 hover:text-neutral-900 dark:text-white/50 dark:hover:bg-white/5 dark:hover:text-white'
                        "
                    >
                        <span>{{ t('blog.filters.all') }}</span>
                    </button>
                    <button
                        v-for="category in categories"
                        :key="category"
                        @click="toggleCategory(category)"
                        :data-active="selectedCategory === category"
                        :class="[
                            `cat-btn-${category}`,
                            'group relative flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors duration-300',
                            selectedCategory === category
                                ? 'text-white dark:text-black'
                                : 'text-neutral-500 hover:cursor-pointer hover:bg-neutral-100 hover:text-neutral-900 dark:text-white/50 dark:hover:bg-white/5 dark:hover:text-white',
                        ]"
                    >
                        <lord-icon :src="getCategoryIcon(category)" trigger="hover" :target="`.cat-btn-${category}`" class="current-color size-4" />
                        <span>{{ t(`blog.categories.${category}`) }}</span>
                    </button>
                </div>

                <!-- Command Menu (Top Right) -->
                <div class="pointer-events-auto flex items-center gap-4">
                    <CommandTrigger @click="openCommandMenu" />
                </div>
            </div>
        </header>

        <main class="mx-auto max-w-7xl px-6 lg:px-8">
            <!-- Hero Text -->
            <div class="mx-auto mb-22 max-w-[calc(1280px-64px)] md:mb-32">
                <h2 class="mb-6 text-sm tracking-widest text-neutral-500 uppercase dark:text-white/30">{{ t('blog.title') }}</h2>
                <h1 class="max-w-2xl font-sans text-3xl font-bold text-neutral-900 dark:text-white">
                    <TextReveal :text="t('blog.hero.line1')" />
                    <br />
                    <TextReveal :text="t('blog.hero.line2')" class="text-neutral-400 dark:text-white/30" :delay="1.5" />
                </h1>
            </div>

            <!-- Posts: the newest one large, the rest as an index -->
            <div v-if="filteredPosts.length > 0">
                <Link
                    v-if="leadPost"
                    :href="hrefOf(leadPost)"
                    class="group block rounded-lg pb-12 outline-offset-8 focus-visible:outline-2 focus-visible:outline-brand-400 md:pb-16"
                >
                    <div class="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-neutral-500 tabular-nums md:mb-6">
                        <span
                            v-for="category in leadPost.category"
                            :key="category"
                            class="rounded-full border border-neutral-200 bg-neutral-100 px-3 py-1 text-[10px] text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900/50 dark:text-neutral-300"
                        >
                            {{ t(`blog.categories.${category}`) }}
                        </span>
                        <time :datetime="leadPost.date">{{ formatDate(leadPost.date, 'text', locale) }}</time>
                        <span aria-hidden="true">/</span>
                        <span>{{ leadPost.readingTime }} {{ t('blog.readingTime') }}</span>
                    </div>

                    <h3
                        class="max-w-5xl font-sans text-[clamp(2rem,5.2vw,4.5rem)] leading-[1.04] font-bold tracking-[-0.02em] text-balance text-neutral-900 transition-colors duration-300 group-hover:text-neutral-600 dark:text-white dark:group-hover:text-neutral-300"
                    >
                        {{ leadPost.title }}
                    </h3>

                    <div class="mt-6 flex items-end justify-between gap-8 md:mt-8">
                        <p class="max-w-[60ch] text-sm leading-relaxed text-neutral-600 md:text-base dark:text-neutral-400">
                            {{ leadPost.excerpt }}
                        </p>
                        <span
                            class="hidden size-11 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-900 transition-colors duration-300 group-hover:border-neutral-900 md:flex dark:border-white/15 dark:text-white dark:group-hover:border-white"
                        >
                            <ArrowLoop class="[--arrow-size:0.8125rem]" />
                        </span>
                    </div>
                </Link>

                <!-- A row opens its excerpt on hover or focus, on screens wide enough to have a pointer over it.
                     It grows downwards, so nothing above the pointer moves. -->
                <ul v-if="indexPosts.length > 0" class="border-t border-neutral-200 dark:border-white/10">
                    <li v-for="post in indexPosts" :key="post.slug" class="border-b border-neutral-200 dark:border-white/10">
                        <Link
                            :href="hrefOf(post)"
                            class="group block py-5 -outline-offset-2 focus-visible:outline-2 focus-visible:outline-brand-400 md:grid md:grid-cols-[7.5rem_minmax(0,1fr)_auto_5.5rem_1rem] md:items-baseline md:gap-x-6 md:py-6"
                        >
                            <time
                                :datetime="post.date"
                                class="hidden text-xs text-neutral-500 tabular-nums transition-colors duration-300 group-hover:text-neutral-900 md:block dark:group-hover:text-white"
                            >
                                {{ formatDate(post.date, 'list', locale) }}
                            </time>

                            <div class="min-w-0">
                                <h3 class="font-sans text-lg leading-snug font-bold text-neutral-900 md:text-xl dark:text-white">
                                    {{ post.title }}
                                </h3>
                                <div
                                    class="grid grid-rows-[0fr] transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none md:group-hover:grid-rows-[1fr] md:group-focus-visible:grid-rows-[1fr]"
                                >
                                    <p
                                        class="min-h-0 max-w-[60ch] overflow-hidden text-sm leading-relaxed text-neutral-600 opacity-0 transition-opacity duration-300 motion-reduce:transition-none md:group-hover:opacity-100 md:group-focus-visible:opacity-100 dark:text-neutral-400"
                                    >
                                        <span class="block pt-2">{{ post.excerpt }}</span>
                                    </p>
                                </div>
                            </div>

                            <!-- On a phone the row stacks: the title, then everything about it on one line -->
                            <div
                                class="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-neutral-500 tabular-nums md:mt-0 md:justify-end"
                            >
                                <time :datetime="post.date" class="md:hidden">{{ formatDate(post.date, 'list', locale) }}</time>
                                <span class="md:hidden" aria-hidden="true">/</span>
                                <span
                                    v-for="category in post.category"
                                    :key="category"
                                    class="rounded-full border border-neutral-200 bg-neutral-100 px-3 py-1 text-[10px] text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900/50 dark:text-neutral-300"
                                >
                                    {{ t(`blog.categories.${category}`) }}
                                </span>
                                <span class="md:hidden" aria-hidden="true">/</span>
                                <span class="md:hidden">{{ post.readingTime }} {{ t('blog.readingTime') }}</span>
                            </div>

                            <span class="hidden text-right text-xs whitespace-nowrap text-neutral-500 tabular-nums md:block">
                                {{ post.readingTime }} {{ t('blog.readingTime') }}
                            </span>

                            <span
                                class="hidden text-neutral-400 transition-colors duration-300 group-hover:text-neutral-900 md:flex md:justify-end dark:text-neutral-600 dark:group-hover:text-white"
                            >
                                <ArrowLoop class="size-3" />
                            </span>
                        </Link>
                    </li>
                </ul>

                <!-- Pagination -->
                <div v-if="filteredPosts.length > perPage" class="mt-12 flex justify-center">
                    <Pagination
                        v-slot="{ page }"
                        :total="filteredPosts.length"
                        :sibling-count="1"
                        show-edges
                        :default-page="1"
                        :items-per-page="perPage"
                        :page="currentPage"
                        @update:page="currentPage = $event"
                    >
                        <PaginationContent v-slot="{ items }">
                            <PaginationPrevious />

                            <template v-for="(item, index) in items">
                                <PaginationItem
                                    v-if="item.type === 'page'"
                                    :key="index"
                                    :value="item.value"
                                    :is-active="item.value === page"
                                    class="size-9 transition-colors"
                                >
                                    {{ item.value }}
                                </PaginationItem>
                                <PaginationEllipsis v-else :key="item.type" :index="index" />
                            </template>

                            <PaginationNext />
                        </PaginationContent>
                    </Pagination>
                </div>
            </div>

            <!-- Empty State -->
            <div v-else class="empty-state-area flex flex-col items-center justify-center py-24 text-center">
                <div
                    class="mb-6 flex size-16 items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-100 text-neutral-400 dark:border-white/10 dark:bg-white/5 dark:text-neutral-500"
                >
                    <lord-icon
                        :src="getCategoryIcon(selectedCategory)"
                        trigger="hover"
                        target=".empty-state-area"
                        delay="2000"
                        class="current-color size-8"
                    />
                </div>
                <h3 class="mb-2 font-sans text-xl font-bold text-neutral-900 dark:text-white">{{ t('blog.empty.title') }}</h3>
                <p class="text-neutral-600 dark:text-neutral-400">{{ t('blog.empty.description') }}</p>
            </div>
        </main>

        <div class="mx-auto max-w-7xl px-6 lg:px-8">
            <FooterArea :is-landingpage-page="true" />
        </div>
    </div>
</template>
