/**
 * Caches an element's bounding rect and only re-measures when something could
 * have moved it. Pointer handlers read `current` per event, so calling
 * getBoundingClientRect() directly there would force a layout on every move.
 */
export interface RectCache {
  readonly current: DOMRect;
  destroy: () => void;
}

// Made on first use: DOMRect only exists in a browser, and this module is also loaded by the server renderer
let empty: DOMRect | null = null;

export function createRectCache(element: Element): RectCache {
  let rect: DOMRect | null = null;
  let destroyed = false;

  const invalidate = () => {
    rect = null;
  };

  const observer =
    typeof ResizeObserver === "undefined" ? null : new ResizeObserver(invalidate);
  observer?.observe(element);

  window.addEventListener("scroll", invalidate, { passive: true, capture: true });
  window.addEventListener("resize", invalidate, { passive: true });

  return {
    get current() {
      if (destroyed) return (empty ??= new DOMRect(0, 0, 0, 0));
      if (!rect) rect = element.getBoundingClientRect();
      return rect;
    },
    destroy() {
      destroyed = true;
      rect = null;
      observer?.disconnect();
      window.removeEventListener("scroll", invalidate, { capture: true });
      window.removeEventListener("resize", invalidate);
    },
  };
}
