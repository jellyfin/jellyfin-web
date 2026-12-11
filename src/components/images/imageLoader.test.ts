import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fillImage, lazyImage } from './imageLoader';
import layoutManager from '../layoutManager';

vi.mock('./blurhash.worker.ts', () => ({
    default: class {
        addEventListener() { /* blurhash is not used in these tests */ }
    }
}));
vi.mock('../../scripts/settings/userSettings', () => ({
    enableFastFadein: () => false,
    enableBlurhash: () => false
}));
vi.mock('../layoutManager', () => ({
    default: { tv: false }
}));

const url = 'https://example.com/poster.jpg';

const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0));

function leaveView(target: HTMLElement, width: number, height: number) {
    fillImage({ target, isIntersecting: false, boundingClientRect: { width, height } });
}

function expectImageShown(card: HTMLElement) {
    expect(card.style.backgroundImage).toContain(url);
    expect(card).not.toHaveAttribute('data-src');
    expect(card).not.toHaveClass('lazy-hidden');
}

describe('fillImage when a card leaves the view', () => {
    let card: HTMLDivElement;

    beforeEach(() => {
        layoutManager.tv = false;
        card = document.createElement('div');
        card.style.backgroundImage = `url('${url}')`;
        card.classList.add('lazy-image-fadein');
    });

    it('keeps the image outside TV layout', () => {
        leaveView(card, 200, 300);
        expectImageShown(card);
    });

    it('keeps the image when the page is hidden in TV layout', () => {
        layoutManager.tv = true;
        leaveView(card, 0, 0);
        expectImageShown(card);
    });

    it('unloads the image when the card is scrolled out of view in TV layout', () => {
        layoutManager.tv = true;
        leaveView(card, 200, 300);
        expect(card.style.backgroundImage).toBe('none');
        expect(card).toHaveAttribute('data-src', url);
        expect(card).toHaveClass('lazy-hidden');
    });
});

describe('lazyImage', () => {
    let card: HTMLDivElement;
    let preloader: HTMLImageElement;

    beforeEach(() => {
        card = document.createElement('div');
        card.setAttribute('data-src', url);
        preloader = document.createElement('img');
        vi.stubGlobal('Image', class {
            constructor() {
                return preloader;
            }
        });
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
            callback(0);
            return 0;
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    function setPreloader(decode: (() => Promise<void>) | undefined, naturalWidth = 0) {
        Object.defineProperty(preloader, 'decode', { configurable: true, value: decode });
        Object.defineProperty(preloader, 'naturalWidth', { configurable: true, value: naturalWidth });
    }

    it('shows the image once it is decoded', async () => {
        setPreloader(() => Promise.resolve());
        lazyImage(card);
        await flushPromises();
        expectImageShown(card);
    });

    it('shows the image when decode fails but the image loaded', async () => {
        setPreloader(() => Promise.reject(new Error('EncodingError')), 200);
        lazyImage(card);
        await flushPromises();
        expectImageShown(card);
    });

    it('keeps the card hidden when the image failed to load', async () => {
        setPreloader(() => Promise.reject(new Error('EncodingError')), 0);
        lazyImage(card);
        await flushPromises();
        expect(card).toHaveAttribute('data-src', url);
        expect(card).toHaveClass('lazy-hidden');
    });

    it('waits for the load event when decode is not supported', () => {
        setPreloader(undefined);
        lazyImage(card);
        expect(card).toHaveClass('lazy-hidden');

        preloader.dispatchEvent(new Event('load'));
        expectImageShown(card);
    });
});
