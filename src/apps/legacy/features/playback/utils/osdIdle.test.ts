import { describe, expect, it } from 'vitest';

import { isOsdIdleBlockedByDialog } from './osdIdle';

describe('isOsdIdleBlockedByDialog', () => {
    it('Should not block when there is no opened dialog', () => {
        expect(isOsdIdleBlockedByDialog(null)).toBe(false);
    });

    it('Should block when a regular dialog is opened', () => {
        const dialog = document.createElement('div');
        dialog.classList.add('dialog', 'opened');

        expect(isOsdIdleBlockedByDialog(dialog)).toBe(true);
    });

    it('Should not block when a slideshow dialog is opened', () => {
        const dialog = document.createElement('div');
        dialog.classList.add('dialog', 'opened', 'slideshowDialog');

        expect(isOsdIdleBlockedByDialog(dialog)).toBe(false);
    });
});
