<script setup lang="ts">
/**
 * Everything the site keeps in a visitor's browser, in one place for both
 * languages of the privacy policy. When a key is added, renamed or removed
 * in the code, this list changes with it:
 *
 * - `home_version`: components/world/VersionSwitch.vue, app/Services/HomeVersion.php
 * - `preferred-locale`: resources/js/i18n.ts (`setLocale`)
 * - `vueuse-color-scheme`: composables/useTheme.ts, written only once the visitor switches the theme
 *
 * Where the flight through the world was left is kept in the page's memory
 * (lib/flight-memory.ts), not in the browser's storage, so it is not listed.
 */
defineProps<{
    language: 'de' | 'en';
}>();

const labels = {
    de: { kept: 'Speicherdauer' },
    en: { kept: 'Kept' },
};

const entries = [
    {
        name: 'home_version',
        kind: { de: 'Cookie', en: 'Cookie' },
        purpose: {
            de: 'Merkt sich, ob Sie als Startseite die Welt oder die klassische Seite gewählt haben. Der Cookie wird erst gesetzt, wenn Sie den Schalter „Classic / World“ benutzen, und enthält nur das Wort „classic“ oder „world“.',
            en: 'Remembers whether you chose the world or the classic page as the start page. The cookie is only set once you use the “Classic / World” switch, and it holds nothing but the word “classic” or “world”.',
        },
        kept: { de: 'ein Jahr', en: 'one year' },
    },
    {
        name: 'preferred-locale',
        kind: { de: 'Lokaler Speicher', en: 'Local storage' },
        purpose: {
            de: 'Merkt sich die Sprache (Deutsch oder Englisch). Der Eintrag entsteht erst, wenn Sie die Sprache umstellen; vorher richtet sich die Website nach der Sprache Ihres Browsers.',
            en: 'Remembers the language (German or English). The entry is only created once you switch the language; until then the site follows the language of your browser.',
        },
        kept: { de: 'bis Sie den Speicher Ihres Browsers leeren', en: 'until you clear your browser’s storage' },
    },
    {
        name: 'vueuse-color-scheme',
        kind: { de: 'Lokaler Speicher', en: 'Local storage' },
        purpose: {
            de: 'Merkt sich das Erscheinungsbild (hell oder dunkel). Der Eintrag entsteht erst, wenn Sie das Erscheinungsbild umschalten; vorher zeigt die Website ihr dunkles Erscheinungsbild.',
            en: 'Remembers the appearance (light or dark). The entry is only created once you switch the appearance; until then the site shows its dark appearance.',
        },
        kept: { de: 'bis Sie den Speicher Ihres Browsers leeren', en: 'until you clear your browser’s storage' },
    },
];
</script>

<template>
    <dl class="divide-y divide-neutral-200 border-y border-neutral-200 dark:divide-white/10 dark:border-white/10">
        <div v-for="entry in entries" :key="entry.name" class="grid gap-x-8 gap-y-3 py-5 md:grid-cols-[13rem_1fr]">
            <dt class="flex flex-wrap items-center gap-x-3 gap-y-2 self-start">
                <code>{{ entry.name }}</code>
                <span
                    class="rounded-full border border-neutral-200 px-2.5 py-0.5 text-[10px] tracking-wider whitespace-nowrap text-neutral-500 uppercase dark:border-white/10 dark:text-neutral-400"
                    >{{ entry.kind[language] }}</span
                >
            </dt>
            <dd class="text-base leading-relaxed text-neutral-600 dark:text-neutral-300">
                <span class="block">{{ entry.purpose[language] }}</span>
                <span class="mt-2 block text-sm text-neutral-500 dark:text-neutral-400">{{ labels[language].kept }}: {{ entry.kept[language] }}</span>
            </dd>
        </div>
    </dl>
</template>
