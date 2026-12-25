import { describe, expect, it } from 'vitest';

import { formatDurationShort } from './duration';

describe('formatDurationShort', () => {
    it('formats minutes, whole hours and mixed hours/minutes', () => {
        expect(formatDurationShort(12 * 60 * 10_000_000)).toBe('12m');
        expect(formatDurationShort(60 * 60 * 10_000_000)).toBe('1h');
        expect(formatDurationShort(90 * 60 * 10_000_000)).toBe('1h 30m');
    });

    it('never emits a negative duration', () => {
        expect(formatDurationShort(-1)).toBe('0m');
    });
});
