import TerminalSession from '@/components/terminal/TerminalSession.vue';
import type { ShellHost } from '@/lib/shell';
import { createApp, h, ref } from 'vue';

/**
 * The terminal of the error pages (resources/views/errors/terminal.blade.php).
 * The window and the error message are rendered by Blade; this adds the same
 * session the terminal in the command menu runs. An error page has no app
 * around it, so pages are opened by loading them.
 */
const root = document.documentElement;

const host: ShellHost = {
    navigate: (path) => {
        window.location.href = path;
    },
    close: () => {
        window.location.href = '/';
    },
    reload: () => window.location.reload(),
    locale: () => {
        const wanted = localStorage.getItem('preferred-locale') || root.lang.slice(0, 2);

        return wanted === 'de' ? 'de' : 'en';
    },
    setLocale: (locale) => {
        localStorage.setItem('preferred-locale', locale);
        root.lang = locale;
    },
    isDark: () => root.classList.contains('dark'),
    setDark: (dark) => {
        root.classList.toggle('dark', dark);
        // Same storage as the theme switch of the site, so the choice carries over
        localStorage.setItem('vueuse-color-scheme', dark ? 'dark' : 'light');
    },
    setView: (mode) => {
        window.location.href = mode === 'agent' ? '/?view=agent' : '/';
    },
    user: 'user',
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const makeDraggable = (terminal: HTMLElement, header: HTMLElement) => {
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let offsetX = 0;
    let offsetY = 0;

    header.addEventListener('mousedown', (event) => {
        if ((event.target as Element).closest('button')) return;

        isDragging = true;
        startX = event.clientX - offsetX;
        startY = event.clientY - offsetY;
    });

    document.addEventListener('mouseup', () => (isDragging = false));

    document.addEventListener('mousemove', (event) => {
        if (!isDragging) return;

        event.preventDefault();
        offsetX = event.clientX - startX;
        offsetY = event.clientY - startY;
        terminal.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0)`;
    });
};

const start = async () => {
    const terminal = document.getElementById('terminal-window');
    const header = document.getElementById('terminal-header');
    const body = document.getElementById('terminal-body');
    const mount = document.getElementById('terminal-session');
    const printed = ['initial-command', 'error-output', 'suggested-actions'].map((id) => document.getElementById(id));

    if (!terminal || !header || !body || !mount) return;

    makeDraggable(terminal, header);

    document.getElementById('terminal-fullscreen')?.addEventListener('click', () => {
        if (document.fullscreenElement) {
            document.exitFullscreen();
        } else {
            terminal.requestFullscreen().catch(() => {
                // Fullscreen can be refused; the window then simply stays as it is
            });
        }
    });

    await wait(500);
    printed[0]?.classList.remove('hidden');

    await wait(300);
    printed[1]?.classList.remove('hidden');

    await wait(100);
    printed[2]?.classList.remove('hidden');

    const session = ref<InstanceType<typeof TerminalSession> | null>(null);

    createApp({
        render: () =>
            h(TerminalSession, {
                ref: session,
                host,
                scroller: body,
                onClear: () => printed.forEach((element) => element?.classList.add('hidden')),
            }),
    }).mount(mount);

    body.addEventListener('click', (event) => {
        if (!(event.target as Element).closest('#terminal-session, a, button')) {
            session.value?.focus();
        }
    });
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
} else {
    start();
}
