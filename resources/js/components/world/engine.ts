import * as THREE from 'three';
import type { CoverRequest, CoverResponse } from './cover.worker';
import CoverWorker from './cover.worker.ts?worker';
import { buildGlyphAtlas } from './glyphs';
// Types only: the flight plan arrives as an object, so this chunk stays independent of the page's.
import type { FlightPlan } from './route';
import {
    CELL_FRAGMENT,
    COMPOSITE_FRAGMENT,
    COVER_FRAGMENT,
    COVER_VERTEX,
    FULLSCREEN_VERTEX,
    SKY_FRAGMENT,
    TERRAIN_FRAGMENT,
    TERRAIN_VERTEX,
    TETHER_FRAGMENT,
} from './shaders';

export interface WorldFrame {
    progress: number;
    /** 0 by day, 1 at night: whichever covers more of the screen. */
    night: number;
    /**
     * Per cover, six numbers: x and y of the bottom corner that faces
     * the flight path, in CSS pixels, then the opacity of its label, then x and y
     * of its other bottom corner, then how tall the cover stands on screen. A
     * label hangs from one of the two corners, the further below the larger the
     * cover is.
     */
    labels: Float32Array;
    /** Index of the cover under the pointer, or -1. */
    hovered: number;
    /** The pointer is on the link of that cover's back, the one that leads to the review's source. */
    link: boolean;
    /** Index of the cover that is held up to be read, or -1 (see `turn`). */
    held: number;
    /**
     * The paper a held cover stands on, as it lies on screen: left, top, width
     * and height in CSS pixels, then how much of it is there (0 to 1). No glyph
     * is to print on it; the page keeps the mask for that (see `paintText`).
     */
    sheet: Float32Array;
    /** Index of the cover the flight is heading for, or -1. */
    active: number;
}

export interface WorldOptions {
    plan: FlightPlan;
    /** Touch devices get smaller textures and a calmer pixel ratio. */
    coarse: boolean;
    onFrame: (frame: WorldFrame) => void;
}

export interface WorldHandle {
    /** Where the scroll position wants the flight to be; the camera eases there. */
    setProgress: (progress: number) => void;
    /** Pointer in CSS pixels relative to the canvas; `free` is false over links and buttons. */
    setPointer: (x: number, y: number, free: boolean) => void;
    clearPointer: () => void;
    resize: () => void;
    setRunning: (running: boolean) => void;
    /** Starts the cipher fading in. */
    reveal: () => void;
    /**
     * How far down the opening screen the lines set over the morning reach, as
     * a fraction of the canvas from its top. The land begins below that: on a
     * short screen the view looks further up, until it does. Set before the sun
     * is placed, which is seen through the same view.
     */
    setHeroFloor: (share: number) => void;
    /**
     * Where the sun should stand on the opening screen, as a fraction of the
     * canvas from its top left. The page knows where the headline leaves room.
     */
    setHeroSun: (x: number, y: number) => void;
    /**
     * Text that stands over the world prints no glyph behind it. The page paints
     * that text here, in white, in CSS pixels from the canvas' top left; the
     * renderer keeps it as a mask with one pixel per character cell. Fainter
     * paint clears fewer cells, which is how text fades in.
     */
    paintText: (paint: (context: CanvasRenderingContext2D) => void) => void;
    /** Width and height of one character cell in CSS pixels. Rows count from the bottom of the canvas. */
    cellSize: () => [number, number];
    /**
     * The cover at that point of the canvas (CSS pixels), or -1, and whether the
     * point is on the link of its back. For a tap, which has no pointer resting on it.
     */
    pick: (x: number, y: number) => { index: number; link: boolean };
    /**
     * Turns a cover over to the review on its back and holds it up in the
     * middle of the screen, or puts it back. Only a film that carries a review
     * has a back; for any other cover nothing happens.
     */
    turn: (index: number) => void;
    /**
     * A finger rests on the world: the lens opens at that point (CSS pixels)
     * and follows it until `releaseLens`. A mouse needs neither; its lens
     * follows the pointer.
     */
    holdLens: (x: number, y: number) => void;
    releaseLens: () => void;
    destroy: () => void;
}

const LABEL_STRIDE = 6;

const TERRAIN_SIZE = 640;
/** Cells of the terrain mesh along one side. Where the lens can show the land itself the mesh is finer, so its facets stay small. */
const TERRAIN_SEGMENTS = { fine: 420, coarse: 300 };
const TERRAIN_LEAD = 0.3;
const FOG_DISTANCE = 120;

/**
 * Radius of the lens around the pointer as a share of the canvas height, and
 * its limits in CSS pixels. The lens has no edge: only its inner third is clear
 * of glyphs, the rest is where they thin out.
 */
const LENS_RADIUS = 0.22;
const LENS_LIMITS = [130, 230] as const;
/** Under a finger the lens goes by the width of the screen: a share of it, and its limits in CSS pixels. */
const TOUCH_LENS_RADIUS = 0.34;
const TOUCH_LENS_LIMITS = [110, 160] as const;

const CELL_ASPECT = 0.6;
const PIXEL_BUDGET = 6_000_000;

const smoothstep = (from: number, to: number, value: number): number => {
    const t = Math.min(1, Math.max(0, (value - from) / (to - from)));

    return t * t * (3 - 2 * t);
};

const rgb = (value: string): THREE.Vector3 => {
    const number = parseInt(value.slice(1), 16);

    return new THREE.Vector3(((number >> 16) & 255) / 255, ((number >> 8) & 255) / 255, (number & 255) / 255);
};

const PALETTE = {
    paperDay: rgb('#f2f0ef'),
    paperNight: rgb('#040e0c'),
    inkDay: rgb('#0a1b17'),
    inkNight: rgb('#2ab193'),
    sun: rgb('#fe3312'),
    star: rgb('#f2f0ef'),
    glow: rgb('#fc6612'),
    frontierDay: rgb('#19735e'),
    frontierNight: rgb('#f2f0ef'),
};

interface Cover {
    mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
    anchor: THREE.Vector3;
    resolve: number;
    loaded: number;
    /** 0 until there is something to show, so a cover never stands there as an empty board. */
    presence: number;
    texture: THREE.Texture | null;
    loading: boolean;
    failed: boolean;
    night: boolean;
    /** Stands in one of the rows of the evening. */
    row: boolean;
    /** Is the showreel. */
    reel: boolean;
    /** How far it has turned to how it stands framed. A cover of the day or the night turns with the flight (see `squaringOf` of the plan). */
    squared: number;
    /** The film that feeds this cover's picture, while the flight is near; only the showreel has one. */
    video: HTMLVideoElement | null;
    /** No film could be played; the cover shows its still instead. */
    filmFailed: boolean;
    /** When a refused attempt to play may be repeated, in milliseconds. */
    playAfter: number;
    /** The line that holds a cover of the night in its place; it turns to face the camera. */
    tether: THREE.Object3D | null;
    /** The face on its far side that carries a review; only a reviewed film has one. */
    back: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null;
    /** A sheet of paper behind that face, a little larger than it: what a held card stands on. */
    mat: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null;
    /** Where and how the cover stands when it shows its front. */
    home: THREE.Vector3;
    rest: THREE.Euler;
    /** Which face it is meant to show, and how far it has turned towards the back (0 to 1). */
    turned: boolean;
    turn: number;
    /**
     * While it shows its back it is held up in the middle of the screen, square
     * to it: how far in front of the camera, and where that is right now.
     */
    nearer: number;
    held: THREE.Vector3;
    /** It was off its place in the last frame, so it has to be put back exactly once it arrives. */
    away: boolean;
    /** Where the camera was when it was turned, and how far the flight may move on before it turns back. */
    turnedFrom: THREE.Vector3;
    reach: number;
    /** The bottom corner away from the flight path, where a label hangs on a narrow screen. */
    outer: THREE.Vector3;
}

const CORNERS = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
] as const;

/**
 * Where the land ends against the sky on the opening screen, under the lines
 * that are set there: so many radians above the horizontal, seen from where the
 * flight starts. Measured from the picture; the hills to the right of the
 * valley stand higher, but no line reaches that far.
 */
const HERO_SKYLINE = 0.15;

/** Width, in world units, of the strip that carries the line under a cover of the night: room enough for a pen stroke at any distance. */
const TETHER_STRIP = 0.8;

/** Seconds a cover takes to turn over and travel to the middle of the screen, and the same back. */
const TURN_TIME = 0.8;

/**
 * Width at which a turned cover is held up to be read: so many CSS pixels,
 * but no more than this share of the width or of the height of the screen.
 */
const READING_WIDTH = 300;
const READING_SHARE = { width: 0.78, height: 0.84 };
/**
 * A review is read at the resolution of the screen, up to this many device
 * pixels per CSS pixel. The flight itself makes do with fewer (see `resize`):
 * it is a picture of characters. Letters are not, and at half the pixels of a
 * phone they look out of focus.
 */
const READING_RATIO = 3;
/**
 * How far the paper behind a held card reaches beyond it, in world units: a
 * good character cell at the width it is read at. The picture is decided cell
 * by cell, so without it a strip of whatever stands behind the card's edge,
 * photograph or glyph, would show along it.
 */
const MAT_MARGIN = 0.17;

/** The canvas a review is painted on has the proportions of a film poster. */
const REVIEW_SIZE = [720, 1080] as const;
const REVIEW_MARGIN = 50;
/** Height of the foot of the card: a rule, and under it one line with the film on the left and the link to where the words come from on the right. */
const REVIEW_FOOT = 60;
/**
 * The link in the bottom right corner of the card: where a click on it still
 * counts, in canvas pixels from that corner. At the width a card is read at,
 * that is a target of about 110 by 48 CSS pixels, enough for a thumb. It
 * starts at the rule above the line and ends short of the film's name.
 */
const REVIEW_LINK = { width: 264, height: 116 };
const REVIEW_SANS = "'Work Sans', ui-sans-serif, system-ui, sans-serif";
const REVIEW_MONO = "'TX-02', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const REVIEW_PAPER = '#f2f0ef';
const REVIEW_INK = '#0a1b17';
const REVIEW_SUN = '#fe3312';

const roundedPath = (context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) => {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
};

/** Whether a point of the review canvas lies on its link, or near enough to it. */
const isOnReviewLink = (x: number, y: number): boolean => x >= REVIEW_SIZE[0] - REVIEW_LINK.width && y >= REVIEW_SIZE[1] - REVIEW_LINK.height;

const wrapLines = (context: CanvasRenderingContext2D, text: string, width: number): string[] => {
    const lines: string[] = [];
    let line = '';

    for (const word of text.split(/\s+/)) {
        const longer = line ? `${line} ${word}` : word;

        if (line && context.measureText(longer).width > width) {
            lines.push(line);
            line = word;
        } else {
            line = longer;
        }
    }

    if (line) lines.push(line);

    return lines;
};

/**
 * The back of a film poster: Daniel's rating as five stars, his review, and at
 * the foot one line with the film and a link to where the words come from. A review of a word or two
 * is set as large as the card allows, like a quote; a longer one in the
 * largest size of the mono face in which all of it fits.
 */
const paintReview = (canvas: HTMLCanvasElement, item: FlightPlan['items'][number]) => {
    const context = canvas.getContext('2d');
    const review = item.review;
    const [width, height] = REVIEW_SIZE;

    if (!context || !review) return;

    const inner = width - REVIEW_MARGIN * 2;

    // Everything below is laid out for REVIEW_SIZE; the canvas may hold more pixels than that
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    context.globalAlpha = 1;
    context.fillStyle = REVIEW_PAPER;
    context.fillRect(0, 0, width, height);

    // The card is paper on paper, so it gets an edge: a thin line inside the
    // rounded corners the cover shader cuts (4 % of the width)
    context.strokeStyle = REVIEW_INK;
    context.globalAlpha = 0.22;
    context.lineWidth = 3;
    roundedPath(context, 2.5, 2.5, width - 5, height - 5, width * 0.04 - 2.5);
    context.stroke();
    context.globalAlpha = 1;

    // Five stars, as many of them filled as the rating says
    const radius = 20;

    for (let index = 0; index < 5; index++) {
        const centreX = REVIEW_MARGIN + radius + index * (radius * 2 + 10);
        const centreY = REVIEW_MARGIN + radius;

        context.beginPath();

        for (let point = 0; point < 10; point++) {
            const angle = -Math.PI / 2 + (point * Math.PI) / 5;
            const reach = point % 2 === 0 ? radius : radius * 0.42;

            context.lineTo(centreX + Math.cos(angle) * reach, centreY + Math.sin(angle) * reach);
        }

        context.closePath();
        context.fillStyle = REVIEW_SUN;
        context.strokeStyle = REVIEW_SUN;
        context.lineWidth = 2;

        if (index < review.rating) {
            context.fill();
        } else {
            context.stroke();
        }
    }

    // The foot: a rule, and under it one line. The film and its year stand on the
    // left, the link to the review on the right.
    const footTop = height - REVIEW_MARGIN - REVIEW_FOOT;
    const footBase = footTop + 52;
    const year = `/ ${item.date}`;
    const arrow = 13;

    context.textBaseline = 'alphabetic';
    context.fillStyle = REVIEW_INK;
    context.strokeStyle = REVIEW_INK;
    context.globalAlpha = 0.16;
    context.fillRect(REVIEW_MARGIN, footTop, inner, 2);
    context.globalAlpha = 1;
    context.font = `400 22px ${REVIEW_MONO}`;

    const yearWidth = context.measureText(year).width;
    const linkLeft = width - REVIEW_MARGIN - arrow - 9 - context.measureText(review.source).width;
    // A long name is set smaller, until it and its year end a word's width short of the link
    let titleSize = 32;
    let titleWidth = 0;

    do {
        titleSize -= 2;
        context.font = `700 ${titleSize}px ${REVIEW_SANS}`;
        titleWidth = context.measureText(item.title).width;
    } while (REVIEW_MARGIN + titleWidth + 14 + yearWidth + 36 > linkLeft && titleSize > 20);

    context.fillText(item.title, REVIEW_MARGIN, footBase);
    context.globalAlpha = 0.55;
    context.font = `400 22px ${REVIEW_MONO}`;
    context.fillText(year, REVIEW_MARGIN + titleWidth + 14, footBase);
    context.globalAlpha = 1;

    // The link: the name of the place in ink and an arrow out of it, like the text
    // links of the site. What it does is the page's business (see `pick`); here
    // it is only painted.
    context.fillText(review.source, linkLeft, footBase);

    const arrowLeft = width - REVIEW_MARGIN - arrow;
    const arrowTop = footBase - arrow - 1;

    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(arrowLeft, arrowTop + arrow);
    context.lineTo(arrowLeft + arrow, arrowTop);
    context.moveTo(arrowLeft + 3, arrowTop);
    context.lineTo(arrowLeft + arrow, arrowTop);
    context.lineTo(arrowLeft + arrow, arrowTop + arrow - 3);
    context.stroke();

    // The review itself, between the stars and the foot
    const top = REVIEW_MARGIN + radius * 2 + 44;
    const room = footTop - 36 - top;

    if (review.text.length <= 24) {
        // A verdict of a word or two stands on the foot of the card, as large as it gets
        let size = 152;

        do {
            size -= 2;
            context.font = `700 ${size}px ${REVIEW_SANS}`;
        } while (context.measureText(review.text).width > inner && size > 40);

        context.fillText(review.text, REVIEW_MARGIN - size * 0.04, top + room - size * 0.08);

        return;
    }

    for (let size = 46; size >= 22; size--) {
        context.font = `400 ${size}px ${REVIEW_MONO}`;

        const lines = wrapLines(context, review.text, inner);
        const leading = size * 1.4;

        if (lines.length * leading <= room || size === 22) {
            lines.forEach((line, index) => context.fillText(line, REVIEW_MARGIN, top + size * 0.9 + index * leading));

            return;
        }
    }
};

/** How often a playing film hands a new frame to the renderer, at most. */
const FILM_FRAMES_PER_SECOND = 30;

/**
 * A texture that shows a playing film. three.js has one of its own, which
 * uploads every frame of the film; the showreel runs at 60 frames a second in
 * full HD, on a screen that fills a fraction of the canvas, so this one takes
 * every other frame and leaves the time to the rest of the picture.
 */
class FilmTexture extends THREE.Texture {
    /** Makes the renderer treat it as a film: it asks for news once per rendered frame and uploads without fixed storage. */
    readonly isVideoTexture = true;

    private shownAt = -1;
    private uploadedAt = 0;

    constructor(private readonly film: HTMLVideoElement) {
        super(film);

        // Like the stills: rows top down, because the cover shader reads its picture
        // flipped, and no colour conversion, because the shaders write display colours
        this.flipY = false;
        this.colorSpace = THREE.NoColorSpace;
        this.generateMipmaps = true;
        this.minFilter = THREE.LinearMipmapLinearFilter;
        this.magFilter = THREE.LinearFilter;
        this.needsUpdate = true;
    }

    /** Called by the renderer before it draws with this texture. */
    update(): void {
        const now = performance.now();

        if (this.film.readyState < this.film.HAVE_CURRENT_DATA || this.film.currentTime === this.shownAt) return;
        if (now - this.uploadedAt < 1000 / FILM_FRAMES_PER_SECOND - 2) return;

        this.shownAt = this.film.currentTime;
        this.uploadedAt = now;
        this.needsUpdate = true;
    }
}

const fullscreenTriangle = (): THREE.BufferGeometry => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

    return geometry;
};

interface CoverPixels {
    width: number;
    height: number;
    pixels: Uint8Array;
}

/**
 * Fallback for browsers without canvas support in workers (Safari before 16.4):
 * the same work on the main thread. It can cost a frame, but the covers show.
 */
const decodeOnMainThread = async (url: string, maxWidth: number): Promise<CoverPixels> => {
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    await image.decode();

    const scale = Math.min(1, maxWidth / image.naturalWidth);
    const surface = document.createElement('canvas');
    surface.width = Math.round(image.naturalWidth * scale);
    surface.height = Math.round(image.naturalHeight * scale);

    const context = surface.getContext('2d', { willReadFrequently: true });

    if (!context) {
        throw new Error('2D canvas is not available.');
    }

    context.drawImage(image, 0, 0, surface.width, surface.height);

    return {
        width: surface.width,
        height: surface.height,
        pixels: new Uint8Array(context.getImageData(0, 0, surface.width, surface.height).data.buffer),
    };
};

/**
 * Hands cover images to a worker and gets raw pixels back. Where the worker
 * cannot do it, the main thread takes over.
 */
const createCoverDecoder = () => {
    const waiting = new Map<number, { url: string; maxWidth: number; resolve: (cover: CoverPixels) => void; reject: (error: unknown) => void }>();
    let worker: Worker | null = null;
    let nextId = 0;

    try {
        worker = new CoverWorker();
        worker.onmessage = ({ data }: MessageEvent<CoverResponse>) => {
            const request = waiting.get(data.id);
            waiting.delete(data.id);

            if (!request) return;

            if (data.pixels) {
                request.resolve({ width: data.width, height: data.height, pixels: new Uint8Array(data.pixels) });
            } else {
                decodeOnMainThread(request.url, request.maxWidth).then(request.resolve, request.reject);
            }
        };
    } catch {
        worker = null;
    }

    return {
        decode: (path: string, maxWidth: number): Promise<CoverPixels> => {
            const url = new URL(path, window.location.href).href;

            if (!worker) {
                return decodeOnMainThread(url, maxWidth);
            }

            return new Promise((resolve, reject) => {
                const id = nextId++;
                waiting.set(id, { url, maxWidth, resolve, reject });
                worker?.postMessage({ id, url, maxWidth } satisfies CoverRequest);
            });
        },
        dispose: () => {
            worker?.terminate();
            waiting.clear();
        },
    };
};

export const createWorld = async (canvas: HTMLCanvasElement, options: WorldOptions): Promise<WorldHandle> => {
    const { plan } = options;

    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
    });
    renderer.autoClear = false;
    // Every shader here writes display-ready colours, so nothing may re-encode them
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

    const atlas = await buildGlyphAtlas("'TX-02', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", CELL_ASPECT);

    const shared = {
        uWipe: { value: new THREE.Vector4(0.5, 0.5, 0, 0.006) },
        uNight: { value: new THREE.Vector2(0, 1) },
        uAspect: { value: 1 },
        uViewport: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uCamera: { value: new THREE.Vector3() },
        uSunDirection: { value: new THREE.Vector3(0, 1, 0) },
        uSunSize: { value: plan.sunSize },
        uSunHorizon: { value: 1 },
        uPixelAngle: { value: 0.001 },
        uSun: { value: PALETTE.sun },
        uFogDistance: { value: FOG_DISTANCE },
        uLens: { value: new THREE.Vector4() },
        uPaperDay: { value: PALETTE.paperDay },
        uPaperNight: { value: PALETTE.paperNight },
        uInkDay: { value: PALETTE.inkDay },
        uInkNight: { value: PALETTE.inkNight },
    };

    const camera = new THREE.PerspectiveCamera(46, 1, 0.3, 800);
    camera.rotation.order = 'YXZ';

    const flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const triangle = fullscreenTriangle();

    const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>): THREE.Scene => {
        const material = new THREE.RawShaderMaterial({
            glslVersion: THREE.GLSL3,
            vertexShader: FULLSCREEN_VERTEX,
            fragmentShader,
            uniforms,
            depthTest: false,
            depthWrite: false,
            blending: THREE.NoBlending,
        });
        const mesh = new THREE.Mesh(triangle, material);
        mesh.frustumCulled = false;

        return new THREE.Scene().add(mesh);
    };

    // --- Sky ---------------------------------------------------------------
    const skyUniforms = {
        ...shared,
        uInverseProjection: { value: camera.projectionMatrixInverse },
        uCameraWorld: { value: camera.matrixWorld },
        uAfterglow: { value: 1 },
        uStar: { value: PALETTE.star },
        uGlow: { value: PALETTE.glow },
    };
    const skyScene = pass(SKY_FRAGMENT, skyUniforms);

    // --- Terrain -----------------------------------------------------------
    const scene = new THREE.Scene();
    const terrainSegments = options.coarse ? TERRAIN_SEGMENTS.coarse : TERRAIN_SEGMENTS.fine;
    const terrainUniforms = { ...shared, uOrigin: { value: new THREE.Vector2() }, uMeshStep: { value: TERRAIN_SIZE / terrainSegments } };
    const terrain = new THREE.Mesh(
        new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, terrainSegments, terrainSegments).rotateX(-Math.PI / 2),
        new THREE.ShaderMaterial({
            vertexShader: TERRAIN_VERTEX,
            fragmentShader: TERRAIN_FRAGMENT,
            uniforms: terrainUniforms,
            blending: THREE.NoBlending,
        }),
    );
    terrain.frustumCulled = false;
    scene.add(terrain);

    // --- Covers ------------------------------------------------------------
    const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    blank.needsUpdate = true;

    // Covers and tethers are laid over the land with their own opacity: soft
    // edges, and a far cover that thins out instead of hiding what is behind it.
    // Each output blends with its own alpha, so a tether, which writes zero into
    // the second one, leaves the cover data alone. In the picture that same
    // blend takes the flight path away under whatever covers it (see shaders.ts).
    const layered = {
        transparent: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.SrcAlphaFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    } as const;

    let destroyed = false;
    const reviewPictures: THREE.Texture[] = [];
    const paperSheet = new THREE.DataTexture(new Uint8Array([...PALETTE.paperDay.toArray().map((channel) => Math.round(channel * 255)), 255]), 1, 1);
    paperSheet.needsUpdate = true;

    const covers: Cover[] = plan.placements.map((placement, index) => {
        const item = plan.items[index];
        const presence = { value: 0 };
        const night = item.chapter === 'night';
        const material = new THREE.ShaderMaterial({
            vertexShader: COVER_VERTEX,
            fragmentShader: COVER_FRAGMENT,
            uniforms: {
                ...shared,
                uMap: { value: blank },
                uLoaded: { value: 0 },
                uResolve: { value: 0 },
                uNightOnly: { value: night ? 1 : 0 },
                uPresence: presence,
                uTint: { value: rgb(/^#[0-9a-f]{6}$/i.test(item.color) ? item.color : '#2ab193') },
                uSize: { value: new THREE.Vector2(placement.width, placement.height) },
            },
            ...layered,
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(placement.width, placement.height), material);
        mesh.rotation.order = 'YXZ';
        mesh.rotation.set(placement.pitch, placement.yaw, placement.roll ?? 0);
        mesh.position.set(placement.x, placement.y, placement.z);
        mesh.updateMatrixWorld();
        scene.add(mesh);

        let tether: THREE.Object3D | null = null;

        if (night) {
            // The line that holds a cover of the night is drawn like the flight path:
            // not into the picture, where it would print as a column of characters,
            // but into the mask the last pass draws its lines from. A strip that
            // faces the camera carries it, with the line down its middle.
            const length = Math.max(placement.y - placement.height / 2, 0.1);

            tether = new THREE.Mesh(
                new THREE.PlaneGeometry(TETHER_STRIP, length),
                new THREE.ShaderMaterial({
                    vertexShader: COVER_VERTEX,
                    fragmentShader: TETHER_FRAGMENT,
                    uniforms: { ...shared, uPresence: presence },
                    side: THREE.DoubleSide,
                    depthWrite: false,
                    ...layered,
                    // Leaves the picture as it is and takes from its alpha, which is where the lines are kept
                    blendSrc: THREE.ZeroFactor,
                    blendDst: THREE.OneFactor,
                    blendSrcAlpha: THREE.ZeroFactor,
                    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
                }),
            );
            tether.position.set(placement.x, length / 2, placement.z);
            tether.renderOrder = -1;
            scene.add(tether);
        }

        // The label hangs below the bottom corner that faces the flight path, or on a narrow screen below the other one
        const anchor = mesh.localToWorld(new THREE.Vector3((-placement.side * placement.width) / 2, -placement.height / 2, 0));
        const outer = mesh.localToWorld(new THREE.Vector3((placement.side * placement.width) / 2, -placement.height / 2, 0));

        // A reviewed film has a second face on its far side. It is a cover like the
        // front, decrypted and faded with it, with the painted review as its picture.
        // Each face only draws towards its own side, so the camera sees one of the two.
        let back: Cover['back'] = null;
        let mat: Cover['mat'] = null;

        if (item.review) {
            // As many pixels as the card takes up on this screen when it is read, and never fewer than it is laid out for
            const density = Math.min(1.5, Math.max(1, (READING_WIDTH * Math.min(window.devicePixelRatio || 1, READING_RATIO)) / REVIEW_SIZE[0]));
            const surface = document.createElement('canvas');
            surface.width = Math.round(REVIEW_SIZE[0] * density);
            surface.height = Math.round(REVIEW_SIZE[1] * density);
            paintReview(surface, item);

            const picture = new THREE.CanvasTexture(surface);
            // The cover shader reads its picture top down, as the decoded photographs arrive
            picture.flipY = false;
            picture.generateMipmaps = true;
            picture.minFilter = THREE.LinearMipmapLinearFilter;
            picture.magFilter = THREE.LinearFilter;
            picture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
            reviewPictures.push(picture);

            // Painted once more when the faces of the site have arrived; until then it stands in the fallback face
            Promise.all([
                document.fonts.load(`700 60px ${REVIEW_SANS}`, item.review.text),
                document.fonts.load(`400 30px ${REVIEW_MONO}`, item.review.text),
            ])
                .then(() => {
                    if (destroyed) return;

                    paintReview(surface, item);
                    picture.needsUpdate = true;
                })
                .catch(() => {
                    // The fallback face stays
                });

            back = new THREE.Mesh(
                mesh.geometry,
                new THREE.ShaderMaterial({
                    vertexShader: COVER_VERTEX,
                    fragmentShader: COVER_FRAGMENT,
                    uniforms: {
                        ...shared,
                        uMap: { value: picture },
                        uLoaded: { value: 1 },
                        uNightOnly: { value: 0 },
                        uResolve: material.uniforms.uResolve,
                        uPresence: presence,
                        uTint: material.uniforms.uTint,
                        uSize: material.uniforms.uSize,
                    },
                    ...layered,
                }),
            );
            back.rotation.y = Math.PI;
            back.visible = false;
            mesh.add(back);

            // The paper it stands on while it is held up: a cover of its own that
            // never decrypts and shows nothing but paper, so the cells around the
            // card print empty, whatever is behind them
            mat = new THREE.Mesh(
                new THREE.PlaneGeometry(placement.width + MAT_MARGIN * 2, placement.height + MAT_MARGIN * 2),
                new THREE.ShaderMaterial({
                    vertexShader: COVER_VERTEX,
                    fragmentShader: COVER_FRAGMENT,
                    uniforms: {
                        ...shared,
                        uMap: { value: paperSheet },
                        uLoaded: { value: 1 },
                        uNightOnly: { value: 0 },
                        uResolve: { value: 0 },
                        uPresence: { value: 0 },
                        uTint: material.uniforms.uTint,
                        uSize: { value: new THREE.Vector2(placement.width + MAT_MARGIN * 2, placement.height + MAT_MARGIN * 2) },
                    },
                    ...layered,
                }),
            );
            mat.position.z = -0.02;
            mat.visible = false;
            back.add(mat);
        }

        return {
            mesh,
            anchor,
            resolve: 0,
            loaded: 0,
            presence: 0,
            texture: null,
            loading: false,
            failed: false,
            night,
            row: item.chapter === 'evening',
            reel: item.kind === 'reel',
            squared: 0,
            video: null,
            filmFailed: false,
            playAfter: 0,
            back,
            mat,
            home: mesh.position.clone(),
            rest: mesh.rotation.clone(),
            tether,
            turned: false,
            turn: 0,
            nearer: 0,
            held: mesh.position.clone(),
            away: false,
            turnedFrom: new THREE.Vector3(),
            reach: 0,
            outer,
        };
    });

    // --- Cipher passes -----------------------------------------------------
    // Two outputs each: the picture and what it knows about covers (see shaders.ts)
    // Where the lens can show the picture itself (not on touch devices), the edges
    // of hills and covers are smoothed; as glyphs nobody would see the difference
    const sceneTarget = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true, count: 2, samples: options.coarse ? 0 : 4 });
    const cellTarget = new THREE.WebGLRenderTarget(1, 1, {
        depthBuffer: false,
        count: 2,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
    });

    const atlasTexture = new THREE.CanvasTexture(atlas.canvas);
    atlasTexture.minFilter = THREE.LinearMipmapLinearFilter;
    atlasTexture.magFilter = THREE.LinearFilter;

    const shapeTexture = new THREE.DataTexture(atlas.shapes, 6, atlas.count, THREE.RedFormat, THREE.FloatType);
    shapeTexture.needsUpdate = true;

    const resolution = new THREE.Vector2(1, 1);
    const cellPx = new THREE.Vector2(8, 13);
    const grid = new THREE.Vector2(1, 1);

    // The text mask: one pixel per character cell, painted by the page (see paintText)
    const textCanvas = document.createElement('canvas');
    const textContext = textCanvas.getContext('2d', { alpha: false });
    const textTexture = new THREE.CanvasTexture(textCanvas);
    textTexture.minFilter = THREE.NearestFilter;
    textTexture.magFilter = THREE.NearestFilter;
    textTexture.generateMipmaps = false;

    const cellScene = pass(CELL_FRAGMENT, {
        ...shared,
        tScene: { value: sceneTarget.textures[0] },
        tMeta: { value: sceneTarget.textures[1] },
        tText: { value: textTexture },
        tShapes: { value: shapeTexture },
        uResolution: { value: resolution },
        uCellPx: { value: cellPx },
        uGlyphCount: { value: atlas.count },
        uContrast: { value: 1.3 },
        uEdgeContrast: { value: 2.2 },
        uGain: { value: 1.15 },
    });

    const compositeUniforms = {
        ...shared,
        tScene: { value: sceneTarget.textures[0] },
        tMeta: { value: sceneTarget.textures[1] },
        tCells: { value: cellTarget.textures[0] },
        tCellMeta: { value: cellTarget.textures[1] },
        tAtlas: { value: atlasTexture },
        uResolution: { value: resolution },
        uCellPx: { value: cellPx },
        uGrid: { value: grid },
        uAtlasGrid: { value: new THREE.Vector2(...atlas.grid) },
        uAtlasPad: { value: new THREE.Vector2(...atlas.pad) },
        uAtlasInner: { value: new THREE.Vector2(...atlas.inner) },
        uGlyphCount: { value: atlas.count },
        uFrontier: { value: PALETTE.frontierDay.clone() },
        uColored: { value: 0.82 },
        uIntro: { value: 0 },
        uSweep: { value: 0 },
    };
    const compositeScene = pass(COMPOSITE_FRAGMENT, compositeUniforms);

    // --- State -------------------------------------------------------------
    let width = 1;
    let height = 1;
    /** CSS pixels that one unit of the world takes up on screen, one unit in front of the camera. */
    let pixelsPerUnit = 1;
    let pixelRatio = 1;
    let pixelRatioCap = options.coarse ? 1.5 : 1.75;
    let targetProgress = 0;
    let progress = 0;
    let settled = false;
    let running = true;
    let frameHandle = 0;
    let lastTime = 0;
    let introStart = -1;
    let slowFrames = 0;
    let calmFrames = 0;
    const pixelRatioFull = pixelRatioCap;
    const pixelRatioFloor = options.coarse ? 1 : 1.25;
    /** While a review is held up, the picture is rendered for reading (see READING_RATIO), unless the machine proved too slow for it. */
    let readingSharp = false;
    let sharpDenied = false;
    /** What the page last painted into the text mask, to paint it again when the mask changes size. */
    let maskPaint: ((context: CanvasRenderingContext2D) => void) | null = null;

    const heroSun: { azimuth: number; elevation: number } = { azimuth: plan.sunsetAzimuth, elevation: plan.sunElevation(0) };
    /** How much further up the opening view looks than the plan says, in radians, so the land begins below the lines set over the morning (see `setHeroFloor`). */
    let heroLift = 0;
    /** Angle between the flight direction and the sun by day: a little over half way to the right edge. */
    let sunBeside = 0.36;
    const heroCamera = camera.clone();
    const pointer = { x: 0, y: 0, active: false, free: false };
    /** A finger resting on the world (see `holdLens`). */
    const finger = { x: 0, y: 0, held: false };
    /** The lens: where it is, how far open, how large under a mouse and under a finger, and how large right now. */
    const lens = { x: 0, y: 0, open: 0, radius: 0, touchRadius: 0, reach: 0 };
    const parallax = { x: 0, y: 0 };
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const projected = new THREE.Vector3();
    const sunHorizon = new THREE.Vector3();
    const labels = new Float32Array(covers.length * LABEL_STRIDE);
    // What the pointer can hit: every cover, and the back of those that have one
    const faces: THREE.Object3D[] = [];
    const coverOf = new Map<THREE.Object3D, number>();

    covers.forEach((cover, index) => {
        for (const face of [cover.mesh, cover.back]) {
            if (face) {
                faces.push(face);
                coverOf.set(face, index);
            }
        }
    });

    const frame: WorldFrame = {
        progress: 0,
        night: 0,
        labels,
        hovered: -1,
        link: false,
        held: -1,
        sheet: new Float32Array(5),
        active: -1,
    };

    // The cover a ray through that point of the canvas meets first, if it has
    // appeared, and whether the ray lands on the link of its back. The answer
    // is one object, written anew by every call.
    const hit = { index: -1, link: false };

    const hitAt = (x: number, y: number): typeof hit => {
        ndc.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
        raycaster.setFromCamera(ndc, camera);

        const first = raycaster.intersectObjects(faces, false)[0];
        const index = first && first.distance < 90 ? (coverOf.get(first.object) ?? -1) : -1;
        // A cover that has not appeared yet cannot be picked, and a cover of the night not before night has fallen
        const cover = index >= 0 && covers[index].presence > 0.5 && (!covers[index].night || plan.isNight(progress)) ? covers[index] : null;

        hit.index = cover ? index : -1;
        // The review is painted top down, the face counts from its bottom edge
        hit.link = Boolean(
            cover &&
            first.uv &&
            first.object === cover.back &&
            cover.turn > 0.9 &&
            isOnReviewLink(first.uv.x * REVIEW_SIZE[0], (1 - first.uv.y) * REVIEW_SIZE[1]),
        );

        return hit;
    };

    const textureSize = options.coarse ? 648 : window.devicePixelRatio > 1.25 ? 1080 : 864;
    const decoder = createCoverDecoder();
    let pendingLoads = 0;
    let lastUpload = 0;

    const loadCover = (index: number) => {
        const cover = covers[index];

        // One at a time and never two uploads in quick succession: each upload
        // takes a few milliseconds of the frame it lands in
        if (cover.texture || cover.loading || pendingLoads >= 1 || performance.now() - lastUpload < 160) return;

        cover.loading = true;
        pendingLoads++;

        decoder
            .decode(plan.items[index].image, textureSize)
            .then(({ pixels, width: imageWidth, height: imageHeight }) => {
                if (destroyed) return;

                // Rows arrive top down, which is why the cover shader reads the image flipped
                const texture = new THREE.DataTexture(pixels, imageWidth, imageHeight, THREE.RGBAFormat);
                texture.generateMipmaps = true;
                texture.minFilter = THREE.LinearMipmapLinearFilter;
                texture.magFilter = THREE.LinearFilter;
                texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
                texture.needsUpdate = true;
                cover.texture = texture;
                cover.mesh.material.uniforms.uMap.value = texture;
                lastUpload = performance.now();
            })
            .catch(() => {
                // The cover shows in its flat project colour; the label still links to the case study.
                cover.failed = true;
            })
            .finally(() => {
                cover.loading = false;
                pendingLoads--;
            });
    };

    // --- The showreel is a cover whose picture is a film. A video element feeds
    // its texture; it only exists while the flight is near, and it only plays
    // while the world runs and the screen is in range.
    const releaseFilm = (cover: Cover) => {
        const video = cover.video;

        if (!video) return;

        cover.video = null;
        video.pause();
        video.removeAttribute('src');
        video.load();
    };

    const loadFilm = (index: number) => {
        const cover = covers[index];
        const sources = plan.items[index].video ?? [];

        if (cover.video) return;

        const video = document.createElement('video');
        const source = sources.find(({ type }) => video.canPlayType(type) !== '');

        if (!source) {
            cover.filmFailed = true;

            return;
        }

        // Muted, inline and looping: the only kind of film a browser starts without being asked
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.src = source.src;
        cover.video = video;

        video.addEventListener(
            'loadeddata',
            () => {
                if (destroyed || cover.video !== video) return;

                const texture = new FilmTexture(video);
                texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
                cover.texture = texture;
                cover.mesh.material.uniforms.uMap.value = texture;
            },
            { once: true },
        );

        // Without a first frame the still takes the film's place (loadCover, on one of
        // the next frames): the file cannot be played, or the browser holds it back
        // until someone asks for it (low power mode on a phone)
        const giveUp = () => {
            if (cover.video !== video || cover.texture) return;

            releaseFilm(cover);
            cover.filmFailed = true;
        };

        video.addEventListener('error', giveUp, { once: true });
        window.setTimeout(giveUp, 5000);
    };

    // A film plays while its screen is ahead and near. A browser may refuse to
    // start it; then its first frame stays, and the next attempt waits a moment.
    const runFilm = (cover: Cover, ahead: number) => {
        const video = cover.video;

        if (!video) return;

        const wanted = ahead > 3 && ahead < 75;

        if (wanted && video.paused && performance.now() > cover.playAfter) {
            cover.playAfter = performance.now() + 2000;
            video.play().catch(() => {});
        } else if (!wanted && !video.paused) {
            video.pause();
        }
    };

    const unloadCover = (cover: Cover) => {
        releaseFilm(cover);

        if (!cover.texture) return;

        cover.texture.dispose();
        cover.texture = null;
        cover.loaded = 0;
        cover.mesh.material.uniforms.uMap.value = blank;
        cover.mesh.material.uniforms.uLoaded.value = 0;
    };

    const paintMask = (paint: (context: CanvasRenderingContext2D) => void) => {
        if (!textContext) return;

        maskPaint = paint;

        const cellWidth = cellPx.x / pixelRatio;
        const cellHeight = cellPx.y / pixelRatio;

        textContext.setTransform(1, 0, 0, 1, 0, 0);
        textContext.globalAlpha = 1;
        textContext.fillStyle = '#000';
        textContext.fillRect(0, 0, textCanvas.width, textCanvas.height);

        // Rows of cells count from the bottom edge, so the top row may reach above the canvas
        textContext.setTransform(1 / cellWidth, 0, 0, 1 / cellHeight, 0, grid.y - height / cellHeight);
        textContext.fillStyle = '#fff';
        textContext.strokeStyle = '#fff';
        textContext.lineJoin = 'round';
        paint(textContext);
        textTexture.needsUpdate = true;
    };

    const resize = () => {
        const parent = canvas.parentElement;
        width = Math.max(parent?.clientWidth ?? window.innerWidth, 1);
        height = Math.max(parent?.clientHeight ?? window.innerHeight, 1);
        // The picture is made of characters, so a large screen does not need every
        // device pixel: past the budget the canvas renders coarser instead of slower.
        const cap = readingSharp ? Math.max(pixelRatioCap, READING_RATIO) : pixelRatioCap;

        pixelRatio = Math.max(0.75, Math.min(window.devicePixelRatio || 1, cap, Math.sqrt(PIXEL_BUDGET / (width * height))));

        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(width, height, false);

        const bufferWidth = Math.round(width * pixelRatio);
        const bufferHeight = Math.round(height * pixelRatio);
        sceneTarget.setSize(bufferWidth, bufferHeight);
        resolution.set(bufferWidth, bufferHeight);
        shared.uViewport.value.set(bufferWidth, bufferHeight);
        shared.uAspect.value = width / height;

        const cellHeight = Math.min(16, Math.max(12, Math.round(width / 100))) * pixelRatio;
        cellPx.set(cellHeight * CELL_ASPECT, cellHeight);
        grid.set(Math.ceil(bufferWidth / cellPx.x), Math.ceil(bufferHeight / cellPx.y));
        cellTarget.setSize(grid.x, grid.y);

        // A texture cannot change its size, so the mask gets a new one; the page paints it again
        textTexture.dispose();
        textCanvas.width = grid.x;
        textCanvas.height = grid.y;
        textTexture.needsUpdate = true;
        lens.radius = Math.min(LENS_LIMITS[1], Math.max(LENS_LIMITS[0], height * LENS_RADIUS));
        lens.touchRadius = Math.min(TOUCH_LENS_LIMITS[1], Math.max(TOUCH_LENS_LIMITS[0], width * TOUCH_LENS_RADIUS));

        const aspect = width / height;
        camera.fov = plan.fieldOfView(aspect);
        // The angle one pixel of the picture spans, for shaders that need to know what a pixel covers
        shared.uPixelAngle.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / bufferHeight;
        pixelsPerUnit = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        sunBeside = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect * 0.56);

        // The new mask is empty. The page only paints when its text has moved, so
        // what it painted last goes onto the new one here.
        if (maskPaint) paintMask(maskPaint);
    };

    const update = (time: number, delta: number) => {
        // Scroll sets the target, the camera glides after it
        if (!settled) {
            progress = targetProgress;
            settled = true;
        } else {
            progress += (targetProgress - progress) * (1 - Math.exp(-delta * 5.5));
        }

        const state = plan.cameraAt(progress);
        // The view only starts to lean with the pointer once the world has printed in:
        // until then the page shows its own sun where this one is about to appear
        const leans = pointer.active && compositeUniforms.uIntro.value >= 1;
        parallax.x += ((leans ? pointer.x / width - 0.5 : 0) - parallax.x) * (1 - Math.exp(-delta * 3));
        parallax.y += ((leans ? pointer.y / height - 0.5 : 0) - parallax.y) * (1 - Math.exp(-delta * 3));

        const heroWeight = plan.heroWeight(progress);

        camera.position.set(state.x, state.y + Math.sin(time * 0.6) * 0.05, state.z);
        camera.rotation.set(state.pitch + heroLift * heroWeight - parallax.y * 0.035, state.yaw - parallax.x * 0.06, state.roll);
        camera.updateMatrixWorld();
        shared.uCamera.value.copy(camera.position);
        // The higher the flight, the further the eye reaches
        shared.uFogDistance.value = FOG_DISTANCE + state.y * 4.5;
        shared.uTime.value = time;

        const step = TERRAIN_SIZE / terrainSegments;
        terrainUniforms.uOrigin.value.set(Math.round(state.x / step) * step, Math.round((state.z - TERRAIN_SIZE * TERRAIN_LEAD) / step) * step);

        // Sun and the sweep of night that starts where it sets
        // On the opening screen the sun stands wherever the headline leaves room, on a
        // phone that is over the land; only once the flight is under way can it set
        shared.uSunHorizon.value = 1 - heroWeight;
        const elevation = plan.sunElevation(progress) * (1 - heroWeight) + heroSun.elevation * heroWeight;
        const sunSide = plan.sunSide(progress);
        const flown = plan.sunsetAzimuth * (1 - sunSide) + (sunBeside - state.yaw) * sunSide;
        const azimuth = flown * (1 - heroWeight) + heroSun.azimuth * heroWeight;
        shared.uSunDirection.value.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation));

        sunHorizon.set(Math.sin(azimuth), 0.004, -Math.cos(azimuth)).multiplyScalar(600).add(camera.position).project(camera);
        const centreX = sunHorizon.x * 0.5 + 0.5;
        const centreY = sunHorizon.y * 0.5 + 0.5;
        const aspect = width / height;
        const reach = Math.hypot(Math.max(centreX, 1 - centreX) * aspect, Math.max(centreY, 1 - centreY)) + 0.12;

        // Night falls once and stays: the flight ends at two in the morning
        const sweep = plan.nightfall(progress);
        const eased = sweep * sweep * (3 - 2 * sweep);
        shared.uWipe.value.set(centreX, centreY, eased * reach, 0.006);
        compositeUniforms.uSweep.value = Math.sin(Math.PI * sweep) ** 0.5;
        frame.night = plan.isNight(progress) ? 1 : 0;

        skyUniforms.uAfterglow.value = plan.afterglow(progress);

        const frontier = compositeUniforms.uFrontier.value;
        frontier.copy(frame.night ? PALETTE.frontierNight : PALETTE.frontierDay);

        if (sweep > 0 && sweep < 1) {
            frontier.copy(PALETTE.sun);
        }

        // The pointer picks the cover it rests on, and that cover prints in
        const under = pointer.active && pointer.free ? hitAt(pointer.x, pointer.y) : null;
        const hovered = under ? under.index : -1;

        frame.hovered = hovered;
        frame.link = Boolean(under?.link);

        // Reading a review is a state of its own: one cover is held up in the middle
        // of the screen, and the more it is, the further the rest of its row steps back
        let held = -1;
        let focus = 0;

        covers.forEach((cover, index) => {
            if (cover.turn > focus) {
                focus = cover.turn;
                held = index;
            }
        });

        const aside = smoothstep(0, 0.6, focus);

        // From the moment a cover starts to turn until it is back in its row, the
        // picture has the pixels letters need
        const reads = focus > 0 && !sharpDenied;

        if (reads !== readingSharp) {
            readingSharp = reads;
            resize();
        }

        frame.held = held >= 0 && covers[held].turned ? held : -1;
        frame.sheet[4] = 0;

        // Covers: decrypt on approach, load textures just ahead of the flight
        let active = -1;
        let activeDistance = Infinity;

        covers.forEach((cover, index) => {
            // Measured from where the cover stands in the world, not from where it may be held up
            const ahead = camera.position.z - cover.home.z;
            const distance = camera.position.distanceTo(cover.home);
            // The showreel stands further off at its stop than a cover of the day, and is printed in by then
            const near = cover.night ? smoothstep(54, 25, distance) : cover.reel ? smoothstep(60, 27, distance) : smoothstep(48, 17, distance);
            // A cover the flight is about to pass turns back into glyphs and thins
            // out, so the one in frame never shares the screen with a wall of pixels.
            // The same happens to a row while one of its covers is held up: no
            // photograph stands beside or behind the review that is being read.
            const steppedBack = cover.row && index !== held ? aside : 0;
            const target = Math.max(near * smoothstep(7, 10.5, ahead), hovered === index ? 1 : 0) * (1 - steppedBack);

            cover.resolve += (target - cover.resolve) * (1 - Math.exp(-delta * 7));
            cover.mesh.material.uniforms.uResolve.value = cover.resolve;
            // The rows of the evening only take shape once the flight is on its way to
            // them: from further off they would print through the introduction
            const arrival = cover.row ? 1 - smoothstep(34, 44, ahead) : 1;

            // A cover of the day or the night turns as the flight comes up to it, from
            // how it was placed to square to the camera, and stands straight on
            // screen by the time it is framed. Whatever hangs on how it stands
            // follows: the two corners its label can hang from. The line that
            // holds a cover of the night stands under its middle, the axis of the
            // turn. Picking reads the cover itself.
            const squared = plan.squaringOf(index, camera.position.z);
            const framed = plan.placements[index].framed;

            if (framed && Math.abs(squared - cover.squared) > 0.0004) {
                const placement = plan.placements[index];
                const roll = placement.roll ?? 0;

                cover.squared = squared;
                cover.mesh.rotation.set(
                    placement.pitch + (framed.pitch - placement.pitch) * squared,
                    placement.yaw + (framed.yaw - placement.yaw) * squared,
                    roll + (framed.roll - roll) * squared,
                );
                cover.mesh.updateMatrixWorld();
                cover.mesh.localToWorld(cover.anchor.set((-placement.side * placement.width) / 2, -placement.height / 2, 0));
                cover.mesh.localToWorld(cover.outer.set((placement.side * placement.width) / 2, -placement.height / 2, 0));
            }

            if (cover.tether) {
                cover.tether.rotation.y = Math.atan2(camera.position.x - cover.tether.position.x, camera.position.z - cover.tether.position.z);
            }

            // A turned cover goes back to its place once the flight moves on from where it was turned
            if (cover.turned && (ahead < 7 || ahead > 60 || camera.position.distanceTo(cover.turnedFrom) > cover.reach)) {
                cover.turned = false;
            }

            const goal = cover.turned ? 1 : 0;

            if (cover.turn !== goal) {
                cover.turn = goal > cover.turn ? Math.min(1, cover.turn + delta / TURN_TIME) : Math.max(0, cover.turn - delta / TURN_TIME);
            }

            if (cover.turn > 0 || cover.away) {
                const eased = smoothstep(0, 1, cover.turn);

                // One move: about its own upright axis, and on the way to the middle of
                // the screen, a set distance in front of the camera and square to it.
                // That place travels with the camera, so the card stands still on screen
                // while the view breathes and leans.
                cover.held.set(0, 0, -cover.nearer).applyMatrix4(camera.matrixWorld);
                cover.mesh.quaternion.setFromEuler(cover.rest).slerp(camera.quaternion, eased);
                cover.mesh.rotateY(eased * Math.PI);
                cover.mesh.position.lerpVectors(cover.home, cover.held, eased);
                cover.away = cover.turn > 0;
            }

            // The back is only drawn, and its picture only handed to the graphics card, once the cover turns
            if (cover.back) {
                cover.back.visible = cover.turn > 0;
            }

            // The paper behind it comes with the second half of the turn, when the back
            // faces the camera. Where it lies on screen is reported to the page.
            if (cover.mat) {
                const there = cover.presence * smoothstep(0.5, 1, cover.turn);

                cover.mat.visible = cover.turn > 0.5;
                cover.mat.material.uniforms.uPresence.value = there;

                if (index === held && there > 0) {
                    const placement = plan.placements[index];
                    const reach = [placement.width / 2 + MAT_MARGIN, placement.height / 2 + MAT_MARGIN];
                    let left = Infinity;
                    let right = -Infinity;
                    let top = Infinity;
                    let bottom = -Infinity;

                    for (const [cornerX, cornerY] of CORNERS) {
                        projected.set(cornerX * reach[0], cornerY * reach[1], 0);
                        cover.mesh.localToWorld(projected).project(camera);

                        const x = (projected.x * 0.5 + 0.5) * width;
                        const y = (-projected.y * 0.5 + 0.5) * height;

                        left = Math.min(left, x);
                        right = Math.max(right, x);
                        top = Math.min(top, y);
                        bottom = Math.max(bottom, y);
                    }

                    frame.sheet.set([left, top, right - left, bottom - top, there]);
                }
            }

            cover.mesh.material.uniforms.uPresence.value = cover.presence * smoothstep(4.2, 8.5, ahead) * arrival;

            if (ahead > -25 && ahead < 115) {
                if (plan.items[index].video && !cover.filmFailed) {
                    loadFilm(index);
                } else {
                    loadCover(index);
                }
            } else if (ahead < -45 || ahead > 155) {
                unloadCover(cover);
            }

            runFilm(cover, ahead);

            if (cover.texture && cover.loaded < 1) {
                cover.loaded = Math.min(1, cover.loaded + delta * 2.2);
                cover.mesh.material.uniforms.uLoaded.value = cover.loaded;
            }

            const present = cover.texture || cover.failed ? 1 : 0;

            if (cover.presence !== present) {
                cover.presence = present ? Math.min(1, cover.presence + delta * 1.6) : 0;
            }

            // A cover closer than about half its framing distance is already leaving
            // the picture; the readout moves on to the next one.
            if (ahead > (cover.night ? 10.5 : 7.4) && ahead < 46 && ahead < activeDistance) {
                active = index;
                activeDistance = ahead;
            }

            const offset = index * LABEL_STRIDE;
            // How tall it stands on screen, from how far in front of the camera it is
            const depth = -projected.copy(cover.home).applyMatrix4(camera.matrixWorldInverse).z;
            labels[offset + 5] = depth > 0 ? (plan.placements[index].height * pixelsPerUnit) / depth : 0;

            projected.copy(cover.anchor).project(camera);
            const visible = projected.z < 1 && Math.abs(projected.x) < 1.15 && Math.abs(projected.y) < 1.15;
            labels[offset] = (projected.x * 0.5 + 0.5) * width;
            labels[offset + 1] = (-projected.y * 0.5 + 0.5) * height;
            // A label leaves before its cover fills the edge of the screen, and all
            // labels of a row leave while one of its covers is held up
            labels[offset + 2] = visible ? smoothstep(0.55, 0.95, cover.resolve) * smoothstep(6, 10, ahead) * (cover.row ? 1 - aside : 1) : 0;

            projected.copy(cover.outer).project(camera);
            labels[offset + 3] = (projected.x * 0.5 + 0.5) * width;
            labels[offset + 4] = (-projected.y * 0.5 + 0.5) * height;
        });

        frame.active = active;
        frame.progress = progress;

        if (introStart >= 0) {
            compositeUniforms.uIntro.value = Math.min(1, (time - introStart) / 1.5);
        }

        // The lens opens around the pointer wherever it is free, once the world has
        // printed in. Its middle is the pointer itself, frame for frame: the cursor
        // the page draws there must never be seen leaving it. A finger has no
        // pointer that rests; there the lens opens while the finger is held on the
        // world, and the page says where (see `holdLens`). While a review is held
        // up to be read, the lens stays shut: it would bring the photographs back.
        const byMouse = pointer.active && pointer.free && !options.coarse;
        const wantsLens = (finger.held || byMouse) && compositeUniforms.uIntro.value >= 1;

        if (finger.held) {
            lens.x = finger.x;
            lens.y = finger.y;
            lens.reach = lens.touchRadius;
        } else if (pointer.active && !options.coarse) {
            lens.x = pointer.x;
            lens.y = pointer.y;
            lens.reach = lens.radius;
        }

        lens.open += ((wantsLens ? 1 - aside : 0) - lens.open) * (1 - Math.exp(-delta * (wantsLens ? 9 : 14)));

        const opening = 1 - (1 - lens.open) ** 3;
        shared.uLens.value.set(
            lens.x * pixelRatio,
            (height - lens.y) * pixelRatio,
            lens.open > 0.004 ? lens.reach * opening * pixelRatio : 0,
            lens.open,
        );
    };

    const render = () => {
        renderer.setRenderTarget(sceneTarget);
        renderer.clear(true, true, false);
        renderer.render(skyScene, flatCamera);
        renderer.render(scene, camera);

        renderer.setRenderTarget(cellTarget);
        renderer.render(cellScene, flatCamera);

        renderer.setRenderTarget(null);
        renderer.render(compositeScene, flatCamera);
    };

    const tick = (now: number) => {
        if (destroyed || !running) return;

        frameHandle = requestAnimationFrame(tick);

        const time = now / 1000;
        const delta = Math.min(time - lastTime, 0.1);
        lastTime = time;

        update(time, delta);
        render();
        options.onFrame(frame);

        // A machine that cannot hold the frame rate gets a cheaper picture, not a
        // slideshow. Edge smoothing goes first, then pixels, and never below a floor:
        // the lens shows the picture itself, and a coarse one looks broken there.
        // Slow frames often have nothing to do with the world (another tab, an
        // extension), so after ten calm seconds the finer picture gets another try.
        slowFrames = delta > 0.03 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
        calmFrames = delta < 0.02 ? calmFrames + 1 : 0;

        if (slowFrames > 45) {
            slowFrames = 0;
            calmFrames = 0;

            if (readingSharp) {
                // The finer picture for reading is the first thing to go, and it stays gone
                sharpDenied = true;
                readingSharp = false;
                resize();
            } else if (sceneTarget.samples > 0) {
                sceneTarget.samples = 0;
                sceneTarget.dispose();
            } else if (pixelRatioCap > pixelRatioFloor) {
                pixelRatioCap = Math.max(pixelRatioFloor, pixelRatioCap - 0.25);
                resize();
            }
        } else if (calmFrames > 600 && pixelRatioCap < pixelRatioFull) {
            calmFrames = 0;
            pixelRatioCap = Math.min(pixelRatioFull, pixelRatioCap + 0.25);
            resize();
        }
    };

    const setRunning = (next: boolean) => {
        if (destroyed || next === running) return;

        running = next;

        if (running) {
            lastTime = performance.now() / 1000;
            frameHandle = requestAnimationFrame(tick);
        } else {
            cancelAnimationFrame(frameHandle);
            // Nobody is watching: the film stops with the flight and starts again with it
            covers.forEach((cover) => cover.video?.pause());
        }
    };

    resize();
    lastTime = performance.now() / 1000;
    frameHandle = requestAnimationFrame(tick);

    return {
        setProgress: (value) => {
            targetProgress = Math.min(1, Math.max(0, value));
        },
        setPointer: (x, y, free) => {
            pointer.x = x;
            pointer.y = y;
            pointer.free = free;
            pointer.active = true;
        },
        clearPointer: () => {
            pointer.active = false;
        },
        resize,
        setRunning,
        reveal: () => {
            if (introStart < 0) {
                introStart = performance.now() / 1000;
            }
        },
        setHeroFloor: (share) => {
            // The land ends where the view meets its skyline, a fixed angle above the
            // horizontal; how far down the screen that is depends on how far up the
            // view looks. It looks up as far as it takes to put the skyline at `share`.
            const slope = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
            const wanted = HERO_SKYLINE + Math.atan((share - 0.5) * 2 * slope);

            heroLift = Math.max(0, wanted - plan.cameraAt(0).pitch);
        },
        setHeroSun: (x, y) => {
            // Looks through the opening camera at that spot and notes the direction
            const opening = plan.cameraAt(0);
            heroCamera.copy(camera);
            heroCamera.position.set(opening.x, opening.y, opening.z);
            heroCamera.rotation.set(opening.pitch + heroLift, opening.yaw, opening.roll);
            heroCamera.updateMatrixWorld();

            const direction = projected
                .set(x * 2 - 1, 1 - y * 2, 0.5)
                .unproject(heroCamera)
                .sub(heroCamera.position)
                .normalize();

            heroSun.azimuth = Math.atan2(direction.x, -direction.z);
            heroSun.elevation = Math.asin(Math.min(1, Math.max(-1, direction.y)));
        },
        paintText: paintMask,
        cellSize: () => [cellPx.x / pixelRatio, cellPx.y / pixelRatio],
        pick: (x, y) => ({ ...hitAt(x, y) }),
        turn: (index) => {
            const cover = covers[index];

            if (!cover?.back) return;

            if (cover.turned) {
                cover.turned = false;

                return;
            }

            // One review is read at a time: whichever other cover is turned goes back
            covers.forEach((other) => (other.turned = false));

            // How far in front of the camera the cover has to be held to be as
            // wide as a review reads well. It never goes further off than it stands.
            const placement = plan.placements[index];
            const depth = Math.max(-projected.copy(cover.home).applyMatrix4(camera.matrixWorldInverse).z, 0.5);
            const slope = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
            const shown = (placement.width * height) / (2 * depth * slope);
            const wanted = Math.min(READING_WIDTH, width * READING_SHARE.width, (height * READING_SHARE.height * placement.width) / placement.height);

            cover.nearer = Math.min(depth, (depth * shown) / wanted);
            // It goes back before the flight has moved on far
            cover.reach = Math.min(4, Math.max(1.5, cover.nearer * 0.5));
            cover.turnedFrom.copy(camera.position);
            cover.turned = true;
        },
        holdLens: (x, y) => {
            finger.x = x;
            finger.y = y;
            finger.held = true;
        },
        releaseLens: () => {
            finger.held = false;
        },
        destroy: () => {
            destroyed = true;
            cancelAnimationFrame(frameHandle);
            decoder.dispose();

            covers.forEach((cover) => {
                releaseFilm(cover);
                cover.texture?.dispose();
            });
            reviewPictures.forEach((picture) => picture.dispose());
            paperSheet.dispose();

            scene.traverse((object) => {
                if (object instanceof THREE.Mesh) {
                    object.geometry.dispose();
                    (object.material as THREE.Material).dispose();
                }
            });

            [skyScene, cellScene, compositeScene].forEach((passScene) => {
                passScene.traverse((object) => {
                    if (object instanceof THREE.Mesh) {
                        (object.material as THREE.Material).dispose();
                    }
                });
            });

            triangle.dispose();
            blank.dispose();
            atlasTexture.dispose();
            textTexture.dispose();
            shapeTexture.dispose();
            sceneTarget.dispose();
            cellTarget.dispose();
            renderer.dispose();
            renderer.forceContextLoss();
        },
    };
};
