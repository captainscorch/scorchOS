<script setup lang="ts">
import { library } from '@fortawesome/fontawesome-svg-core';
import { faSearch } from '@fortawesome/sharp-light-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import { useI18n } from 'vue-i18n';

library.add(faSearch);

defineEmits(['click']);

const { t } = useI18n();
</script>

<template>
    <button
        @click="$emit('click')"
        :aria-label="t('commandMenu.trigger')"
        aria-haspopup="dialog"
        class="group vt-site-trigger flex size-10 items-center justify-center rounded-full border border-neutral-200 bg-white/80 px-2 font-medium text-neutral-500 shadow-sm backdrop-blur-md transition-all hover:cursor-pointer hover:bg-neutral-100 hover:text-neutral-900 md:size-auto md:px-3 md:py-1.5 dark:border-white/10 dark:bg-neutral-900/80 dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white"
    >
        <!-- Mobile: a menu mark, a full line over a short one with a blinking cursor, like a prompt waiting for input. -->
        <svg class="menu-mark size-[18px] text-neutral-900 md:hidden dark:text-white" viewBox="0 0 18 18" fill="none" aria-hidden="true">
            <path d="M2.5 6h13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            <path class="menu-mark__short" d="M2.5 12h13" pathLength="13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            <rect class="menu-mark__cursor text-brand-400" x="12.25" y="10.5" width="3.25" height="3" rx="0.75" fill="currentColor" />
        </svg>

        <div class="hidden items-center gap-1 md:flex">
            <FontAwesomeIcon icon="fa-sharp fa-light fa-search" class="mr-1 text-xs touch:mr-0" />
            <div
                class="flex size-5 items-center justify-center rounded-sm border border-neutral-200 bg-neutral-100 text-sm text-neutral-500 group-hover:text-neutral-900 dark:border-white/10 dark:bg-neutral-800/80 dark:text-white/70 dark:group-hover:text-white touch:hidden"
            >
                <span>⌘</span>
            </div>
            <div
                class="flex size-5 items-center justify-center rounded-sm border border-neutral-200 bg-neutral-100 font-mono text-[11px] text-neutral-500 group-hover:text-neutral-900 dark:border-white/10 dark:bg-neutral-800/80 dark:text-white/70 dark:group-hover:text-white touch:hidden"
            >
                <span>K</span>
            </div>
        </div>
    </button>
</template>

<style scoped>
/* The short line is the full line with only its first 7 units drawn; pressing draws the rest. */
.menu-mark__short {
    stroke-dasharray: 7 13;
    transition: stroke-dasharray 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.menu-mark__cursor {
    transform-box: fill-box;
    transform-origin: center;
    transition:
        transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1),
        opacity 160ms ease;
    animation: menu-mark-blink 1.1s steps(1, end) 0.6s 3;
}

/* On press the short line grows into the cursor, which hands over and disappears. */
.group:active .menu-mark__short {
    stroke-dasharray: 13 13;
}

.group:active .menu-mark__cursor {
    opacity: 0;
    transform: scale(0.4);
}

@keyframes menu-mark-blink {
    50% {
        opacity: 0;
    }
}

@media (prefers-reduced-motion: reduce) {
    .menu-mark__cursor {
        animation: none;
    }
}
</style>
