<script setup lang="ts">
import ViewModeSwitch from '@/components/agent/ViewModeSwitch.vue';
import BodyText from '@/components/global/typography/BodyText.vue';
import ThemeSwitch from '@/components/ThemeSwitch.vue';
import type { SweepOrigin } from '@/lib/theme-sweep';
import { Link } from '@inertiajs/vue3';
import { useI18n } from 'vue-i18n';

defineProps<{
    isDark: boolean;
    year: number;
}>();

const emit = defineEmits<{
    switchLanguage: [lang: string];
    toggleTheme: [origin: SweepOrigin];
}>();

const { t, locale } = useI18n();
</script>

<template>
    <div class="mt-8 mb-20 flex flex-col items-end justify-between gap-4 sm:mt-0 md:mb-0 md:flex-row lg:mt-16">
        <div class="flex w-full flex-col items-center justify-between gap-x-8 gap-y-4 text-sm tracking-wide uppercase md:flex-row md:gap-y-0">
            <!-- Copyright, the legal pages, the two files for agents, the reading mode. On a phone each is
                 a line of its own. From a tablet up they share a row and break between groups, never
                 inside one; the divider before the reading mode is only drawn once all fit on one line. -->
            <div class="flex flex-col items-center gap-2 md:min-w-0 md:flex-1 md:flex-row md:flex-wrap md:items-center md:gap-x-4 md:gap-y-3">
                <p class="text-xs tracking-wider text-neutral-500 uppercase md:text-neutral-600">&copy; {{ t('footer.copyright') }} {{ year }}</p>
                <span class="hidden h-3 w-px shrink-0 bg-neutral-400/45 md:block dark:bg-neutral-500/45" aria-hidden="true" />
                <div class="flex items-center gap-4">
                    <Link
                        href="/imprint"
                        class="text-xs tracking-wider text-neutral-500 normal-case no-underline transition-colors hover:text-neutral-600 md:text-neutral-600 md:hover:text-neutral-700 dark:hover:text-neutral-400"
                        >{{ t('footer.imprint') }}</Link
                    >
                    <span class="h-3 w-px shrink-0 bg-neutral-400/45 dark:bg-neutral-500/45" aria-hidden="true" />
                    <Link
                        href="/privacy"
                        class="text-xs tracking-wider text-neutral-500 normal-case no-underline transition-colors hover:text-neutral-600 md:text-neutral-600 md:hover:text-neutral-700 dark:hover:text-neutral-400"
                        >{{ t('footer.privacy') }}</Link
                    >
                </div>
                <span class="hidden h-3 w-px shrink-0 bg-neutral-400/45 md:block dark:bg-neutral-500/45" aria-hidden="true" />
                <div class="flex items-center gap-4">
                    <a
                        href="/llms.txt"
                        target="_blank"
                        class="text-xs tracking-wider text-neutral-500 normal-case no-underline transition-colors hover:text-neutral-600 md:text-neutral-600 md:hover:text-neutral-700 dark:hover:text-neutral-400"
                        :title="t('footer.llmsTxtTitle')"
                        >{{ t('footer.llmsTxt') }}</a
                    >
                    <span class="h-3 w-px shrink-0 bg-neutral-400/45 dark:bg-neutral-500/45" aria-hidden="true" />
                    <a
                        href="/agents.md"
                        target="_blank"
                        class="text-xs tracking-wider text-neutral-500 normal-case no-underline transition-colors hover:text-neutral-600 md:text-neutral-600 md:hover:text-neutral-700 dark:hover:text-neutral-400"
                        :title="t('footer.agentsMdTitle')"
                        >{{ t('footer.agentsMd') }}</a
                    >
                </div>
                <span class="hidden h-3 w-px shrink-0 bg-neutral-400/45 lg:block dark:bg-neutral-500/45" aria-hidden="true" />
                <ViewModeSwitch />
            </div>
            <div class="flex shrink-0 flex-row items-center gap-x-4">
                <div class="flex flex-row items-center gap-x-4">
                    <button
                        @click="emit('switchLanguage', 'en')"
                        :class="
                            locale === 'en'
                                ? 'border-b border-b-teal-black dark:border-b-off-white'
                                : 'cursor-pointer border-b border-b-teal-black/0 hover:border-b-teal-black dark:hover:border-b-off-white'
                        "
                        class="transition-all"
                    >
                        <BodyText size="sm" as="span">{{ t('languages.en') }}</BodyText>
                    </button>
                    <button
                        @click="emit('switchLanguage', 'de')"
                        :class="
                            locale === 'de'
                                ? 'border-b border-b-teal-black dark:border-b-off-white'
                                : 'cursor-pointer border-b border-b-teal-black/0 hover:border-b-teal-black dark:hover:border-b-off-white'
                        "
                        class="transition-all"
                    >
                        <BodyText size="sm" as="span">{{ t('languages.de') }}</BodyText>
                    </button>
                </div>
                <ThemeSwitch :is-dark="isDark" @toggle="emit('toggleTheme', $event)" />
            </div>
        </div>
    </div>
</template>
