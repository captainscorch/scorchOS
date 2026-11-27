<script setup lang="ts">
import { useActiveIndicator } from '@/composables/useActiveIndicator';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import StageContent from './glass/StageContent.vue';

const LENS_HEIGHT = 104;
// Room around the lens the rim may read from. Covers half of the strongest shift (120 px).
const MARGIN = 64;
// Light comes from the top left, a weaker bounce from the bottom right, as on Apple's glass.
const LIGHTS = [
    { azimuth: 225, elevation: 28, strength: 0.95 },
    { azimuth: 45, elevation: 28, strength: 0.45 },
];
const SURFACE = 7;
const SHININESS = 26;

type Mode = 'text' | 'video';

const mode = ref<Mode>('text');
const width = ref(220);
const bezel = ref(22);
const strength = ref(28);
const refraction = ref(true);
const fringe = ref(true);
const highlight = ref(true);
const showMap = ref(false);

const stage = ref<HTMLElement | null>(null);
const video = ref<HTMLVideoElement | null>(null);
const glCanvas = ref<HTMLCanvasElement | null>(null);
const modeGroup = ref<HTMLElement | null>(null);
const { indicatorStyle, animated } = useActiveIndicator(modeGroup, mode);

const x = ref(40);
const y = ref(40);

const mapUrl = ref('');
const paddedMapUrl = ref('');
const paddedShineUrl = ref('');
let mapPixels: ImageData | null = null;
const mapVersion = ref(0);
const lastBuildMs = ref(0);
const moves = ref(0);

const uid = useId();
// Safari caches filter output per id, so every new map gets a new id.
const filterId = computed(() => `glass-${uid}-${mapVersion.value}`);

/**
 * Builds two images for a pill-shaped lens.
 * The map: red and green carry the horizontal and vertical shift (128 = none),
 * blue the rim light, alpha the shape. The shine: the same rim light as white
 * with alpha, for the SVG filter to add on top.
 * Only the top-left quadrant of the shape is computed; the other three are
 * mirrored with the matching axis negated. The light is computed afterwards
 * from the full height field, in floats: a filter pass would light 8-bit
 * heights and show their steps as grain.
 */
function buildMaps(cssWidth: number, cssHeight: number, bezelWidth: number, scale: number) {
    const started = performance.now();
    const w = Math.round(cssWidth * scale);
    const h = Math.round(cssHeight * scale);
    const map = new ImageData(w, h);
    const shine = new ImageData(w, h);
    const heights = new Float32Array(w * h);
    const radius = cssHeight / 2;
    const halfW = cssWidth / 2;
    const halfH = cssHeight / 2;
    const channel = (v: number) => Math.round(128 + v * 127);

    const write = (px: number, py: number, r: number, g: number, height: number, alpha: number) => {
        const i = (py * w + px) * 4;
        map.data[i] = r;
        map.data[i + 1] = g;
        map.data[i + 3] = alpha;
        heights[py * w + px] = height;
    };

    for (let py = 0; py < Math.ceil(h / 2); py++) {
        for (let px = 0; px < Math.ceil(w / 2); px++) {
            // Signed distance to the rounded rectangle, negative inside.
            // Geometry stays in CSS pixels; only the sampling grid is finer.
            const ax = Math.abs((px + 0.5) / scale - halfW);
            const ay = Math.abs((py + 0.5) / scale - halfH);
            const qx = ax - (halfW - radius);
            const qy = ay - (halfH - radius);
            const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
            const distance = outside + Math.min(Math.max(qx, qy), 0) - radius;
            const depth = -distance;

            // Outward normal in the mirrored (positive) quadrant.
            let nx = 0;
            let ny = 0;
            if (qx > 0 && qy > 0) {
                nx = qx / outside;
                ny = qy / outside;
            } else if (qx > qy) {
                nx = 1;
            } else {
                ny = 1;
            }

            // Strongest at the rim, fading to zero where the bezel ends.
            const t = Math.min(Math.max(depth / bezelWidth, 0), 1);
            const magnitude = (1 - t) * (1 - t);
            // A rounded rim: the surface rises like a quarter circle and stays flat inside.
            const height = Math.sqrt(1 - (1 - t) * (1 - t));

            // Read from just outside the glass, so the surroundings get squeezed
            // into the rim. In the top-left quadrant the outward normal is (-nx, -ny).
            const vx = -nx * magnitude;
            const vy = -ny * magnitude;
            const alpha = Math.round(Math.min(Math.max(depth * scale + 0.5, 0), 1) * 255);

            const right = w - 1 - px;
            const bottom = h - 1 - py;
            write(px, py, channel(vx), channel(vy), height, alpha);
            write(right, py, channel(-vx), channel(vy), height, alpha);
            write(px, bottom, channel(vx), channel(-vy), height, alpha);
            write(right, bottom, channel(-vx), channel(-vy), height, alpha);
        }
    }

    // Blinn-Phong with two distant lights. The normal comes from the slope of
    // the height per CSS pixel, so the look does not change with the screen.
    const lights = LIGHTS.map((light) => {
        const [lx, ly, lz] = lightVector(light.azimuth, light.elevation);
        const length = Math.hypot(lx, ly, lz + 1);
        return { hx: lx / length, hy: ly / length, hz: (lz + 1) / length, strength: light.strength };
    });
    // The flat middle faces straight up everywhere: one value for most pixels.
    const flat = Math.round(
        Math.min(
            lights.reduce((sum, l) => sum + l.strength * Math.pow(l.hz, SHININESS), 0),
            1,
        ) * 255,
    );
    const at = (px: number, py: number) => heights[Math.min(Math.max(py, 0), h - 1) * w + Math.min(Math.max(px, 0), w - 1)];
    for (let py = 0; py < h; py++) {
        for (let px = 0; px < w; px++) {
            const i = (py * w + px) * 4;
            const alpha = map.data[i + 3];
            if (alpha === 0) continue;
            const sx = (at(px - 1, py) - at(px + 1, py)) * scale * SURFACE;
            const sy = (at(px, py - 1) - at(px, py + 1)) * scale * SURFACE;
            let value = flat;
            if (sx !== 0 || sy !== 0) {
                const length = Math.hypot(sx, sy, 1);
                let light = 0;
                for (const l of lights) {
                    const facing = Math.max((sx * l.hx + sy * l.hy + l.hz) / length, 0);
                    light += l.strength * Math.pow(facing, SHININESS);
                }
                value = Math.round(Math.min(light, 1) * 255);
            }
            map.data[i + 2] = value;
            shine.data[i] = 255;
            shine.data[i + 1] = 255;
            shine.data[i + 2] = 255;
            shine.data[i + 3] = Math.round((value * alpha) / 255);
        }
    }

    lastBuildMs.value = performance.now() - started;
    return { map, shine };
}

// The filter images carry a transparent margin, so the work box is exactly their size.
// Encoding runs async (toBlob), so a reshape never blocks the main thread on the GPU.
function encode(image: ImageData, margin: number): Promise<string> {
    const canvas = document.createElement('canvas');
    canvas.width = image.width + margin * 2;
    canvas.height = image.height + margin * 2;
    canvas.getContext('2d')?.putImageData(image, margin, margin);
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : ''), 'image/png'));
}

let buildToken = 0;
let objectUrls: string[] = [];

async function rebuild() {
    const token = ++buildToken;
    // Built at device resolution: a 1x map scaled up on a retina screen shows steps at the rim.
    const scale = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);
    const { map, shine } = buildMaps(width.value, LENS_HEIGHT, bezel.value, scale);
    mapPixels = map;
    gl.uploadMap();
    clampPosition();
    const margin = MARGIN * scale;
    const urls = await Promise.all([encode(map, 0), encode(map, margin), encode(shine, margin)]);
    // A newer shape arrived while encoding: drop this one.
    if (token !== buildToken) return urls.forEach((url) => URL.revokeObjectURL(url));
    const previous = objectUrls;
    objectUrls = urls;
    [mapUrl.value, paddedMapUrl.value, paddedShineUrl.value] = urls;
    mapVersion.value++;
    // The old images can go once the filter with the new id has taken over.
    requestAnimationFrame(() => previous.forEach((url) => URL.revokeObjectURL(url)));
}

watch([width, bezel], rebuild);

function clampPosition() {
    const el = stage.value;
    if (!el) return;
    x.value = Math.min(Math.max(x.value, 0), Math.max(el.clientWidth - width.value, 0));
    y.value = Math.min(Math.max(y.value, 0), Math.max(el.clientHeight - LENS_HEIGHT, 0));
}

function moveTo(nextX: number, nextY: number) {
    x.value = nextX;
    y.value = nextY;
    clampPosition();
    moves.value++;
}

let dragOffset: { x: number; y: number } | null = null;

function onPointerDown(event: PointerEvent) {
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    dragOffset = { x: event.clientX - x.value, y: event.clientY - y.value };
}

function onPointerMove(event: PointerEvent) {
    if (!dragOffset) return;
    moveTo(event.clientX - dragOffset.x, event.clientY - dragOffset.y);
}

function onPointerUp() {
    dragOffset = null;
}

function onKeydown(event: KeyboardEvent) {
    const step = event.shiftKey ? 24 : 8;
    const delta: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
    };
    const move = delta[event.key];
    if (!move) return;
    event.preventDefault();
    moveTo(x.value + move[0], y.value + move[1]);
}

const reset = () => {
    width.value = 220;
    bezel.value = 22;
    strength.value = 28;
    refraction.value = true;
    fringe.value = true;
    highlight.value = true;
    showMap.value = false;
    centerLens();
};

function centerLens() {
    const el = stage.value;
    if (!el) return;
    x.value = Math.round(el.clientWidth / 2 - width.value / 2);
    y.value = 56;
    clampPosition();
}

const stageSize = ref({ width: 0, height: 0 });
let observer: ResizeObserver | null = null;

/**
 * Safari won't run SVG filters on a playing <video>, so video takes a second
 * path: a WebGL canvas the size of the lens draws the refracted frame with the
 * same map, same formula and same light. Outside the lens the video plays untouched.
 */
const VERTEX = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
    vUv = vec2(aPosition.x * 0.5 + 0.5, 0.5 - aPosition.y * 0.5);
    gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uVideo;
uniform sampler2D uMap;
uniform vec4 uLens;      // x, y, width, height in CSS px
uniform vec4 uCover;     // offset x, y and drawn width, height of the video (object-fit: cover)
uniform vec3 uFactors;   // per-channel share of the shift, for the colour fringe
uniform float uScale;
uniform float uShine;

vec3 frameAt(vec2 stagePx) {
    return texture2D(uVideo, clamp((stagePx - uCover.xy) / uCover.zw, 0.0, 1.0)).rgb;
}

void main() {
    vec4 map = texture2D(uMap, vUv);
    if (map.a < 0.004) discard;

    // The same rule as feDisplacementMap: read from p + scale * (channel - 0.5).
    vec2 here = uLens.xy + vUv * uLens.zw;
    vec2 shift = (map.rg - 0.5) * uScale;
    vec3 colour = vec3(
        frameAt(here + shift * uFactors.r).r,
        frameAt(here + shift * uFactors.g).g,
        frameAt(here + shift * uFactors.b).b
    );

    // The rim light was computed with the map and sits in blue.
    float shine = uShine * map.b;

    gl_FragColor = vec4(min(colour + shine, 1.0), 1.0) * map.a;
}`;

function lightVector(azimuth: number, elevation: number): [number, number, number] {
    const a = (azimuth * Math.PI) / 180;
    const e = (elevation * Math.PI) / 180;
    return [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)];
}

const gl = (() => {
    let context: WebGLRenderingContext | null = null;
    let program: WebGLProgram | null = null;
    let videoTexture: WebGLTexture | null = null;
    let mapTexture: WebGLTexture | null = null;
    let frame = 0;
    const uniforms: Record<string, WebGLUniformLocation | null> = {};

    function compile(type: number, source: string) {
        const shader = context!.createShader(type)!;
        context!.shaderSource(shader, source);
        context!.compileShader(shader);
        if (!context!.getShaderParameter(shader, context!.COMPILE_STATUS)) {
            throw new Error(context!.getShaderInfoLog(shader) ?? 'Shader failed to compile');
        }
        return shader;
    }

    function texture() {
        const handle = context!.createTexture();
        context!.bindTexture(context!.TEXTURE_2D, handle);
        context!.texParameteri(context!.TEXTURE_2D, context!.TEXTURE_WRAP_S, context!.CLAMP_TO_EDGE);
        context!.texParameteri(context!.TEXTURE_2D, context!.TEXTURE_WRAP_T, context!.CLAMP_TO_EDGE);
        context!.texParameteri(context!.TEXTURE_2D, context!.TEXTURE_MIN_FILTER, context!.LINEAR);
        context!.texParameteri(context!.TEXTURE_2D, context!.TEXTURE_MAG_FILTER, context!.LINEAR);
        return handle;
    }

    function init() {
        if (context || !glCanvas.value) return !!context;
        context = glCanvas.value.getContext('webgl', { premultipliedAlpha: true, alpha: true });
        if (!context) return false;
        program = context.createProgram()!;
        context.attachShader(program, compile(context.VERTEX_SHADER, VERTEX));
        context.attachShader(program, compile(context.FRAGMENT_SHADER, FRAGMENT));
        context.linkProgram(program);
        context.useProgram(program);

        const quad = context.createBuffer();
        context.bindBuffer(context.ARRAY_BUFFER, quad);
        context.bufferData(context.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), context.STATIC_DRAW);
        const position = context.getAttribLocation(program, 'aPosition');
        context.enableVertexAttribArray(position);
        context.vertexAttribPointer(position, 2, context.FLOAT, false, 0, 0);

        for (const name of ['uVideo', 'uMap', 'uLens', 'uCover', 'uFactors', 'uScale', 'uShine']) {
            uniforms[name] = context.getUniformLocation(program, name);
        }
        videoTexture = texture();
        mapTexture = texture();
        context.uniform1i(uniforms.uVideo, 0);
        context.uniform1i(uniforms.uMap, 1);
        uploadMap();
        return true;
    }

    function uploadMap() {
        if (!context || !mapPixels) return;
        context.activeTexture(context.TEXTURE1);
        context.bindTexture(context.TEXTURE_2D, mapTexture);
        // The map stores plain values, not colours: no premultiplying on upload.
        context.pixelStorei(context.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        context.texImage2D(context.TEXTURE_2D, 0, context.RGBA, context.RGBA, context.UNSIGNED_BYTE, mapPixels);
    }

    function draw() {
        const el = video.value;
        const canvas = glCanvas.value;
        const area = stage.value;
        if (!context || !el || !canvas || !area || el.readyState < 2) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const pixelWidth = Math.round(width.value * dpr);
        const pixelHeight = Math.round(LENS_HEIGHT * dpr);
        if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
            canvas.width = pixelWidth;
            canvas.height = pixelHeight;
        }
        context.viewport(0, 0, pixelWidth, pixelHeight);

        context.activeTexture(context.TEXTURE0);
        context.bindTexture(context.TEXTURE_2D, videoTexture);
        context.texImage2D(context.TEXTURE_2D, 0, context.RGBA, context.RGBA, context.UNSIGNED_BYTE, el);

        // object-fit: cover, so the canvas lines up with the <video> underneath.
        const cover = Math.max(area.clientWidth / el.videoWidth, area.clientHeight / el.videoHeight);
        const drawnWidth = el.videoWidth * cover;
        const drawnHeight = el.videoHeight * cover;
        const factors = fringe.value ? channels.map((c) => c.factor) : [1, 1, 1];

        context.uniform4f(uniforms.uLens, x.value, y.value, width.value, LENS_HEIGHT);
        context.uniform4f(uniforms.uCover, (area.clientWidth - drawnWidth) / 2, (area.clientHeight - drawnHeight) / 2, drawnWidth, drawnHeight);
        context.uniform3f(uniforms.uFactors, factors[0], factors[1], factors[2]);
        context.uniform1f(uniforms.uScale, refraction.value ? strength.value : 0);
        context.uniform1f(uniforms.uShine, highlight.value ? 1 : 0);

        context.clearColor(0, 0, 0, 0);
        context.clear(context.COLOR_BUFFER_BIT);
        context.drawArrays(context.TRIANGLE_STRIP, 0, 4);
    }

    function loop() {
        draw();
        frame = requestAnimationFrame(loop);
    }

    function start() {
        if (!init()) return;
        cancelAnimationFrame(frame);
        loop();
    }

    function stop() {
        cancelAnimationFrame(frame);
    }

    return { start, stop, uploadMap };
})();

const webglFailed = ref(false);

watch(mode, async (next) => {
    await nextTick();
    if (next === 'video') {
        video.value?.play().catch(() => {});
        try {
            gl.start();
        } catch (error) {
            console.error(error);
            webglFailed.value = true;
        }
    } else {
        gl.stop();
        video.value?.pause();
    }
});

onBeforeUnmount(() => {
    observer?.disconnect();
    gl.stop();
    objectUrls.forEach((url) => URL.revokeObjectURL(url));
});

onMounted(() => {
    rebuild();
    const el = stage.value;
    if (el) {
        observer = new ResizeObserver(() => {
            stageSize.value = { width: el.clientWidth, height: el.clientHeight };
            clampPosition();
        });
        observer.observe(el);
        stageSize.value = { width: el.clientWidth, height: el.clientHeight };
        centerLens();
    }
});

// Channel splits for the colour fringe: red bends most, blue least.
const channels = [
    { key: 'r', factor: 1, matrix: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0' },
    { key: 'g', factor: 0.98, matrix: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0' },
    { key: 'b', factor: 0.96, matrix: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0' },
];

// The filter sits on a stage-sized copy of the content. No primitive gets an x or y: Safari
// counts user-space x/y from the document, Chrome and Firefox from the element. Instead,
// feOffset moves the content under the lens into a small box at the origin, all the work
// happens in that box, and a second feOffset puts the result back. Distances mean the same
// in every engine, and the filter only ever computes a lens-sized area.
const workBox = computed(() => ({ width: width.value + MARGIN * 2, height: LENS_HEIGHT + MARGIN * 2 }));
const toOrigin = computed(() => ({ dx: MARGIN - x.value, dy: MARGIN - y.value, ...workBox.value }));
const backToLens = computed(() => ({
    dx: x.value - MARGIN,
    dy: y.value - MARGIN,
    width: stageSize.value.width,
    height: stageSize.value.height,
}));
const renderer = computed(() => (mode.value === 'video' ? 'WebGL' : 'SVG filter'));
</script>

<template>
    <div class="interactive-demo overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50 dark:border-white/10 dark:bg-neutral-900">
        <svg class="pointer-events-none absolute h-0 w-0" aria-hidden="true">
            <filter :id="filterId" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1">
                <!-- Work box at the origin: the map, and the content that sits under the lens. -->
                <feFlood v-bind="workBox" flood-color="rgb(128, 128, 128)" result="neutral" />
                <feImage v-bind="workBox" :href="paddedMapUrl" preserveAspectRatio="none" result="lens" />
                <feComposite in="lens" in2="neutral" operator="over" result="map" />
                <feOffset in="SourceGraphic" v-bind="toOrigin" result="under-lens" />

                <template v-if="refraction && fringe">
                    <template v-for="channel in channels" :key="channel.key">
                        <feDisplacementMap
                            in="under-lens"
                            in2="map"
                            :scale="strength * channel.factor"
                            xChannelSelector="R"
                            yChannelSelector="G"
                            :result="`shift-${channel.key}`"
                        />
                        <feColorMatrix :in="`shift-${channel.key}`" type="matrix" :values="channel.matrix" :result="`only-${channel.key}`" />
                    </template>
                    <feComposite in="only-r" in2="only-g" operator="arithmetic" k2="1" k3="1" result="rg" />
                    <feComposite in="rg" in2="only-b" operator="arithmetic" k2="1" k3="1" result="glass" />
                </template>
                <feDisplacementMap
                    v-else
                    in="under-lens"
                    in2="map"
                    :scale="refraction ? strength : 0"
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="glass"
                />
                <!-- Only the pill shape is drawn; the untouched page shows around it. -->
                <feComposite in="glass" in2="lens" operator="in" result="clipped" />

                <!-- The highlight: the rim light computed with the map, added on top. -->
                <template v-if="highlight">
                    <feImage v-bind="workBox" :href="paddedShineUrl" preserveAspectRatio="none" result="shine" />
                    <feComposite in="clipped" in2="shine" operator="arithmetic" k2="1" k3="1" result="lit" />
                </template>

                <feOffset :in="highlight ? 'lit' : 'clipped'" v-bind="backToLens" />
            </filter>
        </svg>

        <!-- Preview Area -->
        <div ref="stage" class="relative h-[300px] touch-none overflow-hidden select-none md:h-[320px]">
            <template v-if="mode === 'text'">
                <StageContent />
                <!-- A copy of the content: the filter keeps only the lens, everything else stays transparent. -->
                <div
                    v-if="paddedMapUrl"
                    class="pointer-events-none absolute inset-0"
                    aria-hidden="true"
                    inert
                    :style="{ filter: `url(#${filterId})` }"
                >
                    <StageContent />
                </div>
            </template>

            <template v-else>
                <video
                    ref="video"
                    class="absolute inset-0 h-full w-full object-cover"
                    src="/video/showreel-loop.mp4"
                    poster="/video/showreel-loop-poster.webp"
                    muted
                    loop
                    playsinline
                    autoplay
                    preload="auto"
                />
                <canvas
                    ref="glCanvas"
                    class="pointer-events-none absolute top-0 left-0"
                    :style="{ width: `${width}px`, height: `${LENS_HEIGHT}px`, transform: `translate(${x}px, ${y}px)` }"
                />
                <p v-if="webglFailed" class="absolute bottom-3 left-4 rounded-md bg-black/60 px-2 py-1 font-mono text-[11px] text-white">
                    WebGL is not available in this browser.
                </p>
            </template>

            <div
                class="glass-lens absolute top-0 left-0 cursor-grab outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:cursor-grabbing"
                :style="{
                    width: `${width}px`,
                    height: `${LENS_HEIGHT}px`,
                    borderRadius: `${LENS_HEIGHT / 2}px`,
                    transform: `translate(${x}px, ${y}px)`,
                    backgroundImage: showMap && mapUrl ? `url(${mapUrl})` : undefined,
                }"
                tabindex="0"
                role="slider"
                aria-label="Glass lens, use the arrow keys to move it"
                :aria-valuetext="`${Math.round(x)} px from the left, ${Math.round(y)} px from the top`"
                @pointerdown="onPointerDown"
                @pointermove="onPointerMove"
                @pointerup="onPointerUp"
                @pointercancel="onPointerUp"
                @keydown="onKeydown"
            />
        </div>

        <!-- Controls -->
        <div class="border-t border-neutral-200 bg-white p-6 dark:border-white/10 dark:bg-neutral-950">
            <div
                ref="modeGroup"
                role="radiogroup"
                aria-label="Content behind the glass"
                class="relative mb-6 inline-flex rounded-full border border-neutral-200 bg-neutral-100 p-1 dark:border-white/10 dark:bg-neutral-900"
            >
                <span
                    aria-hidden="true"
                    class="pointer-events-none absolute top-0 left-0 rounded-full bg-neutral-900 shadow-sm dark:bg-white"
                    :class="animated && 'transition-[transform,width,opacity] duration-500 ease-spring motion-reduce:transition-none'"
                    :style="indicatorStyle"
                />
                <button
                    v-for="option in [
                        { value: 'text', label: 'Text · SVG filter' },
                        { value: 'video', label: 'Video · WebGL' },
                    ] as const"
                    :key="option.value"
                    type="button"
                    role="radio"
                    :aria-checked="mode === option.value"
                    :data-active="mode === option.value"
                    class="relative cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors duration-300"
                    :class="
                        mode === option.value
                            ? 'text-white dark:text-black'
                            : 'text-neutral-500 hover:text-neutral-900 dark:text-white/50 dark:hover:text-white'
                    "
                    @click="mode = option.value"
                >
                    {{ option.label }}
                </button>
            </div>

            <div class="grid gap-6 md:grid-cols-3">
                <div>
                    <div class="mb-2 flex items-center justify-between">
                        <label class="text-xs font-medium text-neutral-600 dark:text-neutral-400" :for="`${uid}-strength`">Strength</label>
                        <span class="font-mono text-xs text-neutral-500 tabular-nums">{{ strength }} px</span>
                    </div>
                    <input
                        :id="`${uid}-strength`"
                        v-model.number="strength"
                        type="range"
                        min="0"
                        max="120"
                        class="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-neutral-200 accent-neutral-900 dark:bg-neutral-700 dark:accent-white"
                    />
                </div>
                <div>
                    <div class="mb-2 flex items-center justify-between">
                        <label class="text-xs font-medium text-neutral-600 dark:text-neutral-400" :for="`${uid}-bezel`">Bezel</label>
                        <span class="font-mono text-xs text-neutral-500 tabular-nums">{{ bezel }} px</span>
                    </div>
                    <input
                        :id="`${uid}-bezel`"
                        v-model.number="bezel"
                        type="range"
                        min="6"
                        max="52"
                        class="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-neutral-200 accent-neutral-900 dark:bg-neutral-700 dark:accent-white"
                    />
                </div>
                <div>
                    <div class="mb-2 flex items-center justify-between">
                        <label class="text-xs font-medium text-neutral-600 dark:text-neutral-400" :for="`${uid}-width`">Width</label>
                        <span class="font-mono text-xs text-neutral-500 tabular-nums">{{ width }} px</span>
                    </div>
                    <input
                        :id="`${uid}-width`"
                        v-model.number="width"
                        type="range"
                        :min="LENS_HEIGHT"
                        max="320"
                        class="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-neutral-200 accent-neutral-900 dark:bg-neutral-700 dark:accent-white"
                    />
                </div>
            </div>

            <div class="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                <label class="demo-toggle">
                    <input v-model="refraction" type="checkbox" />
                    Refraction
                </label>
                <label class="demo-toggle">
                    <input v-model="fringe" type="checkbox" />
                    Colour fringe
                </label>
                <label class="demo-toggle">
                    <input v-model="highlight" type="checkbox" />
                    Highlight
                </label>
                <label class="demo-toggle">
                    <input v-model="showMap" type="checkbox" />
                    Show map
                </label>
                <button
                    @click="reset"
                    class="ml-auto shrink-0 rounded-lg border border-neutral-200 px-4 py-2 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-100 dark:border-white/10 dark:text-neutral-400 dark:hover:bg-white/5"
                >
                    Reset
                </button>
            </div>

            <!-- Cost Display -->
            <div class="mt-6 grid grid-cols-2 gap-x-2 gap-y-4 rounded-lg bg-neutral-100 p-4 font-mono text-xs md:grid-cols-4 dark:bg-neutral-900">
                <div class="flex flex-col gap-1">
                    <span class="text-neutral-500">renderer</span>
                    <span class="text-neutral-900 dark:text-white">{{ renderer }}</span>
                </div>
                <div class="flex flex-col gap-1">
                    <span class="text-neutral-500">moves</span>
                    <span class="text-neutral-900 tabular-nums dark:text-white">{{ moves }}</span>
                </div>
                <div class="flex flex-col gap-1">
                    <span class="text-neutral-500">map rebuilds</span>
                    <span class="text-emerald-600 tabular-nums dark:text-emerald-400">{{ mapVersion }}</span>
                </div>
                <div class="flex flex-col gap-1">
                    <span class="text-neutral-500">last rebuild</span>
                    <span class="text-neutral-900 tabular-nums dark:text-white">{{ lastBuildMs.toFixed(1) }} ms</span>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
/* The light comes from the filter or the shader; the element only adds a hairline and a shadow. */
.glass-lens {
    background-size: 100% 100%;
    box-shadow:
        0 12px 32px -10px rgb(0 0 0 / 0.35),
        0 0 0 1px rgb(0 0 0 / 0.08);
}

.demo-toggle {
    display: flex;
    cursor: pointer;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.75rem;
    font-weight: 500;
    color: rgb(82 82 82);
}

.dark .demo-toggle {
    color: rgb(163 163 163);
}

.demo-toggle input {
    width: 0.875rem;
    height: 0.875rem;
    cursor: pointer;
    accent-color: currentColor;
}

input[type='range']::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: currentColor;
    cursor: pointer;
}

input[type='range']::-moz-range-thumb {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: currentColor;
    cursor: pointer;
    border: none;
}
</style>
