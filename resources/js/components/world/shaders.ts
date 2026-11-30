/**
 * GLSL for the scroll world. The scene is drawn in plain colours first, then a
 * second pass turns it into glyphs. All colours are display-referred sRGB, so
 * what a shader writes is what the screen shows.
 *
 * The scene has two outputs. The first is the picture. The second says what
 * the picture shows there. For a cover: red is how far it is decrypted, green
 * is the height within the cover, alpha is how much of the pixel it fills. Only
 * covers write those, so only covers turn from glyphs into a photograph as the
 * flight reaches them. Blue marks the sun and its rings: a cell that shows any
 * of it prints the sun and nothing of the land behind it.
 *
 * The alpha of the picture carries the flight path, as one minus its strength:
 * the land writes it, and whatever is laid over the land takes it away again by
 * as much as it covers. The path is no part of the picture the glyphs are made
 * from; the last pass draws it as a line over the print.
 *
 * The pointer carries a lens without an edge: towards its middle the glyphs
 * thin out, cell by cell, and the picture they stand for shows through.
 */

/** Second output of every scene shader that is not a cover. */
const NO_COVER = /* glsl */ `
layout(location = 1) out highp vec4 outMeta;
`;

/**
 * The lens around the pointer: centre in buffer pixels from the bottom left,
 * radius, and how far it is open. It has no edge: its strength is 1 in the
 * middle and falls to 0 at the radius.
 */
const LENS = /* glsl */ `
uniform vec4 uLens;

float lensAt(vec2 pixel) {
    return (1.0 - smoothstep(0.0, uLens.z, distance(pixel, uLens.xy))) * step(0.5, uLens.z);
}
`;

/** Night spreads as a circle around the setting sun, in screen space. */
const NIGHT_MASK = /* glsl */ `
uniform vec4 uWipe;
uniform vec2 uNight;
uniform float uAspect;

float nightAt(vec2 uv) {
    vec2 offset = (uv - uWipe.xy) * vec2(uAspect, 1.0);
    float inside = 1.0 - smoothstep(uWipe.z - uWipe.w, uWipe.z, length(offset));

    return mix(uNight.x, uNight.y, inside);
}
`;

const NOISE = /* glsl */ `
float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);

    return fract(p.x * p.y);
}

float hash31(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + 33.33);

    return fract((p.x + p.y) * p.z);
}

float valueNoise(vec2 p) {
    vec2 cell = floor(p);
    vec2 local = fract(p);
    vec2 blend = local * local * (3.0 - 2.0 * local);

    return mix(
        mix(hash21(cell), hash21(cell + vec2(1.0, 0.0)), blend.x),
        mix(hash21(cell + vec2(0.0, 1.0)), hash21(cell + vec2(1.0, 1.0)), blend.x),
        blend.y
    );
}

// Five octaves of value noise. The footprint says how much of the first
// octave's lattice one sample stands for. An octave finer than that cannot be
// drawn, only flicker, so it fades to its mean and the level of the rest stays.
float fbm(vec2 p, float footprint) {
    float amplitude = 0.5;
    float frequency = 1.0;
    float sum = 0.0;

    for (int octave = 0; octave < 5; octave++) {
        float kept = 1.0 - smoothstep(0.2, 0.5, footprint * frequency);

        sum += amplitude * mix(0.5, valueNoise(p), kept);
        p = p * 2.03 + 17.1;
        frequency *= 2.03;
        amplitude *= 0.5;
    }

    return sum;
}
`;

/**
 * The valley the flight follows. route.ts carries the same centre line. The
 * footprint is the size, in world units, of what one sample stands for: a cell
 * of the mesh in the vertex shader, a pixel in the fragment shader. The mesh
 * then carries no bumps it is too coarse to shape, and lines stay smooth in the
 * distance instead of fraying.
 */
const TERRAIN = /* glsl */ `
float pathX(float z) {
    return sin(z * 0.021) * 9.0 + sin(z * 0.0067 + 1.3) * 14.0;
}

float terrainHeight(vec2 p, float footprint) {
    float fromPath = abs(p.x - pathX(p.y));
    float walls = smoothstep(8.0, 58.0, fromPath);
    float relief = fbm(p * 0.017, footprint * 0.017);
    float ridges = 1.0 - abs(2.0 * fbm(p * 0.031 + 40.0, footprint * 0.031) - 1.0);

    return walls * (relief * 34.0 + ridges * 9.0 + 1.5) + walls * walls * 10.0;
}
`;

/** A flat sun and three thin echoes around it, like a chart symbol. */
const SUN = /* glsl */ `
uniform vec3 uSunDirection;
uniform float uSunSize;
uniform float uSunHorizon;
uniform vec3 uSun;

float sunAngle(vec3 direction) {
    return acos(clamp(dot(direction, uSunDirection), -1.0, 1.0));
}

// Where the sun is allowed to show: everywhere on the opening screen, above the horizon afterwards
float sunRise(vec3 direction) {
    return mix(1.0, smoothstep(-0.002, 0.004, direction.y), uSunHorizon);
}

float sunAt(vec3 direction) {
    float angle = sunAngle(direction);
    float disc = 1.0 - smoothstep(uSunSize - 0.003, uSunSize, angle);
    float rings = 0.0;
    rings += (1.0 - smoothstep(0.0, 0.0035, abs(angle - uSunSize * 1.42))) * 0.6;
    rings += (1.0 - smoothstep(0.0, 0.003, abs(angle - uSunSize * 1.9))) * 0.38;
    rings += (1.0 - smoothstep(0.0, 0.0025, abs(angle - uSunSize * 2.5))) * 0.22;

    return max(disc, rings) * sunRise(direction);
}

// The same symbol as the picture shows it, where the lens lets it through: the
// disc with an edge one pixel soft, the echoes as pen strokes. The mark above
// stays soft, because the glyphs are picked from how much of it a cell holds.
float sunStroke(float angle, float radius, float soft) {
    float reach = max(0.00066, soft * 0.6);

    return clamp((reach - abs(angle - radius)) / soft + 0.5, 0.0, 1.0);
}

float sunPrinted(vec3 direction) {
    float angle = sunAngle(direction);
    float soft = max(fwidth(angle), 1e-5);
    float disc = clamp((uSunSize - angle) / soft + 0.5, 0.0, 1.0);
    float rings = sunStroke(angle, uSunSize * 1.42, soft) * 0.6;
    rings = max(rings, sunStroke(angle, uSunSize * 1.9, soft) * 0.38);
    rings = max(rings, sunStroke(angle, uSunSize * 2.5, soft) * 0.22);

    return max(disc, rings) * sunRise(direction);
}
`;

/** A photograph prints in from its top edge, row by row, as its cover is decrypted. */
const REVEAL = /* glsl */ `
float revealOf(vec2 cover, float seed) {
    float threshold = mix(seed, 1.0 - cover.y, 0.84) * 0.72;

    return smoothstep(threshold, threshold + 0.28, cover.x);
}
`;

export const FULLSCREEN_VERTEX = /* glsl */ `
precision highp float;

in vec3 position;
out vec2 vUv;

void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const SKY_FRAGMENT = /* glsl */ `
precision highp float;

in vec2 vUv;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outMeta;

uniform mat4 uInverseProjection;
uniform mat4 uCameraWorld;
uniform float uTime;
uniform float uAfterglow;
uniform vec3 uPaperDay;
uniform vec3 uPaperNight;
uniform vec3 uStar;
uniform vec3 uGlow;

${NIGHT_MASK}
${NOISE}
${SUN}

float stars(vec3 direction) {
    vec3 grid = direction * 74.0;
    vec3 cell = floor(grid);
    vec3 local = fract(grid) - 0.5;
    float seed = hash31(cell);
    vec3 offset = vec3(hash31(cell + 3.1), hash31(cell + 7.7), hash31(cell + 11.3)) - 0.5;
    float size = mix(0.1, 0.27, pow(seed, 4.0));
    float star = 1.0 - smoothstep(size * 0.45, size, length(local - offset * 0.5));
    float twinkle = 0.78 + 0.22 * sin(uTime * (0.5 + seed * 1.2) + seed * 40.0);

    return star * step(0.72, hash31(cell + 1.7)) * twinkle * mix(0.6, 1.0, seed);
}

// One shooting star at a time: it crosses a stretch of sky in about a second,
// then the sky is quiet for the rest of the cycle.
float meteor(vec3 direction) {
    float cycle = uTime / 11.0;
    float seed = floor(cycle);
    float life = fract(cycle) * 11.0 / 1.1;

    if (life > 1.0) return 0.0;

    float heading = (hash21(vec2(seed, 3.7)) - 0.5) * 2.4;
    vec3 start = normalize(vec3(sin(heading), 0.42 + 0.3 * hash21(vec2(seed, 9.1)), -cos(heading)));
    vec3 travel = normalize(vec3(cos(heading) * 0.8, -0.38, sin(heading) * 0.8));
    vec3 head = normalize(start + travel * life * 0.32);

    // Distance from the trail behind the head, fading towards its end
    vec3 toPoint = direction - head;
    float along = clamp(dot(toPoint, -travel), 0.0, 0.11);
    float across = length(toPoint + travel * along);
    float trail = (1.0 - smoothstep(0.0012, 0.004, across)) * (1.0 - along / 0.11);

    return trail * sin(3.14159 * life);
}

void main() {
    vec4 view = uInverseProjection * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
    vec3 direction = normalize((uCameraWorld * vec4(view.xyz / view.w, 0.0)).xyz);
    float night = nightAt(vUv);
    float aboveHorizon = smoothstep(-0.002, 0.004, direction.y);

    // Day: paper and the sun
    float sun = sunAt(direction);
    vec3 day = mix(uPaperDay, uSun, sunPrinted(direction));

    // Night: stars, and a thin band of light where the sun went down
    float azimuth = dot(normalize(direction.xz), normalize(uSunDirection.xz)) * 0.5 + 0.5;
    float band = exp(-abs(direction.y) * 52.0) * pow(azimuth, 6.0) * uAfterglow;
    vec3 dark = uPaperNight + uStar * max(stars(direction), meteor(direction)) * aboveHorizon + uGlow * band;

    outColor = vec4(mix(day, dark, night), 1.0);
    outMeta = vec4(0.0, 0.0, sun * (1.0 - night), 0.0);
}
`;

export const TERRAIN_VERTEX = /* glsl */ `
uniform vec2 uOrigin;
uniform float uMeshStep;

varying vec3 vWorld;

${NOISE}
${TERRAIN}

void main() {
    vec3 world = position;
    world.xz += uOrigin;
    world.y = terrainHeight(world.xz, uMeshStep);
    vWorld = world;

    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

export const TERRAIN_FRAGMENT = /* glsl */ `
${NO_COVER}
uniform vec2 uViewport;
uniform vec3 uCamera;
uniform vec3 uPaperDay;
uniform vec3 uPaperNight;
uniform vec3 uInkDay;
uniform vec3 uInkNight;
uniform float uFogDistance;
uniform float uPixelAngle;

varying vec3 vWorld;

${NIGHT_MASK}
${NOISE}
${TERRAIN}
${SUN}
${LENS}

// A contour line. The spread is how far the value moves from one pixel to the
// next on the smooth surface and sets the width of the stroke; the density is
// the same on the facet that is really on screen and decides whether lines
// still have room there.
float lineAt(float value, float spread, float density, float width) {
    float fromLine = abs(fract(value - 0.5) - 0.5) / max(spread, 1e-5);
    // Lines closer than two pixels would only shimmer, so they fade into tone
    float crowding = 1.0 - smoothstep(0.22, 0.5, density);

    return (1.0 - smoothstep(width - 0.6, width + 0.6, fromLine)) * crowding;
}

// The same line as a pen draws it: so many pixels to either side of its
// middle, with an edge one pixel soft. Its width is measured on the screen
// itself, facet by facet, so it is the same pen everywhere; where the lines
// would stand closer than three pixels they are left out.
float penAt(float value, float reach) {
    float pixel = max(fwidth(value), 1e-5);
    float fromLine = abs(fract(value - 0.5) - 0.5) / pixel;

    return clamp(reach + 0.5 - fromLine, 0.0, 1.0) * (1.0 - smoothstep(0.2, 0.42, pixel));
}

// Half the width of the flight path, in pixels: a little heavier close to the camera
float reachOfPath(float pixel) {
    return clamp(0.035 / pixel, 0.7, 1.3);
}

void main() {
    float night = nightAt(gl_FragCoord.xy / uViewport);
    vec3 fromCamera = vWorld - uCamera;
    float distanceToCamera = length(fromCamera);
    vec3 towards = fromCamera / distanceToCamera;

    // What a pixel covers out there: its width at that distance, and far more of
    // the ground where the view only grazes it
    float pixelWidth = distanceToCamera * uPixelAngle;
    float height = terrainHeight(vWorld.xz, pixelWidth / max(abs(towards.y), 0.08));

    // The slope of the land itself. The mesh is made of flat triangles, and
    // anything measured straight from the screen changes at every one of their
    // edges, which drew seams into steep faces. The slope is the same on both
    // sides of an edge, so it is solved from what the screen offers, and the
    // rest is worked out on the smooth surface it describes.
    vec2 alongX = dFdx(vWorld.xz);
    vec2 alongY = dFdy(vWorld.xz);
    vec2 rise = vec2(dFdx(height), dFdy(height));
    float area = alongX.x * alongY.y - alongX.y * alongY.x;
    vec2 gradient = abs(area) > 1e-10 ? vec2(rise.x * alongY.y - rise.y * alongX.y, rise.y * alongX.x - rise.x * alongY.x) / area : vec2(0.0);
    vec3 normal = normalize(vec3(-gradient.x, 1.0, -gradient.y));

    // How far the height moves from one pixel to the next on that surface
    vec3 right = normalize(cross(towards, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(right, towards);
    float turned = dot(towards, normal);
    float facing = min(turned, -0.02);
    float spread = pixelWidth * (abs(right.y - towards.y * dot(right, normal) / facing) + abs(up.y - towards.y * dot(up, normal) / facing));
    // Where the view only grazes the land, or the smooth surface has already turned
    // away behind an edge of the mesh, a line cannot be drawn truthfully: it would
    // smear into a wedge. There the lines step back into tone.
    float grazing = smoothstep(-0.16, -0.04, turned);

    float slope = smoothstep(0.03, 0.4, 1.0 - normal.y);
    // Lit from the side of the sun, whatever its height, so the relief keeps its shape at dusk
    float light = clamp(dot(normal, normalize(vec3(uSunDirection.x, 0.45, uSunDirection.z))) * 0.5 + 0.5, 0.0, 1.0);

    // The mesh stands in for the surface with flat facets. Where a facet is seen
    // nearly edge-on, the lines on it are squeezed into a hatched wedge, however
    // well spaced they would be on the real slope. What the screen shows there
    // counts: such a facet is drawn in tone, without lines.
    float density = max(spread, fwidth(height));

    float minor = lineAt(height / 2.0, spread / 2.0, density / 2.0, 1.25);
    float major = lineAt(height / 10.0, spread / 10.0, density / 10.0, 2.5);
    float contour = max(minor * 0.7, major) * smoothstep(0.35, 1.6, height) * (1.0 - grazing);
    // The tone that stands in for lines too dense to draw follows the smooth surface,
    // so a facet that only lost its lines is not also printed darker than its slope
    float crowded = max(smoothstep(0.22, 0.5, spread / 2.0), grazing * 0.6) * smoothstep(0.35, 1.6, height);

    // The lines above are as heavy as the glyphs need them: a glyph is picked by
    // how much ink a cell holds. Seen as they are, under the lens, they were
    // smears. There the land is drawn the way the flight path is: in fine lines
    // that run along the valley, each a set distance from the path, rising and
    // falling with the ground they cross, and the relief as a soft shade from
    // the side of the sun. Lines of equal distance stay whole on a mesh of flat
    // facets, where lines of equal height break at every edge. The tone that
    // stands in for crowded lines has no place there: the pen leaves those out.
    // The change is done before the lens lets the picture through.
    float shown = smoothstep(0.0, 0.22, lensAt(gl_FragCoord.xy));
    float acrossPath = vWorld.x - pathX(vWorld.z);
    float fine = penAt(abs(acrossPath) / 6.0, 0.5) * 0.5 * smoothstep(0.35, 1.6, height);

    float mark = mix(contour, fine, shown);
    float shade = mix(1.0, 0.55, shown);
    float filled = crowded * (1.0 - shown);

    vec3 dayTone = uPaperDay * (1.0 - 0.62 * pow(1.0 - light, 1.6) * slope * shade - 0.22 * filled);
    vec3 day = mix(dayTone, uInkDay, mark);

    float lift = smoothstep(0.0, 36.0, height);
    vec3 nightTone = uPaperNight + uInkNight * (0.22 * pow(light, 1.6) * slope * shade + 0.16 * filled);
    vec3 dark = mix(nightTone, uInkNight * (0.62 + 0.38 * lift), mark);

    float fog = 1.0 - exp(-pow(distanceToCamera / uFogDistance, 2.2));
    vec3 sky = mix(uPaperDay, uPaperNight, night);

    // The hills are drawn in thin lines on paper, so a sun behind them would only
    // look cut off. It is stamped over the land instead, the way a map prints a
    // symbol. The land stays where it is; the mark tells the glyph pass that the
    // sun is in front (see the cell shader).
    float sun = sunAt(towards) * (1.0 - night);

    // The flight path, dashed along the valley floor. It is a line and should
    // read as one however far it runs, so it is kept out of the picture the
    // glyphs are made from and handed on as a mask (see the last pass). It keeps
    // the width of a pen stroke on screen, and its dashes end as cleanly as its
    // sides; where they get too small to draw, they run together into a line of
    // their average weight.
    float pathPixel = max(fwidth(acrossPath), 1e-5);
    float stroke = clamp(reachOfPath(pathPixel) + 0.5 - abs(acrossPath) / pathPixel, 0.0, 1.0);
    float along = vWorld.z / 4.0;
    float alongPixel = max(fwidth(along), 1e-5);
    float dashes = clamp((0.21 - abs(fract(along + 0.29) - 0.5)) / alongPixel + 0.5, 0.0, 1.0);
    dashes = mix(dashes, 0.42, smoothstep(0.12, 0.35, alongPixel));
    float path = stroke * dashes * (1.0 - fog) * (1.0 - sun);

    gl_FragColor = vec4(mix(mix(mix(day, dark, night), sky, fog), uSun, sunPrinted(towards) * (1.0 - night)), 1.0 - path);
    outMeta = vec4(0.0, 0.0, sun, 0.0);
}
`;

/** Shared by covers and their tethers: both fade with distance. */
const HAZE = /* glsl */ `
uniform vec3 uCamera;
uniform float uFogDistance;
uniform float uPresence;

varying vec3 vWorld;

// A far cover thins out instead of turning into a pale board that hides the sun
float presenceAt() {
    float distanceToCamera = length(vWorld - uCamera);

    return exp(-pow(distanceToCamera / (uFogDistance * 1.25), 2.2)) * uPresence;
}
`;

export const COVER_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;

void main() {
    vUv = uv;

    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;

    gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const COVER_FRAGMENT = /* glsl */ `
${NO_COVER}
uniform sampler2D uMap;
uniform float uLoaded;
uniform float uResolve;
uniform float uNightOnly;
uniform vec3 uTint;
uniform vec2 uSize;
uniform vec2 uViewport;

varying vec2 vUv;

${HAZE}
${LENS}
${NIGHT_MASK}

void main() {
    vec3 image = mix(uTint * (0.5 + 0.5 * vUv.y), texture2D(uMap, vec2(vUv.x, 1.0 - vUv.y)).rgb, uLoaded);

    // Rounded corners, like every card on the site, with an edge one pixel soft
    float radius = uSize.x * 0.04;
    vec2 corner = abs(vUv - 0.5) * uSize - uSize * 0.5 + radius;
    float edge = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - radius;
    // Towards the middle of the lens a far cover stands as clearly as a near one
    float opacity = clamp(-edge / max(fwidth(edge), 1e-5), 0.0, 1.0) * mix(presenceAt(), uPresence, lensAt(gl_FragCoord.xy));
    // A cover of the night belongs to the night: it is there where night has
    // fallen on the screen and nowhere else, not as glyphs in the dusk ahead and
    // not under the lens. Night brings it with it as it spreads.
    opacity *= mix(1.0, smoothstep(0.35, 0.65, nightAt(gl_FragCoord.xy / uViewport)), uNightOnly);

    if (opacity < 0.004) discard;

    gl_FragColor = vec4(image, opacity);
    outMeta = vec4(uResolve, vUv.y, 0.0, opacity);
}
`;

/**
 * The line that pins a floating night cover to its place on the map. Like the
 * flight path it is a line and is drawn as one: its strip adds nothing to the
 * picture and takes its stroke out of the picture's alpha (see the blending of
 * its material), from where the last pass draws it.
 */
export const TETHER_FRAGMENT = /* glsl */ `
${NO_COVER}
uniform vec2 uViewport;

varying vec2 vUv;

${NIGHT_MASK}
${HAZE}

void main() {
    float night = nightAt(gl_FragCoord.xy / uViewport);

    if (night < 0.5) discard;

    // A pen stroke down the middle of the strip, as wide on screen as the path
    float pixel = max(fwidth(vUv.x), 1e-5);
    float stroke = clamp(1.2 - abs(vUv.x - 0.5) / pixel, 0.0, 1.0) * presenceAt();

    if (stroke < 0.004) discard;

    gl_FragColor = vec4(0.0, 0.0, 0.0, stroke);
    outMeta = vec4(0.0);
}
`;

/** Glyph index that marks a cell as cleared: it prints nothing and never flickers. */
const CLEARED = 255;

/**
 * One fragment per character cell: read the picture under the cell in six
 * regions and pick the glyph whose ink sits in the same places. The second
 * output tells the final pass what the cell knows about covers.
 */
export const CELL_FRAGMENT = /* glsl */ `
precision highp float;

layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outMeta;

uniform sampler2D tScene;
uniform sampler2D tMeta;
uniform sampler2D tShapes;
uniform vec2 uResolution;
uniform vec2 uCellPx;
uniform int uGlyphCount;
uniform float uContrast;
uniform float uEdgeContrast;
uniform float uGain;
uniform vec3 uPaperDay;
uniform vec3 uPaperNight;
uniform vec3 uSun;
uniform sampler2D tText;

${NIGHT_MASK}
${NOISE}
${REVEAL}
${LENS}

const vec2 INNER[6] = vec2[6](
    vec2(0.28, 0.26), vec2(0.72, 0.14),
    vec2(0.28, 0.56), vec2(0.72, 0.44),
    vec2(0.28, 0.86), vec2(0.72, 0.74)
);

const vec2 OUTER[10] = vec2[10](
    vec2(0.28, -0.2), vec2(0.72, -0.2),
    vec2(-0.22, 0.25), vec2(1.22, 0.25),
    vec2(-0.22, 0.5), vec2(1.22, 0.5),
    vec2(-0.22, 0.75), vec2(1.22, 0.75),
    vec2(0.28, 1.2), vec2(0.72, 1.2)
);

const vec2 RING[6] = vec2[6](
    vec2(1.0, 0.0), vec2(0.5, 0.8660254), vec2(-0.5, 0.8660254),
    vec2(-1.0, 0.0), vec2(-0.5, -0.8660254), vec2(0.5, -0.8660254)
);

// Corners and edge centres of the cell: together with the six regions they
// notice a cover that only clips the cell
const vec2 RIM[8] = vec2[8](
    vec2(0.02, 0.02), vec2(0.5, 0.02), vec2(0.98, 0.02), vec2(0.02, 0.5),
    vec2(0.98, 0.5), vec2(0.02, 0.98), vec2(0.5, 0.98), vec2(0.98, 0.98)
);

// The eight cells around this one
const ivec2 AROUND[8] = ivec2[8](
    ivec2(-1, -1), ivec2(0, -1), ivec2(1, -1), ivec2(-1, 0),
    ivec2(1, 0), ivec2(-1, 1), ivec2(0, 1), ivec2(1, 1)
);

vec2 cellBase;
vec3 paper;

vec3 tap(vec2 pixel) {
    return texture(tScene, clamp(pixel / uResolution, 0.0, 1.0)).rgb;
}

vec4 coverAt(vec2 inCell) {
    return texture(tMeta, clamp((cellBase + inCell * uCellPx) / uResolution, 0.0, 1.0));
}

vec3 sampleCircle(vec2 centre) {
    vec2 middle = cellBase + vec2(centre.x, 1.0 - centre.y) * uCellPx;
    float radius = uCellPx.y * 0.161;
    vec3 sum = tap(middle);

    for (int k = 0; k < 6; k++) {
        sum += tap(middle + RING[k] * radius);
    }

    return sum / 7.0;
}

// Ink is whatever stands out from the paper: dark marks by day, light ones at night
float inkOf(vec3 color) {
    return clamp(distance(color, paper) * uGain, 0.0, 1.0);
}

float sharpen(float value, float neighbour) {
    float peak = max(value, neighbour);

    if (peak < 1e-4) return value;

    return pow(value / peak, uEdgeContrast) * peak;
}

void main() {
    vec2 cell = floor(gl_FragCoord.xy);
    cellBase = cell * uCellPx;
    vec2 cellCentre = cellBase + uCellPx * 0.5;
    // A cell is day or night as a whole, otherwise the edge of the sweep prints grey paper
    paper = mix(uPaperDay, uPaperNight, step(0.5, nightAt(cellCentre / uResolution)));

    float inner[6];
    vec3 colorSum = vec3(0.0);
    vec4 own = vec4(0.0);

    for (int i = 0; i < 6; i++) {
        vec3 color = sampleCircle(INNER[i]);
        inner[i] = inkOf(color);
        colorSum += color;
        own += coverAt(vec2(INNER[i].x, 1.0 - INNER[i].y));
    }

    // A line leaves part of its cell empty; a tone fills all six regions alike.
    // The land prints both, and the last pass sets the tone back behind the lines.
    float least = min(min(min(inner[0], inner[1]), min(inner[2], inner[3])), min(inner[4], inner[5]));
    float most = max(max(max(inner[0], inner[1]), max(inner[2], inner[3])), max(inner[4], inner[5]));
    float even = most > 1e-3 ? smoothstep(0.4, 0.8, least / most) : 0.0;

    float outer[10];

    for (int i = 0; i < 10; i++) {
        outer[i] = inkOf(sampleCircle(OUTER[i]));
    }

    for (int i = 0; i < 8; i++) {
        own += coverAt(RIM[i]);
    }

    inner[0] = sharpen(inner[0], max(max(outer[0], outer[1]), max(outer[2], outer[4])));
    inner[1] = sharpen(inner[1], max(max(outer[0], outer[1]), max(outer[3], outer[5])));
    inner[2] = sharpen(inner[2], max(outer[2], max(outer[4], outer[6])));
    inner[3] = sharpen(inner[3], max(outer[3], max(outer[5], outer[7])));
    inner[4] = sharpen(inner[4], max(max(outer[4], outer[6]), max(outer[8], outer[9])));
    inner[5] = sharpen(inner[5], max(max(outer[5], outer[7]), max(outer[8], outer[9])));

    // The sun stands in front of whatever is behind it. A cell that shows any of
    // it, the disc or one of its rings, prints the sun alone: its shape from the
    // sun's own mark, without the lines of the land, and in the sun's colour.
    float sunShown = 0.0;
    float sunInk[6];

    for (int i = 0; i < 6; i++) {
        vec2 at = vec2(INNER[i].x, 1.0 - INNER[i].y);
        float seen = coverAt(at).b;

        for (int k = 0; k < 6; k++) {
            seen = max(seen, coverAt(at + RING[k] * vec2(0.26, 0.16)).b);
        }

        sunInk[i] = seen;
        sunShown = max(sunShown, seen);
    }

    bool isSun = sunShown > 0.12;

    if (isSun) {
        for (int i = 0; i < 6; i++) {
            inner[i] = sunInk[i];
        }
    }

    float peak = max(max(max(inner[0], inner[1]), max(inner[2], inner[3])), max(inner[4], inner[5]));

    if (peak > 1e-4) {
        for (int i = 0; i < 6; i++) {
            inner[i] = pow(inner[i] / peak, uContrast) * peak;
        }
    }

    int best = 0;
    float bestDistance = 1e9;

    for (int glyph = 0; glyph < uGlyphCount; glyph++) {
        float total = 0.0;

        for (int i = 0; i < 6; i++) {
            float difference = inner[i] - texelFetch(tShapes, ivec2(i, glyph), 0).r;
            total += difference * difference;
        }

        if (total < bestDistance) {
            bestDistance = total;
            best = glyph;
        }
    }

    // Text set over the world clears the cells its letters touch. The page paints
    // that text into a mask, one pixel per cell; a cell the letters only graze, or
    // text that is still fading in, clears some of the cells and not all.
    float quiet = smoothstep(0.03, 0.14, texelFetch(tText, ivec2(cell), 0).r);

    // A pocket between letters, too small for more than a stray character, stays empty too
    ivec2 last = textureSize(tText, 0) - 1;
    float around = 0.0;

    for (int i = 0; i < 8; i++) {
        around += step(0.14, texelFetch(tText, clamp(ivec2(cell) + AROUND[i], ivec2(0), last), 0).r);
    }

    quiet = max(quiet, step(4.5, around));

    if (hash21(cell + 31.7) < quiet) {
        best = ${CLEARED};
    }

    // The lens frays the print: the nearer a cell is to its middle, the likelier it
    // has dropped out, and around the middle none is left
    if (hash21(cell + 7.3) < smoothstep(0.04, 0.62, lensAt(cellCentre))) {
        best = ${CLEARED};
    }

    // Cover data is stored weighted by how much of the pixel the cover fills.
    // Red: how far this cell shows the photograph. Green: how far text clears it.
    // Blue: how far the cell prints a tone of the land and not a line. A cover
    // and the sun keep their full colour.
    float seed = hash21(cell);
    float reveal = own.a > 1e-3 ? revealOf(own.rg / own.a, seed) : 0.0;
    float tone = isSun ? 0.0 : even * (1.0 - smoothstep(0.0, 0.6, own.a));

    outColor = vec4(isSun ? uSun : colorSum / 6.0, float(best) / 255.0);
    outMeta = vec4(reveal, quiet, tone, 1.0);
}
`;

/**
 * Final image: glyphs everywhere, the photograph wherever a cover has been
 * decrypted, and the plain picture inside the lens.
 */
export const COMPOSITE_FRAGMENT = /* glsl */ `
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D tScene;
uniform sampler2D tMeta;
uniform sampler2D tCells;
uniform sampler2D tCellMeta;
uniform sampler2D tAtlas;
uniform vec2 uResolution;
uniform vec2 uCellPx;
uniform vec2 uGrid;
uniform vec2 uAtlasGrid;
uniform vec2 uAtlasPad;
uniform vec2 uAtlasInner;
uniform float uGlyphCount;
uniform vec3 uPaperDay;
uniform vec3 uPaperNight;
uniform vec3 uInkDay;
uniform vec3 uInkNight;
uniform vec3 uFrontier;
uniform float uColored;
uniform float uTime;
uniform float uIntro;
uniform float uSweep;

${NIGHT_MASK}
${NOISE}
${REVEAL}
${LENS}

float max3(vec3 value) {
    return max(max(value.r, value.g), value.b);
}

void main() {
    vec2 pixel = vUv * uResolution;
    vec2 cellPosition = pixel / uCellPx;
    vec2 cell = clamp(floor(cellPosition), vec2(0.0), uGrid - 1.0);
    vec2 cellCentre = (cell + 0.5) * uCellPx;
    vec2 cellUv = cellCentre / uResolution;
    vec4 info = texelFetch(tCells, ivec2(cell), 0);
    vec4 state = texelFetch(tCellMeta, ivec2(cell), 0);
    vec4 scene = texture(tScene, vUv);
    vec4 cover = texture(tMeta, vUv);

    float night = step(0.5, nightAt(cellUv));
    vec3 paper = mix(uPaperDay, uPaperNight, night);
    vec3 ink = mix(uInkDay, uInkNight, night);
    float seed = hash21(cell);
    float flicker = hash21(cell + floor(uTime * 14.0));

    // How far this cell shows the photograph. A cell decides as a whole, so the
    // glyph is gone before the photograph is there and nothing prints across its
    // edge. The pixel's own cover counts too, for the slivers a cell did not notice.
    float reveal = max(state.r, cover.a > 1e-3 ? revealOf(cover.rg / cover.a, seed) : 0.0);
    float frontier = reveal * (1.0 - reveal) * 4.0;

    // The edge of the night, as a ring of restless characters
    vec2 fromSun = (cellUv - uWipe.xy) * vec2(uAspect, 1.0);
    float ring = (1.0 - smoothstep(0.0, 0.025 + seed * 0.06, abs(length(fromSun) - uWipe.z))) * uSweep;

    float appear = smoothstep(seed * 0.8, seed * 0.8 + 0.2, uIntro);
    float restless = max(max(frontier, ring), appear * (1.0 - appear) * 4.0);

    float glyph = floor(info.a * 255.0 + 0.5);
    float cleared = step(${CLEARED}.0 - 0.5, glyph);

    if (restless > 0.2) {
        glyph = 1.0 + floor(flicker * (uGlyphCount - 1.0));
    }

    glyph = min(glyph, uGlyphCount - 1.0);

    vec2 local = clamp(cellPosition - cell, 0.0, 1.0);
    vec2 atlasUv = vec2(
        (mod(glyph, uAtlasGrid.x) + uAtlasPad.x + local.x * uAtlasInner.x) / uAtlasGrid.x,
        (uAtlasGrid.y - floor(glyph / uAtlasGrid.x) - 1.0 + uAtlasPad.y + local.y * uAtlasInner.y) / uAtlasGrid.y
    );
    vec2 atlasStep = uAtlasInner / uAtlasGrid;
    float mask = textureGrad(tAtlas, atlasUv, dFdx(cellPosition) * atlasStep, dFdy(cellPosition) * atlasStep).a;

    // A glyph takes the colour of what it stands for, pushed to full contrast
    // against the paper, so a thin line still prints in solid ink.
    vec3 difference = info.rgb - paper;
    vec3 pushed = clamp(paper + difference / max(max3(abs(difference)), 1e-3) * 0.94, 0.0, 1.0);
    vec3 glyphColor = mix(ink, pushed, uColored);
    // The land is lines and, where they crowd or a slope lies in shade, tone.
    // Printed in the same ink the two ran together into a wall of characters;
    // the tone steps back to a grey and the lines stand on it.
    glyphColor = mix(glyphColor, mix(paper, glyphColor, mix(0.42, 0.5, night)), state.b);
    glyphColor = mix(glyphColor, uFrontier, clamp(max(frontier, ring), 0.0, 1.0));

    mask *= appear * (1.0 - cleared);

    vec3 cipher = mix(paper, glyphColor, mask);
    // A cell the photograph only clips shows paper beside it, never the land in plain colours
    vec3 photograph = mix(paper, scene.rgb, cover.a * appear);
    vec3 color = mix(cipher, photograph, reveal);

    // The lens: towards its middle the picture shows through, and what is left of
    // the glyphs fades over it. Text keeps its clearing in there as well, with a
    // soft edge: the cells cleared for it, blended from cell to cell.
    float through = smoothstep(0.06, 0.7, lensAt(pixel));

    // How far text clears this spot: the cells cleared for it, blended from cell to cell
    vec2 at = cellPosition - 0.5;
    ivec2 corner = ivec2(floor(at));
    vec2 blend = fract(at);
    ivec2 last = ivec2(uGrid) - 1;
    float quiet = mix(
        mix(texelFetch(tCellMeta, clamp(corner, ivec2(0), last), 0).g, texelFetch(tCellMeta, clamp(corner + ivec2(1, 0), ivec2(0), last), 0).g, blend.x),
        mix(texelFetch(tCellMeta, clamp(corner + ivec2(0, 1), ivec2(0), last), 0).g, texelFetch(tCellMeta, clamp(corner + ivec2(1, 1), ivec2(0), last), 0).g, blend.x),
        blend.y
    );
    float room = 1.0 - smoothstep(0.2, 0.8, quiet);

    if (through > 0.0) {
        vec3 plain = mix(paper, scene.rgb, room);

        color = mix(plain, glyphColor, mask * (1.0 - through) * (1.0 - reveal));
        color = mix(mix(cipher, photograph, reveal), color, through);
    }

    // The flight path is drawn, not printed: a line over the glyphs, the same
    // inside the lens and outside it. The scene hands it over as a mask (the
    // alpha of the picture), already taken away wherever a hill or a cover
    // stands in front of it. It is set in a grey that leaves the colours to the
    // covers, and like the print it makes room for text.
    float path = (1.0 - scene.a) * smoothstep(0.4, 1.0, uIntro) * room;

    color = mix(color, mix(paper, ink, mix(0.3, 0.42, night)), path);

    outColor = vec4(color, 1.0);
}
`;
