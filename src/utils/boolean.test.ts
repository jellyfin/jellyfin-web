import { describe, expect, it, vi } from 'vitest';

import { formatBoolean } from './boolean';

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string) => `translated:${key}`
    }
}));

describe('formatBoolean', () => {
    it.each([true, 1])('translates %s as Yes', value => {
        expect(formatBoolean(value)).toBe('translated:Yes');
    });

    it.each([false, 0, null, undefined])('translates %s as No', value => {
        expect(formatBoolean(value)).toBe('translated:No');
    });
});
