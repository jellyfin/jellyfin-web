import { afterEach, describe, expect, it, vi } from 'vitest';

import { getMaxBandwidth } from './bitrateTest';

describe('getMaxBandwidth', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it.each([[100, 70_000_000], [2.5, 1_750_000]])('converts %s Mbps to %s bps with headroom', (downlinkMax, expected) => {
        vi.stubGlobal('navigator', { connection: { downlinkMax } });
        expect(getMaxBandwidth()).toBe(expected);
    });

    it.each([undefined, 0, -1, Infinity])('ignores an invalid maximum of %s', downlinkMax => {
        vi.stubGlobal('navigator', { connection: { downlinkMax } });
        expect(getMaxBandwidth()).toBeNull();
    });
});
