import { describe, expect, it } from 'vitest';

import { formatVideoLevel, hasVideoLevel } from './videoLevel';

describe('videoLevel', () => {
    describe('formatVideoLevel', () => {
        describe('h264', () => {
            it.each([
                { level: 10, expected: '1.0' },
                { level: 11, expected: '1.1' },
                { level: 40, expected: '4.0' },
                { level: 41, expected: '4.1' },
                { level: 51, expected: '5.1' },
                { level: 62, expected: '6.2' }
            ])('formats level $level as $expected', ({ level, expected }) => {
                expect(formatVideoLevel('h264', level)).toBe(expected);
            });

            it('formats level 9 as 1b', () => {
                expect(formatVideoLevel('h264', 9)).toBe('1b');
            });

            it.each([0, 8])('returns level %p unchanged', (level) => {
                expect(formatVideoLevel('h264', level)).toBe(level.toString());
            });
        });

        describe('hevc', () => {
            it.each([
                { level: 30, expected: '1.0' },
                { level: 33, expected: '1.1' },
                { level: 93, expected: '3.1' },
                { level: 120, expected: '4.0' },
                { level: 150, expected: '5.0' },
                { level: 153, expected: '5.1' },
                { level: 186, expected: '6.2' }
            ])('formats level $level as $expected', ({ level, expected }) => {
                expect(formatVideoLevel('hevc', level)).toBe(expected);
            });

            it.each([0, 27, 29, 100])('returns level %p unchanged', (level) => {
                expect(formatVideoLevel('hevc', level)).toBe(level.toString());
            });
        });

        describe('av1', () => {
            it.each([
                { level: 0, expected: '2.0' },
                { level: 4, expected: '3.0' },
                { level: 8, expected: '4.0' },
                { level: 13, expected: '5.1' },
                { level: 15, expected: '5.3' },
                { level: 22, expected: '7.2' },
                { level: 23, expected: '7.3' }
            ])('formats level $level as $expected', ({ level, expected }) => {
                expect(formatVideoLevel('av1', level)).toBe(expected);
            });

            it('applies the formula to indices the spec reserves, like the server', () => {
                expect(formatVideoLevel('av1', 2)).toBe('2.2');
            });

            it.each([24, 31, 32])('returns level %p unchanged', (level) => {
                expect(formatVideoLevel('av1', level)).toBe(level.toString());
            });
        });

        it.each([
            { codec: 'HEVC', level: 153, expected: '5.1' },
            { codec: 'H264', level: 31, expected: '3.1' },
            { codec: 'Av1', level: 13, expected: '5.1' }
        ])('ignores the case of codec $codec', ({ codec, level, expected }) => {
            expect(formatVideoLevel(codec, level)).toBe(expected);
        });

        it.each([
            { codec: 'vp9', level: 31 },
            { codec: 'mpeg2video', level: 4 },
            { codec: undefined, level: 41 },
            { codec: null, level: 41 }
        ])('returns level $level unchanged for codec $codec', ({ codec, level }) => {
            expect(formatVideoLevel(codec, level)).toBe(level.toString());
        });

        it.each([
            { codec: 'h264', level: 4.1 },
            { codec: 'h264', level: -99 },
            { codec: 'av1', level: -1 },
            { codec: 'h264', level: NaN },
            { codec: 'hevc', level: Infinity },
            { codec: 'av1', level: -Infinity }
        ])('returns invalid level $level unchanged for codec $codec', ({ codec, level }) => {
            expect(formatVideoLevel(codec, level)).toBe(level.toString());
        });
    });

    describe('hasVideoLevel', () => {
        it.each([
            { codec: 'h264', level: 41, expected: true },
            { codec: 'av1', level: 0, expected: true },
            { codec: 'AV1', level: 0, expected: true },
            { codec: 'h264', level: 0, expected: false },
            { codec: 'hevc', level: 0, expected: false },
            { codec: 'hevc', level: -99, expected: false },
            { codec: 'av1', level: null, expected: false },
            { codec: undefined, level: undefined, expected: false }
        ])('returns $expected for codec $codec level $level', ({ codec, level, expected }) => {
            expect(hasVideoLevel(codec, level)).toBe(expected);
        });
    });
});
