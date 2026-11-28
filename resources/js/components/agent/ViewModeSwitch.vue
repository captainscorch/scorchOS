<script setup lang="ts">
import { useViewMode, type ViewMode } from '@/composables/useViewMode';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const { mode, setMode } = useViewMode();

const options: ViewMode[] = ['human', 'agent'];

// Arrow keys move between the two, as a radio group is expected to
const onKeyDown = (event: KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;

    event.preventDefault();
    setMode(mode.value === 'human' ? 'agent' : 'human');

    const group = event.currentTarget as HTMLElement;
    requestAnimationFrame(() => group.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
};
</script>

<template>
    <div role="radiogroup" :aria-label="t('agent.switch')" class="flex items-center gap-2 text-xs tracking-wider normal-case" @keydown="onKeyDown">
        <template v-for="(option, index) in options" :key="option">
            <span v-if="index > 0" class="text-neutral-400/70 dark:text-neutral-600" aria-hidden="true">/</span>
            <button
                type="button"
                role="radio"
                :aria-checked="mode === option"
                :tabindex="mode === option ? 0 : -1"
                class="group/mode flex cursor-pointer items-center gap-1.5 py-1 transition-colors"
                :class="
                    mode === option
                        ? 'text-neutral-900 dark:text-white'
                        : 'text-neutral-500 hover:text-neutral-700 md:text-neutral-600 dark:hover:text-neutral-400'
                "
                @click="setMode(option)"
            >
                <span
                    class="size-1.5 rounded-full transition-colors"
                    :class="mode === option ? 'bg-brand-400' : 'bg-neutral-400/40 group-hover/mode:bg-neutral-400 dark:bg-neutral-600/60'"
                    aria-hidden="true"
                ></span>
                {{ t(`agent.${option}`) }}
            </button>
        </template>
    </div>
</template>
