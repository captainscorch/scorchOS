<script setup lang="ts">
// The text stage of the glass demo. Rendered twice: once as the page, once as the copy the lens refracts.
const words = ['refraction', 'bezel', 'specular', 'displacement', 'chromatic', 'lens', 'filter', 'pixels', 'glass', 'light'];
</script>

<template>
    <div class="glass-stage absolute inset-0">
        <div class="relative flex h-full flex-col justify-center gap-3 px-6 md:px-10">
            <div class="text-4xl leading-none font-semibold tracking-tight text-neutral-900 md:text-6xl dark:text-white">Light bends here.</div>
            <div class="max-w-md text-sm text-neutral-600 dark:text-neutral-400">
                Drag the glass across this text. Everything you see through it is live DOM, shifted pixel by pixel by a single SVG filter.
            </div>
            <div class="flex flex-wrap gap-1.5 font-mono text-[11px] text-neutral-600 dark:text-neutral-400">
                <span
                    v-for="word in words"
                    :key="word"
                    class="rounded-full border border-neutral-900/10 bg-white/60 px-2 py-0.5 dark:border-white/15 dark:bg-black/30"
                    >{{ word }}</span
                >
            </div>
        </div>
    </div>
</template>

<style scoped>
/* Soft colour fields instead of a pattern: glass reads best over light and colour, like a wallpaper. */
.glass-stage {
    background-color: rgb(250 250 249);
    background-image:
        radial-gradient(55% 75% at 12% 18%, rgb(42 177 147 / 0.28), transparent 70%),
        radial-gradient(45% 65% at 88% 22%, rgb(251 146 60 / 0.26), transparent 70%),
        radial-gradient(60% 70% at 62% 105%, rgb(99 102 241 / 0.22), transparent 70%);
}

.dark .glass-stage {
    background-color: rgb(10 10 10);
    background-image:
        radial-gradient(55% 75% at 12% 18%, rgb(42 177 147 / 0.32), transparent 70%),
        radial-gradient(45% 65% at 88% 22%, rgb(234 88 12 / 0.26), transparent 70%),
        radial-gradient(60% 70% at 62% 105%, rgb(79 70 229 / 0.3), transparent 70%);
}
</style>
