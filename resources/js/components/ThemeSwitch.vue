<script setup lang="ts">
import type { SweepOrigin } from '@/lib/theme-sweep';
import { useI18n } from 'vue-i18n';

/**
 * Day and night in one small window: the red sun of the world, with its echoes,
 * crosses to the other side and turns into the moon on the way.
 */
defineProps<{
    isDark: boolean;
}>();

const emit = defineEmits<{
    /** Asks for the other theme; the origin is the centre of the switch, where the change spreads from. */
    toggle: [origin: SweepOrigin];
}>();

const { t } = useI18n();

const onClick = (event: MouseEvent) => {
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();

    emit('toggle', { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 });
};
</script>

<template>
    <button type="button" role="switch" :aria-checked="isDark" :aria-label="t('footer.darkTheme')" class="theme-switch" @click="onClick">
        <span class="theme-switch__sky" aria-hidden="true">
            <span class="theme-switch__body">
                <span class="theme-switch__rings"></span>
                <span class="theme-switch__orb"></span>
            </span>
        </span>
    </button>
</template>

<style scoped>
.theme-switch {
    --ease: cubic-bezier(0.22, 1, 0.36, 1);

    position: relative;
    display: block;
    width: 46px;
    height: 26px;
    flex-shrink: 0;
    cursor: pointer;
    border-radius: 999px;
    outline-offset: 3px;
    transition: transform 0.2s var(--ease);
}

.theme-switch:active {
    transform: scale(0.95);
}

.theme-switch:focus-visible {
    outline: 2px solid var(--color-brand-400);
}

.theme-switch__sky {
    position: absolute;
    inset: 0;
    overflow: hidden;
    border: 1px solid rgb(4 14 12 / 0.16);
    border-radius: inherit;
    background: #e6e3e1;
    transition:
        background-color 0.5s var(--ease),
        border-color 0.5s var(--ease) !important;
}

.theme-switch:hover .theme-switch__sky {
    border-color: rgb(4 14 12 / 0.34);
}

.theme-switch[aria-checked='true'] .theme-switch__sky {
    border-color: rgb(242 240 239 / 0.16);
    background: #0b1d19;
}

.theme-switch[aria-checked='true']:hover .theme-switch__sky {
    border-color: rgb(242 240 239 / 0.36);
}

/* One body crosses the window: the red sun on the left by day, the moon on the
   right by night. On the way it changes: its rings close in and fade, its colour
   turns, and the sky bites a crescent out of it. Back again it all runs in reverse.

   Every transition in here is marked important. When the theme changes, the
   colour-mode helper switches all transitions on the page off for a moment, so
   nothing fades from one theme to the other; without the mark the switch would
   jump like everything else, and its change is the one that is meant to be seen. */
.theme-switch__body {
    position: absolute;
    /* Inside the 1 px border the window is 44 by 24: 5 px on every side of the 14 px body,
       which leaves the sun's ring 2 px of air to the frame */
    top: 5px;
    left: 5px;
    width: 14px;
    height: 14px;
    transition: transform 0.7s var(--travel) !important;
}

.theme-switch {
    --travel: cubic-bezier(0.65, 0, 0.35, 1);
    --sky: #e6e3e1;
}

.theme-switch[aria-checked='true'] {
    --sky: #0b1d19;
}

.theme-switch[aria-checked='true'] .theme-switch__body {
    transform: translateX(20px);
}

.theme-switch__orb {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: var(--color-sun);
    transition: background-color 0.5s var(--travel) 0.1s !important;
}

.theme-switch[aria-checked='true'] .theme-switch__orb {
    background: var(--color-off-white);
}

/* The bite: a disc in the colour of the sky that grows over the body from its
   upper right. It lies on top of the body instead of being cut to its outline,
   which would leave a light fringe along the edge. */
.theme-switch__body::after {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: var(--sky);
    content: '';
    transform: translate(62%, -34%) scale(0);
    transition:
        transform 0.7s var(--travel),
        background-color 0.5s var(--ease) !important;
}

.theme-switch[aria-checked='true'] .theme-switch__body::after {
    transform: translate(34%, -14%);
}

/* One echo of the rings around the sun of the world (shaders.ts). It fits inside
   the window: a ring that touches the frame reads as part of the frame. */
.theme-switch__rings::before {
    position: absolute;
    inset: -3px;
    border: 1px solid var(--color-sun);
    border-radius: 50%;
    content: '';
    opacity: 0.55;
    transition:
        transform 0.5s var(--travel),
        opacity 0.35s !important;
}

.theme-switch[aria-checked='true'] .theme-switch__rings::before {
    opacity: 0;
    transform: scale(0.5);
}

@media (prefers-reduced-motion: reduce) {
    .theme-switch,
    .theme-switch * {
        transition-duration: 0.01s !important;
        transition-delay: 0s !important;
    }
}
</style>
