<script setup lang="ts">
import CommandTrigger from '@/components/CommandTrigger.vue';
import FooterArea from '@/components/FooterArea.vue';
import PageTitle from '@/components/global/typography/PageTitle.vue';
import ProgressiveBlur from '@/components/ProgressiveBlur.vue';
import { useCommandMenu } from '@/composables/useCommandMenu';
import { Head, Link } from '@inertiajs/vue3';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

/**
 * The frame of the two legal pages, the site notice and the privacy policy:
 * the header of every subpage, the title in the left column as on About, and
 * the text in a readable measure beside it. The text itself comes in through
 * the slot, one component per language (components/legal).
 */
const props = defineProps<{
    title: string;
    /** When the text was last revised, already worded for the reader. */
    updated: string;
    description: string;
}>();

const { t } = useI18n();
const { open: openCommandMenu } = useCommandMenu();

const pageTitle = computed(() => `${props.title} – Daniel Schmier`);

const pages = [
    { href: '/about', label: 'home.navigation.about' },
    { href: '/portfolio', label: 'home.navigation.viewPortfolio' },
    { href: '/blog', label: 'commandMenu.pages.blog' },
];
</script>

<template>
    <Head :title="pageTitle">
        <meta name="description" :content="description" />
        <!-- Legal texts are there to be found from the site, not from a search engine -->
        <meta name="robots" content="noindex, follow" />
    </Head>
    <div class="min-h-screen bg-white pt-32 pb-20 text-neutral-900 md:pt-40 md:pb-0 dark:bg-black dark:text-white">
        <header class="pointer-events-none fixed top-0 right-0 left-0 z-100 mx-auto">
            <ProgressiveBlur class="absolute inset-0 -z-10 h-full w-full" />
            <div class="mx-auto flex w-full max-w-7xl items-center justify-between p-6 px-6 sm:px-6 md:p-6 lg:px-8">
                <div class="pointer-events-auto">
                    <Link
                        href="/"
                        class="scramble-trigger vt-site-name inline-block text-sm font-bold tracking-wider text-neutral-900 uppercase dark:text-white"
                        >Daniel Schmier</Link
                    >
                </div>

                <nav
                    class="vt-site-nav pointer-events-auto fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-1/2 flex -translate-x-1/2 transform items-center gap-2 rounded-full border border-neutral-200 bg-white/80 p-1.5 shadow-2xl backdrop-blur-xs md:absolute md:bottom-auto dark:border-white/10 dark:bg-neutral-900/80"
                >
                    <Link
                        v-for="page in pages"
                        :key="page.href"
                        :href="page.href"
                        class="rounded-full px-4 py-2 text-xs font-medium whitespace-nowrap text-neutral-500 transition-colors duration-300 hover:cursor-pointer hover:bg-neutral-100 hover:text-neutral-900 dark:text-white/50 dark:hover:bg-white/5 dark:hover:text-white"
                    >
                        {{ t(page.label) }}
                    </Link>
                </nav>

                <div class="pointer-events-auto flex items-center gap-4">
                    <CommandTrigger @click="openCommandMenu" />
                </div>
            </div>
        </header>

        <main class="mx-auto max-w-7xl px-6 lg:px-8">
            <div class="mx-auto flex flex-col items-start gap-8 lg:grid lg:grid-cols-12 lg:gap-4">
                <div class="col-span-12 lg:sticky lg:top-32 lg:col-span-3">
                    <PageTitle as="h1">{{ title }}</PageTitle>
                    <p class="mt-3 text-xs tracking-wider text-neutral-500 uppercase tabular-nums dark:text-neutral-400">{{ updated }}</p>
                </div>

                <!-- The site's prose is set for blog posts. A legal text is a long run of sections under
                     numbered chapters: chapters get more air above them, and the first heading starts
                     level with the title beside it. The prose rules are unlayered, hence the "!". The long
                     addresses in the policy may break anywhere, or they push a phone's page sideways. -->
                <article
                    class="prose col-span-12 w-full max-w-[68ch] min-w-0 [overflow-wrap:anywhere] lg:col-span-9 [&_h2]:mt-16! [&_h4]:mt-6! [&>*:first-child]:mt-0!"
                >
                    <slot />
                </article>
            </div>
        </main>

        <div class="mx-auto max-w-7xl px-6 lg:px-8">
            <FooterArea :is-landingpage-page="true" />
        </div>
    </div>
</template>
