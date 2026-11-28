<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import { useI18n } from 'vue-i18n';

/**
 * The landing page exists twice: as the classic page and as the flight through
 * the world. Both carry this switch in their navigation, so either one is a
 * click away from the other. On small screens only the other version is named.
 *
 * `/` shows the world. Someone who uses the switch has made a choice of their
 * own, and `/` shows them that version from then on.
 */
defineProps<{
    current: 'classic' | 'world';
}>();

const { t } = useI18n();

type Version = 'classic' | 'world';

const versions: ReadonlyArray<{ key: Version; href: string; label: string }> = [
    { key: 'classic', href: '/classic', label: 'world.classic' },
    { key: 'world', href: '/world', label: 'world.enter' },
];

/** Name of the cookie the server reads for `/` (App\Services\HomeVersion). */
const CHOICE_COOKIE = 'home_version';
const ONE_YEAR = 60 * 60 * 24 * 365;

const remember = (version: Version) => {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';

    document.cookie = `${CHOICE_COOKIE}=${version}; Path=/; Max-Age=${ONE_YEAR}; SameSite=Lax${secure}`;
};
</script>

<template>
    <div role="group" :aria-label="t('world.versions')" class="flex items-center md:rounded-full md:bg-neutral-100 md:p-0.5 md:dark:bg-white/5">
        <Link
            v-for="version in versions"
            :key="version.key"
            :href="version.href"
            :aria-current="current === version.key ? 'page' : undefined"
            @click="remember(version.key)"
            class="relative items-center rounded-full px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors duration-300 md:px-3.5 md:py-1.5"
            :class="
                current === version.key
                    ? 'hidden text-off-white md:flex dark:text-teal-black'
                    : 'flex text-neutral-500 hover:cursor-pointer hover:text-neutral-900 dark:text-white/50 dark:hover:text-white'
            "
        >
            <!-- The pill belongs to both pages: on the way from one to the other it slides across (app.css) -->
            <span
                v-if="current === version.key"
                class="vt-version-pill absolute inset-0 rounded-full bg-teal-black dark:bg-off-white"
                aria-hidden="true"
            ></span>
            <span class="relative inline-flex items-center gap-2" :class="`vt-version-${version.key}`">
                <span v-if="version.key === 'world'" class="size-1.5 rounded-full bg-brand-400" aria-hidden="true"></span>
                <span>{{ t(version.label) }}</span>
            </span>
        </Link>
    </div>
</template>
