<script setup lang="ts">
import CommandTrigger from '@/components/CommandTrigger.vue';
import FooterArea from '@/components/FooterArea.vue';
import ProgressiveBlur from '@/components/ProgressiveBlur.vue';
import ShowreelDialog from '@/components/ShowreelDialog.vue';
import TextReveal from '@/components/TextReveal.vue';
import { useActiveIndicator } from '@/composables/useActiveIndicator';
import { useCommandMenu } from '@/composables/useCommandMenu';
import { useProjects } from '@/composables/useProjects';
import { library } from '@fortawesome/fontawesome-svg-core';
import { faTimes } from '@fortawesome/sharp-light-svg-icons';
import { Head, Link } from '@inertiajs/vue3';
import gsap from 'gsap';
import { Play } from 'lucide-vue-next';
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';

library.add(faTimes);

const { t, locale } = useI18n();

const isShowreelOpen = ref(false);
const { open: openCommandMenu } = useCommandMenu();
const { projects } = useProjects();

const pageTitle = 'Portfolio – Daniel Schmier';
const pageDescription = 'Case studies and portfolio of Daniel Schmier, showcasing work in product design, development, and branding.';
const ogTitle = 'Portfolio – Daniel Schmier';

const ogUrl = computed(() => {
    if (typeof window !== 'undefined') {
        return window.location.href;
    }
    return '';
});

// Covers run five to a row at xl; the heights wave through each row and
// flip every other row, so the grid keeps the rhythm of the first one
const COVERS_PER_ROW = 5;
const coverWaves = [
    ['md:aspect-[3/4]', 'md:aspect-[4/6]', 'md:aspect-[4/5]', 'md:aspect-[4/6]', 'md:aspect-[3/4]'],
    ['md:aspect-[4/5]', 'md:aspect-[3/4]', 'md:aspect-[4/6]', 'md:aspect-[3/4]', 'md:aspect-[4/5]'],
];
// A short last row picks symmetric slots from the wave, so it stays mirrored around its centre
const partialRowSlots: Record<number, number[]> = { 1: [2], 2: [1, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4] };

const coverHeight = (index: number) => {
    const row = Math.floor(index / COVERS_PER_ROW);
    const column = index % COVERS_PER_ROW;
    const rowLength = Math.min(COVERS_PER_ROW, projects.value.length - row * COVERS_PER_ROW);
    const slot = rowLength === COVERS_PER_ROW ? column : partialRowSlots[rowLength][column];

    return coverWaves[row % coverWaves.length][slot];
};

const viewMode = ref<'covers' | 'spines'>('covers');
const viewToggle = ref<HTMLElement | null>(null);
const { indicatorStyle, animated } = useActiveIndicator(viewToggle, viewMode);

const toggleView = (mode: 'covers' | 'spines') => {
    viewMode.value = mode;
};

let spineObserver: IntersectionObserver | null = null;

// Each spine drops in from just above the viewport and lands on the shelf; the
// lowest lands first, so the stack builds from the bottom. The drop starts right
// above the screen instead of above the page, so spines far down the shelf don't
// shoot across thousands of pixels.
const dropSpines = (spines: HTMLElement[], onComplete?: () => void) => {
    gsap.fromTo(
        spines,
        {
            y: (_: number, spine: HTMLElement) => -(spine.getBoundingClientRect().bottom + 80 + Math.random() * 160),
            opacity: 1,
            rotation: () => Math.random() * 20 - 10,
            scale: 0.96,
            // The hover transition-all would chase every frame otherwise
            transition: 'none',
        },
        {
            y: 0,
            rotation: 0,
            scale: 1,
            duration: 1.4,
            stagger: { each: 0.07, from: 'end' },
            ease: 'power3.out',
            onComplete,
            // Keep opacity to override the opacity-0 class
            clearProps: 'transform,transition',
        },
    );
};

// Spines scrolled into view drop only a short way onto the shelf. A full drop
// from above the viewport would fly each one across the spines already
// visible, which reads as jerky while scrolling.
const settleSpines = (spines: HTMLElement[]) => {
    gsap.fromTo(
        spines,
        {
            y: () => -(60 + Math.random() * 40),
            opacity: 0,
            rotation: () => Math.random() * 6 - 3,
            transition: 'none',
        },
        {
            y: 0,
            opacity: 1,
            rotation: 0,
            duration: 0.8,
            stagger: { each: 0.08, from: 'end' },
            ease: 'power3.out',
            clearProps: 'transform,transition',
        },
    );
};

onBeforeUnmount(() => spineObserver?.disconnect());

const onEnter = (el: Element, done: () => void) => {
    if (viewMode.value === 'spines') {
        // Spines Enter Animation (falling books)
        const spines = Array.from((el as HTMLElement).children) as HTMLElement[];

        // Ensure layout is calculated
        nextTick(() => {
            // Spines on screen fall in one go; the ones further down fall as they scroll in
            const onScreen = spines.filter((spine) => spine.getBoundingClientRect().top < window.innerHeight);
            const below = spines.filter((spine) => !onScreen.includes(spine));

            spineObserver?.disconnect();
            spineObserver = new IntersectionObserver(
                (entries) => {
                    const entering = entries.filter((entry) => entry.isIntersecting).map((entry) => entry.target as HTMLElement);
                    entering.forEach((spine) => spineObserver?.unobserve(spine));
                    if (entering.length) settleSpines(entering);
                },
                { rootMargin: '0px 0px -5% 0px' },
            );
            below.forEach((spine) => spineObserver?.observe(spine));

            if (!onScreen.length) return done();
            dropSpines(onScreen, done);
        });
    } else {
        // Covers Enter Animation (Fold Up)
        const items = Array.from(el.children);

        gsap.fromTo(
            items,
            {
                opacity: 0,
                rotationX: 90,
                transformOrigin: 'bottom center',
                y: 50,
            },
            {
                opacity: 1,
                rotationX: 0,
                y: 0,
                duration: 0.8,
                stagger: 0.05,
                ease: 'power2.out',
                onComplete: done,
                // Keep opacity to override the opacity-0 class
                clearProps: 'transform,rotationX,y',
            },
        );
    }
};

const onLeave = (el: Element, done: () => void) => {
    spineObserver?.disconnect();
    gsap.to(el, {
        opacity: 0,
        duration: 0.3,
        ease: 'power2.in',
        onComplete: done,
    });
};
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
            <div class="mx-auto flex w-full max-w-7xl items-center justify-between p-6 lg:px-8">
                <!-- Name (Top Left) -->
                <div class="pointer-events-auto">
                    <Link
                        href="/"
                        class="scramble-trigger vt-site-name inline-block text-sm font-bold tracking-wider text-neutral-900 uppercase dark:text-white"
                        >Daniel Schmier</Link
                    >
                </div>

                <!-- Centered Toggle -->
                <div
                    class="vt-site-nav pointer-events-auto fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-1/2 flex -translate-x-1/2 transform items-center gap-2 rounded-full border border-neutral-200 bg-white/80 p-1.5 shadow-2xl backdrop-blur-xs md:absolute md:bottom-auto dark:border-white/10 dark:bg-neutral-900/80"
                    ref="viewToggle"
                >
                    <span
                        aria-hidden="true"
                        class="pointer-events-none absolute top-0 left-0 rounded-full bg-neutral-900 shadow-lg dark:bg-white"
                        :class="animated && 'transition-[transform,width,opacity] duration-500 ease-spring motion-reduce:transition-none'"
                        :style="indicatorStyle"
                    />
                    <button
                        @click="toggleView('covers')"
                        :data-active="viewMode === 'covers'"
                        class="covers-btn group relative flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors duration-300"
                        :class="
                            viewMode === 'covers'
                                ? 'text-white dark:text-black'
                                : 'text-neutral-500 hover:cursor-pointer hover:bg-neutral-100 hover:text-neutral-900 dark:text-white/50 dark:hover:bg-white/5 dark:hover:text-white'
                        "
                    >
                        <lord-icon
                            src="/icons/system-solid-165-view-carousel-hover-carousel.json"
                            trigger="hover"
                            target=".covers-btn"
                            class="current-color size-4"
                        >
                        </lord-icon>
                        <span>{{ t('portfolio.views.covers') }}</span>
                    </button>
                    <button
                        @click="toggleView('spines')"
                        :data-active="viewMode === 'spines'"
                        class="spines-btn group relative flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors duration-300"
                        :class="
                            viewMode === 'spines'
                                ? 'text-white dark:text-black'
                                : 'text-neutral-500 hover:cursor-pointer hover:bg-neutral-100 hover:text-neutral-900 dark:text-white/50 dark:hover:bg-white/5 dark:hover:text-white'
                        "
                    >
                        <lord-icon
                            src="/icons/system-solid-77-pause-hover-pause.json"
                            trigger="hover"
                            target=".spines-btn"
                            style="transform: rotate(90deg)"
                            class="current-color size-4"
                        >
                        </lord-icon>
                        <span>{{ t('portfolio.views.spines') }}</span>
                    </button>
                </div>

                <!-- Command Menu (Top Right) -->
                <div class="pointer-events-auto flex items-center gap-4">
                    <CommandTrigger @click="openCommandMenu" />
                </div>
            </div>
        </header>

        <main class="mx-auto max-w-[1920px] px-6 lg:px-8">
            <!-- Hero Text -->
            <div class="mx-auto mb-22 max-w-[calc(1280px-64px)] md:mb-32">
                <h2 class="mb-6 text-sm tracking-widest text-neutral-500 uppercase dark:text-white/30">{{ t('portfolio.title') }}</h2>
                <h1
                    class="font-sans text-3xl font-bold text-neutral-900 dark:text-white"
                    :class="locale === 'en' ? 'max-w-56 sm:max-w-none' : locale === 'de' ? 'max-w-80 sm:max-w-none' : ''"
                >
                    <TextReveal :text="t('portfolio.hero.line1')" />
                    <br />
                    <TextReveal :text="t('portfolio.hero.line2')" class="text-neutral-400 dark:text-white/30" :delay="1.5" />
                </h1>
                <button
                    type="button"
                    class="group mt-8 inline-flex cursor-pointer items-center gap-3 rounded-full border border-neutral-200 bg-neutral-100 py-1.5 pr-4 pl-1.5 text-sm font-medium text-neutral-900 transition-colors duration-300 hover:border-brand-400/60 dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:border-brand-400/60"
                    @click="isShowreelOpen = true"
                >
                    <span
                        class="flex size-8 items-center justify-center rounded-full bg-neutral-900 text-white transition-colors duration-300 group-hover:bg-brand-400 dark:bg-white dark:text-black"
                    >
                        <Play class="size-3.5 translate-x-px fill-current" aria-hidden="true" />
                    </span>
                    {{ t('portfolio.showreel') }}
                    <span class="font-mono text-xs text-neutral-500 tabular-nums dark:text-white/40">1:50</span>
                </button>
                <Link
                    href="/world?at=day"
                    class="mt-8 ml-5 inline-flex items-center gap-2 border-b border-b-neutral-300/50 pb-0.5 text-sm text-neutral-600 transition-colors hover:cursor-ne-resize hover:border-b-brand-400 hover:text-neutral-900 dark:border-b-neutral-600/50 dark:text-neutral-300 dark:hover:border-b-brand-400 dark:hover:text-white"
                >
                    {{ t('portfolio.world') }}
                </Link>
                <ShowreelDialog v-model:open="isShowreelOpen" />
            </div>

            <!-- Views -->
            <transition mode="out-in" @enter="onEnter" @leave="onLeave" :css="false" appear>
                <!-- Covers View -->
                <div v-if="viewMode === 'covers'" key="covers" class="flex flex-wrap items-end justify-center gap-4 perspective-[1000px] md:gap-6">
                    <Link
                        v-for="(project, index) in projects"
                        :key="project.id"
                        :href="`/case-study/${project.slug}`"
                        class="group relative aspect-[4/5] w-[calc(50%-0.5rem)] cursor-pointer opacity-0 md:w-[calc(100%/3-1rem)] lg:w-[calc(25%-1.125rem)] xl:w-[calc(20%-1.2rem)]"
                        :class="coverHeight(index)"
                    >
                        <!-- Lift lives on the inner layer so the hovered link keeps its own hit area -->
                        <div
                            class="relative h-full w-full transform overflow-hidden rounded-2xl bg-neutral-500 transition-all duration-500 group-hover:-translate-y-2 group-hover:shadow-xl group-hover:shadow-neutral-900/5 dark:bg-neutral-900 dark:group-hover:shadow-neutral-100/5"
                        >
                            <img
                                :src="project.image"
                                :alt="project.title"
                                class="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                            />

                            <!-- Category Badge(s) (Top Left) -->
                            <div
                                class="absolute top-4 left-4 z-20 flex flex-wrap gap-2 pr-4 opacity-0 transition-opacity duration-300 group-hover:opacity-100 touch:hidden"
                            >
                                <span
                                    v-for="(category, index) in Array.isArray(project.category) ? project.category : [project.category]"
                                    :key="index"
                                    class="cursor-default rounded-full border border-neutral-200 bg-neutral-100 px-3 py-1.5 text-[10px] text-neutral-600 backdrop-blur-xs transition-colors hover:border-neutral-300 hover:text-neutral-900 dark:border-white/10 dark:bg-neutral-900/50 dark:text-neutral-300 dark:hover:border-neutral-600 dark:hover:text-white"
                                >
                                    {{ category }}
                                </span>
                            </div>

                            <div
                                class="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/80 via-transparent to-transparent p-6 opacity-0 transition-opacity duration-500 group-hover:opacity-100 touch:hidden"
                            >
                                <div class="translate-y-4 transform transition-transform duration-500 group-hover:translate-y-0">
                                    <h3 class="mb-1 font-sans text-xl font-bold text-white md:text-2xl">{{ project.client }}</h3>
                                    <p class="line-clamp-2 text-xs text-white/80">{{ project.title }}</p>
                                </div>
                            </div>
                        </div>
                    </Link>
                </div>

                <!-- Spines View -->
                <div v-else key="spines" class="flex w-full flex-col items-center gap-2 perspective-[1000px]">
                    <Link
                        v-for="project in projects"
                        :key="project.id"
                        :href="`/case-study/${project.slug}`"
                        class="group relative w-full origin-center cursor-pointer overflow-hidden rounded-lg opacity-0 transition-all duration-500 hover:z-10 hover:scale-[1.02] hover:shadow-2xl hover:shadow-neutral-900/50 dark:hover:shadow-white/15"
                        :class="project.spineHeight"
                        :style="{ width: project.width, backgroundColor: project.color }"
                    >
                        <div
                            class="absolute inset-0 flex items-center justify-between px-6 opacity-80 transition-opacity group-hover:opacity-100 md:px-12"
                        >
                            <div class="flex flex-col">
                                <span class="mb-1 text-xs font-medium text-white opacity-60 md:text-sm">{{ project.title }}</span>
                                <span class="font-sans text-lg font-bold text-white md:text-3xl">{{ project.client }}</span>
                            </div>

                            <!-- Logo Representation -->
                            <div class="hidden md:block">
                                <span
                                    class="text-4xl font-black tracking-tighter text-white/20 uppercase italic transition-colors group-hover:text-white/30 md:text-6xl"
                                >
                                    {{ project.logo }}
                                </span>
                            </div>

                            <!-- Mobile Icon -->
                            <div class="md:hidden">
                                <span
                                    class="rounded border border-white/20 px-2 py-1 font-mono text-lg font-bold tracking-widest text-white uppercase"
                                    >{{ project.logo.substring(0, 2) }}</span
                                >
                            </div>
                        </div>
                    </Link>
                </div>
            </transition>
        </main>

        <div class="mx-auto max-w-7xl px-6 lg:px-8">
            <FooterArea />
        </div>
    </div>
</template>
