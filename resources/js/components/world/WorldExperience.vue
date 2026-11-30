<script setup lang="ts">
import ArrowLoop from '@/components/ArrowLoop.vue';
import ShowreelDialog from '@/components/ShowreelDialog.vue';
import type { WorldFrame, WorldHandle } from '@/components/world/engine';
import {
    ACTS,
    TRACK_LENGTH,
    actAt,
    createFlightPlan,
    early,
    isNightAt,
    late,
    smoothstep,
    timeAt,
    type ActName,
    type WorldItem,
} from '@/components/world/route';
import WorldLine from '@/components/world/WorldLine.vue';
import WorldTagline from '@/components/world/WorldTagline.vue';
import { useCommandMenu } from '@/composables/useCommandMenu';
import { useTheme } from '@/composables/useTheme';
import { useViewMode } from '@/composables/useViewMode';
import { LETTERBOXD_PROFILE, REEL_LENGTH } from '@/composables/useWorldItems';
import { recallFlight, rememberFlight } from '@/lib/flight-memory';
import { Link, router } from '@inertiajs/vue3';
import { ArrowUpRight, ChevronsUpDown, CornerDownLeft, RotateCw } from 'lucide-vue-next';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps<{
    items: WorldItem[];
    heroVariant: 'personal' | 'brands';
    /** Scroll progress to pick the flight up at, when the world is set up again for a window of another shape (see `reshaped`). */
    resumeAt?: number;
}>();

const emit = defineEmits<{
    /** The renderer could not start; the page falls back to the plain list. */
    unavailable: [];
    /**
     * The window has changed its shape for good (a phone was turned, a window
     * narrowed) and the flight would be laid out differently for it. The page
     * sets the world up again, from the scroll progress given.
     */
    reshaped: [progress: number];
}>();

const { t, locale } = useI18n();
const { isOpen: isCommandMenuOpen } = useCommandMenu();
const { isAgent } = useViewMode();

// Same storage as the footer switch, so the visitor's own theme is known here
const prefersDark = useTheme();

/** Milliseconds after the load event at which the site loader (app.ts) starts to fade. */
const LOADER_LIFTS = 1250;

const plan = createFlightPlan(props.items, typeof window !== 'undefined' ? window.innerWidth / window.innerHeight : undefined);
const ordered = plan.items;
const pad = (value: number): string => String(value).padStart(2, '0');

const firstNight = ordered.findIndex((item) => item.chapter === 'night');

// Every cover is counted within its own kind: case study 04 of 22, film 01 of 04.
// The showreel is one of a kind; in place of a number it states its running time.
const counts = { project: 0, reel: 0, film: 0, album: 0 };
const positions = ordered.map((item) => ++counts[item.kind]);

const counterOf = (index: number): string =>
    ordered[index].kind === 'reel' ? REEL_LENGTH : `${pad(positions[index])} / ${pad(counts[ordered[index].kind])}`;

/** The small line above a cover's name: its number, with its kind for films and albums; for the showreel what a click does. */
const tagOf = (index: number): string => {
    const item = ordered[index];

    if (item.kind === 'reel') return `${t('home.navigation.showreelPlay')} / ${REEL_LENGTH}`;

    return inRow(item) ? `${t(`world.evening.${item.kind}`)} ${counterOf(index)}` : counterOf(index);
};

/** Films and albums stand side by side in a row, which leaves their labels little room. */
const inRow = (item: WorldItem): boolean => item.kind === 'film' || item.kind === 'album';

const isInternal = (item: WorldItem): boolean => Boolean(item.href?.startsWith('/'));

/** The showreel opens in place, in the dialog of the classic page. */
const isReelOpen = ref(false);

const leadsSomewhere = (item: WorldItem): boolean => item.kind === 'reel' || Boolean(item.href);

/** The pointer is on the link on the back of a turned film, which leads to the review on Letterboxd. */
const isOverLink = ref(false);
/** Index of the cover that is held up in the middle of the screen to be read, or -1. */
const heldIndex = ref(-1);

const open = (item: WorldItem) => {
    if (item.kind === 'reel') {
        isReelOpen.value = true;

        return;
    }

    if (!item.href) return;

    if (isInternal(item)) {
        router.visit(item.href);
    } else {
        window.open(item.href, '_blank', 'noopener');
    }
};

const track = ref<HTMLElement | null>(null);
const stage = ref<HTMLElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);

const hero = ref<HTMLElement | null>(null);
const dayBlock = ref<HTMLElement | null>(null);
const aboutBlock = ref<HTMLElement | null>(null);
const duskBlock = ref<HTMLElement | null>(null);
const eveningBlock = ref<HTMLElement | null>(null);
const nightBlock = ref<HTMLElement | null>(null);
const outroBlock = ref<HTMLElement | null>(null);
const dayTitle = ref<InstanceType<typeof WorldLine> | null>(null);
const eveningTitle = ref<InstanceType<typeof WorldLine> | null>(null);
const aboutLine = ref<InstanceType<typeof WorldLine> | null>(null);
const duskLine = ref<InstanceType<typeof WorldLine> | null>(null);
const nightTitle = ref<InstanceType<typeof WorldLine> | null>(null);
const outroLine = ref<InstanceType<typeof WorldLine> | null>(null);
const progressBar = ref<HTMLElement | null>(null);
const labelElements: Array<HTMLElement | null> = [];
const labelSizes: Array<[number, number] | undefined> = [];
/** Numbers the engine reports per cover in `frame.labels` (see WorldFrame). */
const LABEL_STRIDE = 6;
const LABEL_MARGIN = 24;
/** Below Tailwind's md breakpoint the labels of case studies hang differently (see `hangsOutside`). */
let isNarrow = false;

// On a narrow screen a left and a right cover stand so close that labels set
// towards the path, as on a wide screen, print over each other. There the
// label of a case study hangs under the outer bottom corner of its cover and
// is set away from the edge of the screen: flush left under a cover on the
// left, flush right under one on the right. At 46vw each, the two cannot meet.
const hangsOutside = (item: WorldItem): boolean => isNarrow && item.kind === 'project';

// A row of the evening is four covers side by side. Labels set towards the
// path, two flush right and two flush left, read there as four captions that
// cannot agree: each one hangs under the left bottom corner of its cover and
// is set flush left, on every screen.
const hangsLeft = (item: WorldItem): boolean => inRow(item);

/** The label hangs from the outer bottom corner of its cover, not from the one that faces the path. */
const hangsFromOuter = (index: number): boolean => hangsOutside(ordered[index]) || (hangsLeft(ordered[index]) && plan.placements[index].side === -1);

/** The label of a cover runs to the right of the point it hangs from. */
const runsRight = (index: number): boolean => {
    if (hangsLeft(ordered[index])) return true;

    return hangsOutside(ordered[index]) ? plan.placements[index].side === -1 : plan.placements[index].side === 1;
};

/** The same for the stylesheet, which cannot ask for the width of the screen any other way than by breakpoint. */
const labelSideOf = (index: number): string => {
    const right = plan.placements[index].side === 1;
    const item = ordered[index];

    if (inRow(item)) return 'left-0 text-left';
    if (item.kind !== 'project') return right ? 'left-0 text-left' : 'right-0 text-right';

    return right ? 'right-0 text-right md:right-auto md:left-0 md:text-left' : 'left-0 text-left md:left-auto md:right-0 md:text-right';
};

/**
 * A title made of words joined by full stops may break after one of them. In a
 * row on a phone a label is as wide as a thumb, and a name like that would
 * otherwise be cut wherever the line happens to end.
 */
const breakable = (title: string): string => title.replace(/\.(?=\S)/g, '.\u200B');
/**
 * A label hangs below its cover by this share of the height the cover has on
 * screen, within these bounds in pixels: close under a cover that is still
 * small in the distance or on a phone, further below one that fills the view.
 */
const LABEL_DROP = { share: 0.05, least: 10, most: 22 };
let stageWidth = 0;
let stageHeight = 0;

const isReady = ref(false);
const isCoarse = ref(false);
const clock = ref<HTMLElement | null>(null);
const act = ref<ActName>('hero');
const activeIndex = ref(-1);
const hoveredIndex = ref(-1);
const peekIndex = ref(-1);

// What the readout names: the spine under the pointer, else the cover under it, else the one ahead
const shownIndex = computed(() => (peekIndex.value >= 0 ? peekIndex.value : hoveredIndex.value >= 0 ? hoveredIndex.value : activeIndex.value));
const shownItem = computed(() => (shownIndex.value >= 0 ? ordered[shownIndex.value] : null));

let handle: WorldHandle | null = null;
let shownTime = timeAt(0);
let stageObserver: IntersectionObserver | null = null;
let isStageVisible = true;
let isUnmounted = false;

// Where the track starts and how far it scrolls. Measured once per layout, so
// the scroll handler only reads the scroll position and never asks for layout.
const flight = { top: 0, distance: 0 };

const measureFlight = () => {
    if (!track.value || !stage.value) return;

    flight.top = track.value.getBoundingClientRect().top + window.scrollY;
    flight.distance = track.value.offsetHeight - stage.value.offsetHeight;
};

const progressNow = (): number => (flight.distance > 0 ? Math.min(1, Math.max(0, (window.scrollY - flight.top) / flight.distance)) : 0);

const scrollToProgress = (progress: number, behavior: ScrollBehavior = 'smooth') => {
    window.scrollTo({ top: flight.top + progress * flight.distance, behavior });
};

// Someone tabbing through the page is flown to what they have focused. A click
// focuses too, and must not start a flight: the link is about to leave the page.
const onKeyboardFocus = (event: FocusEvent, progress: number) => {
    if ((event.target as Element | null)?.matches(':focus-visible')) {
        scrollToProgress(progress);
    }
};

const applyTheme = (night: boolean) => {
    const root = document.documentElement;

    if (root.classList.contains('dark') !== night) {
        root.classList.toggle('dark', night);
    }
};

const fades = new WeakMap<HTMLElement, number>();
const shifts = new WeakMap<HTMLElement, number>();

// Blocks sit on top of each other in the same stage, so a faded one must not catch
// clicks. It stays in the document for keyboard and screen reader: someone who cannot
// fly through the world still reads every line of it. A block either takes the
// pointer as a whole while it is shown, or only lets its links through.
const fade = (element: HTMLElement | null, opacity: number, shift: number, interactive: 'block' | 'links' | false = false) => {
    if (!element) return;

    const rounded = Math.round(opacity * 500) / 500;

    shifts.set(element, shift);

    if (fades.get(element) === rounded) return;

    fades.set(element, rounded);
    element.style.opacity = String(rounded);
    element.style.transform = shift ? `translate3d(0, ${shift.toFixed(1)}px, 0)` : '';
    element.style.pointerEvents = interactive === 'block' && rounded > 0.9 ? 'auto' : 'none';
    element.toggleAttribute('data-live', interactive === 'links' && rounded > 0.9);
};

// --- Clearings: text that stands over the world prints no glyph behind it. Every
// word, and every character that fades in on its own, is measured once per
// layout and painted into the renderer's text mask at its current strength. The
// mask has one pixel per character cell, so the clearing follows the letters.
interface Mark {
    /** The block of the stage that fades it, if any. */
    block: HTMLElement | null;
    /** The cover label it belongs to, or -1. */
    label: number;
    /** Only shown once the flight has left the opening screen. */
    inFlight: boolean;
    /** The character whose own opacity a reveal animates, if any. */
    character: HTMLElement | null;
    /** Empty for a box that is cleared as a whole. */
    text: string;
    font: string;
    left: number;
    top: number;
    width: number;
    height: number;
    /** From the top of the box to the line the letters stand on. */
    baseline: number;
    /** Width on the page over width on the canvas: tracking, mostly. */
    stretch: number;
}

let marks: Mark[] = [];
let marksStale = true;
/** What the mask showed last: left, top and strength per mark. It is only painted again when that changes. */
let painted = new Float32Array(0);
let scratch: CanvasRenderingContext2D | null = null;

const labelPlaces: Array<[x: number, y: number, opacity: number]> = [];
/** Where the paper under a held review lies on screen, as the engine reports it: left, top, width, height, strength. */
let sheet: Float32Array = new Float32Array(5);

const measureMarks = () => {
    marksStale = false;

    if (!stage.value) return;

    scratch ??= document.createElement('canvas').getContext('2d');

    const origin = stage.value.getBoundingClientRect();
    const range = document.createRange();
    const next: Mark[] = [];

    const collect = (root: HTMLElement, left: number, top: number, owner: Pick<Mark, 'block' | 'label' | 'inFlight'>) => {
        if (root.dataset.quiet === 'box') {
            const bounds = root.getBoundingClientRect();

            if (bounds.width > 0) {
                next.push({
                    ...owner,
                    character: null,
                    text: '',
                    font: '',
                    left: bounds.left - left,
                    top: bounds.top - top,
                    width: bounds.width,
                    height: bounds.height,
                    baseline: 0,
                    stretch: 1,
                });
            }

            return;
        }

        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);

        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const parent = node.parentElement;
            const content = node.nodeValue ?? '';

            if (!parent || !scratch || !content.trim() || parent.closest('.sr-only')) continue;

            const style = getComputedStyle(parent);
            const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

            scratch.font = font;

            const metrics = scratch.measureText('x');
            const ascent = metrics.fontBoundingBoxAscent / (metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent || 1);
            const character = parent.closest<HTMLElement>('.world-char, .char');
            // A character caught in the middle of its reveal is measured where it will come to rest
            const travel = character?.style.transform ? new DOMMatrixReadOnly(getComputedStyle(character).transform) : null;

            for (const word of content.matchAll(/\S+/g)) {
                range.setStart(node, word.index);
                range.setEnd(node, word.index + word[0].length);

                const bounds = range.getBoundingClientRect();

                if (bounds.width <= 0) continue;

                const text = style.textTransform === 'uppercase' ? word[0].toUpperCase() : word[0];
                const natural = scratch.measureText(text).width;

                next.push({
                    ...owner,
                    character,
                    text,
                    font,
                    left: bounds.left - left - (travel?.m41 ?? 0),
                    top: bounds.top - top - (travel?.m42 ?? 0),
                    width: bounds.width,
                    height: bounds.height,
                    baseline: bounds.height * ascent,
                    stretch: text.length > 1 && natural > 0 ? bounds.width / natural : 1,
                });
            }
        }
    };

    stage.value.querySelectorAll<HTMLElement>('[data-quiet]').forEach((element) => {
        const block = element.closest<HTMLElement>('[data-block]');

        collect(element, origin.left, origin.top + (block ? (shifts.get(block) ?? 0) : 0), {
            block,
            label: -1,
            inFlight: element.dataset.quietWhen === 'flight',
        });
    });

    // A label travels with its cover, so its words are kept relative to the label
    labelElements.forEach((element, index) => {
        if (!element) return;

        const anchor = element.getBoundingClientRect();

        collect(element, anchor.left, anchor.top, { block: null, label: index, inFlight: false });
    });

    marks = next;
    painted = new Float32Array(0);
};

const staleClearings = () => {
    marksStale = true;
};

const paintMarks = () => {
    if (!handle) return;

    if (marksStale) measureMarks();

    // After the marks comes the sheet of paper a held review stands on (see `sheet`)
    const sheetAt = marks.length * 3;
    const next = new Float32Array(sheetAt + 5);
    let changed = next.length !== painted.length;

    marks.forEach((mark, index) => {
        let left = mark.left;
        let top = mark.top;
        let strength = 1;

        if (mark.label >= 0) {
            const place = labelPlaces[mark.label];

            left += place?.[0] ?? 0;
            top += place?.[1] ?? 0;
            strength = place?.[2] ?? 0;
        } else if (mark.block) {
            top += shifts.get(mark.block) ?? 0;
            strength = fades.get(mark.block) ?? 0;
        } else if (mark.inFlight && act.value === 'hero') {
            strength = 0;
        }

        if (mark.character && strength > 0) {
            strength *= mark.character.style.opacity === '' ? 1 : Number(mark.character.style.opacity);
        }

        const offset = index * 3;

        next[offset] = Math.round(left * 2) / 2;
        next[offset + 1] = Math.round(top * 2) / 2;
        next[offset + 2] = Math.round(strength * 40) / 40;

        changed ||= next[offset] !== painted[offset] || next[offset + 1] !== painted[offset + 1] || next[offset + 2] !== painted[offset + 2];
    });

    for (let part = 0; part < 5; part++) {
        // Position to the pixel, strength in steps, so a card that stands still asks for no new mask
        next[sheetAt + part] = part < 4 ? Math.round(sheet[part]) : Math.round(sheet[part] * 20) / 20;
        changed ||= next[sheetAt + part] !== painted[sheetAt + part];
    }

    if (!changed) return;

    painted = next;

    // Letters keep this much room around them, whatever their size
    const halo = cell[1] * 0.5;

    handle.paintText((context) => {
        let font = '';

        // No glyph prints on the paper under a held review
        if (next[sheetAt + 4] > 0.01) {
            context.globalAlpha = next[sheetAt + 4];
            context.fillRect(next[sheetAt], next[sheetAt + 1], next[sheetAt + 2], next[sheetAt + 3]);
        }

        marks.forEach((mark, index) => {
            const offset = index * 3;
            const strength = next[offset + 2];

            if (strength <= 0.01) return;

            context.globalAlpha = strength;

            if (!mark.text) {
                context.beginPath();

                // Rounded where the browser can (Safari from 16), square otherwise
                if (context.roundRect) {
                    context.roundRect(next[offset] - halo, next[offset + 1] - halo, mark.width + halo * 2, mark.height + halo * 2, halo);
                } else {
                    context.rect(next[offset] - halo, next[offset + 1] - halo, mark.width + halo * 2, mark.height + halo * 2);
                }

                context.fill();

                return;
            }

            if (mark.font !== font) {
                font = mark.font;
                context.font = font;
            }

            context.save();
            context.translate(next[offset], next[offset + 1] + mark.baseline);
            context.scale(mark.stretch, 1);
            context.lineWidth = halo * 2;
            context.strokeText(mark.text, 0, 0);
            context.fillText(mark.text, 0, 0);
            context.restore();
        });
    });
};

/** Scroll progress at which the films of the evening stand framed; its title has left by then. */
const eveningLeaves = (plan.placements[ordered.findIndex((item) => item.chapter === 'evening')]?.stop ?? ACTS.dusk) - 0.006;

const shownOf = (block: HTMLElement | null): number => (block ? (fades.get(block) ?? 0) : 0);

/** Opacity of a block that enters over [a, b] and leaves over [c, d]. */
const window4 = (progress: number, a: number, b: number, c: number, d: number): number =>
    smoothstep(a, b, progress) * (1 - smoothstep(c, d, progress));

const paint = (frame: WorldFrame) => {
    const progress = frame.progress;

    applyTheme(frame.night === 1);

    // The timings below are written as they were tuned, before the evening was
    // slotted in; early() and late() place them in the flight as it is now.
    const heroExit = smoothstep(early(0.018), early(0.048), progress);
    fade(hero.value, 1 - heroExit, -heroExit * 60, 'block');

    // Each title has left before the first cover of its half flies through where it stood
    const dayExit = smoothstep(early(0.104), early(0.124), progress);
    fade(dayBlock.value, window4(progress, early(0.048), early(0.064), early(0.104), early(0.124)), -dayExit * 50, 'links');
    dayTitle.value?.set(smoothstep(early(0.048), early(0.078), progress));

    // After the last client project Daniel says who he is, on the stretch that leads into the evening
    const aboutExit = smoothstep(ACTS.evening - 0.014, ACTS.evening - 0.002, progress);
    fade(aboutBlock.value, window4(progress, ACTS.about + 0.002, ACTS.about + 0.008, ACTS.evening - 0.014, ACTS.evening - 0.002), -aboutExit * 50);
    aboutLine.value?.set(smoothstep(ACTS.about + 0.004, ACTS.about + 0.032, progress));

    // While the sun goes down one line stands on screen, and the edge of the night runs through it
    const duskExit = smoothstep(late(0.553), late(0.571), progress);
    fade(duskBlock.value, window4(progress, late(0.47), late(0.474), late(0.553), late(0.571)), -duskExit * 50);
    duskLine.value?.set(smoothstep(late(0.472), late(0.51), progress));

    // The evening is announced on the way to its films and has left when they stand framed
    const eveningExit = smoothstep(eveningLeaves - 0.016, eveningLeaves, progress);
    fade(
        eveningBlock.value,
        window4(progress, ACTS.evening + 0.002, ACTS.evening + 0.012, eveningLeaves - 0.016, eveningLeaves),
        -eveningExit * 50,
        'links',
    );
    eveningTitle.value?.set(smoothstep(ACTS.evening + 0.002, ACTS.evening + 0.022, progress));

    const nightExit = smoothstep(late(0.611), late(0.628), progress);
    fade(nightBlock.value, window4(progress, late(0.571), late(0.583), late(0.611), late(0.628)), -nightExit * 50);
    nightTitle.value?.set(smoothstep(late(0.571), late(0.599), progress));

    const outroEnter = smoothstep(late(0.945), late(0.975), progress);
    fade(outroBlock.value, outroEnter, (1 - outroEnter) * 40, 'block');
    outroLine.value?.set(smoothstep(late(0.945), late(0.985), progress));

    // While one of the three titles stands, no cover label is set across it
    const titleRoom = 1 - Math.max(shownOf(dayBlock.value), shownOf(eveningBlock.value), shownOf(nightBlock.value));

    for (let index = 0; index < ordered.length; index++) {
        const element = labelElements[index];
        const place = (labelPlaces[index] ??= [0, 0, 0]);

        place[2] = 0;

        if (!element) continue;

        // Where the label hangs: under the bottom corner that faces the path, or under the other one
        const base = index * LABEL_STRIDE;
        const outside = hangsFromOuter(index);
        const anchored = frame.labels[base + (outside ? 3 : 0)];
        const drop = Math.min(LABEL_DROP.most, Math.max(LABEL_DROP.least, frame.labels[base + 5] * LABEL_DROP.share));
        const y = frame.labels[base + (outside ? 4 : 1)] + drop;

        // A label that would run into the readout at the bottom edge steps back
        const room = 1 - smoothstep(stageHeight - 170, stageHeight - 110, y);
        const opacity = Math.round(frame.labels[base + 2] * room * titleRoom * 100) / 100;

        if (opacity <= 0) {
            if (element.style.opacity !== '0') {
                element.style.opacity = '0';
                element.style.pointerEvents = 'none';
            }

            continue;
        }

        // A cover that is half out of frame keeps its label on screen. Not so in a
        // row: there the label would be pushed onto its neighbour's.
        const link = element.firstElementChild as HTMLElement | null;
        const [labelWidth] = (labelSizes[index] ??= [link?.offsetWidth ?? 0, link?.offsetHeight ?? 0]);
        const toRight = runsRight(index);
        const margin = isNarrow ? stageWidth * 0.03 : LABEL_MARGIN;
        const minimum = margin + (toRight ? 0 : labelWidth);
        const maximum = stageWidth - margin - (toRight ? labelWidth : 0);
        const x = inRow(ordered[index]) ? anchored : Math.min(Math.max(anchored, minimum), Math.max(minimum, maximum));

        element.style.pointerEvents = opacity > 0.5 ? 'auto' : 'none';
        element.style.opacity = String(opacity);
        element.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;

        place[0] = x;
        place[1] = y;
        place[2] = opacity;
    }

    sheet = frame.sheet;
    paintMarks();

    if (progressBar.value) {
        progressBar.value.style.transform = `scaleX(${progress.toFixed(4)})`;
    }

    const nextTime = timeAt(progress);
    // Written straight into the node: the clock changes on almost every frame of a
    // scroll, and a reactive value would re-render the whole stage each time.
    if (nextTime !== shownTime && clock.value) {
        shownTime = nextTime;
        clock.value.textContent = nextTime;
    }

    const nextAct = actAt(progress);
    if (nextAct !== act.value) act.value = nextAct;

    if (frame.active !== activeIndex.value) activeIndex.value = frame.active;
    if (frame.hovered !== hoveredIndex.value) hoveredIndex.value = frame.hovered;

    if (frame.link !== isOverLink.value) isOverLink.value = frame.link;
    if (frame.held !== heldIndex.value) heldIndex.value = frame.held;
};

// --- Where the flight was left (lib/flight-memory.ts): someone who switches to the
// classic page, or opens a case study, and comes back continues from there.
let rememberedAt = 0;
// The track is as long as the screen is high, so a stage of another size also
// moves the page under the flight: the same scroll position is another place
// in it. Where the flight was while the stage kept its size is where it goes
// on (see `settleShape`).
let steadyProgress = 0;
let stageChangedAt = -Infinity;

const rememberProgress = () => rememberFlight(Math.min(progressNow(), late(0.975)));

const onScroll = () => {
    handle?.setProgress(progressNow());

    if (performance.now() - stageChangedAt > 700) steadyProgress = progressNow();

    if (performance.now() - rememberedAt > 400) {
        rememberedAt = performance.now();
        rememberProgress();
    }
};

// The headline and the sun are there with the page itself. Until the world has
// loaded the sun is a plain disc in the page; then the glyphs take its place.
const openingSun = ref<Record<string, string> | null>(null);
const isSunLeaving = ref(false);
let sunHandedOver = false;

const showOpeningSun = (x: number, y: number, radius: number) => {
    openingSun.value =
        sunHandedOver || progressNow() > 0.004
            ? null
            : { left: `${x.toFixed(1)}px`, top: `${y.toFixed(1)}px`, '--size': `${(radius * 2).toFixed(1)}px` };
};

const handSunOver = () => {
    sunHandedOver = true;
    isSunLeaving.value = true;
    window.setTimeout(() => (openingSun.value = null), 1700);
};

// The headline wraps differently on every screen, so the sun is told where it
// leaves room: beside its short first line on wide screens, below it on narrow ones.
const placeHeroSun = () => {
    const headline = hero.value?.querySelector('h1');
    const firstLine = headline?.querySelector('[data-line]');

    if (!stage.value || !hero.value || !headline) return;

    const width = stage.value.clientWidth;
    const height = stage.value.clientHeight;
    // Apparent radius of the sun's disc on this screen
    const radius = (Math.tan(plan.sunSize) / Math.tan((plan.fieldOfView(width / height) * Math.PI) / 360)) * (height / 2);
    const stageTop = stage.value.getBoundingClientRect().top;
    const bounds = headline.getBoundingClientRect();

    // The land of the opening screen begins below the last line set over it, with
    // some air between the two. On a large screen it does anyway; on a small
    // laptop the lines reach further down, and the view makes room for them.
    handle?.setHeroFloor((hero.value.getBoundingClientRect().bottom - stageTop + Math.max(24, height * 0.035)) / height);

    if (window.matchMedia('(min-width: 768px)').matches) {
        const lineHeight = parseFloat(getComputedStyle(headline).lineHeight) || bounds.height / 3;

        // In the room the short first line leaves, a little above its middle, so the
        // second line passes below the disc
        const lineEnd = firstLine?.getBoundingClientRect().right ?? bounds.left;
        const x = Math.min(Math.max(lineEnd + radius * 1.6, (lineEnd + bounds.right) / 2), bounds.right - radius * 1.2);
        const y = bounds.top - stageTop + lineHeight * 0.5 - radius * 0.44;

        handle?.setHeroSun(x / width, y / height);
        showOpeningSun(x, y, radius);
    } else {
        const below = hero.value.getBoundingClientRect().bottom - stageTop;

        handle?.setHeroSun((width - radius * 1.7) / width, (below + radius * 1.5) / height);
        showOpeningSun(width - radius * 1.7, below + radius * 1.5, radius);
    }
};

// The introduction leaves the showreel its room: its lines end before the screen
// begins. Where that is depends on the shape of the canvas, so it is asked of the plan.
const aboutRoom = ref<string | undefined>(undefined);

const sizeAbout = () => {
    const paragraph = aboutBlock.value?.firstElementChild;
    const edge = plan.reelEdge(stageWidth / Math.max(stageHeight, 1));

    if (!paragraph || !stage.value || edge === null) {
        aboutRoom.value = undefined;

        return;
    }

    const left = paragraph.getBoundingClientRect().left - stage.value.getBoundingClientRect().left;

    aboutRoom.value = `${Math.max(260, edge * stageWidth - left - 48).toFixed(0)}px`;
};

// The flight is laid out once, for the shape the window had then (route.ts): how
// far the covers stand from the path, how large they are, where each is framed.
// A window that ends up with another shape would show that layout cut off at its
// edges. Small changes do not count, least of all the bar of a phone browser
// sliding in and out while the page scrolls.
let reshapeTimer = 0;

const settleShape = () => {
    if (isUnmounted) return;

    const next = createFlightPlan(props.items, window.innerWidth / window.innerHeight);
    const moved = next.placements.some((placement, index) => {
        const now = plan.placements[index];

        return Math.hypot(placement.x - now.x, placement.z - now.z) > 0.6 || Math.abs(placement.width / now.width - 1) > 0.08;
    });

    if (moved) {
        emit('reshaped', steadyProgress);
    } else if (Math.abs(progressNow() - steadyProgress) > 0.001) {
        scrollToProgress(steadyProgress, 'instant');
    }
};

const onResize = () => {
    const widthNow = stage.value?.clientWidth ?? window.innerWidth;
    const heightNow = stage.value?.clientHeight ?? window.innerHeight;

    // Only a stage of another size: the bar of a phone browser comes and goes
    // while the page scrolls, and changes the window but not the stage
    if (widthNow !== stageWidth || heightNow !== stageHeight) {
        stageChangedAt = performance.now();
        window.clearTimeout(reshapeTimer);
        reshapeTimer = window.setTimeout(settleShape, 400);
    }

    measureFlight();
    stageWidth = widthNow;
    stageHeight = heightNow;
    isNarrow = window.matchMedia('(max-width: 47.99rem)').matches;
    sizeAbout();
    labelSizes.length = 0;
    handle?.resize();
    placeHeroSun();
    staleClearings();
    sizeCursor();
    onScroll();
};

// The headline sets its own size; the sun and the clearing behind it follow
const onHeroFitted = () => {
    placeHeroSun();
    staleClearings();
};

// --- Cursor: inside the world the pointer is a character cell, the size of the
// glyphs around it, and the middle of the lens. Over something it can act on,
// it says what a click will do.
type CursorState = 'idle' | 'cover' | 'link' | 'button' | 'drag';

const cursorElement = ref<HTMLElement | null>(null);
const hasCursor = ref(false);
const isCursorShown = ref(false);
const isPressed = ref(false);
const isDragging = ref(false);
const isResting = ref(false);
const pointerOver = ref<'world' | 'link' | 'button'>('world');

// What a click on the cover under the pointer does. While a review is held up,
// only that card answers: its link opens Letterboxd, the rest of it turns it
// back, and a click anywhere else puts it back as well, so nothing else offers itself.
const clickDoes = computed<'open' | 'review' | 'poster' | null>(() => {
    const index = hoveredIndex.value;

    if (index < 0) return null;

    if (heldIndex.value >= 0) {
        return index !== heldIndex.value ? null : isOverLink.value ? 'open' : 'poster';
    }

    if (ordered[index].review) return 'review';

    return leadsSomewhere(ordered[index]) ? 'open' : null;
});

const cursorState = computed<CursorState>(() => {
    if (isDragging.value) return 'drag';
    if (pointerOver.value !== 'world') return pointerOver.value;
    // The link painted on a held review is a text link like any on the page: it gets
    // the frame with the arrow, which leaves its words readable, not the tag of a cover
    if (heldIndex.value >= 0 && clickDoes.value === 'open') return 'link';

    return clickDoes.value ? 'cover' : 'idle';
});

let cell: [number, number] = [8, 14];

/** What the pointer can act on. Over these the cursor says so, and neither the lens nor a drag starts. */
const CONTROLS = 'a, button, [data-world-control]';
let restTimer = 0;

const sizeCursor = () => {
    if (!handle || !cursorElement.value) return;

    cell = handle.cellSize();
    cursorElement.value.style.setProperty('--cell-width', `${cell[0].toFixed(2)}px`);
    cursorElement.value.style.setProperty('--cell-height', `${cell[1].toFixed(2)}px`);
};

const moveCursor = (event: PointerEvent) => {
    const element = cursorElement.value;

    if (!element) return;

    // The cell sits exactly on the pointer: it is the middle of the lens
    element.style.setProperty('--cell-x', `${(event.clientX - cell[0] / 2).toFixed(2)}px`);
    element.style.setProperty('--cell-y', `${(event.clientY - cell[1] / 2).toFixed(2)}px`);
    element.style.setProperty('--pointer-x', `${event.clientX}px`);
    element.style.setProperty('--pointer-y', `${event.clientY}px`);

    isResting.value = false;
    window.clearTimeout(restTimer);
    restTimer = window.setTimeout(() => (isResting.value = true), 1400);
};

// --- Dragging: with a mouse the world can be pulled along, the way a finger scrolls it
const DRAG_GAIN = 3;
let drag: { y: number; moved: boolean } | null = null;
let draggedJustNow = false;

const onPointerDown = (event: PointerEvent) => {
    isPressed.value = true;

    const target = event.target as Element | null;

    if (event.pointerType !== 'mouse' || event.button !== 0 || !target || !stage.value?.contains(target) || target.closest(CONTROLS)) return;

    drag = { y: event.clientY, moved: false };
};

const onPointerUp = () => {
    isPressed.value = false;

    if (drag?.moved) {
        // The click that follows the release belongs to the drag, not to a cover
        draggedJustNow = true;
        window.setTimeout(() => (draggedJustNow = false));
    }

    drag = null;
    isDragging.value = false;
    document.documentElement.classList.remove('world-dragging');
};

const onPointerMove = (event: PointerEvent) => {
    if (!handle || !stage.value) return;

    if (drag) {
        const travelled = event.clientY - drag.y;

        if (!drag.moved && Math.abs(travelled) > 6) {
            drag.moved = true;
            isDragging.value = true;
            document.documentElement.classList.add('world-dragging');
        }

        if (drag.moved) {
            window.scrollBy({ top: -travelled * DRAG_GAIN, behavior: 'instant' });
            drag.y = event.clientY;
        }
    }

    const target = event.target as Element | null;
    const inStage = Boolean(target && stage.value.contains(target));
    const bounds = stage.value.getBoundingClientRect();

    if (hasCursor.value) {
        const control = target?.closest(CONTROLS);

        isCursorShown.value = Boolean(target?.closest('[data-world-cursor]'));
        pointerOver.value = control ? (control.tagName === 'A' ? 'link' : 'button') : 'world';
        moveCursor(event);
    }

    if (!target || !inStage) {
        handle.clearPointer();

        return;
    }

    // The lens stays shut over anything that can be clicked, and while the world is being pulled along
    handle.setPointer(event.clientX - bounds.left, event.clientY - bounds.top, !drag?.moved && !target.closest(CONTROLS));
};

const onPointerLeave = () => {
    handle?.clearPointer();
    isCursorShown.value = false;
};

const onStageClick = (event: MouseEvent) => {
    const target = event.target as Element | null;

    if (draggedJustNow || heldJustNow || target?.closest(CONTROLS) || !handle || !stage.value) return;

    // The cover is looked up where the click landed. A tap has no pointer resting on
    // anything, and what the last touch hovered over says nothing about this one.
    const bounds = stage.value.getBoundingClientRect();
    const { index, link } = handle.pick(event.clientX - bounds.left, event.clientY - bounds.top);

    // While a review is held up, its link opens the film on Letterboxd and leaves
    // the card as it is; a click on the rest of the card, or anywhere beside it, puts it back
    if (heldIndex.value >= 0) {
        if (index === heldIndex.value && link) {
            open(ordered[index]);
        } else {
            handle.turn(heldIndex.value);
        }

        return;
    }

    if (index < 0) return;

    // A film with a review turns over to it; any other cover leads where it leads
    if (ordered[index].review) {
        handle.turn(index);
    } else {
        open(ordered[index]);
    }
};

// --- Press and hold: a finger has no pointer that rests on the world, so the
// lens opens under a finger that does. A touch that stays put for a moment
// opens it a little above the fingertip, which would otherwise cover the clear
// part; from then on the finger moves the lens and not the page. A touch that
// travels first is an ordinary scroll.
const HOLD_AFTER = 280;
const HOLD_SLOP = 10;
const HOLD_LIFT = 70;

let hold: { id: number; x: number; y: number; timer: number; open: boolean } | null = null;
/** The touch that just ended held the lens: the click a browser may send after it belongs to nothing. */
let heldJustNow = false;
let heldTimer = 0;

const lensAbove = (x: number, y: number) => {
    if (!handle || !stage.value) return;

    const bounds = stage.value.getBoundingClientRect();

    handle.holdLens(x - bounds.left, y - bounds.top - HOLD_LIFT);
};

const endHold = () => {
    if (!hold) return;

    window.clearTimeout(hold.timer);

    if (hold.open) {
        handle?.releaseLens();
        window.clearTimeout(heldTimer);
        heldTimer = window.setTimeout(() => (heldJustNow = false), 400);
    }

    hold = null;
};

const onTouchStart = (event: TouchEvent) => {
    endHold();

    const target = event.target as Element | null;
    const touch = event.touches[0];

    // One finger, on the world itself: links, buttons and the strip of ticks keep their own long press
    if (event.touches.length !== 1 || !handle || !target || target.closest(CONTROLS)) return;

    hold = {
        id: touch.identifier,
        x: touch.clientX,
        y: touch.clientY,
        open: false,
        timer: window.setTimeout(() => {
            if (!hold) return;

            hold.open = true;
            heldJustNow = true;
            lensAbove(hold.x, hold.y);
        }, HOLD_AFTER),
    };
};

const onTouchMove = (event: TouchEvent) => {
    if (!hold) return;

    const held = hold;
    const touch = Array.from(event.touches).find((candidate) => candidate.identifier === held.id);

    if (!touch || event.touches.length !== 1) {
        endHold();

        return;
    }

    if (held.open) {
        // The finger moves the lens; the page stays where it is
        if (event.cancelable) event.preventDefault();

        held.x = touch.clientX;
        held.y = touch.clientY;
        lensAbove(held.x, held.y);
    } else if (Math.hypot(touch.clientX - held.x, touch.clientY - held.y) > HOLD_SLOP) {
        endHold();
    }
};

const onTouchEnd = (event: TouchEvent) => {
    // Lifting the finger closes the lens and must not count as a tap on what was under it
    if (hold?.open && event.cancelable) event.preventDefault();

    endHold();
};

// A long press must not call up a menu while it holds the lens: not the
// browser's, and not the site's own context menu (GlobalContextMenu), which
// answers a finger that rests for 700 ms. That one starts counting at the
// pointerdown of a touch and skips one that has been cancelled. Cancelling it
// takes nothing from the touch: it still scrolls, and a tap still clicks.
const onContextMenu = (event: Event) => {
    if (hold) event.preventDefault();
};

const onStagePointerDown = (event: PointerEvent) => {
    if (event.pointerType === 'touch' && !(event.target as Element | null)?.closest(CONTROLS)) {
        event.preventDefault();
    }
};

const nextStop = () => {
    const current = progressNow();
    const next = plan.stops.find((stop) => stop > current + 0.004);

    if (next !== undefined) {
        scrollToProgress(next);

        return;
    }

    // Past the last stop the flight is over and the page continues below it
    if (stage.value) {
        window.scrollTo({ top: flight.top + flight.distance + stage.value.offsetHeight - 80, behavior: 'smooth' });
    }
};

const onKeyDown = (event: KeyboardEvent) => {
    // Escape puts a review that is held up back in its row
    if (event.key === 'Escape' && heldIndex.value >= 0 && !isCommandMenuOpen.value && !isAgent.value && !event.defaultPrevented) {
        handle?.turn(heldIndex.value);

        return;
    }

    if (event.key !== 'Enter' || event.isComposing || isCommandMenuOpen.value || !isStageVisible || isAgent.value) return;

    // Enter on a focused link or button belongs to that element
    if ((event.target as Element | null)?.closest('a, button, input, textarea, select, [contenteditable]')) return;

    event.preventDefault();
    nextStop();
};

// The world only renders while someone can see it: tab in front, stage on screen,
// human view, and not while the showreel plays in front of it
const syncRunning = () => handle?.setRunning(!document.hidden && isStageVisible && !isAgent.value && !isReelOpen.value);

const onVisibilityChange = syncRunning;

watch([isAgent, isReelOpen], syncRunning);

// Whatever changes the wording changes how much room it takes
watch([locale, act, shownItem], () => nextTick(staleClearings));

onMounted(async () => {
    isCoarse.value = window.matchMedia('(pointer: coarse)').matches;
    isNarrow = window.matchMedia('(max-width: 47.99rem)').matches;
    hasCursor.value = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    measureFlight();

    // A flight that was left earlier in this visit is picked up again. The page
    // itself arrives at the top, so the opening screen stays out of sight until
    // the world is ready to jump.
    // Set up again for a window of another shape, the flight continues where it was
    const entry = props.resumeAt ? null : new URLSearchParams(window.location.search).get('at');
    const resumeAt = entry ? 0 : props.resumeAt || recallFlight();

    if (resumeAt) {
        sunHandedOver = true;
        if (hero.value) hero.value.style.opacity = '0';
    }

    applyTheme(isNightAt(resumeAt || progressNow()));
    placeHeroSun();
    // The headline animates in; once it rests, its letters are measured where they stand
    window.setTimeout(staleClearings, 3400);

    if (!canvas.value) return;

    try {
        const { createWorld } = await import('@/components/world/engine');

        if (isUnmounted) return;

        handle = await createWorld(canvas.value, {
            plan,
            coarse: isCoarse.value,
            onFrame: paint,
        });
    } catch {
        emit('unavailable');

        return;
    }

    if (isUnmounted) {
        handle.destroy();
        handle = null;

        return;
    }

    isReady.value = true;
    stageWidth = stage.value?.clientWidth ?? window.innerWidth;
    stageHeight = stage.value?.clientHeight ?? window.innerHeight;
    sizeAbout();
    nextTick(staleClearings);

    if (hasCursor.value) {
        document.documentElement.classList.add('world-cursor-on');
        sizeCursor();
    }

    // `?at=day` and `?at=night` open the flight where that half begins
    if (entry === 'day' || entry === 'night') {
        scrollToProgress(ACTS[entry] + 0.03, 'instant');
    } else if (resumeAt) {
        scrollToProgress(resumeAt, 'instant');
    }

    placeHeroSun();
    // Web fonts change how the text runs, and with it the room it takes
    document.fonts.ready.then(onHeroFitted);
    onScroll();

    // On a full page load the site loader covers the page until 1.2 s after the
    // load event, then fades. The cipher should print in as it lifts, not behind it.
    const revealAfterLoad = () => {
        const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
        const sinceLoad = navigation?.loadEventEnd ? performance.now() - navigation.loadEventEnd : Infinity;

        setTimeout(
            () => {
                handle?.reveal();
                handSunOver();
            },
            Math.max(0, LOADER_LIFTS - sinceLoad),
        );
    };

    if (document.readyState === 'complete') {
        revealAfterLoad();
    } else {
        // loadEventEnd is only set once the load handlers have run
        window.addEventListener('load', () => setTimeout(revealAfterLoad), { once: true });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);
    // The move and the end of a touch can be cancelled, which is what keeps the page still under a held lens
    stage.value?.addEventListener('touchstart', onTouchStart, { passive: true });
    stage.value?.addEventListener('touchmove', onTouchMove, { passive: false });
    stage.value?.addEventListener('touchend', onTouchEnd, { passive: false });
    stage.value?.addEventListener('touchcancel', onTouchEnd, { passive: true });
    stage.value?.addEventListener('contextmenu', onContextMenu);
    stage.value?.addEventListener('pointerdown', onStagePointerDown);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (stage.value) {
        stageObserver = new IntersectionObserver(([entry]) => {
            isStageVisible = entry?.isIntersecting ?? true;
            syncRunning();
        });
        stageObserver.observe(stage.value);
    }
});

onBeforeUnmount(() => {
    isUnmounted = true;
    rememberProgress();
    stageObserver?.disconnect();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    window.clearTimeout(restTimer);
    window.clearTimeout(reshapeTimer);
    document.documentElement.classList.remove('world-cursor-on', 'world-dragging');
    document.removeEventListener('pointerleave', onPointerLeave);
    endHold();
    window.clearTimeout(heldTimer);
    stage.value?.removeEventListener('touchstart', onTouchStart);
    stage.value?.removeEventListener('touchmove', onTouchMove);
    stage.value?.removeEventListener('touchend', onTouchEnd);
    stage.value?.removeEventListener('touchcancel', onTouchEnd);
    stage.value?.removeEventListener('contextmenu', onContextMenu);
    stage.value?.removeEventListener('pointerdown', onStagePointerDown);
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    handle?.destroy();
    handle = null;

    // The world borrowed the theme class; the visitor's own choice gets it back
    applyTheme(prefersDark.value);
});
</script>

<template>
    <div ref="track" class="relative" :style="{ height: `${TRACK_LENGTH * 100}lvh` }">
        <div
            ref="stage"
            data-world-cursor
            class="world-stage sticky top-0 h-lvh w-full overflow-hidden"
            :class="clickDoes === 'open' ? 'cursor-ne-resize' : ''"
            @click="onStageClick"
        >
            <canvas
                ref="canvas"
                class="absolute inset-0 h-full w-full transition-opacity duration-700"
                :class="isReady ? 'opacity-100' : 'opacity-0'"
                aria-hidden="true"
            ></canvas>

            <div v-if="openingSun" class="world-sun" :class="{ 'world-sun--leaving': isSunLeaving }" :style="openingSun" aria-hidden="true">
                <i></i><i></i><i></i>
            </div>

            <!-- Hero: the tagline of the classic landing page, set over the morning -->
            <div ref="hero" data-block class="absolute inset-x-0 top-0 mx-auto max-w-7xl px-6 pt-32 md:pt-40 lg:px-8">
                <WorldTagline :variant="heroVariant" @fitted="onHeroFitted" />

                <div data-quiet="box" class="mt-10 flex w-fit flex-col items-start gap-1 md:mt-12 md:flex-row md:items-center">
                    <span class="flex items-center">
                        <span class="mr-2 text-sm tracking-widest text-neutral-500 uppercase tabular-nums dark:text-white/30">{{
                            t('world.hero.start')
                        }}</span>
                        <span
                            class="hidden size-5 items-center justify-center rounded-sm border border-neutral-300 bg-neutral-100/70 md:flex dark:border-neutral-700 dark:bg-neutral-800"
                        >
                            <CornerDownLeft class="size-2.5 text-neutral-500 dark:text-neutral-400" />
                        </span>
                    </span>
                    <span class="hidden text-xs text-neutral-500 md:ml-2 md:inline dark:text-neutral-400">{{ t('home.intro.scrollHint') }}</span>
                    <span class="text-xs text-neutral-500 md:hidden dark:text-neutral-400">{{ t('home.intro.swipeHint') }}</span>
                </div>
                <!-- A finger cannot hover: on a touch screen the lens opens under one that rests on the world -->
                <p v-if="isCoarse" data-quiet="box" class="mt-1 w-fit text-xs text-neutral-500 dark:text-neutral-400">
                    {{ t('world.hero.holdHint') }}
                </p>
            </div>

            <!-- By day -->
            <div
                ref="dayBlock"
                data-block
                class="world-block pointer-events-none absolute inset-x-0 bottom-[16vh] mx-auto max-w-7xl px-6 opacity-0 lg:px-8"
            >
                <p data-quiet class="mb-4 text-xs tracking-widest text-neutral-600 uppercase tabular-nums md:mb-5 md:text-sm">
                    {{ t('world.day.kicker') }}
                </p>
                <!-- The line box is tighter than the letters; the padding below gives the descender its room back -->
                <h2
                    data-quiet
                    class="pb-[0.12em] font-sans text-[clamp(4.5rem,15vw,15rem)] leading-[0.82] font-bold tracking-[-0.03em] text-teal-black"
                >
                    <WorldLine ref="dayTitle" :text="t('world.day.title')" />
                </h2>
                <i18n-t
                    keypath="world.day.text"
                    tag="p"
                    scope="global"
                    data-quiet
                    class="mt-6 max-w-md text-sm leading-relaxed text-pretty text-neutral-700 md:mt-8 md:text-base"
                >
                    <template #studio>
                        <a
                            href="https://unlimited.studio/?utm_campaign=watermark&utm_medium=website&utm_source=captainscor.ch"
                            target="_blank"
                            rel="noopener"
                            class="border-b border-b-neutral-400 text-teal-black transition-colors hover:cursor-ne-resize hover:border-b-brand-500"
                            >unlimited.studio</a
                        >
                    </template>
                </i18n-t>
            </div>

            <!-- Who is flying: the introduction, after the client work and before the evening -->
            <div ref="aboutBlock" data-block class="pointer-events-none absolute inset-x-0 bottom-[14vh] mx-auto max-w-7xl px-6 opacity-0 lg:px-8">
                <p
                    data-quiet
                    class="max-w-5xl font-sans text-[clamp(1.5rem,3.3vw,3.5rem)] leading-[1.14] font-bold tracking-[-0.015em] text-balance text-teal-black"
                    :style="{ maxWidth: aboutRoom }"
                >
                    <WorldLine ref="aboutLine" :text="t('home.intro.description')" />
                </p>
            </div>

            <!-- The evening between the two: what happens when nothing is being built -->
            <div
                ref="eveningBlock"
                data-block
                class="world-block pointer-events-none absolute inset-x-0 bottom-[16vh] mx-auto max-w-7xl px-6 opacity-0 lg:px-8"
            >
                <p data-quiet class="mb-4 text-xs tracking-widest text-neutral-600 uppercase tabular-nums md:mb-5 md:text-sm">
                    {{ t('world.evening.kicker') }}
                </p>
                <h2 data-quiet class="font-sans text-[clamp(2.5rem,7vw,7rem)] leading-[0.95] font-bold tracking-[-0.025em] text-teal-black">
                    <WorldLine ref="eveningTitle" :text="t('world.evening.title')" />
                </h2>
                <i18n-t
                    keypath="world.evening.text"
                    tag="p"
                    scope="global"
                    data-quiet
                    class="mt-6 max-w-md text-sm leading-relaxed text-pretty text-neutral-700 md:mt-8 md:text-base"
                >
                    <template #letterboxd>
                        <a
                            :href="LETTERBOXD_PROFILE"
                            target="_blank"
                            rel="noopener"
                            class="border-b border-b-neutral-400 text-teal-black transition-colors hover:cursor-ne-resize hover:border-b-brand-500"
                            >Letterboxd</a
                        >
                    </template>
                </i18n-t>
            </div>

            <!-- By night -->
            <div ref="nightBlock" data-block class="pointer-events-none absolute inset-x-0 bottom-[16vh] mx-auto max-w-7xl px-6 opacity-0 lg:px-8">
                <p data-quiet class="mb-4 text-xs tracking-widest text-white/50 uppercase tabular-nums md:mb-5 md:text-sm">
                    {{ t('world.night.kicker') }}
                </p>
                <h2
                    data-quiet
                    class="pb-[0.12em] font-sans text-[clamp(4.5rem,15vw,15rem)] leading-[0.82] font-bold tracking-[-0.03em] text-off-white"
                >
                    <WorldLine ref="nightTitle" :text="t('world.night.title')" />
                </h2>
                <p data-quiet class="mt-6 max-w-md text-sm leading-relaxed text-pretty text-neutral-300 md:mt-8 md:text-base">
                    {{ t('world.night.text') }}
                </p>
            </div>

            <!-- Cover labels, pinned below the corner of each cover. The glyphs behind them are
                 cleared, the way a map leaves room for its place names. -->
            <div class="pointer-events-none absolute inset-0" :aria-label="t('portfolio.title')" role="list">
                <div
                    v-for="(item, index) in ordered"
                    :key="item.slug"
                    :ref="(element) => (labelElements[index] = element as HTMLElement | null)"
                    class="pointer-events-none absolute top-0 left-0 opacity-0 will-change-transform"
                    role="listitem"
                >
                    <!-- A case study opens in place, the showreel in its dialog, a film on Letterboxd; an album leads
                         nowhere and is plain text. Films and albums stand side by side, so their labels are set
                         smaller and wrap under their own cover. -->
                    <component
                        :is="item.kind === 'reel' ? 'button' : isInternal(item) ? Link : item.href ? 'a' : 'span'"
                        :type="item.kind === 'reel' ? 'button' : undefined"
                        :href="item.href ?? undefined"
                        :target="item.href && !isInternal(item) ? '_blank' : undefined"
                        :rel="item.href && !isInternal(item) ? 'noopener' : undefined"
                        class="absolute top-0 block text-neutral-900 text-halo dark:text-white"
                        :class="[
                            labelSideOf(index),
                            inRow(item)
                                ? 'w-[22vw] max-w-40 md:w-40'
                                : item.kind === 'project'
                                  ? 'w-max max-w-[46vw] md:max-w-xs'
                                  : 'w-max max-w-[60vw] md:max-w-xs',
                            { 'cursor-pointer': item.kind === 'reel', 'hover:cursor-ne-resize': item.href },
                        ]"
                        @click="item.kind === 'reel' && open(item)"
                        @focus="onKeyboardFocus($event, plan.placements[index].stop)"
                    >
                        <!-- On a phone a row of four leaves each label the width of a thumb: only the title is set there -->
                        <span
                            class="text-[10px] tracking-widest uppercase tabular-nums opacity-60"
                            :class="inRow(item) ? 'hidden md:block' : 'block'"
                        >
                            {{ tagOf(index) }}
                        </span>
                        <span
                            class="block font-sans leading-tight font-bold"
                            :class="inRow(item) ? 'text-[11px] md:text-base' : 'text-base md:text-xl'"
                            >{{ inRow(item) ? breakable(item.client) : item.client }}</span
                        >
                        <span
                            v-if="item.categories.length > 0"
                            class="text-[10px] tracking-wider uppercase opacity-60"
                            :class="inRow(item) ? 'hidden md:block' : 'block md:text-xs'"
                            >{{ item.categories.join(' / ') }}</span
                        >
                        <!-- What stands on the back of the poster, for those who cannot turn it over -->
                        <span v-if="item.review" class="sr-only">
                            {{ t('world.evening.rated', { stars: item.review.rating }) }} {{ item.review.text }}
                        </span>
                    </component>
                </div>
            </div>

            <!-- The line that is on screen while the light changes inverts against the canvas, so the edge
                 of the night runs straight through the letters. Blending a full-screen layer costs
                 compositor time on every frame, so it is only on during that act. -->
            <div class="pointer-events-none absolute inset-0 text-off-white" :class="{ 'mix-blend-difference': act === 'dusk' }">
                <div ref="duskBlock" data-block class="pointer-events-none absolute inset-x-0 bottom-[14vh] mx-auto max-w-7xl px-6 opacity-0 lg:px-8">
                    <!-- Set in the lower half of the screen: the sun goes down above it, not into it -->
                    <p
                        data-quiet
                        class="max-w-4xl font-sans text-[clamp(1.75rem,4.4vw,4.75rem)] leading-[1.12] font-bold tracking-[-0.015em] text-balance"
                    >
                        <WorldLine ref="duskLine" :text="t('world.dusk.line')" />
                    </p>
                </div>

                <div
                    ref="outroBlock"
                    data-block
                    class="pointer-events-none absolute inset-x-0 top-1/2 mx-auto max-w-7xl -translate-y-1/2 px-6 opacity-0 lg:px-8"
                >
                    <p
                        data-quiet
                        class="max-w-5xl font-sans text-[clamp(2rem,5.4vw,5.5rem)] leading-[1.05] font-bold tracking-[-0.02em] text-balance"
                    >
                        <WorldLine ref="outroLine" :text="t('world.outro.title')" />
                    </p>
                    <nav
                        data-quiet="box"
                        class="mt-10 grid w-fit grid-cols-2 justify-items-start gap-x-10 gap-y-4 text-sm md:mt-14 md:flex md:gap-x-8 md:text-base"
                        :aria-label="t('world.outro.navigation')"
                        @focusin="onKeyboardFocus($event, late(0.99))"
                    >
                        <!-- Links like every other on the site that leads to a page: the word and an arrow, no line under it -->
                        <Link
                            v-for="(page, index) in ['portfolio', 'about', 'blog', 'playground']"
                            :key="page"
                            :href="`/${page}`"
                            class="flex items-baseline gap-2 text-off-white/75 transition-colors hover:cursor-ne-resize hover:text-off-white"
                        >
                            <span class="text-[0.7em] tabular-nums opacity-60">{{ pad(index + 1) }}</span>
                            <span>{{ t(`commandMenu.pages.${page}`) }}</span>
                            <ArrowLoop />
                        </Link>
                    </nav>
                </div>
            </div>

            <div class="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-neutral-900/10 dark:bg-white/10">
                <div ref="progressBar" class="h-full origin-left scale-x-0 bg-neutral-900 dark:bg-white"></div>
            </div>

            <!-- Flight readout -->
            <div
                class="pointer-events-none absolute inset-x-0 top-20 mx-auto flex max-w-7xl items-end justify-between px-6 text-xs tracking-widest text-neutral-900 uppercase tabular-nums transition-opacity duration-500 md:top-auto md:bottom-6 lg:px-8 dark:text-white"
                :class="isReady ? 'opacity-100' : 'opacity-0'"
            >
                <div data-quiet class="flex items-baseline gap-3">
                    <span ref="clock" v-once class="text-sm md:text-base">{{ timeAt(0) }}</span>
                    <span class="opacity-50">{{ t(`world.acts.${act}`) }}</span>
                </div>
                <div data-quiet class="flex items-baseline gap-3 text-right">
                    <span v-if="shownItem" class="hidden max-w-[40vw] truncate opacity-50 sm:inline">{{ shownItem.client }}</span>
                    <span>{{ shownIndex >= 0 ? counterOf(shownIndex) : `-- / ${pad(counts.project)}` }}</span>
                </div>
            </div>

            <!-- Spines: one tick per case study. In ink, not in the colours of the projects: the covers are the colour of this page -->
            <!-- The strip is one hover zone without gaps, taller than its ticks: the pointer
                 does not fall out of it between two of them -->
            <nav
                data-world-control
                class="absolute bottom-1 left-1/2 hidden h-12 -translate-x-1/2 items-stretch px-3 transition-opacity duration-500 md:flex"
                :class="isReady && act !== 'hero' ? 'opacity-100' : 'pointer-events-none opacity-0'"
                :aria-label="t('world.spines')"
            >
                <span data-quiet="box" data-quiet-when="flight" class="pointer-events-none absolute inset-x-3 bottom-4 h-5" aria-hidden="true"></span>
                <template v-for="(item, index) in ordered" :key="item.slug">
                    <!-- Day and night are two groups: a gap between them says so, where a hairline among the ticks read as a broken one -->
                    <span v-if="index === firstNight" class="w-3" aria-hidden="true"></span>
                    <button
                        v-if="item.kind === 'project'"
                        type="button"
                        class="group/spine flex cursor-pointer items-end px-[3.5px] pb-4"
                        :aria-label="item.client"
                        :aria-current="activeIndex === index ? 'true' : undefined"
                        @click.stop="scrollToProgress(plan.placements[index].stop)"
                        @pointerenter="peekIndex = index"
                        @pointerleave="peekIndex = -1"
                        @focus="peekIndex = index"
                        @blur="peekIndex = -1"
                    >
                        <span
                            class="block w-[3px] rounded-[1px] bg-neutral-900 transition-[height,opacity] duration-300 ease-out group-hover/spine:h-5 group-hover/spine:opacity-100 dark:bg-white"
                            :class="activeIndex === index ? 'h-5 opacity-100' : 'h-2.5 opacity-30'"
                        ></span>
                    </button>
                </template>
            </nav>
        </div>

        <ShowreelDialog v-model:open="isReelOpen" />

        <!-- Outside the stage, because the header above the world uses it too -->
        <Teleport to="body">
            <div
                v-if="hasCursor"
                ref="cursorElement"
                class="world-cursor"
                :class="{ 'world-cursor--shown': isCursorShown && isReady }"
                :data-state="cursorState"
                :data-pressed="isPressed || undefined"
                :data-resting="isResting || undefined"
                :data-reading="clickDoes === 'poster' || undefined"
                aria-hidden="true"
            >
                <span class="world-cursor__cell"></span>
                <span class="world-cursor__pointer">
                    <span class="world-cursor__frame"></span>
                    <span class="world-cursor__corner"><ArrowUpRight /></span>
                    <span class="world-cursor__tag">
                        <template v-if="cursorState === 'drag'"><ChevronsUpDown /></template>
                        <template v-else-if="clickDoes === 'review' || clickDoes === 'poster'"
                            >{{ t(`world.evening.${clickDoes}`) }}<RotateCw
                        /></template>
                        <template v-else>{{ t('world.open') }}<ArrowUpRight /></template>
                    </span>
                </span>
            </div>
        </Teleport>
    </div>
</template>

<style scoped>
.world-block[data-live] a {
    pointer-events: auto;
}

.world-cursor {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 200;
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.15s;
}

.world-cursor--shown {
    opacity: 1;
}

/* At rest: one character cell, filled, where the pointer is */
.world-cursor__cell {
    position: absolute;
    top: 0;
    left: 0;
    width: var(--cell-width, 8px);
    height: var(--cell-height, 14px);
    background: var(--color-sun);
    /* A touch larger than a glyph cell, so it reads as a cursor and not as a character. The
       scale belongs inside the transform: as a property of its own it would scale the
       position too, and the cell would stand beside the pointer. */
    transform: translate3d(var(--cell-x, 0), var(--cell-y, 0), 0) scale(1.1);
    transition: opacity 0.1s;
}

.world-cursor[data-resting] .world-cursor__cell {
    animation: world-cursor-blink 1.1s steps(1, end) infinite;
}

.world-cursor:not([data-state='idle']) .world-cursor__cell {
    opacity: 0;
    animation: none;
}

.world-cursor__pointer {
    position: absolute;
    top: 0;
    left: 0;
    transform: translate3d(var(--pointer-x, 0), var(--pointer-y, 0), 0);
}

.world-cursor__frame,
.world-cursor__corner,
.world-cursor__tag {
    position: absolute;
    top: 0;
    left: 0;
    opacity: 0;
    transition:
        transform 0.2s cubic-bezier(0.22, 1, 0.36, 1),
        opacity 0.12s;
}

/* Over a link or a button: a frame around the spot, so what is under it stays readable */
.world-cursor__frame {
    width: 28px;
    height: 28px;
    border: 1.5px solid var(--color-sun);
    transform: translate(-50%, -50%) scale(0.3);
}

.world-cursor[data-state='link'] .world-cursor__frame,
.world-cursor[data-state='button'] .world-cursor__frame {
    opacity: 1;
    transform: translate(-50%, -50%);
}

.world-cursor[data-pressed] .world-cursor__frame {
    transform: translate(-50%, -50%) scale(0.8);
}

/* A link leads somewhere: the arrow sits on the corner it leads out of */
.world-cursor__corner {
    display: flex;
    width: 15px;
    height: 15px;
    align-items: center;
    justify-content: center;
    background: var(--color-sun);
    color: var(--color-off-white);
    transform: translate(0, -15px) scale(0.3);
}

.world-cursor[data-state='link'] .world-cursor__corner {
    opacity: 1;
    transform: translate(13px, -28px);
}

.world-cursor__corner svg {
    width: 11px;
    height: 11px;
    stroke-width: 2.5;
}

/* Over a cover, and while the world is being pulled along */
.world-cursor__tag {
    display: flex;
    height: 28px;
    min-width: 28px;
    align-items: center;
    justify-content: center;
    gap: 5px;
    padding: 0 10px;
    background: var(--color-sun);
    color: var(--color-off-white);
    font-size: 11px;
    font-weight: 500;
    line-height: 1;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    white-space: nowrap;
    transform: translate(-50%, -50%) scale(0.3);
}

.world-cursor[data-state='cover'] .world-cursor__tag,
.world-cursor[data-state='drag'] .world-cursor__tag {
    opacity: 1;
    transform: translate(-50%, -50%);
}

/* The hand on the world is the largest of them: it has to be found while everything moves */
.world-cursor[data-state='drag'] .world-cursor__tag {
    width: 36px;
    height: 36px;
    padding: 0;
}

.world-cursor[data-state='drag'] .world-cursor__tag svg {
    width: 17px;
    height: 17px;
}

.world-cursor[data-pressed][data-state='cover'] .world-cursor__tag,
.world-cursor[data-pressed][data-state='drag'] .world-cursor__tag {
    transform: translate(-50%, -50%) scale(0.88);
}

.world-cursor__tag svg {
    width: 13px;
    height: 13px;
    stroke-width: 2.5;
}

.world-sun {
    position: absolute;
    width: var(--size);
    height: var(--size);
    border-radius: 50%;
    background: var(--color-sun);
    pointer-events: none;
    translate: -50% -50%;
    transition: opacity 1.1s ease-out 0.3s;
}

.world-sun--leaving {
    opacity: 0;
}

/* The three echoes of the sun in the world (shaders.ts), at the same distances */
.world-sun i {
    position: absolute;
    border: 1px solid var(--color-sun);
    border-radius: 50%;
}

.world-sun i:nth-child(1) {
    inset: calc(var(--size) * -0.21);
    opacity: 0.6;
}

.world-sun i:nth-child(2) {
    inset: calc(var(--size) * -0.45);
    opacity: 0.38;
}

.world-sun i:nth-child(3) {
    inset: calc(var(--size) * -0.75);
    opacity: 0.22;
}

/* Over a review that has been turned up, the tag steps aside once the pointer rests: it would stand on the words */
.world-cursor[data-reading][data-resting] .world-cursor__tag {
    opacity: 0;
    transition-duration: 0.2s, 0.4s;
}

/* A finger that rests on the world opens the lens. The browser's own answers
   to a long press, selecting text and the callout, would come up over it. Links
   keep theirs: the lens does not open on them. */
@media (pointer: coarse) {
    .world-stage {
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        user-select: none;
    }

    .world-stage a {
        -webkit-touch-callout: default;
    }
}

@keyframes world-cursor-blink {
    50% {
        opacity: 0;
    }
}
</style>
