import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/images/blurhash.worker.ts', () => ({
    default: class {
        addEventListener = vi.fn();
        postMessage = vi.fn();
    }
}));

vi.mock('@/scripts/settings/userSettings', () => ({
    enableFastFadein: () => false,
    enableBlurhash: () => false
}));

type ImageEventType = 'load' | 'error';
type ImageListener = (event: { type: ImageEventType, target: FakeImage }) => void;
type FrameCallback = (time: number) => void;
type ImageLoaderModule = typeof import('@/components/images/imageLoader');
type FillImageEntry = Pick<IntersectionObserverEntry, 'target' | 'isIntersecting' | 'boundingClientRect'>;

// Mirrors of the loader's private limits
const MAX_SLOTS = 4;
const MAX_IN_FLIGHT = 5;
const SLOT_TIMEOUT = 4000;
const IN_FLIGHT_TIMEOUT = 30000;

class FakeImage {
    static readonly instances: FakeImage[] = [];

    readonly listeners: Record<ImageEventType, Set<ImageListener>> = { load: new Set(), error: new Set() };
    readonly srcAssignments: string[] = [];
    private srcValue = '';

    constructor() {
        FakeImage.instances.push(this);
    }

    get src() {
        return this.srcValue;
    }

    set src(value: string) {
        this.srcValue = value;
        this.srcAssignments.push(value);
    }

    addEventListener(type: ImageEventType, listener: ImageListener) {
        this.listeners[type].add(listener);
    }

    removeEventListener(type: ImageEventType, listener: ImageListener) {
        this.listeners[type].delete(listener);
    }

    listenerCount() {
        return this.listeners.load.size + this.listeners.error.size;
    }

    fire(type: ImageEventType) {
        for (const listener of [ ...this.listeners[type] ]) {
            listener({ type, target: this });
        }
    }
}

const VISIBLE = { width: 100, height: 100 } as DOMRectReadOnly;
const HIDDEN = { width: 0, height: 0 } as DOMRectReadOnly;

describe('imageLoader', () => {
    let imageLoader: ImageLoaderModule;
    let frames: FrameCallback[];

    const images = () => FakeImage.instances;
    const flushFrames = () => {
        while (frames.length) {
            frames.shift()?.(0);
        }
    };
    const createCard = (url: string, tag = 'div') => {
        const elem = document.createElement(tag);
        elem.classList.add('lazy');
        elem.setAttribute('data-src', url);
        document.body.appendChild(elem);
        return elem;
    };
    const enter = (elem: Element) => {
        const entry: FillImageEntry = { target: elem, isIntersecting: true, boundingClientRect: VISIBLE };
        imageLoader.fillImage(entry);
    };
    const leave = (elem: Element, rect = VISIBLE) => {
        const entry: FillImageEntry = { target: elem, isIntersecting: false, boundingClientRect: rect };
        imageLoader.fillImage(entry);
    };
    const createBackdrop = () => {
        const elem = document.createElement('div');
        document.body.appendChild(elem);
        return elem;
    };
    // The counters are private: from an idle loader, exactly MAX_SLOTS new cards start, then
    // MAX_IN_FLIGHT once their slots time out. A leaked or double-released count changes either number.
    // It leaves its probes in flight, so call it once, at the end of a test.
    let probeId = 0;
    const expectCountersAtRest = () => {
        const before = images().length;
        for (let i = 0; i <= MAX_IN_FLIGHT; i++) {
            enter(createCard(`http://localhost/probe-${probeId++}.jpg`));
        }
        expect(images().length - before).toBe(MAX_SLOTS);
        vi.advanceTimersByTime(SLOT_TIMEOUT);
        expect(images().length - before).toBe(MAX_IN_FLIGHT);
    };
    const loadCard = (elem: Element) => {
        enter(elem);
        images().at(-1)?.fire('load');
        flushFrames();
    };

    beforeEach(async () => {
        FakeImage.instances.length = 0;
        frames = [];
        vi.useFakeTimers();
        vi.stubGlobal('Image', FakeImage);
        vi.stubGlobal('requestAnimationFrame', (cb: FrameCallback) => frames.push(cb));
        vi.resetModules();
        imageLoader = await import('@/components/images/imageLoader');
    });

    afterEach(() => {
        vi.clearAllTimers();
        vi.useRealTimers();
        vi.unstubAllGlobals();
        document.body.innerHTML = '';
    });

    it('restores the fallback when a preload fails', () => {
        const elem = createCard('http://localhost/a.jpg');
        enter(elem);
        expect(elem.classList.contains('lazy-hidden')).toBe(true);

        images()[0].fire('error');

        expect(elem.classList.contains('lazy-hidden')).toBe(false);
        expect(elem.getAttribute('data-src')).toBe('http://localhost/a.jpg');
        expect(elem.classList.contains('lazy-image-fadein')).toBe(false);
        expect(elem.classList.contains('lazy-image-fadein-fast')).toBe(false);
    });

    it('retries a failed preload after the backoff and applies the image on success', () => {
        const url = 'http://localhost/a.jpg';
        const elem = createCard(url);
        enter(elem);
        images()[0].fire('error');

        vi.advanceTimersByTime(999);
        expect(images()).toHaveLength(1);
        vi.advanceTimersByTime(1);
        expect(images()).toHaveLength(2);
        expect(images()[1].src).toBe(url);

        images()[1].fire('load');
        flushFrames();

        expect(elem.style.backgroundImage).toContain(url);
        expect(elem.hasAttribute('data-src')).toBe(false);
        expect(elem.classList.contains('lazy-hidden')).toBe(false);
    });

    it('stops retrying after the initial attempt plus 3 retries', () => {
        const elem = createCard('http://localhost/a.jpg');
        enter(elem);
        images()[0].fire('error');
        vi.advanceTimersByTime(1000);
        expect(images()).toHaveLength(2);
        images()[1].fire('error');
        vi.advanceTimersByTime(1999);
        expect(images()).toHaveLength(2);
        vi.advanceTimersByTime(1);
        expect(images()).toHaveLength(3);
        images()[2].fire('error');
        vi.advanceTimersByTime(3999);
        expect(images()).toHaveLength(3);
        vi.advanceTimersByTime(1);
        expect(images()).toHaveLength(4);
        images()[3].fire('error');
        expect(vi.getTimerCount()).toBe(0);

        vi.advanceTimersByTime(600000);

        expect(images()).toHaveLength(4);
        expect(elem.getAttribute('data-src')).toBe('http://localhost/a.jpg');
        expect(elem.classList.contains('lazy-hidden')).toBe(false);
    });

    it('cancels the pending retry when the card leaves view during the backoff', () => {
        const elem = createCard('http://localhost/a.jpg');
        enter(elem);
        images()[0].fire('error');

        leave(elem);
        vi.advanceTimersByTime(600000);

        expect(images()).toHaveLength(1);
    });

    it('cancels an in-flight preload when the card leaves view', () => {
        const elem = createCard('http://localhost/a.jpg');
        enter(elem);
        const preloader = images()[0];

        leave(elem);

        expect(preloader.src).toBe('');
        expect(preloader.listenerCount()).toBe(0);
        expect(vi.getTimerCount()).toBe(0);

        preloader.fire('load');
        flushFrames();

        expect(elem.style.backgroundImage).toBe('');
        expect(elem.getAttribute('data-src')).toBe('http://localhost/a.jpg');
    });

    it('leaves no timers or held counts behind after a load', () => {
        loadCard(createCard('http://localhost/a.jpg'));

        expect(vi.getTimerCount()).toBe(0);
        vi.advanceTimersByTime(IN_FLIGHT_TIMEOUT);
        expectCountersAtRest();
    });

    it('restarts a pending retry right away, with a fresh backoff, when the card re-enters view', () => {
        const elem = createCard('http://localhost/a.jpg');
        enter(elem);
        images()[0].fire('error');
        vi.advanceTimersByTime(1000);
        images()[1].fire('error');

        // Waiting 2000 ms for the second retry: re-entering starts it now
        enter(elem);
        expect(images()).toHaveLength(3);

        // The backoff starts over at 1000 ms
        images()[2].fire('error');
        vi.advanceTimersByTime(999);
        expect(images()).toHaveLength(3);
        vi.advanceTimersByTime(1);
        expect(images()).toHaveLength(4);
    });

    it('does not apply the image when the frame callback runs after the card left view', () => {
        const elem = createCard('http://localhost/a.jpg');
        enter(elem);
        images()[0].fire('load');
        expect(frames).toHaveLength(1);

        leave(elem);
        flushFrames();

        expect(elem.style.backgroundImage).toBe('');
        expect(elem.getAttribute('data-src')).toBe('http://localhost/a.jpg');
        expect(elem.classList.contains('lazy-image-fadein')).toBe(false);
    });

    it('caps concurrent preloads at 4 and starts the next when one completes', () => {
        const cards = [ 0, 1, 2, 3, 4, 5 ].map(i => createCard(`http://localhost/${i}.jpg`));
        cards.forEach(enter);

        expect(images()).toHaveLength(4);
        expect(images().every(img => img.src !== '')).toBe(true);

        images()[0].fire('load');

        expect(images()).toHaveLength(5);
        expect(images()[4].src).toBe('http://localhost/4.jpg');
    });

    it('skips queued cards that left view and does not leak the slot', () => {
        const cards = [ 0, 1, 2, 3, 4, 5 ].map(i => createCard(`http://localhost/${i}.jpg`));
        cards.slice(0, 5).forEach(enter);
        expect(images()).toHaveLength(4);

        leave(cards[4]);
        images()[0].fire('load');
        expect(images()).toHaveLength(4);

        enter(cards[5]);
        expect(images()).toHaveLength(5);
        expect(images()[4].src).toBe('http://localhost/5.jpg');
    });

    it('frees the slot when an in-flight preload is cancelled', () => {
        const cards = [ 0, 1, 2, 3, 4 ].map(i => createCard(`http://localhost/${i}.jpg`));
        cards.forEach(enter);
        expect(images()).toHaveLength(4);

        leave(cards[0]);

        expect(images()).toHaveLength(5);
        expect(images()[4].src).toBe('http://localhost/4.jpg');
    });

    describe('stalled preloads', () => {
        const startFiveCards = () => {
            const cards = [ 0, 1, 2, 3, 4 ].map(i => createCard(`http://localhost/${i}.jpg`));
            cards.forEach(enter);
            return cards;
        };

        it('releases the slot after the slot timeout without cancelling the preload', () => {
            startFiveCards();
            expect(images()).toHaveLength(4);

            vi.advanceTimersByTime(SLOT_TIMEOUT - 1);
            expect(images()).toHaveLength(4);

            vi.advanceTimersByTime(1);
            expect(images()).toHaveLength(5);
            expect(images()[4].src).toBe('http://localhost/4.jpg');
            expect(images()[0].src).toBe('http://localhost/0.jpg');
            expect(images()[0].listenerCount()).toBeGreaterThan(0);
        });

        it('still applies the image when a timed-out preload loads late, without releasing twice', () => {
            const cards = startFiveCards();
            vi.advanceTimersByTime(SLOT_TIMEOUT);
            expect(images()).toHaveLength(5);

            // Late loads of all four timed-out preloads must not release their slots a second time
            for (const img of images().slice(0, 4)) {
                img.fire('load');
            }
            flushFrames();

            expect(cards[0].style.backgroundImage).toContain('http://localhost/0.jpg');
            expect(cards[0].hasAttribute('data-src')).toBe(false);

            // Only the preload of card 4 still holds a slot, so exactly 3 more may start
            for (const i of [ 5, 6, 7, 8, 9 ]) {
                enter(createCard(`http://localhost/${i}.jpg`));
            }
            expect(images()).toHaveLength(8);
        });

        // Five hung preloads: cards 0-3 at 0 ms, card 4 once the slots free at 4000 ms.
        // Returns at 8000 ms: every slot is free again, but the in-flight cap is full.
        const FILLED_AT = 2 * SLOT_TIMEOUT;
        const fillInFlightCap = () => {
            const cards = startFiveCards();
            vi.advanceTimersByTime(SLOT_TIMEOUT);
            expect(images()).toHaveLength(MAX_IN_FLIGHT);
            vi.advanceTimersByTime(SLOT_TIMEOUT);
            return cards;
        };

        it('does not start more card preloads while the in-flight cap is full', () => {
            fillInFlightCap();

            enter(createCard('http://localhost/5.jpg'));

            expect(images()).toHaveLength(5);
        });

        it('starts the next card when a stalled request loads after its slot was freed', () => {
            fillInFlightCap();
            enter(createCard('http://localhost/5.jpg'));

            images()[0].fire('load');

            expect(images()).toHaveLength(6);
            expect(images()[5].src).toBe('http://localhost/5.jpg');
        });

        it('starts the next card when a stalled card leaves view', () => {
            const cards = fillInFlightCap();
            enter(createCard('http://localhost/5.jpg'));

            leave(cards[0]);

            expect(images()[0].src).toBe('');
            expect(images()).toHaveLength(6);
            expect(images()[5].src).toBe('http://localhost/5.jpg');
        });

        it('starts the next card when a stalled card gets a new URL, and queues the new URL', () => {
            const cards = fillInFlightCap();
            enter(createCard('http://localhost/5.jpg'));

            cards[0].setAttribute('data-src', 'http://localhost/0b.jpg');
            enter(cards[0]);

            expect(images()[0].src).toBe('');
            expect(images()).toHaveLength(6);
            expect(images()[5].src).toBe('http://localhost/5.jpg');

            images()[1].fire('load');
            expect(images()).toHaveLength(7);
            expect(images()[6].src).toBe('http://localhost/0b.jpg');
        });

        it('starts the next card when a stalled request errors, and queues its retry behind the cap', () => {
            fillInFlightCap();
            enter(createCard('http://localhost/5.jpg'));

            images()[0].fire('error');
            expect(images()).toHaveLength(6);
            expect(images()[5].src).toBe('http://localhost/5.jpg');

            vi.advanceTimersByTime(1000);
            expect(images()).toHaveLength(6);

            images()[1].fire('load');
            expect(images()).toHaveLength(7);
            expect(images()[6].src).toBe('http://localhost/0.jpg');
        });

        it('drops a retry waiting for the cap when its card leaves view', () => {
            const cards = fillInFlightCap();
            enter(createCard('http://localhost/5.jpg'));
            images()[0].fire('error');
            vi.advanceTimersByTime(1000);

            leave(cards[0]);
            images()[1].fire('load');
            expect(images()).toHaveLength(6);

            enter(createCard('http://localhost/6.jpg'));
            expect(images()).toHaveLength(7);
            expect(images()[6].src).toBe('http://localhost/6.jpg');
        });

        it('releases both counts once when a card is cancelled after its slot timed out', () => {
            const elem = createCard('http://localhost/a.jpg');
            enter(elem);
            vi.advanceTimersByTime(SLOT_TIMEOUT + 1000);

            leave(elem);

            expect(vi.getTimerCount()).toBe(0);
            expectCountersAtRest();
        });

        it('stops counting a hung request toward the cap after the in-flight timeout without cancelling it', () => {
            const cards = fillInFlightCap();
            enter(createCard('http://localhost/5.jpg'));

            vi.advanceTimersByTime(IN_FLIGHT_TIMEOUT - FILLED_AT - 1);
            expect(images()).toHaveLength(5);
            vi.advanceTimersByTime(1);

            expect(images()).toHaveLength(6);
            expect(images()[0].src).toBe('http://localhost/0.jpg');
            images()[0].fire('load');
            flushFrames();
            expect(cards[0].style.backgroundImage).toContain('http://localhost/0.jpg');
        });

        it('does not free the in-flight count twice when a request loads after its in-flight timeout', () => {
            // 0 ms: cards 0-3 start
            for (const i of [ 0, 1, 2, 3 ]) {
                enter(createCard(`http://localhost/${i}.jpg`));
            }
            // 5000 ms: card 4 starts (in-flight timeout at 35000 ms), cards 5-9 wait for the cap
            vi.advanceTimersByTime(5000);
            for (const i of [ 4, 5, 6, 7, 8, 9 ]) {
                enter(createCard(`http://localhost/${i}.jpg`));
            }
            expect(images()).toHaveLength(5);

            // 30000 ms: cards 0-3 stop counting, cards 5-8 take the 4 slots and fill the cap again
            vi.advanceTimersByTime(25000);
            expect(images()).toHaveLength(9);

            // Late loads of cards 0-1 were already uncounted, so they must not make room
            images()[0].fire('load');
            images()[1].fire('load');
            // 34000 ms: slots of cards 5-8 free, but 5 requests are still in flight
            vi.advanceTimersByTime(4000);
            expect(images()).toHaveLength(9);

            // 35000 ms: card 4 stops counting, so card 9 starts
            vi.advanceTimersByTime(1000);
            expect(images()).toHaveLength(10);
            expect(images()[9].src).toBe('http://localhost/9.jpg');
        });

        it('starts a lazyImage call right away while the in-flight cap is full', () => {
            fillInFlightCap();

            imageLoader.lazyImage(createBackdrop(), 'http://localhost/backdrop.jpg');

            expect(images()).toHaveLength(6);
            expect(images()[5].src).toBe('http://localhost/backdrop.jpg');
        });

        it('retries a failed lazyImage right away while the in-flight cap is full', () => {
            fillInFlightCap();
            imageLoader.lazyImage(createBackdrop(), 'http://localhost/backdrop.jpg');
            images()[5].fire('error');

            vi.advanceTimersByTime(1000);

            expect(images()).toHaveLength(7);
            expect(images()[6].src).toBe('http://localhost/backdrop.jpg');
        });
    });

    describe('unloading', () => {
        const url = 'http://localhost/a.jpg';
        let elem: HTMLElement;

        beforeEach(() => {
            vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([ {} as DOMRect ] as unknown as DOMRectList);
            elem = createCard(url);
            loadCard(elem);
        });

        it('unloads a loaded card 5000 ms after it leaves view', () => {
            expect(elem.hasAttribute('data-src')).toBe(false);
            leave(elem);

            vi.advanceTimersByTime(4999);
            expect(elem.hasAttribute('data-src')).toBe(false);

            vi.advanceTimersByTime(1);
            expect(elem.getAttribute('data-src')).toBe(url);
            expect(elem.classList.contains('lazy-hidden')).toBe(true);
            expect(elem.classList.contains('lazy-image-fadein')).toBe(false);
            expect(elem.classList.contains('lazy-image-fadein-fast')).toBe(false);
            expect(elem.style.backgroundImage).toBe('none');
        });

        it('does not unload or reload when the card re-enters view within 5000 ms', () => {
            expect(elem.hasAttribute('data-src')).toBe(false);
            const count = images().length;

            leave(elem);
            vi.advanceTimersByTime(3000);
            enter(elem);
            vi.advanceTimersByTime(10000);

            expect(elem.hasAttribute('data-src')).toBe(false);
            expect(elem.classList.contains('lazy-hidden')).toBe(false);
            expect(images()).toHaveLength(count);
        });

        it('does not unload when the entry has a zero-size rect (hidden view)', () => {
            expect(elem.hasAttribute('data-src')).toBe(false);
            leave(elem, HIDDEN);
            vi.advanceTimersByTime(60000);

            expect(elem.hasAttribute('data-src')).toBe(false);
            expect(elem.classList.contains('lazy-hidden')).toBe(false);
        });
    });

    it('lazyImage loads a div through background-image', () => {
        const url = 'http://localhost/a.jpg';
        const elem = createCard(url);

        imageLoader.lazyImage(elem);
        images()[0].fire('load');
        flushFrames();

        expect(elem.style.backgroundImage).toContain(url);
        expect(elem.hasAttribute('data-src')).toBe(false);
    });

    it('setLazyImage loads an IMG through src', () => {
        const url = 'http://localhost/a.jpg';
        const elem = document.createElement('img');

        imageLoader.setLazyImage(elem, url);
        images()[0].fire('load');
        flushFrames();

        expect(elem.getAttribute('src')).toBe(url);
        expect(elem.hasAttribute('data-src')).toBe(false);
        expect(elem.classList.contains('lazy-hidden')).toBe(false);
    });

    it('starts a lazyImage call right away while card images wait for a slot', () => {
        const cards = [ 0, 1, 2, 3, 4, 5 ].map(i => createCard(`http://localhost/${i}.jpg`));
        cards.forEach(enter);
        expect(images()).toHaveLength(4);

        const elem = document.createElement('div');
        imageLoader.lazyImage(elem, 'http://localhost/backdrop.jpg');

        expect(images()).toHaveLength(5);
        expect(images()[4].src).toBe('http://localhost/backdrop.jpg');

        // The backdrop holds a slot too, so a card only starts once two slots free up
        images()[0].fire('load');
        expect(images()).toHaveLength(5);
        images()[1].fire('load');
        expect(images()).toHaveLength(6);
        expect(images()[5].src).toBe('http://localhost/4.jpg');
    });

    it('returns the counters to rest after lazyImage calls push them over the caps', () => {
        const elems = [ 0, 1, 2, 3, 4, 5, 6 ].map(createBackdrop);
        for (const [ i, elem ] of elems.entries()) {
            imageLoader.lazyImage(elem, `http://localhost/art-${i}.jpg`);
        }
        expect(images()).toHaveLength(7);

        // Loaded, failed for good after its retry was cancelled, and cancelled while stalled
        for (const img of images().slice(0, 4)) {
            img.fire('load');
        }
        images()[4].fire('error');
        imageLoader.cancelLazyImage(elems[4]);
        vi.advanceTimersByTime(SLOT_TIMEOUT + 1000);
        imageLoader.cancelLazyImage(elems[5]);
        imageLoader.cancelLazyImage(elems[6]);
        flushFrames();

        expect(vi.getTimerCount()).toBe(0);
        expectCountersAtRest();
    });

    it('does not apply a loaded image whose frame runs after the element got a new URL', () => {
        const elem = createBackdrop();
        imageLoader.lazyImage(elem, 'http://localhost/a.jpg');
        images()[0].fire('load');

        imageLoader.lazyImage(elem, 'http://localhost/b.jpg');
        flushFrames();
        expect(elem.style.backgroundImage).toBe('');

        images()[1].fire('load');
        flushFrames();
        expect(elem.style.backgroundImage).toContain('b.jpg');
    });

    it('retries a failed lazyImage preload that has no data-src', () => {
        const url = 'http://localhost/backdrop.jpg';
        const elem = document.createElement('div');
        document.body.appendChild(elem);
        expect(elem.hasAttribute('data-src')).toBe(false);

        imageLoader.lazyImage(elem, url);
        images()[0].fire('error');

        vi.advanceTimersByTime(999);
        expect(images()).toHaveLength(1);
        vi.advanceTimersByTime(1);
        expect(images()).toHaveLength(2);
        expect(images()[1].src).toBe(url);

        images()[1].fire('load');
        flushFrames();

        expect(elem.style.backgroundImage).toContain(url);
        expect(elem.classList.contains('lazy-hidden')).toBe(false);
    });

    it('does not retry a failed preload once the element is detached', () => {
        const elem = document.createElement('div');
        document.body.appendChild(elem);

        imageLoader.lazyImage(elem, 'http://localhost/backdrop.jpg');
        images()[0].fire('error');
        expect(elem.classList.contains('lazy-hidden')).toBe(false);
        elem.remove();

        vi.advanceTimersByTime(1000);
        vi.advanceTimersByTime(10000);

        expect(images()).toHaveLength(1);
        expect(elem.classList.contains('lazy-hidden')).toBe(false);
    });

    it('clears the previously applied image before showing the fallback on error', () => {
        const elem = document.createElement('div');
        document.body.appendChild(elem);

        imageLoader.lazyImage(elem, 'http://localhost/a.jpg');
        images()[0].fire('load');
        flushFrames();
        expect(elem.style.backgroundImage).toContain('a.jpg');

        imageLoader.lazyImage(elem, 'http://localhost/b.jpg');
        images()[1].fire('error');

        expect(elem.style.backgroundImage).not.toContain('a.jpg');
        expect(elem.classList.contains('lazy-hidden')).toBe(false);

        vi.advanceTimersByTime(1000);
        images()[2].fire('load');
        flushFrames();

        expect(elem.style.backgroundImage).toContain('b.jpg');
    });

    it('cancelLazyImage stops the pending retry of a lazyImage element', () => {
        const elem = document.createElement('div');
        document.body.appendChild(elem);

        imageLoader.lazyImage(elem, 'http://localhost/art.jpg');
        images()[0].fire('error');

        imageLoader.cancelLazyImage(elem);
        vi.advanceTimersByTime(600000);
        flushFrames();

        expect(images()).toHaveLength(1);
    });

    it('cancelLazyImage removes lazy-hidden, frees its slot and makes a late load inert', () => {
        const elem = document.createElement('div');
        document.body.appendChild(elem);
        imageLoader.lazyImage(elem, 'http://localhost/art.jpg');
        const preloader = images()[0];
        const cards = [ 1, 2, 3, 4, 5 ].map(i => createCard(`http://localhost/${i}.jpg`));
        cards.forEach(enter);
        expect(images()).toHaveLength(4);

        imageLoader.cancelLazyImage(elem);

        expect(elem.classList.contains('lazy-hidden')).toBe(false);
        expect(preloader.src).toBe('');
        expect(images()).toHaveLength(5);
        expect(images()[4].src).toBe('http://localhost/4.jpg');

        preloader.fire('load');
        flushFrames();

        expect(elem.style.backgroundImage).toBe('');
        expect(elem.classList.contains('lazy-hidden')).toBe(false);
    });

    it('creates a single preloader for repeated intersecting entries of the same card', () => {
        const elem = createCard('http://localhost/a.jpg');

        enter(elem);
        enter(elem);

        expect(images()).toHaveLength(1);
    });
});
