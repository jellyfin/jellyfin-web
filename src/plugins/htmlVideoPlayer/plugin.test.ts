import { beforeEach, describe, expect, it, vi } from 'vitest';

import loading from 'components/loading/loading';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import { PLAYBACK_LIMIT_ERROR_CODE, PlaybackLimitError } from 'utils/playbackLimit';

import { HtmlVideoPlayer } from './plugin';

const getPlaylist = vi.hoisted(() => vi.fn());

vi.mock('lib/jellyfin-apiclient', () => ({
    ServerConnections: { getApi: vi.fn(() => ({ axiosInstance: { get: getPlaylist } })) }
}));
vi.mock('lib/globalize', () => ({ default: {} }));
vi.mock('scripts/browser', () => ({ default: { osx: true } }));
vi.mock('components/apphost', () => ({ appHost: {} }));
vi.mock('components/loading/loading', () => ({ default: { show: vi.fn(), hide: vi.fn() } }));
vi.mock('components/playback/playbackmanager', () => ({ playbackManager: {} }));
vi.mock('components/router/appRouter', () => ({ appRouter: {} }));

const masterUrl = 'https://jellyfin.example/Videos/channel/master.m3u8';
const liveUrl = 'https://jellyfin.example/Videos/channel/live.m3u8';

function prefetch() {
    const streamInfo = {
        item: { ServerId: 'live-tv-server' },
        mediaSource: { TranscodingSubProtocol: 'hls' },
        playMethod: 'Transcode',
        url: masterUrl
    };
    return { streamInfo, result: new HtmlVideoPlayer()['updateVideoUrl'](streamInfo) };
}

describe('HTML video player HLS prefetch', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('prefetches the live playlist through the item server and updates the URL on success', async () => {
        getPlaylist.mockResolvedValueOnce({});

        const { streamInfo, result } = prefetch();
        await result;

        expect(ServerConnections.getApi).toHaveBeenCalledExactlyOnceWith('live-tv-server');
        expect(getPlaylist).toHaveBeenCalledExactlyOnceWith(liveUrl);
        expect(streamInfo.url).toBe(liveUrl);
        expect(loading.hide).toHaveBeenCalledOnce();
    });

    it('propagates a quota denial and hides loading', async () => {
        getPlaylist.mockRejectedValueOnce({
            response: { status: 403, headers: { 'x-jellyfin-error-code': PLAYBACK_LIMIT_ERROR_CODE } }
        });

        const { streamInfo, result } = prefetch();

        await expect(result).rejects.toBeInstanceOf(PlaybackLimitError);
        expect(streamInfo.url).toBe(masterUrl);
        expect(loading.show).toHaveBeenCalledOnce();
        expect(loading.hide).toHaveBeenCalledOnce();
    });

    it('keeps the original URL after an ordinary forbidden response', async () => {
        getPlaylist.mockRejectedValueOnce({ response: { status: 403 } });
        const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        const { streamInfo, result } = prefetch();
        await result;

        expect(streamInfo.url).toBe(masterUrl);
        expect(logError).toHaveBeenCalledOnce();
        expect(loading.hide).toHaveBeenCalledOnce();
    });
});
