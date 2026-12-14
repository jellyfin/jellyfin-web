import { afterEach, describe, expect, it, vi } from 'vitest';
import multiDownload from './multiDownload';

vi.mock('./browser', () => ({ default: { iOS: true } }));

describe('multiDownload() on iOS', () => {
    afterEach(() => {
        for (const frame of document.querySelectorAll('iframe')) frame.remove();
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('saves a converted copy through the link because the iframe would play it', () => {
        vi.useFakeTimers();
        const saved: string[] = [];
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
            saved.push(this.download);
        });

        multiDownload(['https://example.com/videos/hd/stream.mp4'], ['Clip (4 Mbps).mp4']);
        vi.runAllTimers();

        expect(saved).toEqual(['Clip (4 Mbps).mp4']);
        expect(document.querySelector('iframe')).toBeNull();
    });

    it('keeps the iframe for originals', () => {
        vi.useFakeTimers();
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

        multiDownload(['https://example.com/Items/hd/Download']);

        expect(click).not.toHaveBeenCalled();
        expect(document.querySelector('iframe')?.src).toBe('https://example.com/Items/hd/Download');
    });
});
