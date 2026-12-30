import { describe, expect, it } from 'vitest';

import { getSoftDisabledProps } from '@/apps/modern/utils/softDisabled';

describe('getSoftDisabledProps', () => {
    it('marks the button as disabled without the disabled attribute', () => {
        expect(getSoftDisabledProps(true)).toEqual({
            'aria-disabled': true,
            className: 'Mui-disabled',
            disableRipple: true
        });
    });

    it('adds nothing when enabled', () => {
        expect(getSoftDisabledProps(false)).toEqual({
            'aria-disabled': undefined,
            className: undefined,
            disableRipple: false
        });
    });

    it('leaves out the disabled look on request', () => {
        expect(getSoftDisabledProps(true, { hasDisabledLook: false })).toEqual({
            'aria-disabled': true,
            className: undefined,
            disableRipple: true
        });
    });

    it('keeps the given class names', () => {
        expect(getSoftDisabledProps(true, { className: 'custom' }).className).toBe('custom Mui-disabled');
        expect(getSoftDisabledProps(false, { className: 'custom' }).className).toBe('custom');
    });
});
