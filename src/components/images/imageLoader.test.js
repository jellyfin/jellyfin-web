import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./blurhash.worker.ts', () => ({
    default: class {
        addEventListener = vi.fn();
        postMessage = vi.fn();
    }
}));

vi.mock('../../scripts/settings/userSettings', () => ({
    enableFastFadein: () => false,
    enableBlurhash: () => false
}));

class FakeImage {
    static instances = [];

    constructor() {
        this.listeners = { load: new Set(), error: new Set() };
        this._src = '';
        this.srcAssignments = [];
        FakeImage.instances.push(this);
    }

    get src() {
        return this._src;
    }

    set src(value) {
        this._src = value;
        this.srcAssignments.push(value);
    }

    addEventListener(type, listener) {
        this.listeners[type]?.add(listener);
    }

    removeEventListener(type, listener) {
        this.listeners[type]?.delete(listener);
    }

    listenerCount() {
        return this.listeners.load.size + this.listeners.error.size;
    }

    fire(type) {
        for (const listener of [ ...this.listeners[type] ]) {
            listener({ type, target: this });
        }
    }
}

const VISIBLE = { width: 100, height: 100 };
const HIDDEN = { width: 0, height: 0 };

describe('imageLoader', () => {
    let imageLoader;
    let frames;

    const images = () => FakeImage.instances;
    const flushFrames = () => {
        while (frames.length) {
            frames.shift()(0);
        }
    };
    const createCard = (url, tag = 'div') => {
        const elem = document.createElement(tag);
        elem.classList.add('lazy');
        elem.setAttribute('data-src', url);
        document.body.appendChild(elem);
        return elem;
    };
    const enter = elem => imageLoader.fillImage({ target: elem, isIntersecting: true, boundingClientRect: VISIBLE });
    const leave = (elem, rect = VISIBLE) => imageLoader.fillImage({ target: elem, isIntersecting: false, boundingClientRect: rect });
    const loadCard = elem => {
        enter(elem);
        images().at(-1).fire('load');
        flushFrames();
    };

    beforeEach(async () => {
        FakeImage.instances = [];
        frames = [];
        vi.useFakeTimers();
        vi.stubGlobal('Image', FakeImage);
        vi.stubGlobal('requestAnimationFrame', cb => frames.push(cb));
        vi.resetModules();
        imageLoader = await import('./imageLoader');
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

        preloader.fire('load');
        flushFrames();

        expect(elem.style.backgroundImage).toBe('');
        expect(elem.getAttribute('data-src')).toBe('http://localhost/a.jpg');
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

        it('releases the slot after 15000 ms without cancelling the preload', () => {
            startFiveCards();
            expect(images()).toHaveLength(4);

            vi.advanceTimersByTime(14999);
            expect(images()).toHaveLength(4);

            vi.advanceTimersByTime(1);
            expect(images()).toHaveLength(5);
            expect(images()[4].src).toBe('http://localhost/4.jpg');
            expect(images()[0].src).toBe('http://localhost/0.jpg');
            expect(images()[0].listenerCount()).toBeGreaterThan(0);
        });

        it('still applies the image when a timed-out preload loads late, without releasing twice', () => {
            const cards = startFiveCards();
            vi.advanceTimersByTime(15000);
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
    });

    describe('unloading', () => {
        const url = 'http://localhost/a.jpg';
        let elem;

        beforeEach(() => {
            vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([ {} ]);
            elem = createCard(url);
            document.body.appendChild(elem);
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

    it('starts a lazyImage call before queued card images when a slot frees', () => {
        const cards = [ 0, 1, 2, 3, 4, 5 ].map(i => createCard(`http://localhost/${i}.jpg`));
        cards.forEach(enter);
        expect(images()).toHaveLength(4);

        const elem = document.createElement('div');
        imageLoader.lazyImage(elem, 'http://localhost/backdrop.jpg');
        expect(images()).toHaveLength(4);

        images()[0].fire('load');

        expect(images()).toHaveLength(5);
        expect(images()[4].src).toBe('http://localhost/backdrop.jpg');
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
