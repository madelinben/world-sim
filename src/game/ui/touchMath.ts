/** Which of the four movement actions a virtual stick or finger position means. */
export type Direction = 'up' | 'down' | 'left' | 'right';

/** Stick must be pushed this far (0..1 of the radius) before it counts: stops accidental drift. */
export const DEAD_ZONE = 0.35;

/**
 * Turns the stick's offset from its centre into one direction (the game moves on a grid, one step at a
 * time). The larger axis wins, so a diagonal push still gives a clean move. Returns null inside the dead zone.
 */
export function stickDirection(dx: number, dy: number, radius: number, deadZone = DEAD_ZONE): Direction | null {
    if (radius <= 0) return null;
    if (Math.hypot(dx, dy) / radius < deadZone) return null;
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
    return dy > 0 ? 'down' : 'up';
}

/** Keeps the knob inside the base circle. */
export function clampToRadius(dx: number, dy: number, radius: number): { x: number; y: number } {
    const len = Math.hypot(dx, dy);
    if (len <= radius || len === 0) return { x: dx, y: dy };
    return { x: (dx / len) * radius, y: (dy / len) * radius };
}
