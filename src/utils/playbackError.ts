import { PlaybackErrorCode } from '@jellyfin/sdk/lib/generated-client/models/playback-error-code';

/**
 * Maps a server {@link PlaybackErrorCode} to its translation key.
 * Unknown or missing codes return the given fallback key.
 */
export function getPlaybackErrorKey(errorCode: string | null | undefined, fallbackKey: string): string {
    switch (errorCode) {
        case PlaybackErrorCode.NoCompatibleStream:
            // Kept in its legacy format to avoid losing existing translations
            return 'PlaybackErrorNoCompatibleStream';
        case PlaybackErrorCode.NotAllowed:
        case PlaybackErrorCode.RateLimitExceeded:
            return `PlaybackError.${errorCode}`;
        default:
            return fallbackKey;
    }
}
