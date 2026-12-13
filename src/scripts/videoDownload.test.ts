import { Api } from '@jellyfin/sdk/lib/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDownloadPlaybackInfo, getVideoDownload } from './videoDownload';

const getPostedPlaybackInfoMock = vi.fn();

vi.mock('@jellyfin/sdk/lib/utils/api/media-info-api', () => ({
    getMediaInfoApi: () => ({ getPostedPlaybackInfo: getPostedPlaybackInfoMock })
}));

describe('getDownloadPlaybackInfo()', () => {
    it('sends the item page\'s track choices as numbers, with the version they belong to', () => {
        // The page's selects give strings; the server ignores the tracks without the version
        expect(getDownloadPlaybackInfo({ mediaSourceId: 'hd', userId: 'user', audioStreamIndex: '2', subtitleStreamIndex: '-1' }, 1_500_000))
            .toMatchObject({ MediaSourceId: 'hd', AudioStreamIndex: 2, SubtitleStreamIndex: -1, MaxStreamingBitrate: 1_500_000 });
        const info = getDownloadPlaybackInfo({ userId: 'user', audioStreamIndex: '', subtitleStreamIndex: null }, 1_500_000);
        expect(info.AudioStreamIndex).toBeUndefined();
        expect(info.SubtitleStreamIndex).toBeUndefined();
    });
});

describe('getVideoDownload()', () => {
    // Behind a reverse proxy at /jellyfin; two versions, one on a Windows server
    const api = new Api('https://example.com/jellyfin', { name: 'test', version: '1' }, { name: 'test', id: 'test' }, 'token');
    const item = {
        Id: 'item',
        MediaSources: [
            { Id: 'uhd', Path: 'D:\\Media\\Clip\\Clip - 2160p.mkv' },
            { Id: 'hd', Path: '/media/Clip/Clip - 1080p.mkv' }
        ]
    };
    const hd = { mediaSourceId: 'hd', userId: 'user' };
    const fourMbps = { bitrate: 4_000_000, name: '4 Mbps' };
    const reply = (data: object) => getPostedPlaybackInfoMock.mockResolvedValue({ data });

    beforeEach(() => {
        getPostedPlaybackInfoMock.mockReset();
    });

    it('converts the chosen version, keeping the server\'s base path', async () => {
        reply({ MediaSources: [{ Id: 'hd', TranscodingUrl: '/videos/hd/stream.mp4?ApiKey=token', TranscodingContainer: 'mp4' }] });
        expect(await getVideoDownload(api, item, hd, fourMbps)).toEqual({
            url: 'https://example.com/jellyfin/videos/hd/stream.mp4?ApiKey=token',
            filename: 'Clip - 1080p (4 Mbps).mp4'
        });
        expect(getPostedPlaybackInfoMock.mock.calls[0][0].playbackInfoDto.MediaSourceId).toBe('hd');
    });

    it('sends the chosen version unchanged for Original, or when it already fits', async () => {
        const original = await getVideoDownload(api, item, hd);
        expect(getPostedPlaybackInfoMock).not.toHaveBeenCalled();
        expect(original.url).toMatch(/^https:\/\/example\.com\/jellyfin\/Items\/hd\/Download\?/);
        expect(original.filename).toBe('Clip - 1080p.mkv');

        reply({ MediaSources: [{ Id: 'hd', SupportsDirectPlay: true }] });
        expect(await getVideoDownload(api, item, hd, fourMbps)).toEqual(original);

        // No version chosen, as from a library grid
        expect((await getVideoDownload(api, item, { userId: 'user' })).filename).toBe('Clip - 2160p.mkv');
    });

    it('fails rather than sending the original when the server can\'t convert', async () => {
        reply({ ErrorCode: 'NotAllowed', MediaSources: [] });
        await expect(getVideoDownload(api, item, hd, fourMbps)).rejects.toThrow(/NotAllowed/);
        reply({ MediaSources: [{ Id: 'hd' }] });
        await expect(getVideoDownload(api, item, hd, fourMbps)).rejects.toThrow(/No conversion/);
    });
});
