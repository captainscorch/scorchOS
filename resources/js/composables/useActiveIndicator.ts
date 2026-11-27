import { nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';

/**
 * Positions one shared highlight under the active button of a pill group, so
 * switching slides the highlight across instead of swapping two backgrounds.
 * Mark the active button with data-active="true"; the container must be positioned.
 */
export function useActiveIndicator(container: Ref<HTMLElement | null>, active: Ref<unknown>) {
    const indicatorStyle = ref<Record<string, string>>({ opacity: '0' });
    // The first placement must not animate in from the corner.
    const animated = ref(false);
    let observer: ResizeObserver | null = null;

    function measure() {
        const target = container.value?.querySelector<HTMLElement>('[data-active="true"]');
        if (!target) {
            indicatorStyle.value = { ...indicatorStyle.value, opacity: '0' };
            return;
        }
        indicatorStyle.value = {
            opacity: '1',
            width: `${target.offsetWidth}px`,
            height: `${target.offsetHeight}px`,
            transform: `translate(${target.offsetLeft}px, ${target.offsetTop}px)`,
        };
    }

    watch(active, () => nextTick(measure));

    onMounted(() => {
        measure();
        requestAnimationFrame(() => (animated.value = true));
        // Labels change width with the locale and once the web font loads.
        if (container.value) {
            observer = new ResizeObserver(measure);
            observer.observe(container.value);
        }
    });

    onBeforeUnmount(() => observer?.disconnect());

    return { indicatorStyle, animated };
}
