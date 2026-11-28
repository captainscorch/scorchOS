import { worldOwnsTheme } from '@/lib/theme-sweep';
import { useDark, useStorage } from '@vueuse/core';

/**
 * The visitor's theme. The site is dark until they pick another one, and only
 * a choice is written to their browser: VueUse would otherwise store the
 * default on a first visit, and a plain visit is meant to leave nothing behind
 * (see the privacy page, components/legal/StorageList.vue).
 */
const stored = useStorage<'dark' | 'light' | 'auto'>('vueuse-color-scheme', 'dark', undefined, { writeDefaults: false });

export const useTheme = () =>
    useDark({
        selector: 'html',
        attribute: 'class',
        valueDark: 'dark',
        valueLight: '',
        storageRef: stored,
        // In the world the time of day decides between light and dark. A choice
        // made there is kept for the other pages and not painted over the flight.
        onChanged: (_dark, paint, mode) => {
            if (!worldOwnsTheme()) paint(mode);
        },
    });
