<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';

/**
 * A line of text whose characters come into focus one after another. The
 * amount is set from outside, frame by frame, so the reveal follows the scroll
 * position instead of running on a timer.
 */
const props = defineProps<{
    text: string;
}>();

const root = ref<HTMLElement | null>(null);
const words = computed(() => props.text.split(' '));

// Share of the reveal one character takes. The rest is the wave travelling from
// the first to the last character, so only a quarter of them are blurred at any
// moment: every blurred character is a layer the compositor has to draw.
const SPAN = 0.25;

let last = -1;

const set = (amount: number) => {
    const clamped = Math.min(1, Math.max(0, amount));

    if (!root.value || clamped === last) return;

    last = clamped;

    const characters = root.value.querySelectorAll<HTMLElement>('.world-char');
    const count = Math.max(characters.length - 1, 1);

    characters.forEach((character, index) => {
        const local = Math.min(1, Math.max(0, (clamped - (index / count) * (1 - SPAN)) / SPAN));
        const moving = local > 0 && local < 1;

        character.style.opacity = String(local);
        character.style.transform = moving ? `translate3d(0, ${((1 - local) * 0.3).toFixed(3)}em, 0)` : '';
        character.style.filter = moving ? `blur(${((1 - local) * 6).toFixed(2)}px)` : '';
    });
};

onMounted(() => set(0));

// A change of language swaps the characters; the new ones take over the current state
watch(
    () => props.text,
    async () => {
        const current = Math.max(last, 0);

        await nextTick();
        last = -1;
        set(current);
    },
);

defineExpose({ set });
</script>

<template>
    <span ref="root">
        <span class="sr-only">{{ text }}</span>
        <template v-for="(word, wordIndex) in words" :key="wordIndex">
            <span class="inline-block whitespace-nowrap" aria-hidden="true">
                <span v-for="(character, index) in word" :key="index" class="world-char inline-block">{{ character }}</span>
            </span>
            <span v-if="wordIndex < words.length - 1">{{ ' ' }}</span>
        </template>
    </span>
</template>
