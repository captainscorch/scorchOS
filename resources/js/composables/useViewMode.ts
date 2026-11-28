import { router } from '@inertiajs/vue3';
import { computed, nextTick, readonly, ref } from 'vue';

export type ViewMode = 'human' | 'agent';

const QUERY_KEY = 'view';

const mode = ref<ViewMode>('human');
let isInitialised = false;

/**
 * Keeps the address in step with the mode. The address is the only place the
 * mode lives: `?view=agent` shows the agent view and can be linked to, any
 * other address shows the page. Nothing is stored, so the view never sticks to
 * a tab without the address saying so. The history state stays untouched: it
 * belongs to Inertia.
 */
const syncAddress = () => {
    const url = new URL(window.location.href);
    const has = url.searchParams.get(QUERY_KEY) === 'agent';

    if (has === (mode.value === 'agent')) return;

    if (mode.value === 'agent') {
        url.searchParams.set(QUERY_KEY, 'agent');
    } else {
        url.searchParams.delete(QUERY_KEY);
    }

    window.history.replaceState(window.history.state, '', url);
};

const apply = () => {
    document.documentElement.classList.toggle('view-agent', mode.value === 'agent');
    // The page stays mounted behind the agent view, but out of reach for keyboard and screen reader
    document.getElementById('app')?.toggleAttribute('inert', mode.value === 'agent');
    syncAddress();
};

const fromAddress = (): ViewMode => (new URLSearchParams(window.location.search).get(QUERY_KEY) === 'agent' ? 'agent' : 'human');

const initialise = () => {
    if (isInitialised || typeof window === 'undefined') return;

    isInitialised = true;

    mode.value = fromAddress();
    apply();

    // Back and forward bring an address back; the view goes with it. The same
    // holds when the browser restores the whole page from its back/forward cache.
    const follow = () => {
        if (fromAddress() !== mode.value) {
            mode.value = fromAddress();
            apply();
        }
    };

    window.addEventListener('popstate', follow);
    window.addEventListener('pageshow', (event) => {
        if (event.persisted) follow();
    });

    // Inertia writes its own copy of the address whenever it sets a page, also when
    // it restores one from the history. After each of those the address is put
    // back in step with the view that is showing.
    router.on('navigate', syncAddress);
};

const setMode = (next: ViewMode) => {
    if (next === mode.value) return;

    const swap = () => {
        mode.value = next;
        apply();
    };

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Same transition as a page visit: the two views are two pages of the same content
    if (!reducedMotion && typeof document.startViewTransition === 'function') {
        document.startViewTransition(async () => {
            swap();
            await nextTick();
        });
    } else {
        swap();
    }
};

/**
 * Whether the site shows itself to a person or the way an agent reads it:
 * the markdown twin of the current page, as served.
 */
export function useViewMode() {
    initialise();

    return {
        mode: readonly(mode),
        isAgent: computed(() => mode.value === 'agent'),
        setMode,
        /** Re-adds `?view=agent` after a page visit replaced the address. */
        syncAddress,
    };
}
