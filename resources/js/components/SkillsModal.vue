<script setup lang="ts">
import { useModalWindow } from '@/composables/useModalWindow';
import { useSkills } from '@/composables/useSkills';
import { library } from '@fortawesome/fontawesome-svg-core';
import { faCompress, faExpand, faTimes } from '@fortawesome/sharp-light-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import 'highlight.js/styles/github-dark.css';
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';

library.add(faTimes, faCompress, faExpand);

hljs.registerLanguage('javascript', javascript);

interface Props {
    isOpen: boolean;
}

interface Emits {
    (e: 'close'): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

const {
    modalRef: _modalRef,
    handleRef: _handleRef,
    isDragging,
    isResizing,
    isFullscreen,
    modalPosition,
    modalWidth,
    modalHeight,
    modalMinWidth,
    windowWidth,
    startDrag,
    startResize,
    toggleFullscreen,
    resetPosition,
    setInitialSize,
    // On a large screen the window leaves the top of the page free: that is where the skills are
} = useModalWindow(800, window.innerWidth >= 768 ? Math.min(612, Math.max(340, window.innerHeight - 340)) : 612);

// False while the window is being put in its place: it appears there, it does not travel there
const isPlaced = ref(false);

// The file changes the skills on the page, so the page shows them while the
// window is open: the section moves to the top and the window sits below it.
const showSkillsAbove = () => {
    if (window.innerWidth < 768 || !_modalRef.value) return;

    const section = document.getElementById('skills');

    if (section) {
        window.scrollTo({ top: section.getBoundingClientRect().top + window.scrollY - 112, behavior: 'instant' });
    }

    const bounds = _modalRef.value.getBoundingClientRect();

    modalPosition.value = { x: Math.round((window.innerWidth - bounds.width) / 2), y: Math.round(window.innerHeight - bounds.height - 24) };
};

const handleKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
        emit('close');
    }
};

const lockBodyScroll = () => {
    document.body.style.overflow = 'hidden';
};

const unlockBodyScroll = () => {
    document.body.style.overflow = '';
};

watch(
    () => props.isOpen,
    (isOpen) => {
        if (!isOpen) {
            // The window keeps its place while it fades out; it is put back on the next opening
            unlockBodyScroll();
        } else {
            isPlaced.value = false;
            resetPosition();
            setInitialSize();
            lockBodyScroll();
        }
    },
);

onMounted(() => {
    document.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
    document.removeEventListener('keydown', handleKeydown);
    unlockBodyScroll();
});

// --- The editor. skills.js is real text in a real text field: the highlighted
// code is painted underneath it, character for character, and the field on top
// is transparent except for its caret and selection.
const { source, problem, isModified, reset } = useSkills();

const LINE_HEIGHT = 24;
const PADDING = 16;

const field = ref<HTMLTextAreaElement | null>(null);
const scroller = ref<HTMLElement | null>(null);
const cursor = ref({ line: 1, column: 1 });
const isFocused = ref(false);
const notice = ref<'saved' | 'copied' | null>(null);

let noticeTimer = 0;

const highlighted = computed(() => {
    try {
        return hljs.highlight(source.value, { language: 'javascript' }).value;
    } catch {
        return source.value.replace(/[&<>]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[character] ?? character);
    }
});

const lineCount = computed(() => source.value.split('\n').length);

const trackCursor = () => {
    if (!field.value) return;

    const before = field.value.value.slice(0, field.value.selectionStart).split('\n');

    cursor.value = { line: before.length, column: before[before.length - 1].length + 1 };
};

const flash = (kind: 'saved' | 'copied') => {
    notice.value = kind;
    window.clearTimeout(noticeTimer);
    noticeTimer = window.setTimeout(() => (notice.value = null), 1800);
};

// Typed through the browser's own editing command, so undo and redo keep working
const insert = (text: string) => {
    const element = field.value;

    if (!element) return;

    element.focus();

    if (!document.execCommand('insertText', false, text)) {
        element.setRangeText(text, element.selectionStart, element.selectionEnd, 'end');
        source.value = element.value;
    }

    nextTick(trackCursor);
};

const onKeyDown = (event: KeyboardEvent) => {
    const element = field.value;

    if (!element || event.isComposing) return;

    if (event.key === 'Tab') {
        event.preventDefault();
        insert('  ');
    } else if (event.key === 'Enter') {
        // A new line starts where the last one did, and one step further in after an opening bracket
        event.preventDefault();

        const before = element.value.slice(0, element.selectionStart);
        const line = before.slice(before.lastIndexOf('\n') + 1);
        const indent = /^\s*/.exec(line)?.[0] ?? '';

        insert(`\n${indent}${/[[{]\s*$/.test(line) ? '  ' : ''}`);
    } else if (event.key.toLowerCase() === 's' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        flash('saved');
    }
};

const jumpTo = (line: number, column = 1) => {
    const element = field.value;

    if (!element) return;

    const lines = element.value.split('\n');
    const offset = lines.slice(0, line - 1).reduce((sum, text) => sum + text.length + 1, 0) + Math.min(column - 1, lines[line - 1]?.length ?? 0);

    element.focus();
    element.setSelectionRange(offset, offset);
    scroller.value?.scrollTo({ top: Math.max(0, (line - 4) * LINE_HEIGHT), behavior: 'smooth' });
    trackCursor();
};

const copy = async () => {
    try {
        await navigator.clipboard.writeText(source.value);
        flash('copied');
    } catch {
        // Without clipboard access the text can still be selected and copied by hand
    }
};

const restore = () => {
    reset();
    nextTick(() => jumpTo(1));
};

watch(
    () => props.isOpen,
    (isOpen) => {
        if (isOpen) {
            nextTick(() => {
                showSkillsAbove();
                field.value?.focus({ preventScroll: true });
                window.setTimeout(() => (isPlaced.value = true), 350);
            });
        }
    },
);
</script>

<template>
    <Teleport to="body">
        <Transition
            enter-active-class="transition duration-300 ease-out"
            enter-from-class="opacity-0"
            enter-to-class="opacity-100"
            leave-active-class="transition duration-200 ease-in"
            leave-from-class="opacity-100"
            leave-to-class="opacity-0"
        >
            <div v-if="isOpen" class="fixed inset-0 z-200 bg-off-white/35 dark:bg-teal-black/35" @click="!isResizing && $emit('close')">
                <Transition
                    enter-active-class="transition duration-300 ease-out"
                    enter-from-class="opacity-0 scale-95"
                    enter-to-class="opacity-100 scale-100"
                    leave-active-class="transition duration-200 ease-in"
                    leave-from-class="opacity-100 scale-100"
                    leave-to-class="opacity-0 scale-95"
                >
                    <div
                        ref="_modalRef"
                        v-if="isOpen"
                        class="scorch-theme absolute flex flex-col overflow-hidden rounded-xl border border-teal-800 bg-teal-black shadow-2xl"
                        :style="{
                            left: isFullscreen ? '0' : modalPosition.x === null ? '50%' : `${modalPosition.x}px`,
                            top: isFullscreen ? '0' : modalPosition.y === null ? '50%' : `${modalPosition.y}px`,
                            width: modalWidth,
                            height: modalHeight,
                            minWidth: isFullscreen ? (windowWidth < 768 ? '100dvw' : '100vw') : modalMinWidth,
                            minHeight: isFullscreen ? (windowWidth < 768 ? '100dvh' : '100vh') : '300px',
                            maxWidth: isFullscreen ? (windowWidth < 768 ? '100dvw' : '100vw') : '100vw',
                            maxHeight: isFullscreen ? (windowWidth < 768 ? '100dvh' : '100vh') : '100vh',
                            transform: isFullscreen ? 'none' : modalPosition.x === null ? 'translate(-50%, -50%)' : 'none',
                            transition:
                                isDragging || isResizing ? 'none' : isPlaced ? 'all 0.2s ease-out' : 'opacity 0.3s ease-out, scale 0.3s ease-out',
                        }"
                        @click.stop
                    >
                        <!-- Modal Header -->
                        <div
                            ref="_handleRef"
                            class="flex items-center justify-between rounded-t-lg border-b border-teal-800/40 bg-[#0a1a18] px-4 py-3"
                            :class="{ 'cursor-grab active:cursor-grabbing': !isFullscreen }"
                            @mousedown="startDrag"
                        >
                            <div class="flex items-center space-x-2">
                                <div class="group flex space-x-2">
                                    <button
                                        @click="emit('close')"
                                        class="flex h-3 w-3 items-center justify-center rounded-full bg-[#ff5f56] text-[12px] font-bold text-black/50 opacity-100 transition-all hover:bg-[#ff5f56]/80"
                                        title="Close"
                                    >
                                        <span class="opacity-0 group-hover:opacity-100">✕</span>
                                    </button>
                                    <div
                                        class="flex h-3 w-3 items-center justify-center rounded-full bg-[#ffbd2e] text-[12px] font-bold text-black/50 opacity-100 transition-all hover:bg-[#ffbd2e]/80"
                                        title="Minimize"
                                    >
                                        <span class="opacity-0 group-hover:opacity-100">−</span>
                                    </div>
                                    <button
                                        @click="toggleFullscreen"
                                        class="flex h-3 w-3 items-center justify-center rounded-full bg-[#27c93f] text-[6px] font-bold text-black/50 opacity-100 transition-all hover:bg-[#27c93f]/80"
                                        :title="isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'"
                                    >
                                        <span class="opacity-0 group-hover:opacity-100">
                                            <FontAwesomeIcon :icon="isFullscreen ? 'fa-sharp fa-light fa-compress' : 'fa-sharp fa-light fa-expand'" />
                                        </span>
                                    </button>
                                </div>
                                <span class="ml-4 flex items-center gap-2 text-sm font-medium text-teal-100">
                                    skills.js
                                    <span
                                        class="size-1.5 rounded-full bg-teal-300 transition-opacity"
                                        :class="isModified ? 'opacity-100' : 'opacity-0'"
                                        title="Modified"
                                    ></span>
                                </span>
                            </div>
                            <div class="flex items-center gap-4 text-xs text-teal-400/70" @mousedown.stop>
                                <button
                                    v-if="isModified"
                                    type="button"
                                    class="cursor-pointer transition-colors hover:text-teal-100"
                                    title="Bring back the original file"
                                    @click="restore"
                                >
                                    Reset
                                </button>
                                <button type="button" class="cursor-pointer transition-colors hover:text-teal-100" @click="copy">
                                    {{ notice === 'copied' ? 'Copied' : 'Copy' }}
                                </button>
                            </div>
                        </div>

                        <div
                            ref="scroller"
                            class="terminal-scrollbar relative flex-1 cursor-text overflow-auto bg-[#020807]"
                            @mousedown.stop
                            @click="field?.focus()"
                        >
                            <div class="relative flex min-h-full w-max min-w-full">
                                <!-- Line numbers stay in place when a long line is scrolled sideways -->
                                <div
                                    class="sticky left-0 z-10 w-12 shrink-0 border-r border-teal-800/40 bg-[#0a1a18] py-4 text-right font-mono text-xs leading-6 text-teal-600/60 select-none"
                                    aria-hidden="true"
                                >
                                    <div
                                        v-for="line in lineCount"
                                        :key="line"
                                        class="px-2"
                                        :class="{
                                            'text-[#ff5f56]': problem?.line === line,
                                            'text-teal-100': problem?.line !== line && isFocused && cursor.line === line,
                                        }"
                                    >
                                        {{ line }}
                                    </div>
                                </div>

                                <div class="relative min-w-0 flex-1">
                                    <div
                                        v-if="isFocused"
                                        class="pointer-events-none absolute inset-x-0 bg-teal-300/[0.045]"
                                        :style="{ top: `${PADDING + (cursor.line - 1) * LINE_HEIGHT}px`, height: `${LINE_HEIGHT}px` }"
                                    ></div>
                                    <div
                                        v-if="problem"
                                        class="pointer-events-none absolute inset-x-0 bg-[#ff5f56]/10"
                                        :style="{ top: `${PADDING + (problem.line - 1) * LINE_HEIGHT}px`, height: `${LINE_HEIGHT}px` }"
                                    ></div>
                                    <pre
                                        class="editor-text pointer-events-none relative text-teal-50"
                                        aria-hidden="true"
                                    ><code v-html="highlighted + '\n'"></code></pre>
                                    <textarea
                                        ref="field"
                                        v-model="source"
                                        class="editor-text absolute inset-0 h-full w-full resize-none overflow-hidden border-0 bg-transparent text-transparent caret-teal-300 outline-none selection:bg-teal-400/30 focus:ring-0"
                                        aria-label="skills.js"
                                        autocomplete="off"
                                        autocapitalize="off"
                                        autocorrect="off"
                                        spellcheck="false"
                                        wrap="off"
                                        @keydown="onKeyDown"
                                        @keyup="trackCursor"
                                        @click="trackCursor"
                                        @input="trackCursor"
                                        @select="trackCursor"
                                        @focus="((isFocused = true), trackCursor())"
                                        @blur="isFocused = false"
                                    ></textarea>
                                </div>
                            </div>
                        </div>

                        <div class="relative z-10 rounded-b-lg border-t border-teal-800/40 bg-[#0a1a18] px-4 py-2.5" @mousedown.stop>
                            <div class="flex items-center justify-between gap-4 text-xs text-teal-400/70">
                                <!-- What the file is doing to the page: fine, saved, or the first thing wrong with it -->
                                <button
                                    v-if="problem"
                                    type="button"
                                    class="flex min-w-0 cursor-pointer items-center gap-2 text-left text-[#ff5f56]"
                                    @click="jumpTo(problem.line, problem.column)"
                                >
                                    <span class="size-1.5 shrink-0 rounded-full bg-[#ff5f56]"></span>
                                    <span class="truncate"
                                        >Line {{ problem.line }}: {{ problem.message }}. The page keeps the last version that worked.</span
                                    >
                                </button>
                                <div v-else class="flex min-w-0 items-center gap-2">
                                    <span class="size-1.5 shrink-0 rounded-full bg-[#27c93f]"></span>
                                    <span class="truncate">{{
                                        notice === 'saved'
                                            ? 'Nothing to save: the page reads this file as you type'
                                            : isModified
                                              ? 'Live in the Skills section of this page'
                                              : 'No problems'
                                    }}</span>
                                </div>
                                <div class="flex shrink-0 items-center gap-4">
                                    <span class="hidden sm:inline">JavaScript</span>
                                    <span class="hidden sm:inline">Spaces: 2</span>
                                    <span class="tabular-nums">Ln {{ cursor.line }}, Col {{ cursor.column }}</span>
                                </div>
                            </div>
                        </div>

                        <!-- Resize handles -->
                        <template v-if="!isFullscreen">
                            <!-- Top -->
                            <div
                                class="absolute top-0 right-0 left-0 hidden h-1 cursor-n-resize hover:bg-teal-500/20 md:block"
                                @mousedown.stop="startResize($event, 'top')"
                            ></div>
                            <!-- Right -->
                            <div
                                class="absolute top-0 right-0 bottom-0 hidden w-1 cursor-e-resize hover:bg-teal-500/20 md:block"
                                @mousedown.stop="startResize($event, 'right')"
                            ></div>
                            <!-- Bottom -->
                            <div
                                class="absolute right-0 bottom-0 left-0 hidden h-1 cursor-s-resize hover:bg-teal-500/20 md:block"
                                @mousedown.stop="startResize($event, 'bottom')"
                            ></div>
                            <!-- Left -->
                            <div
                                class="absolute top-0 bottom-0 left-0 z-20 hidden w-1 cursor-w-resize hover:bg-teal-500/20 md:block"
                                @mousedown.stop="startResize($event, 'left')"
                                @click.stop
                            ></div>
                            <!-- Corners -->
                            <div
                                class="absolute top-0 left-0 hidden h-4 w-4 cursor-nw-resize hover:bg-teal-500/20 md:block"
                                @mousedown.stop="startResize($event, 'top-left')"
                            ></div>
                            <div
                                class="absolute top-0 right-0 hidden h-4 w-4 cursor-ne-resize hover:bg-teal-500/20 md:block"
                                @mousedown.stop="startResize($event, 'top-right')"
                            ></div>
                            <div
                                class="absolute bottom-0 left-0 hidden h-4 w-4 cursor-sw-resize hover:bg-teal-500/20 md:block"
                                @mousedown.stop="startResize($event, 'bottom-left')"
                            ></div>
                            <div
                                class="absolute right-0 bottom-0 hidden h-4 w-4 cursor-se-resize hover:bg-teal-500/20 md:block"
                                @mousedown.stop="startResize($event, 'bottom-right')"
                            ></div>
                        </template>
                    </div>
                </Transition>
            </div>
        </Transition>
    </Teleport>
</template>

<style scoped>
/* The painted code and the text field on top of it must set every character in
   the same place, so both take their type from this one rule */
.editor-text {
    margin: 0;
    padding: 16px;
    font-family: var(--font-mono);
    font-size: 0.875rem;
    line-height: 24px;
    letter-spacing: 0;
    tab-size: 2;
    white-space: pre;
}

.editor-text code {
    font: inherit;
}

:deep(.hljs) {
    background: #020807 !important;
    color: #ccfbf1 !important;
}

:deep(.hljs-comment) {
    color: #64748b !important;
}

:deep(.hljs-keyword) {
    color: #60a5fa !important;
}

:deep(.hljs-string) {
    color: #2ab193 !important;
}

:deep(.hljs-number) {
    color: #fb923c !important;
}

:deep(.hljs-title) {
    color: #a78bfa !important;
}

:deep(.hljs-built_in) {
    color: #a78bfa !important;
}

:deep(pre) ::selection,
.dark :deep(pre) ::selection {
    background-color: #14b8a6;
    color: #ffffff;
}

:deep(pre) ::-moz-selection,
.dark :deep(pre) ::-moz-selection {
    background-color: #14b8a6;
    color: #ffffff;
}
</style>
