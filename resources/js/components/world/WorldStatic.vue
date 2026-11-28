<script setup lang="ts">
import ShowreelDialog from '@/components/ShowreelDialog.vue';
import type { WorldItem } from '@/components/world/route';
import WorldTagline from '@/components/world/WorldTagline.vue';
import { LETTERBOXD_PROFILE, REEL_LENGTH } from '@/composables/useWorldItems';
import { Link } from '@inertiajs/vue3';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

/**
 * The same day without the flight: shown when motion is reduced or the
 * browser cannot render the world. Same sentence, same chapters, as a page.
 */
const props = defineProps<{
    items: WorldItem[];
    heroVariant: 'personal' | 'brands';
}>();

const { t } = useI18n();

/** The showreel stands at the end of the day as its still; a click opens the film. */
const isReelOpen = ref(false);

const chapters = computed(() =>
    (['day', 'evening', 'night'] as const).map((chapter) => ({
        chapter,
        items: props.items.filter((item) => item.chapter === chapter),
    })),
);
</script>

<template>
    <div class="mx-auto max-w-7xl px-6 pt-32 md:pt-40 lg:px-8">
        <WorldTagline :variant="heroVariant" />

        <section v-for="{ chapter, items: chapterItems } in chapters" :key="chapter" class="mt-24 md:mt-40">
            <p class="mb-3 text-xs tracking-widest text-neutral-500 uppercase tabular-nums md:text-sm dark:text-white/40">
                {{ t(`world.${chapter}.kicker`) }}
            </p>
            <h2 class="font-sans text-[clamp(3.5rem,11vw,10rem)] leading-[0.85] font-bold tracking-[-0.03em] text-neutral-900 dark:text-white">
                {{ t(`world.${chapter}.title`) }}
            </h2>
            <i18n-t
                :keypath="`world.${chapter}.text`"
                tag="p"
                scope="global"
                class="mt-6 max-w-md text-sm leading-relaxed text-neutral-600 md:text-base dark:text-neutral-300"
            >
                <template #studio>unlimited.studio</template>
                <template #letterboxd>
                    <a :href="LETTERBOXD_PROFILE" target="_blank" rel="noopener" class="border-b border-b-neutral-400 hover:cursor-ne-resize"
                        >Letterboxd</a
                    >
                </template>
            </i18n-t>

            <ul class="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:mt-16 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
                <li v-for="item in chapterItems" :key="item.slug" :class="{ 'col-span-2': item.kind === 'reel' }">
                    <component
                        :is="item.kind === 'reel' ? 'button' : item.kind === 'project' ? Link : item.href ? 'a' : 'div'"
                        :type="item.kind === 'reel' ? 'button' : undefined"
                        :href="item.href ?? undefined"
                        :target="item.kind !== 'project' && item.href ? '_blank' : undefined"
                        :rel="item.kind !== 'project' && item.href ? 'noopener' : undefined"
                        class="group block w-full text-left"
                        :class="{ 'cursor-pointer': item.kind === 'reel', 'hover:cursor-ne-resize': item.href }"
                        @click="item.kind === 'reel' && (isReelOpen = true)"
                    >
                        <img
                            :src="item.image"
                            :alt="item.title"
                            :width="item.kind === 'reel' ? 1920 : 1080"
                            :height="item.kind === 'album' || item.kind === 'reel' ? 1080 : item.kind === 'film' ? 1620 : 1350"
                            loading="lazy"
                            decoding="async"
                            class="w-full rounded-2xl object-cover"
                            :class="
                                item.kind === 'reel'
                                    ? 'aspect-video'
                                    : item.kind === 'album'
                                      ? 'aspect-square'
                                      : item.kind === 'film'
                                        ? 'aspect-[2/3]'
                                        : 'aspect-[4/5]'
                            "
                            :style="{ backgroundColor: item.color }"
                        />
                        <span class="mt-3 block font-sans text-base leading-tight font-bold text-neutral-900 dark:text-white">{{ item.client }}</span>
                        <span class="block text-[10px] tracking-wider text-neutral-500 uppercase md:text-xs dark:text-neutral-400">
                            {{ item.kind === 'reel' ? `${t('home.navigation.showreelPlay')} / ${REEL_LENGTH}` : item.categories.join(' / ') }}
                        </span>
                    </component>
                    <!-- In the flight this stands on the back of the poster; here there is nothing to turn over -->
                    <figure v-if="item.review" class="mt-3">
                        <span
                            class="block text-xs tracking-[0.2em] text-sun"
                            role="img"
                            :aria-label="t('world.evening.rated', { stars: item.review.rating })"
                            >{{ '★'.repeat(item.review.rating) }}</span
                        >
                        <blockquote class="mt-1.5 text-xs leading-relaxed text-neutral-600 not-italic dark:text-neutral-300">
                            {{ item.review.text }}
                        </blockquote>
                    </figure>
                </li>
            </ul>
        </section>

        <ShowreelDialog v-model:open="isReelOpen" />
    </div>
</template>
