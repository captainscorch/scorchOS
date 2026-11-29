/**
 * Whether the visitor only has a finger to point with. There, focus on a text
 * field brings up the on-screen keyboard, which covers half of what a dialog
 * has to show: a field is only focused when the visitor taps it.
 */
export const isTouchOnly = (): boolean => typeof window !== 'undefined' && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
