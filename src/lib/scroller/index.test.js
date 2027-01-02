import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import globalize from '../globalize';
import ScrollerFactory from './index';

vi.mock('../../styles/scrollstyles.scss', () => ({}));
vi.mock('../globalize', () => ({ default: { getIsRTL: vi.fn(() => false) } }));
vi.mock('../../components/layoutManager', () => ({ default: { tv: false, desktop: true, mobile: false } }));
vi.mock('../../components/focusManager', () => ({ default: {} }));
// Not Firefox or webOS, so native vs transform mode is decided only by the scroller options
vi.mock('../../scripts/browser', () => ({ default: {} }));

const FRAME_WIDTH = 400;
const SCROLL_WIDTH = 1000;
const END = SCROLL_WIDTH - FRAME_WIDTH;

// Synthetic vertical two-finger trackpad scroll with some sideways drift, including the momentum tail
const VERTICAL_TRACKPAD_SCROLL = [
    [0, 4], [1, 4], [1, 12], [2, 30], [3, 45], [-2, 40], [2, 22], [1, 9], [1, 3], [1, 1], [0, 1]
];

function createScroller(options = {}) {
    const frame = document.createElement('div');
    const slidee = document.createElement('div');
    frame.appendChild(slidee);
    document.body.appendChild(frame);
    Object.defineProperty(slidee, 'clientWidth', { value: FRAME_WIDTH });

    const scroller = new ScrollerFactory(frame, {
        horizontal: true,
        allowNativeScroll: false,
        mouseWheel: true,
        scrollBy: 200,
        speed: 0,
        scrollWidth: SCROLL_WIDTH,
        ...options
    });
    scroller.init();
    return { frame, scroller };
}

function wheel(frame, deltaX, deltaY, deltaMode = 0) {
    const event = new WheelEvent('wheel', { deltaX, deltaY, deltaMode, cancelable: true, bubbles: true });
    frame.dispatchEvent(event);
    return event;
}

// In RTL a positive deltaX still scrolls towards the end, but positions are negative,
// so both the deltas and the expected positions are multiplied by `sign`.
// The position is read from the private `_pos`, as nothing public exposes the transform position.
describe.each([
    { name: 'LTR', rtl: false, sign: 1 },
    { name: 'RTL', rtl: true, sign: -1 }
])('scroller wheel handling ($name)', ({ rtl, sign }) => {
    let frame;
    let scroller;

    beforeEach(() => {
        vi.mocked(globalize.getIsRTL).mockReturnValue(rtl);
        ({ frame, scroller } = createScroller());
    });

    afterEach(() => {
        scroller.destroy();
        frame.remove();
    });

    it('does not move or swallow a vertical trackpad scroll with sideways drift', () => {
        scroller.slideTo(300 * sign, true);

        for (const [dx, dy] of VERTICAL_TRACKPAD_SCROLL) {
            const event = wheel(frame, dx * sign, dy);
            expect(event.defaultPrevented).toBe(false);
        }
        expect(scroller._pos.dest).toBe(300 * sign);
    });

    it('leaves events with equal axes to the page', () => {
        scroller.slideTo(300 * sign, true);

        expect(wheel(frame, 3 * sign, 3).defaultPrevented).toBe(false);
        expect(scroller._pos.dest).toBe(300 * sign);
    });

    it('does not move on a plain vertical mouse wheel', () => {
        expect(wheel(frame, 0, 3, 1).defaultPrevented).toBe(false);
        expect(scroller._pos.dest).toBe(0);
    });

    it('moves 1:1 with a horizontal trackpad swipe and consumes it', () => {
        scroller.slideTo(300 * sign, true);

        const event = wheel(frame, 12 * sign, 2);
        expect(event.defaultPrevented).toBe(true);
        expect(scroller._pos.dest).toBe(312 * sign);
    });

    it('moves and consumes a mostly horizontal event that still has vertical motion', () => {
        const event = wheel(frame, 10 * sign, 8);
        expect(event.defaultPrevented).toBe(true);
        expect(scroller._pos.dest).toBe(10 * sign);
    });

    it.each([
        { mode: 1, dx: 3, expected: 200 },
        { mode: 2, dx: 50, expected: 100 }
    ])('scales horizontal deltaMode $mode by scrollBy', ({ mode, dx, expected }) => {
        const event = wheel(frame, dx * sign, 0, mode);
        expect(event.defaultPrevented).toBe(true);
        expect(scroller._pos.dest).toBe(expected * sign);
    });

    it('consumes the event that reaches the edge', () => {
        scroller.slideTo((END - 1) * sign, true);

        expect(wheel(frame, 2 * sign, 0).defaultPrevented).toBe(true);
        expect(scroller._pos.dest).toBe(END * sign);
    });

    it('consumes horizontal events at the edges', () => {
        expect(wheel(frame, -5 * sign, 0).defaultPrevented).toBe(true);
        expect(scroller._pos.dest).toBe(0);

        scroller.slideTo(END * sign, true);
        expect(wheel(frame, 5 * sign, 0).defaultPrevented).toBe(true);
        expect(scroller._pos.dest).toBe(END * sign);
    });
});

describe('scroller wheel handling (unhandled cases)', () => {
    let frame;
    let scroller;

    beforeEach(() => {
        vi.mocked(globalize.getIsRTL).mockReturnValue(false);
    });

    afterEach(() => {
        scroller.destroy();
        frame.remove();
    });

    it('does not consume horizontal events when there is nothing to scroll', () => {
        ({ frame, scroller } = createScroller({ scrollWidth: FRAME_WIDTH }));

        expect(wheel(frame, 10, 0).defaultPrevented).toBe(false);
        expect(scroller._pos.dest).toBe(0);
    });

    it('does not consume horizontal events when mouseWheel is disabled', () => {
        ({ frame, scroller } = createScroller({ mouseWheel: false }));

        expect(wheel(frame, 10, 0).defaultPrevented).toBe(false);
        expect(scroller._pos.dest).toBe(0);
    });

    it('does not bind wheel events with native scroll, as the browser already scrolls', () => {
        const addEventListener = vi.spyOn(HTMLElement.prototype, 'addEventListener');
        ({ frame, scroller } = createScroller({ allowNativeScroll: undefined }));

        expect(frame.classList.contains('scrollX')).toBe(true);
        expect(addEventListener.mock.calls.map(([type]) => type)).not.toContain('wheel');
        expect(wheel(frame, 10, 0).defaultPrevented).toBe(false);
    });
});
