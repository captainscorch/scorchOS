/**
 * The flight plan of the scroll world: where the camera is for a given scroll
 * progress, where the covers stand and what time it is. Pure math without
 * three.js, so the page can read it without pulling the renderer in.
 */

export type WorldChapter = 'day' | 'evening' | 'night';

export interface WorldItem {
    slug: string;
    /** A case study, the showreel, or one of the films and albums of the evening. */
    kind: 'project' | 'reel' | 'film' | 'album';
    client: string;
    title: string;
    image: string;
    color: string;
    date: string;
    categories: string[];
    chapter: WorldChapter;
    /** Where a click leads: a path on this site, an address elsewhere, or nowhere. */
    href: string | null;
    /**
     * Only films Daniel has reviewed: what stands on the back of the poster, in
     * his own words, and the name of the site they come from. The link on the
     * back leads to `href`.
     */
    review?: { rating: number; text: string; source: string };
    /** Only the showreel: the film that plays on its cover, in the order a browser should try the files. `image` is its still. */
    video?: Array<{ src: string; type: string }>;
}

export interface Placement {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    /** Turn within its own plane; only what is set up square to the camera has one. */
    roll?: number;
    width: number;
    height: number;
    side: -1 | 1;
    /** Scroll progress at which the camera frames this cover. */
    stop: number;
    /**
     * How it stands once the camera frames it, where that differs from how it
     * was placed: a cover of the day or of the night turns on the approach.
     */
    framed?: { pitch: number; yaw: number; roll: number };
}

export interface CameraState {
    x: number;
    y: number;
    z: number;
    pitch: number;
    yaw: number;
    roll: number;
}

/** Scroll distance of the whole flight, in viewport heights. */
export const TRACK_LENGTH = 21.9;

// The flight was first timed without the introduction and the evening, over 18
// viewport heights, and those timings are kept as they were written: 0.47 was
// the end of the day. Both are slotted in at that point. `early` and `late` take
// a timing from before or after it and return where it lies now, so every act
// still takes the scroll distance it was tuned for.
const ABOUT_SHARE = 1.3 / TRACK_LENGTH;
const EVENING_SHARE = 2.6 / TRACK_LENGTH;
const SQUEEZE = 1 - ABOUT_SHARE - EVENING_SHARE;

export const early = (timing: number): number => timing * SQUEEZE;

export const late = (timing: number): number => timing * SQUEEZE + ABOUT_SHARE + EVENING_SHARE;

/**
 * Scroll progress at which each act begins; the last entry closes the outro.
 * `about` is the end of the day, where Daniel introduces himself before the
 * evening; it has no name of its own in the readout.
 */
export const ACTS = {
    hero: 0,
    day: early(0.06),
    about: early(0.47),
    evening: early(0.47) + ABOUT_SHARE,
    dusk: late(0.47),
    night: late(0.575),
    outro: late(0.915),
    end: 1,
} as const;

/** Scroll progress over which the sun sets and night spreads across the screen. */
export const NIGHTFALL: [number, number] = [late(0.505), late(0.56)];

const HERO_TRAVEL = 40;
/** The flight comes down into the valley while the day's title is on screen. */
const DAY_APPROACH = 52;
const DAY_SPACING = 10;
/** The stretch after the last cover of the day, flown while the introduction is on screen. */
const ABOUT_TRAVEL = 30;
/** From there to where the films stand framed, then on to the albums. */
const EVENING_APPROACH = 26;
const ROW_SPACING = 27;
const DUSK_TRAVEL = 86;
const NIGHT_APPROACH = 56;
const NIGHT_SPACING = 17;
const OUTRO_TRAVEL = 44;

/** How far in front of a cover the camera sits when that cover is framed. */
const DAY_FRAMING = 13.5;
/**
 * The showreel: a 16:9 screen, and where it stands at its stop, seen from the
 * camera. On a wide canvas it stands to the right, its outer edge at 93 % of
 * the width (`edge` is that share of the right half), which leaves the lower
 * left to the introduction. An upright canvas only has room for it above the
 * text: there it stands in the middle of the picture, straight ahead, and
 * stays in it for the whole approach.
 */
const REEL = {
    width: 7.6,
    height: 4.275,
    wide: { ahead: 20, edge: 0.86, aside: [4.6, 10.5] },
    upright: { ahead: 22, aside: 0 },
};
/** A row of four is framed from further away on an upright screen, or its outer covers would not fit. */
const ROW_FRAMING = { wide: 14, upright: 18.5 };
/** The outer edge of a row stands no further out than this share of half the width of the picture that frames it. */
const ROW_FRAMED = 0.93;
const NIGHT_FRAMING = 19;

/** Scroll progress at which the approach of each half ends and the covers begin. */
const DAY_LANDED = early(0.13);
const NIGHT_ARRIVED = late(0.645);

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export const smoothstep = (from: number, to: number, value: number): number => {
    const t = clamp01((value - from) / (to - from));

    return t * t * (3 - 2 * t);
};

/** Centre line of the valley. The terrain shader carries the same formula. */
export const pathX = (z: number): number => Math.sin(z * 0.021) * 9 + Math.sin(z * 0.0067 + 1.3) * 14;

const pathSlope = (z: number): number => Math.cos(z * 0.021) * 9 * 0.021 + Math.cos(z * 0.0067 + 1.3) * 14 * 0.0067;

const pathCurve = (z: number): number => -Math.sin(z * 0.021) * 9 * 0.021 ** 2 - Math.sin(z * 0.0067 + 1.3) * 14 * 0.0067 ** 2;

/**
 * Monotone cubic through the keys (Fritsch–Carlson), so the camera never
 * overshoots a keyframe or runs backwards between two of them.
 */
const monotone = (keys: Array<[number, number]>): ((x: number) => number) => {
    const count = keys.length;
    const secants: number[] = [];
    const tangents: number[] = new Array(count).fill(0);

    for (let i = 0; i < count - 1; i++) {
        secants.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
    }

    tangents[0] = secants[0];
    tangents[count - 1] = secants[count - 2];

    for (let i = 1; i < count - 1; i++) {
        tangents[i] = secants[i - 1] * secants[i] <= 0 ? 0 : (secants[i - 1] + secants[i]) / 2;
    }

    for (let i = 0; i < count - 1; i++) {
        if (secants[i] === 0) {
            tangents[i] = 0;
            tangents[i + 1] = 0;
            continue;
        }

        const a = tangents[i] / secants[i];
        const b = tangents[i + 1] / secants[i];
        const length = a * a + b * b;

        if (length > 9) {
            const scale = 3 / Math.sqrt(length);
            tangents[i] = scale * a * secants[i];
            tangents[i + 1] = scale * b * secants[i];
        }
    }

    return (x: number): number => {
        if (x <= keys[0][0]) return keys[0][1];
        if (x >= keys[count - 1][0]) return keys[count - 1][1];

        let i = 0;
        while (x > keys[i + 1][0]) i++;

        const width = keys[i + 1][0] - keys[i][0];
        const t = (x - keys[i][0]) / width;
        const t2 = t * t;
        const t3 = t2 * t;

        return (
            (2 * t3 - 3 * t2 + 1) * keys[i][1] +
            (t3 - 2 * t2 + t) * width * tangents[i] +
            (-2 * t3 + 3 * t2) * keys[i + 1][1] +
            (t3 - t2) * width * tangents[i + 1]
        );
    };
};

export interface FlightPlan {
    items: WorldItem[];
    placements: Placement[];
    /** Every point the Enter key steps through: acts first, then cover by cover. */
    stops: number[];
    length: number;
    cameraAt: (progress: number) => CameraState;
    /**
     * How far a cover has turned from how it was placed (0) to how it stands
     * framed (1), while the camera is that far along the flight. Only a cover
     * of the day or of the night turns; everything else stays at 0. It depends
     * on nothing but where the camera is, so the same spot gives the same turn
     * whichever way the flight got there.
     */
    squaringOf: (index: number, cameraZ: number) => number;
    sunElevation: (progress: number) => number;
    /** Angular radius of the sun's disc, in radians. */
    sunSize: number;
    /** Vertical field of view, in degrees, for a canvas of that aspect ratio. */
    fieldOfView: (aspect: number) => number;
    /**
     * Where the showreel begins while the flight rests at the introduction, as
     * a share of the canvas width from its left edge, for a canvas of that
     * aspect ratio. Null if there is no showreel or it stands above the text.
     */
    reelEdge: (aspect: number) => number | null;
    /** Compass direction in which the sun sets: 0 looks down the first stretch of the flight, positive is to its right. */
    sunsetAzimuth: number;
    /** 1 while the sun stands beside the flight, 0 once it has moved over the valley to set there. */
    sunSide: (progress: number) => number;
    /** 0 to 1 while night sweeps across the screen. */
    nightfall: (progress: number) => number;
    isNight: (progress: number) => boolean;
    /** Strength of the band of light the sunset leaves on the horizon. */
    afterglow: (progress: number) => number;
    /** 1 on the opening screen, 0 once the flight has left it. */
    heroWeight: (progress: number) => number;
}

// Portrait screens get a wider view, otherwise the covers left and right of the path fall out of frame
const fieldOfView = (aspect: number): number =>
    aspect < 1 ? Math.min((Math.atan(Math.tan((22 * Math.PI) / 180) / aspect) * 360) / Math.PI, 80) : 46;

/** Half the width of the picture one unit in front of the camera, for a canvas of that shape. */
const reachOf = (aspect: number): number => Math.tan((fieldOfView(aspect) * Math.PI) / 360) * aspect;

/** The canvas the covers were first set out for: 16:10. On it, and on anything wider, they stand where they always stood. */
const REFERENCE_REACH = reachOf(1.6);

/**
 * On a narrower canvas a framed cover has to be whole inside the picture:
 * its outer edge no further out than `outer`, its inner edge no nearer the
 * middle than `inner`, both as a share of half the width. That leaves 5 % of
 * the width between a cover and the edge of the picture, and puts its middle
 * at a quarter or three quarters of the width.
 */
const FRAMED = { outer: 0.9, inner: 0.1 };

/**
 * The covers of the day and of the night turn with the flight, the way a board
 * beside a road seems to turn as one drives up to it. Far ahead they stand as
 * they were placed, turned towards the path. Over the last `approach` units
 * before the camera frames one, it turns until it stands square to the camera
 * as the camera is then, and so comes out straight on screen. All it keeps is
 * `lean` radians towards the path, enough to still read as a board in a
 * landscape and not as a picture laid over it.
 */
const FACING = { approach: 30, lean: 0.08 };

/**
 * The plan is laid out for one shape of canvas, given as its width over its
 * height: an upright one frames the rows of the evening from further away, and
 * the showreel stands where that canvas has room for it.
 */
export const createFlightPlan = (items: WorldItem[], aspect = 1.6): FlightPlan => {
    const upright = aspect < 1;
    const reach = reachOf(aspect);
    // How much narrower the picture is than the one the covers were set out for.
    // By as much they move in towards the path: the horizontal field of view of
    // a phone is 42 degrees against 74, and a cover that keeps its distance from
    // the path would stand at the very edge of it, or beyond.
    const narrowing = Math.min(1, reach / REFERENCE_REACH);
    const rowFraming = upright ? ROW_FRAMING.upright : ROW_FRAMING.wide;
    const reel = items.find((item) => item.kind === 'reel') ?? null;
    const dayItems = items.filter((item) => item.chapter === 'day' && item.kind !== 'reel');
    const eveningItems = items.filter((item) => item.chapter === 'evening');
    const nightItems = items.filter((item) => item.chapter === 'night');

    // The evening shows its films and its albums as two rows across the valley
    const rows = [eveningItems.filter((item) => item.kind === 'film'), eveningItems.filter((item) => item.kind !== 'film')].filter(
        (row) => row.length > 0,
    );

    const dayFirst = HERO_TRAVEL + DAY_APPROACH + DAY_FRAMING + 9;
    const dayEnd = dayFirst + Math.max(dayItems.length - 1, 0) * DAY_SPACING + 6;
    const rowFirst = dayEnd + ABOUT_TRAVEL + EVENING_APPROACH + rowFraming;
    const eveningEnd = rows.length > 0 ? rowFirst + (rows.length - 1) * ROW_SPACING + 5 : dayEnd + ABOUT_TRAVEL + 20;
    const nightFirst = eveningEnd + DUSK_TRAVEL + NIGHT_APPROACH + NIGHT_FRAMING + 4;
    const nightEnd = nightFirst + Math.max(nightItems.length - 1, 0) * NIGHT_SPACING + 4;
    const length = nightEnd + OUTRO_TRAVEL;

    // Distance travelled for a given scroll progress
    const travel = monotone([
        [ACTS.hero, 0],
        [ACTS.day, HERO_TRAVEL],
        [DAY_LANDED, HERO_TRAVEL + DAY_APPROACH],
        [ACTS.about, dayEnd],
        [ACTS.evening, dayEnd + ABOUT_TRAVEL],
        [ACTS.dusk, eveningEnd],
        [ACTS.night, eveningEnd + DUSK_TRAVEL],
        [NIGHT_ARRIVED, eveningEnd + DUSK_TRAVEL + NIGHT_APPROACH],
        [ACTS.outro, nightEnd],
        [ACTS.end, length],
    ]);

    // The morning is seen from above; the day is flown at eye level with the covers
    const altitude = monotone([
        [ACTS.hero, 24],
        [ACTS.day, 12],
        [early(0.125), 2.7],
        [late(0.46), 2.7],
        [late(0.57), 30],
        [ACTS.outro, 31],
        [ACTS.end, 37],
    ]);

    const pitch = monotone([
        [ACTS.hero, 0.25],
        [ACTS.day, -0.11],
        [early(0.125), -0.02],
        [ACTS.dusk, -0.02],
        [NIGHTFALL[0], 0.035],
        [late(0.58), -0.17],
        [late(0.905), -0.17],
        [ACTS.end, 0.5],
    ]);

    const progressAtTravel = (distance: number): number => {
        let low = 0;
        let high = 1;

        for (let i = 0; i < 28; i++) {
            const middle = (low + high) / 2;

            if (travel(middle) < distance) {
                low = middle;
            } else {
                high = middle;
            }
        }

        return (low + high) / 2;
    };

    const cameraAt = (progress: number): CameraState => {
        const z = -travel(clamp01(progress));
        const slope = pathSlope(z);

        return {
            x: pathX(z),
            y: altitude(progress),
            z,
            pitch: pitch(progress),
            // The flight runs towards -z, so a positive slope means the valley
            // leads to the left, and a falling slope means it is turning left.
            yaw: Math.atan(slope) * 0.85,
            roll: -pathCurve(z) * 22,
        };
    };

    const placements: Placement[] = [];

    /** How a cover on that side of the path stands when this view frames it: square to the camera, all but its lean. */
    const framedBy = (view: CameraState, side: number): NonNullable<Placement['framed']> => ({
        pitch: view.pitch,
        yaw: view.yaw - side * FACING.lean,
        roll: view.roll,
    });

    /** A cover that turns on the approach knows how it stands at the end of it. */
    const turning = (placement: Placement): Placement => ({ ...placement, framed: framedBy(cameraAt(placement.stop), placement.side) });

    // On a canvas narrower than the reference a cover is checked against the
    // picture it is framed in, as the camera stands at its stop: it is moved
    // across the view until both its edges are where FRAMED wants them, and
    // where the picture is too narrow for that as well, it is made a little
    // smaller until it fits.
    const settle = (placement: Placement, grounded: boolean): Placement => {
        if (narrowing >= 1) return placement;

        const view = cameraAt(placement.stop);
        const across = [Math.cos(view.yaw), -Math.sin(view.yaw)];
        const ahead = [-Math.sin(view.yaw), -Math.cos(view.yaw)];
        const dx = placement.x - view.x;
        const dz = placement.z - view.z;
        const centre = dx * across[0] + dz * across[1];
        const flat = dx * ahead[0] + dz * ahead[1];
        const lift = (placement.y - view.y) * Math.sin(view.pitch);
        // As it stands when it is framed: square to the camera
        const { yaw } = framedBy(view, placement.side);

        for (let scale = 1; scale > 0.68; scale -= 0.02) {
            const half = (placement.width * scale) / 2;
            // Its two upright edges, from its middle: how far across the view, and how much nearer
            const edges = [-1, 1].map((end) => {
                const ex = end * half * Math.cos(yaw);
                const ez = -end * half * Math.sin(yaw);

                return {
                    across: placement.side * (ex * across[0] + ez * across[1]),
                    depth: (flat + ex * ahead[0] + ez * ahead[1]) * Math.cos(view.pitch) + lift,
                };
            });
            const outer = edges[0].across > edges[1].across ? edges[0] : edges[1];
            const inner = outer === edges[0] ? edges[1] : edges[0];
            // Where its middle may stand, counted from the middle of the picture towards its own side
            const furthest = FRAMED.outer * reach * outer.depth - outer.across;
            const nearest = FRAMED.inner * reach * inner.depth - inner.across;

            if (nearest <= furthest || scale <= 0.7) {
                const moved = placement.side * Math.min(Math.max(placement.side * centre, nearest), Math.max(nearest, furthest)) - centre;
                const height = placement.height * scale;

                return {
                    ...placement,
                    x: placement.x + moved * across[0],
                    z: placement.z + moved * across[1],
                    // A cover that stands on the ground keeps standing on it
                    y: grounded ? height / 2 + 0.32 : placement.y,
                    width: placement.width * scale,
                    height,
                };
            }
        }

        return placement;
    };

    // The same every visit, but different from cover to cover: a row of
    // identical boards reads as a fence, not as a walk past work.
    const vary = (index: number, salt: number): number => {
        const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;

        return value - Math.floor(value);
    };

    dayItems.forEach((_, index) => {
        const z = -(dayFirst + index * DAY_SPACING);
        const side = index % 2 === 0 ? 1 : -1;
        const scale = 0.92 + vary(index, 1) * 0.2;
        const height = 5.25 * scale;

        placements.push(
            turning(
                settle(
                    {
                        x: pathX(z) + side * (4.9 + vary(index, 2) * 0.6) * narrowing,
                        y: height / 2 + 0.32,
                        z,
                        yaw: -side * (0.42 + vary(index, 3) * 0.16),
                        pitch: 0,
                        width: 4.2 * scale,
                        height,
                        side,
                        stop: progressAtTravel(-z - DAY_FRAMING),
                    },
                    true,
                ),
            ),
        );
    });

    // The showreel stands beside the stretch on which Daniel introduces himself.
    // Like a row of the evening it is set up for its stop: square to the camera
    // as the camera is then, a touch turned towards the path.
    const aboutStop = ACTS.about + ABOUT_SHARE * 0.62;
    const reelView = cameraAt(aboutStop);
    let reelPlacement: Placement | null = null;

    if (reel) {
        const ahead = upright ? REEL.upright.ahead : REEL.wide.ahead;
        // On a canvas that is barely wider than high, the nearest it may stand to the
        // path would still put its outer edge at the edge of the picture; there it
        // comes in as far as it takes to stay inside
        const aside = upright
            ? REEL.upright.aside
            : Math.max(
                  0,
                  Math.min(
                      Math.max(REEL.wide.edge * reach * ahead - REEL.width / 2, REEL.wide.aside[0]),
                      REEL.wide.aside[1],
                      0.93 * reach * ahead - REEL.width / 2,
                  ),
              );
        // The valley floor is level for 8 units either side of the path and rises
        // beyond; the screen is raised by about as much as the ground comes up
        // under its outer edge, so it does not sink into the slope
        const rise = smoothstep(8, 58, aside + REEL.width / 2) * 23;

        reelPlacement = {
            x: reelView.x - Math.sin(reelView.yaw) * ahead + Math.cos(reelView.yaw) * aside,
            y: REEL.height / 2 + 0.32 + rise,
            z: reelView.z - Math.cos(reelView.yaw) * ahead - Math.sin(reelView.yaw) * aside,
            // Beside the path it is a touch turned towards it; in the middle of the picture it faces the camera
            yaw: reelView.yaw - (aside > 0 ? 0.1 : 0),
            pitch: 0,
            roll: reelView.roll,
            width: REEL.width,
            height: REEL.height,
            side: 1,
            stop: aboutStop,
        };
        placements.push(reelPlacement);
    }

    // The same projection the renderer does, for the one corner the page needs to know
    const reelEdge = (canvasAspect: number): number | null => {
        if (!reelPlacement || upright) return null;

        const half = reelPlacement.width / 2;
        const dx = reelPlacement.x - half * Math.cos(reelPlacement.yaw) - reelView.x;
        const dz = reelPlacement.z + half * Math.sin(reelPlacement.yaw) - reelView.z;
        const across = dx * Math.cos(reelView.yaw) - dz * Math.sin(reelView.yaw);
        const ahead = -dx * Math.sin(reelView.yaw) - dz * Math.cos(reelView.yaw);

        return 0.5 + (0.5 * across) / (ahead * Math.tan((fieldOfView(canvasAspect) * Math.PI) / 360) * canvasAspect);
    };

    // Films and albums stand as a row each, with a gap in the middle that the
    // flight passes through. A row is set up for the moment it is framed: it
    // stands square to the camera as the camera is then, turned and banked with
    // it, so the covers come out straight on screen however the valley bends.
    // The outer ones stand a step forward and a touch inwards.
    rows.forEach((row, rowIndex) => {
        const square = row[0].kind !== 'film';
        const stop = progressAtTravel(rowFirst + rowIndex * ROW_SPACING - rowFraming);
        const view = cameraAt(stop);
        const ahead = [-Math.sin(view.yaw), -Math.cos(view.yaw)];
        const across = [Math.cos(view.yaw), -Math.sin(view.yaw)];
        // A row has to be whole inside the picture that frames it. Album covers are
        // wider than film posters, and on an upright canvas four of them reach past
        // both edges: there the row is made as much smaller as it takes, gaps included.
        const outermost = Math.max((row.length - 1) / 2 - 0.5, 0);
        const span = (width: number): number => (row.length > 1 ? 0.6 + width + outermost * (width + 0.4) : width / 2);
        const fit = Math.min(1, (ROW_FRAMED * reach * (rowFraming - outermost * 0.7)) / span(square ? 3.3 : 2.7));
        const width = (square ? 3.3 : 2.7) * fit;
        const height = (square ? 3.3 : 4.05) * fit;

        row.forEach((_, index) => {
            const slot = index - (row.length - 1) / 2;
            const side = slot < 0 ? -1 : 1;
            const out = Math.max(Math.abs(slot) - 0.5, 0);
            const sideways = slot === 0 ? 0 : side * (0.6 * fit + width / 2 + out * (width + 0.4 * fit));
            const forward = rowFraming - out * 0.7;

            placements.push({
                x: view.x + ahead[0] * forward + across[0] * sideways,
                y: height / 2 + 0.32,
                z: view.z + ahead[1] * forward + across[1] * sideways,
                yaw: view.yaw - side * (0.03 + out * 0.09),
                pitch: 0,
                roll: view.roll,
                width,
                height,
                side,
                stop,
            });
        });
    });

    nightItems.forEach((_, index) => {
        const z = -(nightFirst + index * NIGHT_SPACING);
        const side = index % 2 === 0 ? -1 : 1;
        const stop = progressAtTravel(-z - NIGHT_FRAMING);
        // Night covers hang in the air below the flight level, where the camera looks
        const y = altitude(stop) - 4.1 + (index % 3) * 0.8;

        placements.push(
            turning(
                settle(
                    {
                        x: pathX(z) + side * (4.6 + vary(index, 4) * 1.2) * narrowing,
                        y,
                        z,
                        yaw: -side * (0.3 + vary(index, 5) * 0.14),
                        pitch: -0.2,
                        width: 6 * (0.92 + vary(index, 6) * 0.16),
                        height: 7.5 * (0.92 + vary(index, 6) * 0.16),
                        side,
                        stop,
                    },
                    false,
                ),
            ),
        );
    });

    // A row is one stop, however many covers stand in it
    const stops = [early(0.085), aboutStop, late(0.552), late(0.605), late(0.975), ...placements.map((placement) => placement.stop)].filter(
        (stop, index, all) => all.indexOf(stop) === index,
    );

    // By day the sun stands above the covers; through the afternoon it comes down
    const sunElevation = monotone([
        [ACTS.hero, 0.17],
        [DAY_LANDED, 0.23],
        [late(0.37), 0.21],
        [ACTS.dusk, 0.11],
        [NIGHTFALL[0], 0.004],
        [NIGHTFALL[1], -0.13],
        [ACTS.end, -0.13],
    ]);

    // The sun wanders: by day it stands to the right of the flight, clear of the
    // covers ahead. In the evening it goes down exactly where the valley leads, so
    // night starts in the middle of the picture.
    const duskZ = -travel(NIGHTFALL[0]);
    const sunsetAzimuth = Math.atan2(pathX(duskZ - 170) - pathX(duskZ), 170);

    const ordered = [...dayItems, ...(reel ? [reel] : []), ...rows.flat(), ...nightItems];
    // How far ahead of each cover the camera is when it frames it
    const framings = placements.map((placement) => cameraAt(placement.stop).z - placement.z);

    return {
        items: ordered,
        placements,
        stops: stops.sort((a, b) => a - b),
        length,
        cameraAt,
        squaringOf: (index, cameraZ) => {
            const placement = placements[index];

            if (!placement.framed) return 0;

            return 1 - smoothstep(framings[index], framings[index] + FACING.approach, cameraZ - placement.z);
        },
        sunElevation,
        // On a wide screen the sun shares its corner with the headline and the navigation and is set a little smaller
        sunSize: upright ? 0.069 : 0.061,
        fieldOfView,
        reelEdge,
        sunsetAzimuth,
        sunSide: (progress) => 1 - smoothstep(late(0.41), late(0.501), progress),
        nightfall: nightfallAt,
        isNight: isNightAt,
        afterglow: (progress) => 1 - 0.75 * smoothstep(ACTS.night, late(0.795), progress),
        heroWeight: (progress) => 1 - smoothstep(ACTS.hero, ACTS.day, progress),
    };
};

/** Minutes since midnight for a scroll position: the day starts at 08:30 and ends at 02:00. */
const clock = monotone([
    [ACTS.hero, 8.5 * 60],
    [ACTS.day, 9 * 60],
    [ACTS.about, 17 * 60],
    [ACTS.evening, 17.5 * 60],
    [ACTS.dusk, 19 * 60],
    [NIGHTFALL[0], 19.6 * 60],
    [NIGHTFALL[1], 20.3 * 60],
    [ACTS.night, 21 * 60],
    [ACTS.outro, 25.5 * 60],
    [ACTS.end, 26 * 60],
]);

export const timeAt = (progress: number): string => {
    const minutes = Math.round(clock(clamp01(progress))) % (24 * 60);
    const hours = Math.floor(minutes / 60);

    return `${String(hours).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
};

export type ActName = 'hero' | 'day' | 'evening' | 'dusk' | 'night' | 'outro';

export const actAt = (progress: number): ActName => {
    if (progress < ACTS.day) return 'hero';
    if (progress < ACTS.evening) return 'day';
    if (progress < ACTS.dusk) return 'evening';
    if (progress < ACTS.night) return 'dusk';
    if (progress < ACTS.outro) return 'night';

    return 'outro';
};

/** 0 while it is day, 1 at night; the screen-space sweep in between is the renderer's job. */
export function nightfallAt(progress: number): number {
    return clamp01((progress - NIGHTFALL[0]) / (NIGHTFALL[1] - NIGHTFALL[0]));
}

/**
 * Whether the page around the canvas should wear the dark theme. It flips when
 * the sweep has covered half the screen and stays dark to the end: the flight
 * closes at two in the morning, whatever theme the visitor came with.
 */
export function isNightAt(progress: number): boolean {
    return smoothstep(0, 1, nightfallAt(progress)) >= 0.5;
}
