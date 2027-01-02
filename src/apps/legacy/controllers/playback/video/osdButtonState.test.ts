import { describe, expect, it } from 'vitest';

import { getChapterButtonState, getTrackButtonState } from './osdButtonState';

describe('getChapterButtonState', () => {
    it('should hide unavailable chapter buttons by default', () => {
        expect(getChapterButtonState(false, false)).toEqual({ hidden: true, disabled: true });
    });

    it('should show available chapter buttons by default', () => {
        expect(getChapterButtonState(false, true)).toEqual({ hidden: false, disabled: false });
    });

    it('should show unavailable chapter buttons disabled when always shown', () => {
        expect(getChapterButtonState(true, false)).toEqual({ hidden: false, disabled: true });
    });

    it('should show available chapter buttons enabled when always shown', () => {
        expect(getChapterButtonState(true, true)).toEqual({ hidden: false, disabled: false });
    });
});

describe('getTrackButtonState', () => {
    it('should keep hidden track buttons hidden for a single item by default', () => {
        expect(getTrackButtonState(false, false, true)).toEqual({ hidden: true, disabled: true });
    });

    it('should keep visible track buttons visible for a single item by default', () => {
        expect(getTrackButtonState(false, false, false)).toEqual({ hidden: false, disabled: false });
    });

    it('should show track buttons for multiple items by default', () => {
        expect(getTrackButtonState(false, true, true)).toEqual({ hidden: false, disabled: false });
    });

    it('should show track buttons disabled for a single item when always shown', () => {
        expect(getTrackButtonState(true, false, true)).toEqual({ hidden: false, disabled: true });
    });

    it('should show track buttons enabled for multiple items when always shown', () => {
        expect(getTrackButtonState(true, true, true)).toEqual({ hidden: false, disabled: false });
    });
});
