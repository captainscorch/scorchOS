<script setup lang="ts">
/**
 * The arrow at the end of a link that leads somewhere else. When the link is
 * hovered or focused the arrow leaves along its own direction and the same
 * arrow comes in behind it, once (app.css, `.arrow-loop`).
 *
 * The shape is Font Awesome's sharp light arrow-up-right, the one used across
 * the site, with the view box cut to the outline of the arrow itself. That way
 * the box is exactly as tall as the arrow, and the arrow can be set on the
 * baseline at the height of a capital letter.
 */
const ARROW = 'M368.1 64l16 0 0 288-32 0 0-233.4-324.7 324.7-11.3 11.3-22.6-22.6 11.3-11.3 324.7-324.7-233.4 0 0-32 272 0z';
</script>

<template>
    <span class="arrow-loop" aria-hidden="true">
        <svg v-for="copy in 2" :key="copy" viewBox="-6.5 64 390.6 390.6" fill="currentColor"><path :d="ARROW" /></svg>
    </span>
</template>
