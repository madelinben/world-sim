import type { Controls } from '../systems/Controls';
import { clampToRadius, stickDirection, type Direction } from './touchMath';

type Mode = 'stick' | 'pad';
const MODE_KEY = 'worldsim.touch.mode';
const HAND_KEY = 'worldsim.touch.left';
const DIRECTIONS: Direction[] = ['up', 'down', 'left', 'right'];
const ARROW: Record<Direction, string> = { up: '▲', down: '▼', left: '◀', right: '▶' };
const ACTIONS: { action: string; label: string; text: string }[] = [
    { action: 'interact', label: 'Interact', text: 'Use' },
    { action: 'attack', label: 'Attack', text: 'Hit' },
    { action: 'block', label: 'Block', text: 'Block' },
    { action: 'inventory', label: 'Inventory', text: 'Bag' },
];
const STICK_RADIUS = 60;

/** Keeps receiving a finger's events after it leaves the element; harmless if the browser refuses. */
function capture(el: Element, id: number): void {
    try {
        el.setPointerCapture(id);
    } catch {
        // not an active pointer (for example a synthetic event): tracking by id below still works
    }
}

/**
 * On-screen controls for phones and tablets: a joystick (or D-pad) on one side and action buttons on the
 * other. Shown on touch screens only (`pointer: coarse`). Every control is a real button with a label, at least
 * 56 px, and works with several fingers at once (move while hitting).
 */
export class TouchControls {
    private root: HTMLDivElement;
    private mode: Mode = (localStorage.getItem(MODE_KEY) as Mode | null) === 'pad' ? 'pad' : 'stick';
    private leftHanded = localStorage.getItem(HAND_KEY) === '1';
    private held = new Set<string>();
    private moveHeld: Direction | null = null;

    constructor(private controls: Controls) {
        this.root = document.createElement('div');
        this.root.className = 'touch-controls';
        this.root.setAttribute('role', 'group');
        this.root.setAttribute('aria-label', 'On-screen game controls');
        if (!window.matchMedia('(pointer: coarse)').matches) this.root.hidden = true;
        this.injectStyles();
        this.render();
        document.body.append(this.root);
        document.body.style.overscrollBehavior = 'none'; // no pull-to-refresh while playing
    }

    destroy(): void {
        for (const a of [...this.held]) this.controls.setVirtual(a, false);
        this.root.remove();
        document.body.style.overscrollBehavior = '';
    }

    private press(action: string, down: boolean): void {
        if (down === this.held.has(action)) return;
        if (down) {
            this.held.add(action);
            navigator.vibrate?.(10);
        } else this.held.delete(action);
        this.controls.setVirtual(action, down);
    }

    private setMove(dir: Direction | null): void {
        if (dir === this.moveHeld) return;
        if (this.moveHeld) this.press(this.moveHeld, false);
        this.moveHeld = dir;
        if (dir) this.press(dir, true);
    }

    private render(): void {
        this.root.replaceChildren();
        this.root.dataset.left = this.leftHanded ? '1' : '0';
        const move = this.mode === 'stick' ? this.stick() : this.pad();
        const actions = document.createElement('div');
        actions.className = 'tc-actions';
        for (const a of ACTIONS) actions.append(this.holdButton(a.text, a.label, () => this.press(a.action, true), () => this.press(a.action, false)));
        const options = document.createElement('div');
        options.className = 'tc-options';
        const modeBtn = this.tapButton(this.mode === 'stick' ? 'Pad' : 'Stick', this.mode === 'stick' ? 'Switch to D-pad' : 'Switch to joystick', () => {
            this.mode = this.mode === 'stick' ? 'pad' : 'stick';
            localStorage.setItem(MODE_KEY, this.mode);
            this.setMove(null);
            this.render();
        });
        const handBtn = this.tapButton('⇄', 'Swap sides', () => {
            this.leftHanded = !this.leftHanded;
            localStorage.setItem(HAND_KEY, this.leftHanded ? '1' : '0');
            this.render();
        });
        options.append(modeBtn, handBtn);
        this.root.append(move, actions, options);
    }

    private stick(): HTMLElement {
        const base = document.createElement('div');
        base.className = 'tc-stick';
        base.setAttribute('role', 'group');
        base.setAttribute('aria-label', 'Joystick: drag to move');
        const knob = document.createElement('div');
        knob.className = 'tc-knob';
        base.append(knob);
        let center = { x: 0, y: 0 };
        let activeId: number | null = null;
        const move = (e: PointerEvent) => {
            const off = clampToRadius(e.clientX - center.x, e.clientY - center.y, STICK_RADIUS);
            knob.style.transform = `translate(${off.x}px, ${off.y}px)`;
            this.setMove(stickDirection(off.x, off.y, STICK_RADIUS));
        };
        base.addEventListener('pointerdown', (e) => {
            if (activeId !== null) return; // one finger drives the stick
            activeId = e.pointerId;
            capture(base, e.pointerId);
            const r = base.getBoundingClientRect();
            center = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
            move(e);
        });
        base.addEventListener('pointermove', (e) => e.pointerId === activeId && move(e));
        const end = (e: PointerEvent) => {
            if (e.pointerId !== activeId) return;
            activeId = null;
            knob.style.transform = '';
            this.setMove(null);
        };
        base.addEventListener('pointerup', end);
        base.addEventListener('pointercancel', end);
        return base;
    }

    private pad(): HTMLElement {
        const pad = document.createElement('div');
        pad.className = 'tc-pad';
        for (const d of DIRECTIONS) {
            const b = this.holdButton(ARROW[d], `Move ${d}`, () => this.setMove(d), () => this.moveHeld === d && this.setMove(null));
            b.dataset.dir = d;
            pad.append(b);
        }
        return pad;
    }

    private holdButton(text: string, label: string, down: () => void, up: () => void): HTMLButtonElement {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        b.setAttribute('aria-label', label);
        b.addEventListener('pointerdown', (e) => {
            capture(b, e.pointerId);
            down();
        });
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(ev, up);
        b.addEventListener('contextmenu', (e) => e.preventDefault());
        return b;
    }

    private tapButton(text: string, label: string, onTap: () => void): HTMLButtonElement {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        b.setAttribute('aria-label', label);
        b.addEventListener('click', onTap);
        return b;
    }

    private injectStyles(): void {
        if (document.getElementById('touch-controls-style')) return;
        const style = document.createElement('style');
        style.id = 'touch-controls-style';
        style.textContent = `
.touch-controls{position:fixed;inset:auto 0 0 0;z-index:50;display:grid;grid-template-columns:1fr 1fr;align-items:end;padding:12px 16px calc(12px + env(safe-area-inset-bottom));pointer-events:none;user-select:none;-webkit-user-select:none;touch-action:none}
.touch-controls[hidden]{display:none}
.touch-controls[data-left="1"] .tc-actions{grid-column:1;grid-row:1;justify-self:start}
.touch-controls[data-left="1"] .tc-stick,.touch-controls[data-left="1"] .tc-pad{grid-column:2;grid-row:1;justify-self:end}
.touch-controls .tc-stick,.touch-controls .tc-pad{grid-column:1;grid-row:1;justify-self:start}
.touch-controls .tc-actions{grid-column:2;grid-row:1;justify-self:end}
.touch-controls button,.touch-controls .tc-stick{pointer-events:auto;touch-action:none}
.tc-stick{position:relative;width:${STICK_RADIUS * 2 + 20}px;height:${STICK_RADIUS * 2 + 20}px;border-radius:50%;background:rgba(0,0,0,.45);border:3px solid rgba(255,255,255,.85);display:grid;place-items:center}
.tc-knob{width:56px;height:56px;border-radius:50%;background:rgba(255,255,255,.9);box-shadow:0 2px 6px rgba(0,0,0,.5)}
.tc-pad{display:grid;grid-template:repeat(3,64px)/repeat(3,64px);gap:4px}
.tc-pad [data-dir=up]{grid-area:1/2}.tc-pad [data-dir=left]{grid-area:2/1}.tc-pad [data-dir=right]{grid-area:2/3}.tc-pad [data-dir=down]{grid-area:3/2}
.tc-actions{display:grid;grid-template-columns:repeat(2,64px);gap:8px}
.touch-controls button{min-width:56px;min-height:56px;border-radius:14px;border:3px solid #fff;background:rgba(0,0,0,.6);color:#fff;font:700 15px system-ui,sans-serif}
.touch-controls button:active{background:rgba(255,255,255,.85);color:#000}
.touch-controls button:focus-visible{outline:3px solid #fde047;outline-offset:2px}
.tc-options{position:absolute;top:-52px;right:16px;display:flex;gap:8px;pointer-events:none}
.tc-options button{min-width:48px;min-height:44px;font-size:13px}
@media (prefers-reduced-motion:reduce){.touch-controls *{transition:none}}
`;
        document.head.append(style);
    }
}
