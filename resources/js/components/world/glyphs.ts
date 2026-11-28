/**
 * Glyph atlas for the world's cipher pass. Same idea as the footer mark
 * (canvasui/AsciiObject): every printable ASCII character is drawn once, then
 * described by how much ink it puts into six regions of its cell. The shader
 * picks the character whose six values come closest to the picture underneath.
 */

export interface GlyphAtlas {
    canvas: HTMLCanvasElement;
    /** Columns and rows of the atlas. */
    grid: [number, number];
    /** Padding around each glyph, as a fraction of its padded cell. */
    pad: [number, number];
    /** Size of the glyph itself, as a fraction of its padded cell. */
    inner: [number, number];
    /** Six ink values per glyph. */
    shapes: Float32Array;
    count: number;
}

const CELL_HEIGHT = 64;
const PADDING = 8;

/** Sampling regions inside a cell, staggered like the six dots of a braille cell. */
export const INNER_CIRCLES: Array<[number, number]> = [
    [0.28, 0.26],
    [0.72, 0.14],
    [0.28, 0.56],
    [0.72, 0.44],
    [0.28, 0.86],
    [0.72, 0.74],
];

const printableAscii = (): string[] => Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index));

const measureShapes = (image: ImageData, columns: number, cellWidth: number, cellHeight: number, count: number): Float32Array => {
    const shapes = new Float32Array(count * 6);
    const radius = cellHeight * 0.26;
    const paddedWidth = cellWidth + PADDING * 2;
    const paddedHeight = cellHeight + PADDING * 2;

    for (let glyph = 0; glyph < count; glyph++) {
        const originX = (glyph % columns) * paddedWidth + PADDING;
        const originY = Math.floor(glyph / columns) * paddedHeight + PADDING;

        for (let circle = 0; circle < 6; circle++) {
            const centreX = INNER_CIRCLES[circle][0] * cellWidth;
            const centreY = INNER_CIRCLES[circle][1] * cellHeight;
            let sum = 0;
            let total = 0;

            for (let y = Math.floor(centreY - radius); y <= Math.ceil(centreY + radius); y++) {
                for (let x = Math.floor(centreX - radius); x <= Math.ceil(centreX + radius); x++) {
                    const dx = x + 0.5 - centreX;
                    const dy = y + 0.5 - centreY;

                    if (dx * dx + dy * dy > radius * radius) continue;

                    total += 1;

                    if (x < -PADDING || y < -PADDING || x >= cellWidth + PADDING || y >= cellHeight + PADDING) continue;

                    sum += image.data[((originY + y) * image.width + originX + x) * 4 + 3];
                }
            }

            shapes[glyph * 6 + circle] = total ? sum / (total * 255) : 0;
        }
    }

    // Normalise per region, so the densest glyph defines full ink
    for (let circle = 0; circle < 6; circle++) {
        let peak = 0;

        for (let glyph = 0; glyph < count; glyph++) {
            peak = Math.max(peak, shapes[glyph * 6 + circle]);
        }

        if (peak > 0) {
            for (let glyph = 0; glyph < count; glyph++) {
                shapes[glyph * 6 + circle] /= peak;
            }
        }
    }

    return shapes;
};

export const buildGlyphAtlas = async (fontFamily: string, aspect: number): Promise<GlyphAtlas> => {
    const glyphs = printableAscii();
    const cellWidth = Math.max(Math.round(CELL_HEIGHT * aspect), 8);
    const paddedWidth = cellWidth + PADDING * 2;
    const paddedHeight = CELL_HEIGHT + PADDING * 2;
    const columns = Math.ceil(Math.sqrt(glyphs.length));
    const rows = Math.ceil(glyphs.length / columns);
    const fontSize = Math.floor(Math.min(CELL_HEIGHT * 0.92, cellWidth / 0.58));
    const font = `600 ${fontSize}px ${fontFamily}`;

    // The atlas must not be drawn in a fallback face, but a font that never
    // arrives must not hold the world back either.
    try {
        await Promise.race([document.fonts.load(font, 'Ag#'), new Promise((resolve) => setTimeout(resolve, 1500))]);
    } catch {
        // Falls through to whatever monospace face the stack resolves to.
    }

    const canvas = document.createElement('canvas');
    canvas.width = columns * paddedWidth;
    canvas.height = rows * paddedHeight;

    const context = canvas.getContext('2d', { willReadFrequently: true });

    if (!context) {
        throw new Error('2D canvas is not available for the glyph atlas.');
    }

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#ffffff';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = font;

    glyphs.forEach((glyph, index) => {
        context.fillText(glyph, (index % columns) * paddedWidth + paddedWidth / 2, Math.floor(index / columns) * paddedHeight + paddedHeight / 2);
    });

    const image = context.getImageData(0, 0, canvas.width, canvas.height);

    return {
        canvas,
        grid: [columns, rows],
        pad: [PADDING / paddedWidth, PADDING / paddedHeight],
        inner: [cellWidth / paddedWidth, CELL_HEIGHT / paddedHeight],
        shapes: measureShapes(image, columns, cellWidth, CELL_HEIGHT, glyphs.length),
        count: glyphs.length,
    };
};
