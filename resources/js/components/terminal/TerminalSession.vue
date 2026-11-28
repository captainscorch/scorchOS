<script setup lang="ts">
import { createShell, escapeHtml, type ShellHost } from '@/lib/shell';
import { computed, nextTick, onMounted, ref } from 'vue';

/**
 * The part of a terminal that talks: what has been printed and the prompt
 * below it. Both terminals of the site mount this, each inside its own window
 * and with its own way of opening pages.
 */
const props = defineProps<{
    host: ShellHost;
    /** The element that scrolls; the session keeps the right line in view. */
    scroller: HTMLElement | null;
}>();

const emit = defineEmits<{
    /** The screen was cleared; whatever the window printed above the session should go too. */
    clear: [];
}>();

interface Line {
    type: 'command' | 'output';
    content: string;
    dir?: string;
}

const shell = createShell(props.host);

const input = ref<HTMLInputElement | null>(null);
const lines = ref<Line[]>([{ type: 'output', content: shell.greeting() }]);
const lineElements: HTMLElement[] = [];
const value = ref('');
const dir = ref(shell.label());
const isBusy = ref(false);

let historyIndex = 0;

// Offered in grey behind what has been typed; the right arrow or Tab takes it
const ghost = computed(() => (isBusy.value ? '' : shell.suggest(value.value)));

const focus = () => {
    if (window.getSelection()?.toString()) return;

    input.value?.focus({ preventScroll: true });
};

const scrollTo = (index: number | null) => {
    const scroller = props.scroller;

    if (!scroller) return;

    const line = index === null ? null : lineElements[index];

    scroller.scrollTop = line ? Math.max(0, line.offsetTop - 20) : scroller.scrollHeight;
};

const execute = async (command: string) => {
    const trimmed = command.trim();

    if (!trimmed || isBusy.value) return;

    lines.value.push({ type: 'command', content: trimmed, dir: dir.value });

    const commandIndex = lines.value.length - 1;

    value.value = '';
    isBusy.value = true;

    await nextTick();
    scrollTo(null);

    const reply = await shell.run(trimmed).catch(() => ({ output: '<span class="text-[#ff5f56]">Something went wrong running that.</span>' }));

    isBusy.value = false;
    historyIndex = shell.history.length;
    dir.value = shell.label();

    if ('clear' in reply && reply.clear) {
        lines.value = [];
        lineElements.length = 0;
        emit('clear');
    } else if (reply.output) {
        lines.value.push({ type: 'output', content: reply.output });
    }

    await nextTick();
    scrollTo('fromTop' in reply && reply.fromTop ? commandIndex : null);
    focus();
};

const recall = (step: -1 | 1) => {
    if (shell.history.length === 0) return;

    historyIndex = Math.min(shell.history.length, Math.max(0, historyIndex + step));
    value.value = shell.history[historyIndex] ?? '';

    nextTick(() => input.value?.setSelectionRange(value.value.length, value.value.length));
};

const onKeyDown = (event: KeyboardEvent) => {
    // Enter confirms the characters during IME composition (Japanese, Chinese); it must not run the command.
    if (event.isComposing || event.keyCode === 229) return;

    const atEnd = input.value?.selectionStart === value.value.length;

    if (event.key === 'Enter') {
        execute(value.value);
    } else if (event.key === 'Tab') {
        event.preventDefault();

        if (ghost.value) {
            value.value += ghost.value;

            return;
        }

        const completion = shell.complete(value.value);

        if (completion.value) {
            value.value = completion.value;
        } else if (completion.options.length > 0) {
            // Several candidates: show them, as a shell does, and leave the prompt as it is
            lines.value.push(
                { type: 'command', content: value.value, dir: dir.value },
                {
                    type: 'output',
                    content: completion.options.map((option) => `<span class="text-[#64748b]">${escapeHtml(option)}</span>`).join('   '),
                },
            );
            nextTick(() => scrollTo(null));
        }
    } else if (event.key === 'ArrowRight' && atEnd && ghost.value) {
        event.preventDefault();
        value.value += ghost.value;
    } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        recall(-1);
    } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        recall(1);
    } else if (event.key.toLowerCase() === 'l' && event.ctrlKey) {
        event.preventDefault();
        execute('clear');
    } else if (event.key.toLowerCase() === 'c' && event.ctrlKey && !window.getSelection()?.toString()) {
        event.preventDefault();
        lines.value.push({ type: 'command', content: `${value.value}^C`, dir: dir.value });
        value.value = '';
        nextTick(() => scrollTo(null));
    }
};

// Printed output can act: a name runs its command, a command that still needs an
// argument is put on the prompt, a link to a page opens that page.
const onClick = (event: MouseEvent) => {
    const target = event.target as Element | null;
    const run = target?.closest<HTMLElement>('[data-shell-run]');
    const fill = target?.closest<HTMLElement>('[data-shell-fill]');
    const page = target?.closest<HTMLElement>('[data-shell-open]');

    if (run) {
        execute(run.dataset.shellRun ?? '');
    } else if (fill) {
        value.value = fill.dataset.shellFill ?? '';
        input.value?.focus({ preventScroll: true });
    } else if (page && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        props.host.navigate(page.dataset.shellOpen ?? '/');
    } else if (!target?.closest('a')) {
        focus();
    }
};

onMounted(() => {
    shell.warm();
    focus();

    // Whatever the window printed above may be taller than the window: the prompt is what must be in view
    nextTick(() => scrollTo(null));
});

defineExpose({ focus, execute });
</script>

<template>
    <div @click="onClick">
        <div v-for="(line, index) in lines" :key="index" :ref="(element) => (lineElements[index] = element as HTMLElement)">
            <div v-if="line.type === 'command'" class="mb-1 flex flex-wrap gap-x-3 gap-y-1">
                <span class="font-bold text-[#2ab193]">➜</span>
                <span class="font-bold text-[#2ab193]">{{ line.dir }}</span>
                <span class="text-[#64748b]">$</span>
                <span class="text-[#ccfbf1]">{{ line.content }}</span>
            </div>
            <div v-else class="mb-4 break-words whitespace-pre-wrap text-[#ccfbf1]/90" v-html="line.content"></div>
        </div>

        <div class="mt-2 flex items-center gap-x-3" :class="{ 'opacity-60': isBusy }">
            <span class="font-bold text-[#2ab193]" :class="{ 'animate-pulse': isBusy }">➜</span>
            <span class="shrink-0 font-bold text-[#2ab193]">{{ dir }}</span>
            <span class="text-[#64748b]">$</span>
            <span class="relative min-w-0 flex-1">
                <span class="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre" aria-hidden="true"
                    ><span class="invisible">{{ value }}</span
                    ><span class="text-[#64748b]/70">{{ ghost }}</span></span
                >
                <input
                    ref="input"
                    v-model="value"
                    type="text"
                    aria-label="Terminal"
                    class="relative m-0 w-full border-none bg-transparent p-0 font-mono text-[#ccfbf1] caret-[#2ab193] outline-none focus:ring-0"
                    autocomplete="off"
                    autocapitalize="off"
                    autocorrect="off"
                    spellcheck="false"
                    :readonly="isBusy"
                    @keydown="onKeyDown"
                />
            </span>
        </div>
    </div>
</template>
