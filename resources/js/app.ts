import '../css/app.css';

import { createInertiaApp, router } from '@inertiajs/vue3';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import type { DefineComponent } from 'vue';
import { createApp, h } from 'vue';
import { ZiggyVue } from 'ziggy-js';
import { i18n } from './i18n';

import GlobalLayout from '@/components/GlobalLayout.vue';
import Loader from '@/components/Loader.vue';
import { defineElement } from '@lordicon/element';
import { MotionPlugin } from '@vueuse/motion';
import { ref } from 'vue';

defineElement();

const appName = import.meta.env.VITE_APP_NAME || 'scorchOS';

const isLoading = ref(true);

createInertiaApp({
    title: (title) => (title ? `${title}` : appName),
    resolve: (name) => resolvePageComponent(`./pages/${name}.vue`, import.meta.glob<DefineComponent>('./pages/**/*.vue')),
    setup({ el, App, props, plugin }) {
        createApp({
            render: () => h('div', [h(Loader, { show: isLoading.value }), h(GlobalLayout, null, { default: () => h(App, props) })]),
        })
            .use(plugin)
            .use(ZiggyVue)
            .use(i18n)
            .use(MotionPlugin)
            .mount(el);
    },
    defaults: {
        visitOptions: () => {
            return { viewTransition: true };
        },
    },
    progress: {
        color: '#2ab193',
    },
});

window.addEventListener('load', () => {
    setTimeout(() => {
        isLoading.value = false;
    }, 1200);
});

// Smooth scrolling (app.css) is meant for jumps within a page. On a page visit
// Inertia resets the scroll position, and with smooth scrolling that reset played
// as a ride up through the new page. While a visit is under way, scrolling is instant.
let scrollSettles = 0;

const scrollInstantly = () => {
    window.clearTimeout(scrollSettles);
    document.documentElement.classList.add('scroll-instant');
};

const scrollSettled = (after: number) => {
    window.clearTimeout(scrollSettles);
    scrollSettles = window.setTimeout(() => document.documentElement.classList.remove('scroll-instant'), after);
};

// The reset follows the arrival of the new page, and that can be a while after the
// response on a slow connection (the page's script still has to load). So the
// arrival ends it; the end of the request is only the fallback for a visit that
// leads nowhere.
router.on('start', scrollInstantly);
router.on('finish', () => scrollSettled(6000));
router.on('navigate', () => scrollSettled(500));
window.addEventListener('popstate', () => {
    scrollInstantly();
    scrollSettled(700);
});

// Leaving the world for another page: that page opens as a circle from the point
// the visitor clicked, the way night spreads from the sun in the world
// (app.css, `.world-leave`). A visit started from the keyboard opens from the middle.
let lastPress: [number, number] | null = null;

window.addEventListener('pointerdown', (event) => (lastPress = [event.clientX, event.clientY]), { capture: true, passive: true });
window.addEventListener('keydown', () => (lastPress = null), { capture: true, passive: true });

router.on('start', (event) => {
    const root = document.documentElement;
    const target = event.detail.visit.url.pathname;

    // Only a visit that leaves the world; a restart of the world keeps the usual transition
    if (!root.classList.contains('page-world') || target === '/' || target === '/world' || target === window.location.pathname) return;

    const [x, y] = lastPress ?? [window.innerWidth / 2, window.innerHeight / 2];

    root.style.setProperty('--leave-x', `${x}px`);
    root.style.setProperty('--leave-y', `${y}px`);
    root.classList.add('world-leave');
});

router.on('navigate', () => window.setTimeout(() => document.documentElement.classList.remove('world-leave'), 1200));

console.log('Like what you see? Connect with me at https://captainscor.ch 🚀');

// Silence all console logs in production
if (import.meta.env.PROD) {
    console.log = () => {};
    console.debug = () => {};
    console.info = () => {};
    console.warn = () => {};
    console.error = () => {};
}

// Text scramble effect
interface QueueItem {
    from: string;
    to: string;
    start: number;
    end: number;
    char?: string;
}

class TextScramble {
    el: HTMLElement;
    chars: string;
    initialText: string;
    queue: QueueItem[] = [];
    frame: number = 0;
    frameRequest: number | null = null;
    resolve?: () => void;

    constructor(el: HTMLElement) {
        this.el = el;
        this.chars = '*?><[]&@#)(.%$-_:/;?!';
        // this.chars = '*?><[]&@#)(.%$-_:/;?!AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvWwXxYyZz';
        this.initialText = el.innerText;
        this.update = this.update.bind(this);
    }
    setText(newText: string, initialText: string): Promise<void> {
        const oldText = this.el.innerText || initialText;
        const length = Math.max(oldText.length, newText.length);
        const promise = new Promise<void>((resolve) => (this.resolve = resolve));
        this.queue = [];
        for (let i = 0; i < length; i++) {
            const from = oldText[i] || '';
            const to = newText[i] || '';
            const start = Math.floor(Math.random() * 60);
            const end = start + Math.floor(Math.random() * 60);
            this.queue.push({
                from,
                to,
                start,
                end,
            });
        }
        if (this.frameRequest !== null) {
            cancelAnimationFrame(this.frameRequest);
        }
        this.frame = 0;
        this.update();
        return promise;
    }
    update(): void {
        let output = '';
        let complete = 0;
        for (let i = 0, n = this.queue.length; i < n; i++) {
            const { from, to, start, end } = this.queue[i];
            let char = this.queue[i].char;
            if (this.frame >= end) {
                complete++;
                output += to;
            } else if (this.frame >= start) {
                if (!char || Math.random() < 0.28) {
                    char = this.randomChar();
                    this.queue[i].char = char;
                }
                output += `<span class="scramble-effect">${char}</span>`;
            } else {
                output += from;
            }
        }
        this.el.innerHTML = output;
        if (complete === this.queue.length) {
            if (this.resolve) {
                this.resolve();
            }
        } else {
            this.frameRequest = requestAnimationFrame(this.update);
            this.frame++;
        }
    }
    randomChar(): string {
        return this.chars[Math.floor(Math.random() * this.chars.length)];
    }
}

const processedElements = new WeakSet();

const applyScrambleEffect = (element: HTMLElement): void => {
    if (processedElements.has(element) || !element.innerText.trim()) {
        return;
    }

    const fx = new TextScramble(element);
    const initialText = element.innerText;

    let isHovered = false;
    let isAnimating = false;

    // A touch screen reports a tap as a hover first. iOS then waits to see whether
    // the hover changes the page, and if it does, the tap never becomes a click:
    // the scramble rewrote the letters, so the name needed a second tap.
    const canHover = window.matchMedia('(hover: hover)');

    element.addEventListener('mouseenter', () => {
        if (isAnimating || !canHover.matches) {
            return;
        }
        isHovered = true;
        isAnimating = true;
        fx.setText(initialText, initialText).then(() => {
            isAnimating = false;
            isHovered = false;
        });
    });

    element.addEventListener('mouseleave', () => {
        isHovered = false;
    });

    if (element.tagName.toLowerCase() === 'a') {
        const targetId = element.getAttribute('href');
        if (targetId && targetId.startsWith('#')) {
            const targetSection = document.querySelector(targetId);
            if (targetSection) {
                element.addEventListener('click', (event: MouseEvent) => {
                    if (!isHovered) {
                        event.preventDefault();
                        targetSection.scrollIntoView({ behavior: 'smooth' });
                    }
                });
            }
        }
    }

    processedElements.add(element);
};

const initializeScrambleEffect = () => {
    const triggerElements = document.querySelectorAll('.scramble-trigger') as NodeListOf<HTMLElement>;
    triggerElements.forEach((element) => {
        applyScrambleEffect(element);
    });
};

initializeScrambleEffect();

router.on('navigate', () => {
    setTimeout(() => {
        initializeScrambleEffect();
    }, 100);
});

const observer = new MutationObserver((mutations: MutationRecord[]) => {
    mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
            if (node.nodeType === Node.ELEMENT_NODE) {
                const element = node as HTMLElement;
                if (element.classList && element.classList.contains('scramble-trigger')) {
                    applyScrambleEffect(element);
                }
                const nestedElements = element.querySelectorAll?.('.scramble-trigger') as NodeListOf<HTMLElement> | undefined;
                if (nestedElements) {
                    nestedElements.forEach((el) => applyScrambleEffect(el));
                }
            }
        });
    });
});

observer.observe(document.body, {
    childList: true,
    subtree: true,
});

// Prevent image download
document.addEventListener('contextmenu', (e: MouseEvent) => {
    if (e.target && (e.target as HTMLElement).tagName === 'IMG') {
        e.preventDefault();
    }
});

// Designed & developed by captainscor.ch (https://captainscor.ch)
