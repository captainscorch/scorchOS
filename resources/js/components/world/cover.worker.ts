/**
 * Decodes cover images away from the main thread. Chrome only decodes an
 * image the moment it is uploaded to the GPU, which measured 50 to 130 ms per
 * cover in the middle of the flight. Here the pixels are read out once, and the
 * page receives a plain buffer it can upload in a couple of milliseconds.
 */

export interface CoverRequest {
    id: number;
    url: string;
    maxWidth: number;
}

export interface CoverResponse {
    id: number;
    width: number;
    height: number;
    pixels: ArrayBuffer | null;
}

const scope = self as unknown as {
    onmessage: ((event: MessageEvent<CoverRequest>) => void) | null;
    postMessage: (message: CoverResponse, transfer?: Transferable[]) => void;
};

scope.onmessage = async ({ data }) => {
    try {
        const response = await fetch(data.url);

        if (!response.ok) {
            throw new Error(`Could not load ${data.url}`);
        }

        const bitmap = await createImageBitmap(await response.blob());
        const scale = Math.min(1, data.maxWidth / bitmap.width);
        const width = Math.round(bitmap.width * scale);
        const height = Math.round(bitmap.height * scale);
        const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });

        if (!context) {
            throw new Error('No 2D context in the worker.');
        }

        context.imageSmoothingQuality = 'high';
        context.drawImage(bitmap, 0, 0, width, height);
        bitmap.close();

        const pixels = context.getImageData(0, 0, width, height).data.buffer;

        scope.postMessage({ id: data.id, width, height, pixels }, [pixels]);
    } catch {
        scope.postMessage({ id: data.id, width: 0, height: 0, pixels: null });
    }
};
