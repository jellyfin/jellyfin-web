import { describe, expect, it } from 'vitest';

import { ANCHOR_BOTTOM_CLASS, applyStyles, getStyles } from './subtitleappearancehelper';

type StyleList = { name: string, value: string }[];

const getStyle = (list: StyleList, name: string) => list.find(style => style.name === name)?.value;

const createElements = () => ({
    window: document.createElement('div'),
    text: document.createElement('div'),
    spacer: document.createElement('div')
});

describe('getStyles vertical position', () => {
    it('should stretch the window over the whole screen', () => {
        const { window } = getStyles({ verticalPosition: -3 }, false);

        expect(getStyle(window, 'top')).toBe('0');
        expect(getStyle(window, 'bottom')).toBe('0');
    });

    it('should have no offset at the edges (-1 and 0)', () => {
        expect(getStyle(getStyles({ verticalPosition: -1 }, false).spacer, 'flex-basis')).toBe('0em');
        expect(getStyle(getStyles({ verticalPosition: 0 }, false).spacer, 'flex-basis')).toBe('0em');
    });

    it('should offset in text lines', () => {
        expect(getStyle(getStyles({ verticalPosition: -3 }, false).spacer, 'flex-basis')).toBe('2.7em');
        expect(getStyle(getStyles({ verticalPosition: -4 }, false).spacer, 'flex-basis')).toBe('4.05em');
        expect(getStyle(getStyles({ verticalPosition: -16 }, false).spacer, 'flex-basis')).toBe('20.25em');
        expect(getStyle(getStyles({ verticalPosition: 16 }, false).spacer, 'flex-basis')).toBe('21.6em');
    });

    it('should also set the prefixed flex-basis for older engines', () => {
        const { spacer } = getStyles({ verticalPosition: 5 }, false);

        expect(getStyle(spacer, '-webkit-flex-basis')).toBe('6.75em');
    });

    it('should size the spacer with the text font size', () => {
        const { text, spacer } = getStyles({ verticalPosition: -3, textSize: 'extralarge' }, false);

        expect(getStyle(spacer, 'font-size')).toBe('2.2em');
        expect(getStyle(spacer, 'font-size')).toBe(getStyle(text, 'font-size'));
    });

    it('should not set position styles on the text', () => {
        const { text } = getStyles({ verticalPosition: 16 }, false);

        expect(getStyle(text, 'margin-top')).toBeUndefined();
        expect(getStyle(text, 'margin-bottom')).toBeUndefined();
    });

    it('should not set position styles for the preview', () => {
        const { window, spacer } = getStyles({ verticalPosition: 16 }, true);

        expect(window).toEqual([]);
        expect(spacer).toEqual([]);
    });
});

describe('applyStyles', () => {
    it('should anchor negative positions to the bottom', () => {
        const elements = createElements();

        applyStyles(elements, { verticalPosition: -4 });

        expect(elements.window.classList.contains(ANCHOR_BOTTOM_CLASS)).toBe(true);
        expect(elements.spacer.style.flexBasis).toBe('4.05em');
        expect(elements.text.style.marginBottom).toBe('');
    });

    it('should anchor zero and positive positions to the top', () => {
        const elements = createElements();

        applyStyles(elements, { verticalPosition: 0 });
        expect(elements.window.classList.contains(ANCHOR_BOTTOM_CLASS)).toBe(false);

        applyStyles(elements, { verticalPosition: 2 });
        expect(elements.window.classList.contains(ANCHOR_BOTTOM_CLASS)).toBe(false);
    });

    it('should update the anchor when the position changes', () => {
        const elements = createElements();

        applyStyles(elements, { verticalPosition: -2 });
        applyStyles(elements, { verticalPosition: 3 });

        expect(elements.window.classList.contains(ANCHOR_BOTTOM_CLASS)).toBe(false);
        expect(elements.spacer.style.flexBasis).toBe('4.05em');
    });

    it('should anchor to the top without an offset when the position is missing', () => {
        const elements = createElements();

        applyStyles(elements, {});

        expect(elements.window.classList.contains(ANCHOR_BOTTOM_CLASS)).toBe(false);
        expect(elements.spacer.style.flexBasis).toBe('');
    });

    it('should not change the anchor of the preview', () => {
        const elements = { ...createElements(), preview: true };

        applyStyles(elements, { verticalPosition: -4 });

        expect(elements.window.classList.contains(ANCHOR_BOTTOM_CLASS)).toBe(false);
        expect(elements.spacer.style.flexBasis).toBe('');
    });
});
