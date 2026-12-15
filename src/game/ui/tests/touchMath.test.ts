import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clampToRadius, stickDirection } from '../touchMath.ts';

test('inside the dead zone nothing moves', () => {
    assert.equal(stickDirection(5, 5, 60), null);
    assert.equal(stickDirection(0, 0, 60), null);
    assert.equal(stickDirection(10, 0, 0), null);
});

test('pushing past the dead zone picks the dominant axis', () => {
    assert.equal(stickDirection(50, 5, 60), 'right');
    assert.equal(stickDirection(-50, 5, 60), 'left');
    assert.equal(stickDirection(5, 50, 60), 'down');
    assert.equal(stickDirection(5, -50, 60), 'up');
    assert.equal(stickDirection(40, 45, 60), 'down'); // diagonal: larger axis wins
});

test('the knob never leaves the base', () => {
    assert.deepEqual(clampToRadius(30, 40, 100), { x: 30, y: 40 });
    const c = clampToRadius(300, 400, 100);
    assert.ok(Math.abs(Math.hypot(c.x, c.y) - 100) < 1e-9);
    assert.deepEqual(clampToRadius(0, 0, 100), { x: 0, y: 0 });
});
