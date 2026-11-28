import { router } from '@inertiajs/vue3';

/**
 * Where the flight through the world was left, for as long as the site stays
 * open. Someone who switches to the classic page, or opens a case study, and
 * comes back continues from there. Someone who is in the world and asks for
 * the start page (a click on the name) gets the flight from its beginning.
 *
 * It lives in the page's own memory, not in the visitor's browser storage:
 * visits between pages do not reload the site, and after a reload the browser
 * restores the scroll position by itself.
 */
let left = 0;

// The page that is on screen. While the next page mounts, this still names the
// one being left: Inertia reports a visit as navigated after the swap.
let shown: string | null = null;

router.on('navigate', (event) => {
    shown = event.detail.page.component;
});

export const rememberFlight = (progress: number): void => {
    left = progress;
};

/** The progress to pick the flight up at, or 0 to start it from the beginning. */
export const recallFlight = (): number => {
    // From the world to the world: the visitor asked for the start
    if (shown === 'World') {
        left = 0;
    }

    return left > 0.02 ? left : 0;
};
