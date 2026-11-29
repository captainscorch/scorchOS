<script setup lang="ts">
import CommandTrigger from '@/components/CommandTrigger.vue';
import FooterArea from '@/components/FooterArea.vue';
import VersionSwitch from '@/components/world/VersionSwitch.vue';
import WorldExperience from '@/components/world/WorldExperience.vue';
import WorldStatic from '@/components/world/WorldStatic.vue';
import { useCommandMenu } from '@/composables/useCommandMenu';
import { useTheme } from '@/composables/useTheme';
import { useWorldItems } from '@/composables/useWorldItems';
import { Head, Link } from '@inertiajs/vue3';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';

const { t, locale } = useI18n();
const { open: openCommandMenu } = useCommandMenu();
const { items } = useWorldItems();

// The world is the start page of the site, so it carries the site's own title and description
const pageTitle = 'Daniel Schmier – Design Engineer';
const pageDescription = 'Personal website, portfolio, blog, and code playground of Daniel Schmier.';

// The landing page has three addresses (/, /world, /classic) and one content: search
// engines are pointed at / for all of them.
const canonicalUrl = computed(() => (typeof window !== 'undefined' ? `${window.location.origin}/` : ''));

const ogUrl = computed(() => (typeof window !== 'undefined' ? window.location.href : ''));

const supportsWebgl2 = (): boolean => {
    try {
        return Boolean(document.createElement('canvas').getContext('webgl2'));
    } catch {
        return false;
    }
};

// The flight needs WebGL2 and a visitor who has not asked for less motion. Decided
// before the first render, so the page never paints an empty frame in between.
const canFly = typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && supportsWebgl2();
const mode = ref<'world' | 'static'>(canFly ? 'world' : 'static');

// The opening sentence introduces Daniel without naming a company. `?hero=brands`
// shows the sentence of the classic landing page instead, to compare the two.
const heroVariant: 'personal' | 'brands' =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('hero') === 'brands' ? 'brands' : 'personal';

// The flight is laid out for the shape of the window. When that shape changes for
// good, the world is set up again for the new one and continues where it was.
const layout = ref(0);
const resumeAt = ref(0);

const onReshaped = (progress: number) => {
    resumeAt.value = progress;
    layout.value += 1;
};

// The flight sets light and dark by its time of day (WorldExperience.vue). Without
// it nothing does, and the page wears the theme the visitor chose.
const prefersDark = useTheme();

onMounted(() => {
    document.documentElement.classList.add('page-world');

    if (mode.value === 'static') {
        document.documentElement.classList.toggle('dark', prefersDark.value);
    }
});

onUnmounted(() => {
    document.documentElement.classList.remove('page-world');
});
</script>

<template>
    <Head :title="pageTitle">
        <meta name="description" :content="pageDescription" />

        <link rel="canonical" :href="canonicalUrl" />

        <meta property="og:url" :content="ogUrl" />
        <meta property="og:title" :content="pageTitle" />
        <meta property="og:description" :content="pageDescription" />

        <meta name="twitter:url" :content="ogUrl" />
        <meta name="twitter:title" :content="pageTitle" />
        <meta name="twitter:description" :content="pageDescription" />
    </Head>

    <div class="min-h-dvh">
        <!-- No blur behind this header: the canvas repaints every frame, and a backdrop
             filter over it would have to be recomputed just as often. -->
        <header data-world-cursor class="pointer-events-none fixed top-0 right-0 left-0 z-100 mx-auto">
            <div class="mx-auto flex w-full max-w-7xl items-center justify-between p-6 lg:px-8">
                <div class="pointer-events-auto">
                    <Link
                        href="/"
                        class="scramble-trigger vt-site-name inline-block text-sm font-bold tracking-wider text-neutral-900 uppercase text-halo dark:text-white"
                        >Daniel Schmier</Link
                    >
                </div>

                <div
                    class="vt-site-nav pointer-events-auto fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-1/2 flex -translate-x-1/2 transform items-center gap-0 rounded-full border border-neutral-200 bg-white/95 p-1.5 shadow-2xl md:absolute md:bottom-auto md:gap-2 dark:border-white/10 dark:bg-neutral-900/95"
                >
                    <VersionSwitch current="world" />
                    <Link
                        href="/about"
                        :class="[
                            'group flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-neutral-500 transition-all duration-300 hover:cursor-pointer hover:bg-neutral-100 hover:text-neutral-900 dark:text-white/50 dark:hover:bg-white/5 dark:hover:text-white',
                            locale === 'de' ? 'w-[98px]' : 'w-fit',
                        ]"
                    >
                        <span>{{ t('home.navigation.about') }}</span>
                    </Link>
                    <Link
                        href="/portfolio"
                        class="group flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-neutral-500 transition-all duration-300 hover:cursor-pointer hover:bg-neutral-100 hover:text-neutral-900 dark:text-white/50 dark:hover:bg-white/5 dark:hover:text-white"
                    >
                        <span>{{ t('home.navigation.viewPortfolio') }}</span>
                    </Link>
                </div>

                <div class="pointer-events-auto flex items-center gap-4">
                    <CommandTrigger @click="openCommandMenu" />
                </div>
            </div>
        </header>

        <main>
            <WorldExperience
                v-if="mode === 'world'"
                :key="layout"
                :items="items"
                :hero-variant="heroVariant"
                :resume-at="resumeAt"
                @unavailable="mode = 'static'"
                @reshaped="onReshaped"
            />
            <WorldStatic v-else :items="items" :hero-variant="heroVariant" />
        </main>

        <div class="relative mx-auto max-w-7xl px-6 lg:px-8">
            <FooterArea :is-landing-page="true" />
        </div>
    </div>
</template>
