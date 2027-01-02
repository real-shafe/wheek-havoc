// What the player is playing on.

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
export const isTouch = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
