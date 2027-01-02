import { PlaybackErrorCode } from '@jellyfin/sdk/lib/generated-client/models/playback-error-code';
import { describe, expect, it } from 'vitest';

import { getPlaybackErrorKey } from './playbackError';

const FALLBACK = 'Fallback';

describe('getPlaybackErrorKey', () => {
    it('keeps the legacy key for NoCompatibleStream', () => {
        expect(getPlaybackErrorKey(PlaybackErrorCode.NoCompatibleStream, FALLBACK)).toBe('PlaybackErrorNoCompatibleStream');
    });

    it.each([
        PlaybackErrorCode.NotAllowed,
        PlaybackErrorCode.RateLimitExceeded
    ])('maps %s to its PlaybackError key', code => {
        expect(getPlaybackErrorKey(code, FALLBACK)).toBe(`PlaybackError.${code}`);
    });

    it.each(['SomethingNew', '', null, undefined])('returns the fallback for %s', code => {
        expect(getPlaybackErrorKey(code, FALLBACK)).toBe(FALLBACK);
    });
});
