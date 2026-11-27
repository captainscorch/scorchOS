<script setup lang="ts">
import { useActiveIndicator } from '@/composables/useActiveIndicator';
import { ref } from 'vue';

const options = ['All', 'Journal', 'Craft', 'Notes'];

const swapped = ref('All');
const slid = ref('All');
const slowMotion = ref(false);

const slideGroup = ref<HTMLElement | null>(null);
const { indicatorStyle, animated } = useActiveIndicator(slideGroup, slid);

function reset() {
    swapped.value = 'All';
    slid.value = 'All';
    slowMotion.value = false;
}
</script>

<template>
    <div class="interactive-demo overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50 dark:border-white/10 dark:bg-neutral-900">
        <!-- Preview Area -->
        <div class="flex min-h-[280px] flex-col items-center justify-center gap-10 p-6 md:p-8">
            <!-- Each button paints its own background: the old one vanishes, a new one appears elsewhere. -->
            <div class="flex flex-col items-center gap-3">
                <div
                    class="flex items-center gap-1 rounded-full border border-neutral-200 bg-white p-1.5 shadow-sm dark:border-white/10 dark:bg-neutral-950"
                >
                    <button
                        v-for="option in options"
                        :key="option"
                        type="button"
                        class="cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors duration-300 sm:px-4"
                        :class="
                            swapped === option
                                ? 'bg-neutral-900 text-white shadow-md dark:bg-white dark:text-black'
                                : 'text-neutral-500 hover:text-neutral-900 dark:text-white/50 dark:hover:text-white'
                        "
                        @click="swapped = option"
                    >
                        {{ option }}
                    </button>
                </div>
                <span class="font-mono text-xs text-neutral-500">Swap: one background per button</span>
            </div>

            <!-- One shared highlight behind all buttons moves to the active one. -->
            <div class="flex flex-col items-center gap-3">
                <div
                    ref="slideGroup"
                    class="relative flex items-center gap-1 rounded-full border border-neutral-200 bg-white p-1.5 shadow-sm dark:border-white/10 dark:bg-neutral-950"
                >
                    <span
                        aria-hidden="true"
                        class="pointer-events-none absolute top-0 left-0 rounded-full bg-neutral-900 shadow-md dark:bg-white"
                        :class="animated && 'transition-[transform,width,opacity] ease-spring motion-reduce:transition-none'"
                        :style="{ ...indicatorStyle, transitionDuration: slowMotion ? '2000ms' : '500ms' }"
                    />
                    <button
                        v-for="option in options"
                        :key="option"
                        type="button"
                        :data-active="slid === option"
                        class="relative cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors duration-300 sm:px-4"
                        :class="
                            slid === option
                                ? 'text-white dark:text-black'
                                : 'text-neutral-500 hover:text-neutral-900 dark:text-white/50 dark:hover:text-white'
                        "
                        @click="slid = option"
                    >
                        {{ option }}
                    </button>
                </div>
                <span class="font-mono text-xs text-neutral-500">Slide: one shared highlight</span>
            </div>
        </div>

        <!-- Controls -->
        <div class="border-t border-neutral-200 bg-white p-6 dark:border-white/10 dark:bg-neutral-950">
            <div class="flex flex-col gap-6 md:flex-row md:items-center md:gap-8">
                <label class="flex cursor-pointer items-center gap-3 text-xs font-medium text-neutral-600 dark:text-neutral-400">
                    <input v-model="slowMotion" type="checkbox" class="h-3.5 w-3.5 cursor-pointer accent-neutral-900 dark:accent-white" />
                    Slow motion (×4)
                </label>
                <button
                    @click="reset"
                    class="shrink-0 rounded-lg border border-neutral-200 px-4 py-2 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-100 md:ml-auto dark:border-white/10 dark:text-neutral-400 dark:hover:bg-white/5"
                >
                    Reset
                </button>
            </div>
        </div>
    </div>
</template>
