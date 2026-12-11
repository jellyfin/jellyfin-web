import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fillImage } from './imageLoader';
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
