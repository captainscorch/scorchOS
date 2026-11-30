<script setup lang="ts">
import LyftdLogo from '@/components/logos/LyftdLogo.vue';
import UnlimitedStudioLogo from '@/components/logos/UnlimitedStudioLogo.vue';
import TextReveal from '@/components/TextReveal.vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

/**
 * The sentence the world is built around. "personal" introduces Daniel and
 * names no company; "brands" is the sentence of the classic landing page with
 * both logos. Either way the first line stays short on wide screens: the sun
 * stands beside it.
 */
const props = withDefaults(
    defineProps<{
        variant?: 'personal' | 'brands';
    }>(),
    { variant: 'personal' },
);

const emit = defineEmits<{
    /** The headline has its final size; whoever places things around it can measure now. */
    fitted: [];
}>();

const { t, locale } = useI18n();

const headline = ref<HTMLElement | null>(null);

/** Largest type the headline is ever set in, in pixels. */
const LARGEST = 136;

// On wide screens the sentence stands in three lines that never wrap. Its size is
// whatever makes the longest of them fill the column, in any language, and three
// lines of it must still leave room for the land below.
const fit = () => {
    const element = headline.value;

    if (!element || props.variant !== 'personal') return;

    if (!window.matchMedia('(min-width: 768px)').matches) {
        element.style.fontSize = '';
        emit('fitted');

        return;
    }

    element.style.fontSize = '100px';

    const lines = Array.from(element.querySelectorAll<HTMLElement>('[data-line]'), (line) => line.getBoundingClientRect().width);
    const widest = Math.max(...lines, 1);
    const size = Math.min((element.clientWidth / widest) * 100 * 0.985, window.innerHeight * 0.125, LARGEST);

    element.style.fontSize = `${size.toFixed(1)}px`;
    emit('fitted');
};

// On a phone the sentence wraps as it comes. The German one carries a longer
// word pair ("Tagsüber entwickle"), which at the size of the English headline
// no longer fits a line and left "Tagsüber" standing alone: German is set a
// touch smaller there, so both languages fall into four lines.
const narrowSize = computed(() => (locale.value === 'de' ? 'text-[clamp(1.75rem,9vw,3.5rem)]' : 'text-[clamp(1.75rem,9.6vw,3.5rem)]'));

onMounted(() => {
    fit();
    document.fonts.ready.then(fit);
    window.addEventListener('resize', fit, { passive: true });
});

onBeforeUnmount(() => window.removeEventListener('resize', fit));

watch(locale, async () => {
    await nextTick();
    fit();
});
</script>

<template>
    <h1
        v-if="variant === 'personal'"
        ref="headline"
        class="relative font-sans leading-[1.12] font-bold tracking-[-0.015em] md:leading-[1.08] md:tracking-[-0.02em]"
        :class="narrowSize"
    >
        <span data-line data-quiet class="block md:w-fit md:whitespace-nowrap md:[&_*]:whitespace-nowrap">
            <TextReveal :text="t('world.hero.hello')" :delay="0.2" class="align-baseline" />
        </span>
        {{ ' ' }}
        <span data-line data-quiet class="md:block md:w-fit md:whitespace-nowrap md:[&_*]:whitespace-nowrap">
            <TextReveal :text="t('world.hero.day')" :delay="0.9" class="align-baseline" />
        </span>
        {{ ' ' }}
        <span data-line data-quiet class="md:block md:w-fit md:whitespace-nowrap md:[&_*]:whitespace-nowrap">
            <TextReveal :text="t('world.hero.night')" :delay="1.6" class="align-baseline" />
        </span>
    </h1>

    <h1
        v-else
        data-quiet="box"
        class="relative max-w-[290px] font-sans text-3xl leading-[130%] font-bold md:max-w-full md:text-[clamp(2.25rem,5vw,5.6rem)] md:leading-[150%]"
    >
        <TextReveal :text="t('home.tagline.prefix')" :delay="0.2" class="align-baseline" /><br class="hidden md:block" />
        <a
            class="link-with-thumbnail growing-border z-10 inline-flex items-center py-1 hover:cursor-ne-resize"
            href="https://unlimited.studio/?utm_campaign=watermark&utm_medium=website&utm_source=captainscor.ch"
            target="_blank"
            rel="noopener"
            aria-label="unlimited.studio"
        >
            <UnlimitedStudioLogo class="svg-logo svg-logo--nudge-down h-[0.85em] w-auto fill-teal-black dark:fill-off-white" /> </a
        ><span class="hidden md:inline">&nbsp;</span>
        <TextReveal :text="t('home.tagline.middleOne')" :delay="1.1" class="align-baseline" />
        <TextReveal :text="t('home.tagline.middleTwo')" :delay="1.5" class="align-baseline" />
        <span :class="[($i18n.locale === 'de' ? 'inline' : 'hidden') + ' md:inline']">&nbsp;</span>
        <a
            class="link-with-thumbnail growing-border z-5 inline-flex items-center py-1 hover:cursor-ne-resize"
            href="https://lyftd.app/?utm_campaign=watermark&utm_medium=website&utm_source=captainscor.ch"
            target="_blank"
            rel="noopener"
            aria-label="lyftd"
        >
            <LyftdLogo class="svg-logo h-[0.85em] w-auto fill-teal-black dark:fill-off-white" /> </a
        ><TextReveal :text="t('home.tagline.suffix')" :delay="2.3" class="align-baseline" />
    </h1>
</template>
