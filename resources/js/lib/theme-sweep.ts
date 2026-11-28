import { nextTick } from 'vue';

export interface SweepOrigin {
    x: number;
    y: number;
}

const DURATION = 720;

/** Whether the scroll world is on screen: there the flight's time of day sets the theme, not the visitor's choice. */
export const worldOwnsTheme = (): boolean => typeof document !== 'undefined' && document.documentElement.classList.contains('page-world');

/**
 * Changes the theme the way night falls in the world: the new one spreads as a
 * circle from the control that asked for it. `apply` flips the theme; without
 * view transitions, or for a visitor who asked for less motion, it simply runs.
 */
export const sweepTheme = (apply: () => void, origin?: SweepOrigin): void => {
    const root = document.documentElement;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion || typeof document.startViewTransition !== 'function' || root.classList.contains('theme-sweep')) {
        apply();

        return;
    }

    const x = origin?.x ?? window.innerWidth / 2;
    const y = origin?.y ?? 0;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    // Turns the page transition off for this one change (app.css)
    root.classList.add('theme-sweep');

    const transition = document.startViewTransition(async () => {
        apply();
        await nextTick();
    });

    transition.ready
        .then(() => {
            root.animate(
                { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
                { duration: DURATION, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
            );
        })
        .catch(() => {
            // The transition was skipped; the theme has changed all the same
        });

    transition.finished.finally(() => root.classList.remove('theme-sweep'));
};
