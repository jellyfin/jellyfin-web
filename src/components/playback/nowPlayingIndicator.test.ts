import { describe, expect, it } from 'vitest';

import { markNowPlaying, NOW_PLAYING_CLASS } from './nowPlayingIndicator';

function createList(ids: string[]) {
    const root = document.createElement('div');
    root.innerHTML = ids.map(id => `<div class="listItem" data-id="${id}"></div>`).join('');
    return root;
}

function markedIds(root: HTMLElement) {
    return Array.from(root.querySelectorAll<HTMLElement>(`.${NOW_PLAYING_CLASS}`)).map(elem => elem.dataset.id);
}

describe('markNowPlaying', () => {
    it('marks the list item of the playing item', () => {
        const root = createList(['a', 'b', 'c']);

        markNowPlaying(root, 'b');

        expect(markedIds(root)).toEqual(['b']);
    });

    it('moves the mark when the playing item changes', () => {
        const root = createList(['a', 'b', 'c']);

        markNowPlaying(root, 'a');
        markNowPlaying(root, 'c');

        expect(markedIds(root)).toEqual(['c']);
    });

    it('clears the mark when nothing is playing', () => {
        const root = createList(['a', 'b']);

        markNowPlaying(root, 'a');
        markNowPlaying(root, null);

        expect(markedIds(root)).toEqual([]);
    });

    it('marks every list item for the same item', () => {
        const root = createList(['a', 'b', 'a']);

        markNowPlaying(root, 'a');

        expect(markedIds(root)).toEqual(['a', 'a']);
    });

    it('does not mark elements that are not list items', () => {
        const root = createList(['a']);
        root.insertAdjacentHTML('beforeend', '<div class="card" data-id="a"></div>');

        markNowPlaying(root, 'a');

        expect(root.querySelector('.card')?.classList.contains(NOW_PLAYING_CLASS)).toBe(false);
    });
});
